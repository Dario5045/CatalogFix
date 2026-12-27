/**
 * Conversión de archivos (CSV / Excel) en matrices de cadenas y detección de
 * la fila de cabecera. Sin dependencias del navegador: se puede probar en Node.
 */

import Papa from 'papaparse';
import { CatalogParseError } from './types';
import type { ParsedCatalog } from './types';

/** Tamaño máximo de archivo admitido (10 MB). */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** Número máximo de columnas admitido. */
export const MAX_COLUMNS = 80;

export function cellToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '';
    return value.toISOString().slice(0, 10);
  }
  return String(value);
}

/**
 * Convierte una matriz genérica (CSV o Excel) en un catálogo:
 * - Descarta filas vacías al inicio y al final.
 * - La primera fila no vacía es la cabecera.
 * - Recorta columnas finales completamente vacías y rellena celdas ausentes.
 */
export function tableFromMatrix(matrix: unknown[][], format: ParsedCatalog['format']): ParsedCatalog {
  const cleaned: string[][] = matrix.map((row) => (Array.isArray(row) ? row.map(cellToString) : []));

  while (cleaned.length > 0 && cleaned[0].every((c) => c.trim() === '')) cleaned.shift();
  if (cleaned.length === 0) throw new CatalogParseError('empty_file');

  const columnCount = cleaned.reduce((max, row) => Math.max(max, row.length), 0);
  if (columnCount === 0) throw new CatalogParseError('empty_file');
  if (columnCount > MAX_COLUMNS) throw new CatalogParseError('parse_failed');

  // Algunas exportaciones de Excel añaden una columna vacía al principio si la
  // cabecera empieza por un separador; en ese caso se elimina esa columna.
  let offset = 0;
  while (offset < columnCount && cleaned[0][offset] !== undefined && cleaned[0][offset].trim() === '') offset += 1;
  if (offset >= columnCount) throw new CatalogParseError('empty_file');

  let headers: string[] = [];
  for (let c = offset; c < columnCount; c += 1) {
    headers.push((cleaned[0][c] ?? '').replace(/^\uFEFF/, '').trim());
  }

  let rows: string[][] = cleaned.slice(1).map((row) => {
    const out: string[] = [];
    for (let c = offset; c < columnCount; c += 1) out.push(row[c] ?? '');
    return out;
  });

  while (rows.length > 0 && rows[rows.length - 1].every((c) => c.trim() === '')) rows.pop();

  // Recorta columnas finales totalmente vacías (cabecera vacía y sin datos).
  let lastColumn = headers.length - 1;
  while (lastColumn >= 0 && headers[lastColumn] === '' && rows.every((row) => (row[lastColumn] ?? '').trim() === '')) {
    lastColumn -= 1;
  }
  if (lastColumn < 0) throw new CatalogParseError('empty_file');
  if (lastColumn < headers.length - 1) {
    headers = headers.slice(0, lastColumn + 1);
    rows = rows.map((row) => row.slice(0, lastColumn + 1));
  }

  if (rows.length === 0) throw new CatalogParseError('no_data');

  return { headers, rows, format };
}

/** Parsea el contenido de un CSV (detecta automáticamente , ; tabulador o |). */
export function parseCsvText(text: string): ParsedCatalog {
  const clean = text.replace(/^\uFEFF/, '');
  if (clean.trim() === '') throw new CatalogParseError('empty_file');

  const result = Papa.parse<string[]>(clean, {
    delimiter: '',
    skipEmptyLines: false,
  });

  if (!result.data || result.data.length === 0) {
    const fatal = result.errors?.some((e) => e.type === 'Quotes');
    throw new CatalogParseError(fatal ? 'parse_failed' : 'empty_file');
  }

  return tableFromMatrix(result.data as unknown as unknown[][], 'csv');
}
