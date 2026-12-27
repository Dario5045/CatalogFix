/**
 * Exportación del catálogo corregido a los formatos de importación de
 * Shopify, WooCommerce o a un formato genérico normalizado.
 */

import Papa from 'papaparse';
import {
  formatMoney,
  inspectImageUrl,
  isValidBarcode,
  normalizeBarcode,
  normalizeSku,
  parseInventory,
  parseMoney,
  parseStatus,
  parseWeight,
  slugify,
} from './normalize';
import type { CanonicalStatus } from './normalize';
import type { CatalogTable, FieldKey, Platform } from './types';

export interface ExportProduct {
  sku: string;
  title: string;
  price: number | null;
  compareAt: number | null;
  inventory: number | null;
  category: string;
  description: string;
  imageUrl: string;
  status: CanonicalStatus;
  /** Cadena de estado original, por si no se pudo normalizar. */
  rawStatus: string;
  barcode: string;
  weight: number | null;
}

/** Convierte las filas de la tabla en productos con valores ya normalizados. */
export function extractProducts(table: CatalogTable): ExportProduct[] {
  const { mapping, rows } = table;
  const raw = (row: string[], field: FieldKey): string => {
    const col = mapping[field];
    return col === undefined ? '' : (row[col] ?? '').trim();
  };

  return rows.map((row) => {
    const rawSku = raw(row, 'sku');
    const sku = normalizeSku(rawSku) || rawSku;

    const priceMoney = parseMoney(raw(row, 'price'));
    const price = priceMoney.ok && priceMoney.value !== null && priceMoney.value >= 0 ? priceMoney.value : null;

    const compareMoney = parseMoney(raw(row, 'compareAtPrice'));
    const compareAt =
      compareMoney.ok &&
      compareMoney.value !== null &&
      compareMoney.value >= 0 &&
      (price === null || compareMoney.value > price)
        ? compareMoney.value
        : null;

    const inventoryParsed = parseInventory(raw(row, 'inventory'));
    const inventory =
      inventoryParsed.status === 'ok' && inventoryParsed.value >= 0 ? inventoryParsed.value : null;

    const rawStatus = raw(row, 'status');
    const status: CanonicalStatus = parseStatus(rawStatus).canonical ?? 'active';

    const barcodeDigits = normalizeBarcode(raw(row, 'barcode'));
    const barcode = isValidBarcode(barcodeDigits) ? barcodeDigits : '';

    const weightParsed = parseWeight(raw(row, 'weight'));
    const weight = weightParsed.ok && weightParsed.value !== null ? weightParsed.value : null;

    const urlInspection = inspectImageUrl(raw(row, 'imageUrl'));
    const imageUrl = urlInspection.valid
      ? raw(row, 'imageUrl')
      : urlInspection.suggested ?? '';

    return {
      sku,
      title: raw(row, 'title'),
      price,
      compareAt,
      inventory,
      category: raw(row, 'category'),
      description: raw(row, 'description'),
      imageUrl,
      status,
      rawStatus,
      barcode,
      weight,
    };
  });
}

export interface ExportTable {
  headers: string[];
  rows: string[][];
}

function money(value: number | null): string {
  return value === null ? '' : formatMoney(value);
}

function buildHandles(products: ExportProduct[]): string[] {
  const used = new Set<string>();
  return products.map((product, index) => {
    const base = [slugify(product.title), slugify(product.sku)].filter(Boolean).join('-') || `producto-${index + 1}`;
    let handle = base;
    let suffix = 2;
    while (used.has(handle)) {
      handle = `${base}-${suffix}`;
      suffix += 1;
    }
    used.add(handle);
    return handle;
  });
}

function buildShopify(products: ExportProduct[]): ExportTable {
  const headers = [
    'Handle',
    'Title',
    'Body (HTML)',
    'Type',
    'Published',
    'Variant SKU',
    'Variant Grams: Weight',
    'Variant Inventory Qty',
    'Variant Price',
    'Variant Compare At Price',
    'Variant Barcode',
    'Image Src',
  ];
  const handles = buildHandles(products);
  const rows = products.map((product, index) => [
    handles[index],
    product.title,
    product.description,
    product.category,
    product.status === 'active' ? 'TRUE' : 'FALSE',
    product.sku,
    product.weight === null ? '' : String(Math.round(product.weight * 1000)),
    product.inventory === null ? '' : String(product.inventory),
    money(product.price),
    money(product.compareAt),
    product.barcode,
    product.imageUrl,
  ]);
  return { headers, rows };
}

function buildWooCommerce(products: ExportProduct[]): ExportTable {
  const headers = [
    'Type',
    'SKU',
    'Name',
    'Published',
    'Is featured?',
    'Visibility in catalog',
    'Description',
    'In stock?',
    'Stock',
    'Regular price',
    'Sale price',
    'Categories',
    'Images',
    'Weight (kg)',
  ];
  const rows = products.map((product) => {
    // En WooCommerce el precio rebajado es "Sale price" y el precio tachado
    // es "Regular price"; si no hay precio anterior, solo se informa el regular.
    const hasSale = product.compareAt !== null && product.price !== null;
    const regularPrice = hasSale ? product.compareAt : product.price;
    const salePrice = hasSale ? product.price : null;
    const published = product.status === 'active' ? '1' : product.status === 'draft' ? '-1' : '0';
    const inStock = product.inventory !== null && product.inventory > 0 ? '1' : '0';
    return [
      'simple',
      product.sku,
      product.title,
      published,
      '0',
      'visible',
      product.description,
      inStock,
      product.inventory === null ? '' : String(product.inventory),
      money(regularPrice),
      money(salePrice),
      product.category,
      product.imageUrl,
      product.weight === null ? '' : String(product.weight),
    ];
  });
  return { headers, rows };
}

function buildGeneric(products: ExportProduct[]): ExportTable {
  const headers = [
    'SKU',
    'Title',
    'Price',
    'Compare At Price',
    'Inventory',
    'Category',
    'Description',
    'Image URL',
    'Status',
    'Barcode',
    'Weight (kg)',
  ];
  const rows = products.map((product) => [
    product.sku,
    product.title,
    money(product.price),
    money(product.compareAt),
    product.inventory === null ? '' : String(product.inventory),
    product.category,
    product.description,
    product.imageUrl,
    product.status,
    product.barcode,
    product.weight === null ? '' : String(product.weight),
  ]);
  return { headers, rows };
}

/** Construye la tabla de exportación (cabecera incluida en `headers`) para una plataforma. */
export function buildExportTable(table: CatalogTable, platform: Platform): ExportTable {
  const products = extractProducts(table);
  if (platform === 'shopify') return buildShopify(products);
  if (platform === 'woocommerce') return buildWooCommerce(products);
  return buildGeneric(products);
}

/** Serializa una tabla de exportación a CSV compatible con Excel (BOM UTF-8, CRLF). */
export function toCsv(exportTable: ExportTable): string {
  const body = Papa.unparse(
    { fields: exportTable.headers, data: exportTable.rows },
    { newline: '\r\n', quotes: false, escapeFormulae: false },
  );
  return `\uFEFF${body}\r\n`;
}

/** Matriz (cabecera + filas) lista para write-excel-file. */
export function toMatrix(exportTable: ExportTable): string[][] {
  return [exportTable.headers, ...exportTable.rows];
}

export function exportFileName(platform: Platform, extension: string, date = new Date()): string {
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  return `catalogfix-${platform}-${stamp}.${extension}`;
}

/** Desencadena la descarga de un Blob en el navegador. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Desencadena la descarga de un CSV en el navegador. */
export function downloadCsv(csv: string, fileName: string): void {
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), fileName);
}
