/**
 * Parsea un archivo del usuario (CSV o XLSX) directamente en el navegador.
 * El archivo nunca se sube a ningún servidor.
 */

import readXlsxFile from 'read-excel-file/browser';
import { MAX_FILE_BYTES, parseCsvText, tableFromMatrix } from './parse';
import { CatalogParseError } from './types';
import type { ParsedCatalog } from './types';

export type SupportedFormat = 'csv' | 'xlsx';

export const ACCEPTED_EXTENSIONS = '.csv,.tsv,.txt,.xlsx';

export function detectFormat(fileName: string): SupportedFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) return 'csv';
  if (lower.endsWith('.xlsx')) return 'xlsx';
  return null;
}

/** Comprueba el archivo antes de leerlo (formato y tamaño). */
export function validateFile(file: { name: string; size: number }): SupportedFormat {
  const format = detectFormat(file.name);
  if (!format) throw new CatalogParseError('unsupported_format');
  if (file.size > MAX_FILE_BYTES) throw new CatalogParseError('file_too_large');
  return format;
}

export async function parseCatalogFile(file: File): Promise<ParsedCatalog> {
  const format = validateFile(file);

  if (format === 'csv') {
    const text = await file.text();
    return parseCsvText(text);
  }

  try {
    // read-excel-file v9 devuelve un arreglo de hojas; usamos la primera.
    const sheets = await readXlsxFile(file);
    const rows = (sheets[0]?.data ?? []) as unknown as unknown[][];
    return tableFromMatrix(rows, 'xlsx');
  } catch (error) {
    if (error instanceof CatalogParseError) throw error;
    throw new CatalogParseError('parse_failed');
  }
}
