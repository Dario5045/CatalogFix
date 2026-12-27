/**
 * Utilidades puras de normalización y parseo de valores de catálogo.
 * Se usan tanto en el análisis como en las correcciones y la exportación.
 */

import type { FieldKey } from './types';

/** Quita acentos y diacríticos. */
export function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Texto en minúsculas, sin acentos, con espacios colapsados. */
export function normalizeText(value: string): string {
  return stripDiacritics(value).toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Convierte un nombre de columna en una clave compatible:
 * "Precio Venta (€)" -> "precio_venta"
 */
export function normalizeHeader(header: string): string {
  return stripDiacritics(header)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
}

/** Clave para comparar cabeceras sin importar acentos, mayúsculas ni separadores. */
export function headerLookupKey(header: string): string {
  return stripDiacritics(header).toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/**
 * Normaliza un SKU: sin espacios sobrantes, en mayúsculas y solo con
 * letras, números, punto, guion y guion bajo.
 */
export function normalizeSku(raw: string): string {
  return stripDiacritics(raw)
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(value: number): string {
  return round2(value).toFixed(2);
}

export interface MoneyParseResult {
  ok: boolean;
  /** Valor numérico parseado (sin redondear). */
  value: number | null;
  /** Representación canónica con 2 decimales ("19.99"), si es válido. */
  canonical: string | null;
}

/**
 * Parsea importes escritos por humanos: "19,99", "$ 1.299,00", "1,299.50",
 * "€19.90", "19.999", "(5,00)"... Devuelve el valor y su forma canónica.
 */
export function parseMoney(raw: string): MoneyParseResult {
  const fail: MoneyParseResult = { ok: false, value: null, canonical: null };
  if (typeof raw !== 'string') return fail;
  let s = raw.trim();
  if (!s) return fail;

  const negative = s.startsWith('-') || /^\(.*\)$/.test(s);
  // Elimina símbolos de moneda, letras, espacios y cualquier carácter ajeno.
  s = s.replace(/[^\d.,-]/g, '');
  if (!/\d/.test(s)) return fail;
  s = s.replace(/-/g, '');
  if (!/\d/.test(s)) return fail;

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let normalized: string;

  if (lastDot >= 0 && lastComma >= 0) {
    if (lastComma > lastDot) {
      // 1.234,56 -> punto como millar, coma como decimal
      normalized = s.replace(/\./g, '').replace(/,/g, '.');
    } else {
      // 1,234.56 -> coma como millar, punto como decimal
      normalized = s.replace(/,/g, '');
    }
  } else if (lastComma >= 0) {
    const groups = s.split(',');
    if (groups.length > 2) {
      // 1,234,567 -> separadores de millar
      normalized = groups.join('');
    } else {
      const [intPart, decPart] = groups;
      // "1,299" se interpreta como millar; "19,99" u "0,500" como decimal.
      if (decPart.length === 3 && intPart.length >= 1 && intPart !== '0') {
        normalized = intPart + decPart;
      } else {
        normalized = intPart + '.' + decPart;
      }
    }
  } else if (lastDot >= 0) {
    const groups = s.split('.');
    if (groups.length > 2) {
      // 1.234.567 -> separadores de millar
      normalized = groups.join('');
    } else {
      normalized = s;
    }
  } else {
    normalized = s;
  }

  const value = Number(normalized);
  if (!Number.isFinite(value)) return fail;
  const signed = negative ? -value : value;
  if (!Number.isFinite(signed)) return fail;
  return { ok: true, value: signed, canonical: round2(signed).toFixed(2) };
}

export type InventoryParse =
  | { status: 'invalid' }
  | { status: 'ok'; value: number; canonical: string };

/** El inventario debe ser un entero no negativo. Acepta "12", "12.0", "1.000"... */
export function parseInventory(raw: string): InventoryParse {
  const money = parseMoney(raw);
  if (!money.ok || money.value === null) return { status: 'invalid' };
  if (!Number.isInteger(money.value)) return { status: 'invalid' };
  return { status: 'ok', value: money.value, canonical: String(money.value) };
}

export type CanonicalStatus = 'active' | 'draft' | 'archived';

/** Sinónimos aceptados para el campo Estado -> valor canónico. */
export const STATUS_SYNONYMS: Record<string, CanonicalStatus> = {
  // activo
  active: 'active',
  activo: 'active',
  activa: 'active',
  activos: 'active',
  published: 'active',
  publicado: 'active',
  publicada: 'active',
  publish: 'active',
  enabled: 'active',
  habilitado: 'active',
  visible: 'active',
  '1': 'active',
  true: 'active',
  yes: 'active',
  si: 'active',
  // borrador
  draft: 'draft',
  borrador: 'draft',
  deshabilitado: 'draft',
  disabled: 'draft',
  '0': 'draft',
  false: 'draft',
  no: 'draft',
  unpublished: 'draft',
  oculto: 'draft',
  hidden: 'draft',
  private: 'draft',
  privado: 'draft',
  // archivado
  archived: 'archived',
  archivado: 'archived',
  archivada: 'archived',
  trash: 'archived',
  papelera: 'archived',
};

export const CANONICAL_STATUSES: CanonicalStatus[] = ['active', 'draft', 'archived'];

export function parseStatus(raw: string): { canonical: CanonicalStatus | null; isCanonical: boolean } {
  const key = normalizeText(raw);
  const canonical = STATUS_SYNONYMS[key] ?? null;
  return { canonical, isCanonical: canonical !== null && key === canonical };
}

/** Elimina espacios, guiones y puntos de un código de barras. */
export function normalizeBarcode(raw: string): string {
  return raw.replace(/[\s\-.]/g, '');
}

export function isValidBarcode(digits: string): boolean {
  return /^\d{8,14}$/.test(digits);
}

/** Peso: número positivo en kg. Devuelve la forma canónica sin ceros sobrantes. */
export function parseWeight(raw: string): { ok: boolean; value: number | null; canonical: string | null } {
  const money = parseMoney(raw);
  if (!money.ok || money.value === null || money.value < 0) {
    return { ok: false, value: null, canonical: null };
  }
  const canonical = String(round2(money.value));
  return { ok: true, value: money.value, canonical };
}

/** Valida una URL de imagen. Si falta el protocolo, sugiere añadir https:// */
export function inspectImageUrl(raw: string): {
  valid: boolean;
  /** URL corregida si solo faltaba el protocolo. */
  suggested?: string;
} {
  const value = raw.trim();
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      if (url.hostname.includes('.') || url.hostname === 'localhost') return { valid: true };
    } catch {
      /* inválida */
    }
    return { valid: false };
  }
  if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s]*)?$/i.test(value) && !value.includes(' ')) {
    return { valid: false, suggested: `https://${value}` };
  }
  return { valid: false };
}

/** Convierte un título en slug para el Handle de Shopify. */
export function slugify(value: string): string {
  return stripDiacritics(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-');
}

export const FIELD_KEYS: FieldKey[] = [
  'sku',
  'title',
  'price',
  'compareAtPrice',
  'inventory',
  'category',
  'description',
  'imageUrl',
  'status',
  'barcode',
  'weight',
];

export const REQUIRED_FIELDS: FieldKey[] = ['sku', 'title', 'price'];
