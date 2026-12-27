/**
 * Catálogo de demostración con errores típicos para probar CatalogFix sin
 * necesidad de preparar un archivo. Se genera como CSV válido (con comillas
 * donde hace falta) para que el ejemplo sea idéntico a un archivo real.
 */

import Papa from 'papaparse';
import { parseCsvText } from './parse';
import { detectColumns } from './schema';
import type { CatalogTable } from './types';

const SAMPLE_HEADERS = [
  'SKU',
  'Nombre del Producto',
  'Precio',
  'Precio Anterior',
  'Stock',
  'Categoría',
  'Estado',
  'Código de Barras',
  'URL Imagen',
  'Peso (kg)',
];

const SAMPLE_ROWS: string[][] = [
  ['CAM-001', 'Camiseta básica algodón', '19,99', '24,99', '120', 'Ropa', 'activo', '8412345678905', 'https://cdn.ejemplo.com/cam-001.jpg', '0.25'],
  ['CAM-002', 'Camiseta estampada', '22.90', '25.90', '80', 'Ropa', 'active', '8412345678906', 'https://cdn.ejemplo.com/cam-002.jpg', '0.25'],
  ['CAM-001', 'Camiseta básica algodón', '19.99', '', '120', 'Ropa', 'active', '8412345678905', 'https://cdn.ejemplo.com/cam-001.jpg', '0.25'],
  ['PANT-001', 'Pantalón chino', '$ 39.999', '49.99', '45', 'Pantalones', 'published', '8412345678907', 'cdn.ejemplo.com/pant-001.jpg', '0.6'],
  ['PANT-002', 'Pantalón jogger', '34.50', '29.99', '60', 'Pantalones', 'activo', '8412345678908', 'https://cdn.ejemplo.com/pant-002.jpg', '0.55'],
  ['VEST-001', 'Vestido floral', '49.90', '59.90', '', 'Vestidos', 'draft', '8412345678909', 'https://cdn.ejemplo.com/vest-001.jpg', '0.3'],
  ['   ', '   ', '15.00', '', '10', 'Accesorios', 'active', '', '', ''],
  ['BUF-001', 'Bufanda de lana', '12.50', '', '15.5', 'Accesorios', 'active', '8412345678910', 'https://cdn.ejemplo.com/buf-001.jpg', '0.15'],
  ['GOR-001', 'Gorra clásica', '-8.00', '', '30', 'Accesorios', 'active', '8412345678911', 'https://cdn.ejemplo.com/gor-001.jpg', '0.1'],
  [' calcetines-001 ', 'Calcetines pack 3', '0', '', '200', 'Accesorios', 'descatalogado', '8412345678912', 'https://cdn.ejemplo.com/cal-001.jpg', '0.1'],
  ['CAM-002', 'Camiseta estampada', '22.90', '25.90', '80', 'Ropa', 'active', '8412345678906', 'https://cdn.ejemplo.com/cam-002.jpg', '0.25'],
  ['SUD-001', 'Sudadera con capucha', '45.00', '45.00', '25', 'Sudaderas', 'active', '8412 3456 7891', 'https://cdn.ejemplo.com/sud-001.jpg', '0.80'],
  ['ACC-001', 'Cinturón de cuero', '25.00', '30.00', '40', 'Accesorios', 'active', '8412345678913', 'https://cdn.ejemplo.com/acc-001.jpg', '0.2'],
  ['ACC-002', 'Cartera minimalista', '29,90 €', '39,90 €', '35', 'Accesorios', 'Publicado', '8412345678914', 'https://cdn.ejemplo.com/acc-002.jpg', '0.18'],
];

export const SAMPLE_FILE_NAME = 'catalogo-ejemplo.csv';

/** CSV de ejemplo (UTF-8, con comillas y sin BOM). */
export function buildSampleCsv(): string {
  return Papa.unparse({ fields: SAMPLE_HEADERS, data: SAMPLE_ROWS }, { newline: '\r\n' });
}

/** Tabla de ejemplo lista para analizar. */
export function buildSampleTable(): CatalogTable {
  const parsed = parseCsvText(buildSampleCsv());
  return {
    headers: parsed.headers,
    rows: parsed.rows,
    mapping: detectColumns(parsed.headers),
  };
}
