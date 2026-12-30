/**
 * Prueba de integración del flujo de pago con QvaPay.
 *
 * Levanta un QvaPay simulado (API HTTP local), arranca el build de producción
 * de CatalogFix apuntando a él y recorre el checkout completo por HTTP:
 * creación de factura, sondeo de estado, verificación de importe, emisión y
 * validación de entitlements, cancelación, rate limit y modo sin configurar.
 *
 * Uso: npm run build && node scripts/test-billing.mjs
 * (también disponible como `npm run test:billing`, que compila y ejecuta).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NEXT_BIN = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
const MOCK_PORT = 3999;
const APP_ID = 'app_test_catalogfix';
const APP_SECRET = 'secret_test_catalogfix_1234567890';

/* ------------------------------ QvaPay simulado ------------------------------ */

const state = {
  transactions: new Map(),
  rateLimitNext: false,
  unauthorizedNext: false,
  counter: 0,
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

const mockServer = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${MOCK_PORT}`);

    if (req.method === 'POST' && url.pathname === '/__control') {
      const body = await readBody(req);
      if (typeof body.rateLimitNext === 'boolean') state.rateLimitNext = body.rateLimitNext;
      if (typeof body.unauthorizedNext === 'boolean') state.unauthorizedNext = body.unauthorizedNext;
      if (typeof body.paid === 'string') {
        const tx = state.transactions.get(body.paid);
        if (tx) tx.status = 'paid';
      }
      if (typeof body.cancelled === 'string') {
        const tx = state.transactions.get(body.cancelled);
        if (tx) tx.status = 'cancelled';
      }
      if (typeof body.amount === 'number' && typeof body.txUuid === 'string') {
        const tx = state.transactions.get(body.txUuid);
        if (tx) tx.amount = body.amount;
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.headers['app-id'] !== APP_ID || req.headers['app-secret'] !== APP_SECRET) {
      sendJson(res, 401, {
        error: 'Faltan las credenciales de la app. Envía los headers app-id y app-secret.',
        code: 'APP_CREDENTIALS_MISSING',
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/v2/create_invoice') {
      if (state.unauthorizedNext) {
        state.unauthorizedNext = false;
        sendJson(res, 401, { error: 'App no autorizada', code: 'UNAUTHORIZED' });
        return;
      }
      if (state.rateLimitNext) {
        state.rateLimitNext = false;
        sendJson(res, 429, { error: 'Demasiadas solicitudes', code: 'RATE_LIMITED' });
        return;
      }
      const body = await readBody(req);
      state.counter += 1;
      const uuid = `mocktx_${String(state.counter).padStart(8, '0')}`;
      const tx = {
        uuid,
        amount: body.amount,
        description: body.description,
        remote_id: body.remote_id,
        status: 'pending',
        products: body.products,
        expire_at: body.expire_at,
      };
      state.transactions.set(uuid, tx);
      sendJson(res, 200, {
        app_id: 'test-app',
        amount: tx.amount,
        description: tx.description,
        remote_id: tx.remote_id,
        transaction_uuid: uuid,
        expire_at: tx.expire_at,
        url: `https://www.qvapay.com/pay/${uuid}`,
      });
      return;
    }

    const detail = url.pathname.match(/^\/v2\/transactions\/([^/]+)$/);
    if (req.method === 'POST' && detail) {
      const uuid = decodeURIComponent(detail[1]);
      const tx = state.transactions.get(uuid);
      if (!tx) {
        sendJson(res, 404, { message: 'Transacción no encontrada' });
        return;
      }
      sendJson(res, 200, {
        message: 'ok',
        transaction: {
          uuid: tx.uuid,
          amount: tx.amount,
          description: tx.description,
          remote_id: tx.remote_id,
          status: tx.status,
          products: tx.products,
          expire_at: tx.expire_at,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      });
      return;
    }

    sendJson(res, 404, { message: 'Not found' });
  } catch (error) {
    sendJson(res, 500, { message: String(error) });
  }
});

/* --------------------------------- Utilidades -------------------------------- */

async function jsonRequest(base, route, { method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { status: response.status, data, headers: response.headers };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function startApp(port, env) {
  const child = spawn(process.execPath, [NEXT_BIN, 'start', '-p', String(port), '-H', '127.0.0.1'], {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk.toString()));
  child.stderr.on('data', (chunk) => (output += chunk.toString()));
  child.getOutput = () => output;
  return child;
}

async function stopApp(child) {
  if (!child || child.exitCode !== null) return;
  await new Promise((resolve) => {
    child.once('exit', resolve);
    child.kill();
    setTimeout(() => {
      if (child.exitCode === null) child.kill('SIGKILL');
      resolve();
    }, 4000);
  });
}

async function waitForApp(port, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/qvapay/config`);
      if (response.ok) return;
    } catch {
      /* aún arrancando */
    }
    await wait(250);
  }
  throw new Error(`El servidor en el puerto ${port} no respondió a tiempo.`);
}

let passed = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failures.push(name);
    console.error(`  ✗ ${name}`);
    console.error(error);
  }
}

function tamper(token) {
  const [body, sig] = token.split('.');
  const flipped = (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1);
  return `${body}.${flipped}`;
}

function flipPayload(token) {
  const [body, sig] = token.split('.');
  const json = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  json.plan = 'business';
  json.amountCents = 100;
  return `${Buffer.from(JSON.stringify(json), 'utf8').toString('base64url')}.${sig}`;
}

/* ------------------------------- Fase 1: QvaPay ------------------------------ */

async function phaseConfigured() {
  const port = 3100;
  const base = `http://127.0.0.1:${port}`;
  console.log('\nFase 1 — QvaPay configurado (API simulada)');
  const child = startApp(port, {
    QVAPAY_APP_ID: APP_ID,
    QVAPAY_APP_SECRET: APP_SECRET,
    QVAPAY_API_BASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
    ENTITLEMENT_SECRET: 'entitlement_secret_for_tests_0123456789',
    CATALOGFIX_DEMO_MODE: '',
  });

  try {
    await waitForApp(port);

    let proCheckout;

    await test('config expone QvaPay activo y demo desactivado', async () => {
      const r = await jsonRequest(base, '/api/qvapay/config');
      assert.equal(r.status, 200);
      assert.deepEqual(r.data, { qvapayEnabled: true, demoEnabled: false });
      assert.match(r.headers.get('cache-control') ?? '', /no-store/);
    });

    await test('checkout rechaza planes y periodos inválidos', async () => {
      for (const body of [
        {},
        { plan: 'free', billing: 'monthly' },
        { plan: 'pro', billing: 'weekly' },
        { plan: 'enterprise', billing: 'monthly' },
        { plan: ['pro'], billing: 'monthly' },
      ]) {
        const r = await jsonRequest(base, '/api/qvapay/checkout', { method: 'POST', body });
        assert.equal(r.status, 400, JSON.stringify(body));
        assert.equal(r.data?.error, 'invalid_request');
      }
    });

    await test('checkout Pro mensual crea factura por $9 con remote_id de compra', async () => {
      const r = await jsonRequest(base, '/api/qvapay/checkout', {
        method: 'POST',
        body: { plan: 'pro', billing: 'monthly', amount: 0.01, price: 0.01 },
      });
      assert.equal(r.status, 201, JSON.stringify(r.data));
      assert.equal(r.data.amount, 9);
      assert.equal(r.data.plan, 'pro');
      assert.equal(r.data.billing, 'monthly');
      assert.equal(r.data.payUrl, `https://www.qvapay.com/pay/${r.data.transactionUuid}`);
      assert.equal(typeof r.data.checkoutToken, 'string');
      assert.ok(Date.parse(r.data.expiresAt) > Date.now() + 25 * 60 * 1000);

      const tx = state.transactions.get(r.data.transactionUuid);
      assert.ok(tx, 'la factura debe existir en QvaPay');
      assert.equal(tx.amount, 9, 'el importe lo fija el servidor, no el cliente');
      assert.match(tx.remote_id, /^cfx_[0-9a-f-]{36}$/);
      assert.match(tx.description, /Pro/);
      proCheckout = r.data;
    });

    await test('estado pendiente mientras QvaPay no confirma', async () => {
      const r = await jsonRequest(base, '/api/qvapay/checkout/status', {
        method: 'POST',
        body: { checkoutToken: proCheckout.checkoutToken },
      });
      assert.equal(r.status, 200);
      assert.deepEqual(r.data, { status: 'pending' });
    });

    await test('importe incorrecto en QvaPay no emite entitlement (409)', async () => {
      const txUuid = proCheckout.transactionUuid;
      await jsonRequest(`http://127.0.0.1:${MOCK_PORT}`, '/__control', {
        method: 'POST',
        body: { txUuid, amount: 1, paid: txUuid },
      });
      const r = await jsonRequest(base, '/api/qvapay/checkout/status', {
        method: 'POST',
        body: { checkoutToken: proCheckout.checkoutToken },
      });
      assert.equal(r.status, 409);
      assert.equal(r.data?.error, 'verification_failed');
      assert.equal(r.data?.entitlementToken, undefined);
    });

    await test('token de checkout manipulado es rechazado (401)', async () => {
      const r = await jsonRequest(base, '/api/qvapay/checkout/status', {
        method: 'POST',
        body: { checkoutToken: tamper(proCheckout.checkoutToken) },
      });
      assert.equal(r.status, 401);
      assert.equal(r.data?.error, 'invalid_checkout');
    });

    await test('token de checkout con payload alterado es rechazado (401)', async () => {
      const r = await jsonRequest(base, '/api/qvapay/checkout/status', {
        method: 'POST',
        body: { checkoutToken: flipPayload(proCheckout.checkoutToken) },
      });
      assert.equal(r.status, 401);
      assert.equal(r.data?.error, 'invalid_checkout');
    });

    let proPaid;

    await test('pago confirmado por QvaPay emite entitlement Pro de 30 días', async () => {
      const txUuid = proCheckout.transactionUuid;
      await jsonRequest(`http://127.0.0.1:${MOCK_PORT}`, '/__control', {
        method: 'POST',
        body: { txUuid, amount: 9, paid: txUuid },
      });
      const r = await jsonRequest(base, '/api/qvapay/checkout/status', {
        method: 'POST',
        body: { checkoutToken: proCheckout.checkoutToken },
      });
      assert.equal(r.status, 200, JSON.stringify(r.data));
      assert.equal(r.data.status, 'paid');
      assert.equal(typeof r.data.entitlementToken, 'string');
      assert.equal(r.data.entitlement.plan, 'pro');
      assert.equal(r.data.entitlement.billing, 'monthly');
      assert.equal(r.data.entitlement.transactionUuid, txUuid);
      assert.match(r.data.entitlement.purchaseId, /^cfx_/);
      const msLeft = Date.parse(r.data.entitlement.expiresAt) - Date.now();
      assert.ok(msLeft > 29.9 * 86400000 && msLeft <= 30 * 86400000, `caducidad inesperada: ${msLeft}`);
      proPaid = r.data;
    });

    await test('reconsultar el mismo pago no extiende la caducidad', async () => {
      await wait(1100);
      const r = await jsonRequest(base, '/api/qvapay/checkout/status', {
        method: 'POST',
        body: { checkoutToken: proCheckout.checkoutToken },
      });
      assert.equal(r.status, 200);
      assert.equal(r.data.entitlement.expiresAt, proPaid.entitlement.expiresAt);
      assert.equal(r.data.entitlementToken, proPaid.entitlementToken);
    });

    await test('entitlement válido se verifica contra el servidor', async () => {
      const r = await jsonRequest(base, '/api/qvapay/entitlement', {
        method: 'POST',
        body: { token: proPaid.entitlementToken },
      });
      assert.equal(r.status, 200);
      assert.deepEqual(r.data.entitlement, proPaid.entitlement);
    });

    await test('entitlement manipulado o de otro tipo es rechazado (401)', async () => {
      for (const token of [
        tamper(proPaid.entitlementToken),
        flipPayload(proPaid.entitlementToken),
        proCheckout.checkoutToken,
        'no-es-un-token',
        '',
      ]) {
        const r = await jsonRequest(base, '/api/qvapay/entitlement', {
          method: 'POST',
          body: { token },
        });
        assert.equal(r.status, 401, String(token).slice(0, 24));
      }
    });

    let businessCheckout;

    await test('checkout Business anual crea factura por $278', async () => {
      const r = await jsonRequest(base, '/api/qvapay/checkout', {
        method: 'POST',
        body: { plan: 'business', billing: 'yearly' },
      });
      assert.equal(r.status, 201, JSON.stringify(r.data));
      assert.equal(r.data.amount, 278);
      const tx = state.transactions.get(r.data.transactionUuid);
      assert.equal(tx.amount, 278);
      assert.match(tx.description, /Business/);
      businessCheckout = r.data;
    });

    await test('pago Business anual confirmado emite entitlement de 365 días', async () => {
      await jsonRequest(`http://127.0.0.1:${MOCK_PORT}`, '/__control', {
        method: 'POST',
        body: { paid: businessCheckout.transactionUuid },
      });
      const r = await jsonRequest(base, '/api/qvapay/checkout/status', {
        method: 'POST',
        body: { checkoutToken: businessCheckout.checkoutToken },
      });
      assert.equal(r.status, 200);
      assert.equal(r.data.status, 'paid');
      assert.equal(r.data.entitlement.plan, 'business');
      assert.equal(r.data.entitlement.billing, 'yearly');
      const msLeft = Date.parse(r.data.entitlement.expiresAt) - Date.now();
      assert.ok(msLeft > 364.9 * 86400000 && msLeft <= 365 * 86400000, `caducidad inesperada: ${msLeft}`);
    });

    await test('factura cancelada en QvaPay no activa el plan', async () => {
      const r = await jsonRequest(base, '/api/qvapay/checkout', {
        method: 'POST',
        body: { plan: 'pro', billing: 'yearly' },
      });
      assert.equal(r.status, 201);
      assert.equal(r.data.amount, 86);
      await jsonRequest(`http://127.0.0.1:${MOCK_PORT}`, '/__control', {
        method: 'POST',
        body: { cancelled: r.data.transactionUuid },
      });
      const s = await jsonRequest(base, '/api/qvapay/checkout/status', {
        method: 'POST',
        body: { checkoutToken: r.data.checkoutToken },
      });
      assert.equal(s.status, 200);
      assert.deepEqual(s.data, { status: 'cancelled' });
    });

    await test('rate limit de QvaPay se propaga como 429 rate_limited', async () => {
      await jsonRequest(`http://127.0.0.1:${MOCK_PORT}`, '/__control', {
        method: 'POST',
        body: { rateLimitNext: true },
      });
      const r = await jsonRequest(base, '/api/qvapay/checkout', {
        method: 'POST',
        body: { plan: 'pro', billing: 'monthly' },
      });
      assert.equal(r.status, 429);
      assert.equal(r.data?.error, 'rate_limited');
    });

    await test('error de autorización de QvaPay se devuelve como 502 genérico', async () => {
      await jsonRequest(`http://127.0.0.1:${MOCK_PORT}`, '/__control', {
        method: 'POST',
        body: { unauthorizedNext: true },
      });
      const r = await jsonRequest(base, '/api/qvapay/checkout', {
        method: 'POST',
        body: { plan: 'pro', billing: 'monthly' },
      });
      assert.equal(r.status, 502);
      assert.equal(r.data?.error, 'qvapay_error');
    });
  } finally {
    await stopApp(child);
  }
}

/* --------------------- Fase 2: sin QvaPay (modo demo) ------------------------ */

async function phaseUnconfigured() {
  const port = 3101;
  const base = `http://127.0.0.1:${port}`;
  console.log('\nFase 2 — Sin credenciales de QvaPay');
  const env = { ...process.env };
  delete env.QVAPAY_APP_ID;
  delete env.QVAPAY_APP_SECRET;
  delete env.QVAPAY_API_BASE_URL;
  delete env.ENTITLEMENT_SECRET;
  delete env.CATALOGFIX_DEMO_MODE;

  const child = spawn(process.execPath, [NEXT_BIN, 'start', '-p', String(port), '-H', '127.0.0.1'], {
    cwd: ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await waitForApp(port);

    await test('sin credenciales: QvaPay inactivo y demo activo por defecto', async () => {
      const r = await jsonRequest(base, '/api/qvapay/config');
      assert.equal(r.status, 200);
      assert.deepEqual(r.data, { qvapayEnabled: false, demoEnabled: true });
    });

    await test('sin credenciales: checkout responde 503 payments_not_configured', async () => {
      const r = await jsonRequest(base, '/api/qvapay/checkout', {
        method: 'POST',
        body: { plan: 'pro', billing: 'monthly' },
      });
      assert.equal(r.status, 503);
      assert.equal(r.data?.error, 'payments_not_configured');
    });

    await test('sin credenciales: estado y entitlement responden 503', async () => {
      const s = await jsonRequest(base, '/api/qvapay/checkout/status', {
        method: 'POST',
        body: { checkoutToken: 'x' },
      });
      assert.equal(s.status, 503);
      const e = await jsonRequest(base, '/api/qvapay/entitlement', {
        method: 'POST',
        body: { token: 'x' },
      });
      assert.equal(e.status, 503);
    });
  } finally {
    await stopApp(child);
  }

  const port2 = 3102;
  const base2 = `http://127.0.0.1:${port2}`;
  const child2 = spawn(process.execPath, [NEXT_BIN, 'start', '-p', String(port2), '-H', '127.0.0.1'], {
    cwd: ROOT,
    env: { ...env, CATALOGFIX_DEMO_MODE: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    await waitForApp(port2);
    await test('sin credenciales y CATALOGFIX_DEMO_MODE=0: demo desactivado', async () => {
      const r = await jsonRequest(base2, '/api/qvapay/config');
      assert.equal(r.status, 200);
      assert.deepEqual(r.data, { qvapayEnabled: false, demoEnabled: false });
    });
  } finally {
    await stopApp(child2);
  }
}

/* ----------------------------------- Main ----------------------------------- */

async function main() {
  // `next start` carga .env.local aunque el test borre las variables de entorno.
  // Para que la fase sin credenciales sea determinista, los archivos de entorno
  // locales se apartan durante la prueba y se restauran al terminar.
  const envFiles = ['.env.local', '.env.production.local', '.env.production', '.env'];
  const hiddenEnvFiles = [];
  for (const name of envFiles) {
    const from = path.join(ROOT, name);
    const to = path.join(ROOT, `${name}.test-backup-${process.pid}`);
    if (fs.existsSync(from)) {
      fs.renameSync(from, to);
      hiddenEnvFiles.push({ from, to });
    }
  }

  // El puerto de la app debe estar libre antes de empezar.
  let mockListening = false;
  try {
    await new Promise((resolve, reject) => {
      mockServer.once('error', reject);
      mockServer.listen(MOCK_PORT, '127.0.0.1', resolve);
    });
    mockListening = true;
    await phaseConfigured();
    await phaseUnconfigured();
  } finally {
    if (mockListening) await new Promise((resolve) => mockServer.close(resolve));
    for (const { from, to } of hiddenEnvFiles.reverse()) {
      if (fs.existsSync(to)) fs.renameSync(to, from);
    }
  }

  console.log(`\n${passed} pruebas de facturación superadas.`);
  if (failures.length > 0) {
    console.error(`Fallaron: ${failures.join(', ')}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
