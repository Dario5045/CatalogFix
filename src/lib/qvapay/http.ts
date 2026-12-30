/** Utilidades compartidas por los route handlers de pagos. */

export const NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, max-age=0',
};

/** Tamaño máximo del cuerpo JSON aceptado en las rutas de pago. */
export const MAX_JSON_BODY_BYTES = 4096;

export type JsonBodyResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: 400 | 413 | 415; error: 'invalid_request' | 'payload_too_large' | 'unsupported_media_type' };

/**
 * Lee un objeto JSON pequeño validando antes el tipo de contenido y el tamaño.
 * - Solo acepta `application/json` (un envío `text/plain` o de formulario desde
 *   otro sitio no puede alcanzar la lógica de pagos).
 * - Rechaza cuerpos declarados por encima del límite antes de leerlos.
 */
export async function readJsonObject(
  request: Request,
  maxBytes = MAX_JSON_BODY_BYTES,
): Promise<JsonBodyResult> {
  const contentType = request.headers.get('content-type');
  if (contentType) {
    const mime = contentType.split(';')[0].trim().toLowerCase();
    if (mime !== 'application/json') {
      return { ok: false, status: 415, error: 'unsupported_media_type' };
    }
  } else if (request.headers.get('content-length') !== '0') {
    // Las peticiones de navegador siempre envían Content-Type al mandar JSON.
    return { ok: false, status: 415, error: 'unsupported_media_type' };
  }

  const declaredLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    return { ok: false, status: 413, error: 'payload_too_large' };
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, status: 400, error: 'invalid_request' };
  }
  if (new TextEncoder().encode(text).length > maxBytes) {
    return { ok: false, status: 413, error: 'payload_too_large' };
  }
  if (!text) {
    return { ok: false, status: 400, error: 'invalid_request' };
  }
  try {
    const data = JSON.parse(text) as unknown;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, status: 400, error: 'invalid_request' };
    }
    return { ok: true, data: data as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: 'invalid_request' };
  }
}

/**
 * Comprueba que una petición con cabecera `Origin` o `Sec-Fetch-Site` procede
 * del propio sitio. Las peticiones sin esas cabeceras (servidor a servidor,
 * curl, pruebas) se permiten y quedan sujetas al límite de peticiones.
 */
export function isSameOriginRequest(request: Request): boolean {
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'same-site' && fetchSite !== 'none') {
    return false;
  }

  const origin = request.headers.get('origin');
  if (!origin) return true;

  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }

  const host = (request.headers.get('host') ?? new URL(request.url).host).toLowerCase();
  return originHost === host;
}

/** Respuesta JSON de error sin caché. */
export function jsonError(
  status: number,
  error: string,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...NO_STORE_HEADERS,
      ...extraHeaders,
    },
  });
}
