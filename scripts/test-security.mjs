/**
 * Pruebas de seguridad de la API de pagos y de las cabeceras HTTP.
 *
 * Levanta un QvaPay simulado y el build de producción de CatalogFix, y
 * comprueba: cabeceras de seguridad (CSP, nosniff, anti-clickjacking…),
 * rechazo de envíos de formulario/cross-site, límites de tamaño y de
 * peticiones, que el precio y el identificador de compra se calculan solo en
 * el servidor, y que ningún error filtra secretos.
 *
 * Uso: npm run build && node scripts/test-security.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NEXT_BIN = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
const APP_PORT = 3102;
const MOCK_PORT = 3998;
const APP_ID = 'app_test_security';
const APP_SECRET = 'secret_test_security_1234567890';
const ENTITLEMENT_SECRET = 'entitlement_secret_security_0123456789';
const BASE = `http://127.0.0.1:${APP_PORT}`;

/* ------------------------------ QvaPay simulado ------------------------------ */

const invoices = [];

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
    if (req.headers['app-id'] !== APP_ID || req.headers['app-secret'] !== APP_SECRET) {
      sendJson(res, 401, { error: 'No autorizado', code: 'APP_CREDENTIALS_MISSING' });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/v2/create_invoice') {
      const body = await readBody(req);
      const uuid = `sectx_${String(invoices.length + 1).padStart(6, '0')}`;
      invoices.push({ uuid, body });
      sendJson(res, 200, {
        transaction_uuid: uuid,
        url: `https://www.qvapay.com/pay/${uuid}`,
        remote_id: body.remote_id,
        amount: body.amount,
      });
      return;
    }
    sendJson(res, 404, { message: 'No encontrado' });
  } catch (error) {
    sendJson(res, 500, { message: String(error) });
  }
});

/* --------------------------------- Utilidades -------------------------------- */

async function request(route, { method = 'POST', body, raw, headers = {} } = {}) {
  const init = { method, headers: { 'Content-Type': 'application/json', ...headers } };
  if (raw !== undefined) init.body = raw;
  else if (body !== undefined) init.body = JSON.stringify(body);
  const response = await fetch(`${BASE}${route}`, init);
  const text = await response.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* respuesta no JSON */
  }
  return { status: response.status, data, text, headers: response.headers };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForApp(timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE}/api/qvapay/config`);
      if (response.ok) return;
    } catch {
      /* aún arrancando */
    }
    await wait(250);
  }
  throw new Error(`El servidor en el puerto ${APP_PORT} no respondió a tiempo.`);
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

/* ---------------------------------- Pruebas ---------------------------------- */

async function run() {
  console.log('\nSeguridad — cabeceras, abuso y manipulación de pagos');

  await test('la landing envía cabeceras de seguridad (CSP, nosniff, anti-clickjacking…)', async () => {
    const response = await fetch(`${BASE}/`);
    assert.equal(response.status, 200);
    const csp = response.headers.get('content-security-policy') ?? '';
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /object-src 'none'/);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('x-frame-options'), 'DENY');
    assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.match(response.headers.get('permissions-policy') ?? '', /camera=\(\)/);
    assert.match(response.headers.get('strict-transport-security') ?? '', /max-age=31536000/);
    assert.equal(response.headers.get('x-powered-by'), null);
  });

  await test('la API envía cabeceras seguras y config no filtra secretos', async () => {
    const r = await request('/api/qvapay/config', { method: 'GET' });
    assert.equal(r.status, 200);
    assert.deepEqual(r.data, { qvapayEnabled: true, demoEnabled: false });
    assert.match(r.headers.get('cache-control') ?? '', /no-store/);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.ok(!r.text.includes(APP_SECRET), 'config no debe contener el app-secret');
    assert.ok(!r.text.includes(ENTITLEMENT_SECRET), 'config no debe contener el secreto de licencias');
  });

  await test('la API no abre CORS a otros orígenes', async () => {
    const r = await request('/api/qvapay/config', {
      method: 'GET',
      headers: { Origin: 'https://sitio-malicioso.example' },
    });
    assert.equal(r.headers.get('access-control-allow-origin'), null);
  });

  await test('checkout rechaza text/plain (envío de formulario cross-site) sin crear factura', async () => {
    const before = invoices.length;
    const r = await request('/api/qvapay/checkout', {
      body: { plan: 'pro', billing: 'monthly' },
      headers: { 'Content-Type': 'text/plain' },
    });
    assert.equal(r.status, 415);
    assert.deepEqual(r.data, { error: 'unsupported_media_type' });
    assert.equal(invoices.length, before);
  });

  await test('checkout rechaza peticiones de otro origen (Origin / Sec-Fetch-Site)', async () => {
    const before = invoices.length;
    const evilOrigin = await request('/api/qvapay/checkout', {
      body: { plan: 'pro', billing: 'monthly' },
      headers: { Origin: 'https://sitio-malicioso.example' },
    });
    assert.equal(evilOrigin.status, 403);
    assert.deepEqual(evilOrigin.data, { error: 'forbidden_origin' });

    const crossSite = await request('/api/qvapay/checkout', {
      body: { plan: 'pro', billing: 'monthly' },
      headers: { 'Sec-Fetch-Site': 'cross-site' },
    });
    assert.equal(crossSite.status, 403);
    assert.equal(invoices.length, before);
  });

  await test('checkout rechaza cuerpos enormes (413) y JSON inválido (400)', async () => {
    const before = invoices.length;
    const huge = await request('/api/qvapay/checkout', {
      raw: JSON.stringify({ plan: 'pro', billing: 'monthly', relleno: 'x'.repeat(6000) }),
    });
    assert.equal(huge.status, 413);
    assert.deepEqual(huge.data, { error: 'payload_too_large' });

    const malformed = await request('/api/qvapay/checkout', { raw: '{"plan":' });
    assert.equal(malformed.status, 400);
    assert.deepEqual(malformed.data, { error: 'invalid_request' });

    const arrayBody = await request('/api/qvapay/checkout', { raw: '[]' });
    assert.equal(arrayBody.status, 400);
    assert.equal(invoices.length, before);
  });

  await test('checkout ignora importe, precio, productos y remote_id enviados por el cliente', async () => {
    const r = await request('/api/qvapay/checkout', {
      body: {
        plan: 'pro',
        billing: 'monthly',
        amount: 0.01,
        price: 0.01,
        total: 0.01,
        remote_id: 'hackeado',
        products: [{ name: 'Gratis', price: 0.01, quantity: 1 }],
        expire_at: '2035-01-01T00:00:00.000Z',
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.data.amount, 9);
    assert.equal(r.data.plan, 'pro');
    assert.equal(r.data.billing, 'monthly');
    assert.match(r.data.payUrl, /^https:\/\/www\.qvapay\.com\/pay\//);

    const sent = invoices.at(-1).body;
    assert.equal(sent.amount, 9, 'QvaPay debe recibir el precio de catálogo (9 USD)');
    assert.equal(sent.products[0].price, 9);
    assert.match(sent.remote_id, /^cfx_[0-9a-f-]{36}$/i, 'remote_id debe generarlo el servidor');
    assert.notEqual(sent.remote_id, 'hackeado');
  });

  await test('checkout limita ráfagas por IP (429 + Retry-After) sin afectar a otras IP', async () => {
    const ip = '198.51.100.77';
    for (let i = 0; i < 20; i += 1) {
      const r = await request('/api/qvapay/checkout', {
        body: { plan: 'pro', billing: 'monthly' },
        headers: { 'CF-Connecting-IP': ip },
      });
      assert.equal(r.status, 201, `petición ${i + 1} debería permitirse`);
    }
    const before = invoices.length;
    const blocked = await request('/api/qvapay/checkout', {
      body: { plan: 'pro', billing: 'monthly' },
      headers: { 'CF-Connecting-IP': ip },
    });
    assert.equal(blocked.status, 429);
    assert.deepEqual(blocked.data, { error: 'rate_limited' });
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);
    assert.equal(invoices.length, before, 'una petición bloqueada no debe crear facturas');

    const otherIp = await request('/api/qvapay/checkout', {
      body: { plan: 'pro', billing: 'monthly' },
      headers: { 'CF-Connecting-IP': '198.51.100.78' },
    });
    assert.equal(otherIp.status, 201);
  });

  await test('estado del checkout rechaza text/plain, otro origen y tokens basura', async () => {
    const plain = await request('/api/qvapay/checkout/status', {
      body: { checkoutToken: 'basura' },
      headers: { 'Content-Type': 'text/plain' },
    });
    assert.equal(plain.status, 415);

    const evil = await request('/api/qvapay/checkout/status', {
      body: { checkoutToken: 'basura' },
      headers: { Origin: 'https://sitio-malicioso.example' },
    });
    assert.equal(evil.status, 403);

    const junk = await request('/api/qvapay/checkout/status', {
      body: { checkoutToken: 'eyJ0eXAiOiJjaGVja291dCJ9.firmafalsa' },
    });
    assert.equal(junk.status, 401);
    assert.deepEqual(junk.data, { error: 'invalid_checkout' });
  });

  await test('estado del checkout limita ráfagas por IP (429 + Retry-After)', async () => {
    const ip = '198.51.100.88';
    for (let i = 0; i < 120; i += 1) {
      const r = await request('/api/qvapay/checkout/status', {
        body: { checkoutToken: 'eyJ0eXAiOiJjaGVja291dCJ9.firmafalsa' },
        headers: { 'CF-Connecting-IP': ip },
      });
      assert.equal(r.status, 401);
    }
    const blocked = await request('/api/qvapay/checkout/status', {
      body: { checkoutToken: 'eyJ0eXAiOiJjaGVja291dCJ9.firmafalsa' },
      headers: { 'CF-Connecting-IP': ip },
    });
    assert.equal(blocked.status, 429);
    assert.deepEqual(blocked.data, { error: 'rate_limited' });
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  });

  await test('entitlement rechaza text/plain y tokens manipulados con errores genéricos', async () => {
    const plain = await request('/api/qvapay/entitlement', {
      body: { token: 'x' },
      headers: { 'Content-Type': 'text/plain' },
    });
    assert.equal(plain.status, 415);

    const forged = await request('/api/qvapay/entitlement', {
      body: { token: 'eyJ0eXAiOiJlbnRpdGxlbWVudCIsInBsYW4iOiJidXNpbmVzc30.firmafalsa' },
    });
    assert.equal(forged.status, 401);
    assert.deepEqual(forged.data, { error: 'invalid_entitlement' });
  });

  await test('métodos no permitidos son rechazados (405) y el webhook no procesa nada', async () => {
    const get = await fetch(`${BASE}/api/qvapay/checkout`);
    assert.equal(get.status, 405);

    const hookPost = await fetch(`${BASE}/api/qvapay/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid: 'falso', status: 'paid', remote_id: 'x', amount: 999 }),
    });
    assert.equal(hookPost.status, 204);

    const hookGet = await fetch(`${BASE}/api/qvapay/webhook`);
    assert.equal(hookGet.status, 200);
    assert.match(hookGet.headers.get('cache-control') ?? '', /no-store/);
  });
}

/* ----------------------------------- Main ----------------------------------- */

async function main() {
  // `next start` carga .env.local aunque el test defina sus propias variables.
  const envFiles = ['.env.local', '.env.production.local', '.env.production', '.env'];
  const hidden = [];
  for (const name of envFiles) {
    const from = path.join(ROOT, name);
    const to = path.join(ROOT, `${name}.sec-backup-${process.pid}`);
    if (fs.existsSync(from)) {
      fs.renameSync(from, to);
      hidden.push({ from, to });
    }
  }

  let mockListening = false;
  let child = null;
  try {
    await new Promise((resolve, reject) => {
      mockServer.once('error', reject);
      mockServer.listen(MOCK_PORT, '127.0.0.1', resolve);
    });
    mockListening = true;

    child = spawn(process.execPath, [NEXT_BIN, 'start', '-p', String(APP_PORT), '-H', '127.0.0.1'], {
      cwd: ROOT,
      env: {
        ...process.env,
        QVAPAY_APP_ID: APP_ID,
        QVAPAY_APP_SECRET: APP_SECRET,
        QVAPAY_API_BASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
        ENTITLEMENT_SECRET,
        CATALOGFIX_DEMO_MODE: '',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk.toString()));
    child.stderr.on('data', (chunk) => (output += chunk.toString()));

    try {
      await waitForApp();
    } catch (error) {
      console.error(output);
      throw error;
    }

    await run();
  } finally {
    if (child && child.exitCode === null) {
      await new Promise((resolve) => {
        child.once('exit', resolve);
        child.kill();
        setTimeout(() => {
          if (child.exitCode === null) child.kill('SIGKILL');
          resolve();
        }, 4000);
      });
    }
    if (mockListening) await new Promise((resolve) => mockServer.close(resolve));
    for (const { from, to } of hidden.reverse()) {
      if (fs.existsSync(to)) fs.renameSync(to, from);
    }
  }

  console.log(`\n${passed} pruebas de seguridad superadas.`);
  if (failures.length > 0) {
    console.error(`Fallaron: ${failures.join(', ')}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
