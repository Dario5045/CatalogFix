/**
 * Límite de peticiones best-effort por IP para las rutas de pago.
 *
 * En Cloudflare Pages cada isolate (instancia del worker) mantiene su propio
 * contador en memoria: frena ráfagas y abusos automatizados, aunque no es un
 * límite global perfecto. Para un límite distribuido podría añadirse más
 * adelante un namespace de KV/Durable Objects o una regla de WAF de Cloudflare.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 5000;
const buckets = new Map<string, Bucket>();

export interface RateLimitPolicy {
  /** Nombre del contador (checkout, status, entitlement…). */
  name: string;
  /** Peticiones permitidas por ventana. */
  limit: number;
  /** Duración de la ventana en milisegundos. */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

/** Límites holgados para el uso normal, estrictos frente a ráfagas automatizadas. */
export const CHECKOUT_RATE_LIMIT: RateLimitPolicy = {
  name: 'checkout',
  limit: 20,
  windowMs: 10 * 60 * 1000,
};

export const STATUS_RATE_LIMIT: RateLimitPolicy = {
  name: 'status',
  limit: 120,
  windowMs: 60 * 1000,
};

export const ENTITLEMENT_RATE_LIMIT: RateLimitPolicy = {
  name: 'entitlement',
  limit: 120,
  windowMs: 60 * 1000,
};

/** IP del cliente según Cloudflare (no falsificable a través de su red). */
export function getClientIp(request: Request): string {
  const cf = request.headers.get('cf-connecting-ip')?.trim();
  if (cf) return cf.slice(0, 64);
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) return forwarded.slice(0, 64);
  return 'unknown';
}

function pruneExpired(now: number): void {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function checkRateLimit(request: Request, policy: RateLimitPolicy): RateLimitResult {
  const now = Date.now();
  pruneExpired(now);

  const key = `${policy.name}:${getClientIp(request)}`;
  let bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + policy.windowMs };
    buckets.set(key, bucket);
  }

  bucket.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

  if (bucket.count > policy.limit) {
    return { allowed: false, limit: policy.limit, remaining: 0, retryAfterSeconds };
  }
  return {
    allowed: true,
    limit: policy.limit,
    remaining: policy.limit - bucket.count,
    retryAfterSeconds,
  };
}
