/**
 * Pruebas del motor de análisis (sin navegador).
 * Ejecutar con: npm run test:engine
 */

import assert from 'node:assert/strict';
import Papa from 'papaparse';
import { analyzeTable } from '../src/lib/analysis/validate';
import { applyAllFixes, applyFixes } from '../src/lib/analysis/fixes';
import { buildExportTable, extractProducts, toCsv, toMatrix } from '../src/lib/analysis/export';
import { detectColumns, missingRequiredFields } from '../src/lib/analysis/schema';
import {
  formatMoney,
  inspectImageUrl,
  normalizeHeader,
  normalizeSku,
  parseInventory,
  parseMoney,
  parseStatus,
  parseWeight,
} from '../src/lib/analysis/normalize';
import { parseCsvText, tableFromMatrix } from '../src/lib/analysis/parse';
import { buildSampleCsv, buildSampleTable } from '../src/lib/analysis/sample';
import { CatalogParseError } from '../src/lib/analysis/types';
import type { CatalogTable, IssueCode } from '../src/lib/analysis/types';

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    console.error(`  ✗ ${name}`);
    throw error;
  }
}

function makeTable(headers: string[], rows: string[][]): CatalogTable {
  return { headers, rows, mapping: detectColumns(headers) };
}

function codes(table: CatalogTable): IssueCode[] {
  return analyzeTable(table).issues.map((issue) => issue.code);
}

console.log('\nNormalización y parseo');

test('parseMoney entiende formatos habituales', () => {
  assert.equal(parseMoney('19,99').canonical, '19.99');
  assert.equal(parseMoney('$ 1.299,00').canonical, '1299.00');
  assert.equal(parseMoney('1,299.50').canonical, '1299.50');
  assert.equal(parseMoney('29,90 €').canonical, '29.90');
  assert.equal(parseMoney('39.999').value, 39.999);
  assert.equal(parseMoney('39.999').canonical, '40.00');
  assert.equal(parseMoney('1,299').canonical, '1299.00');
  assert.equal(parseMoney('19.9').canonical, '19.90');
  assert.equal(parseMoney('-8.00').value, -8);
  assert.equal(parseMoney('abc').ok, false);
  assert.equal(parseMoney('').ok, false);
  assert.equal(parseMoney('0,500').value, 0.5);
  assert.equal(parseMoney('1.234.567').value, 1234567);
  assert.equal(formatMoney(39.999), '40.00');
});

test('parseInventory solo acepta enteros', () => {
  assert.deepEqual(parseInventory('12'), { status: 'ok', value: 12, canonical: '12' });
  assert.deepEqual(parseInventory('12.0'), { status: 'ok', value: 12, canonical: '12' });
  assert.equal(parseInventory('15.5').status, 'invalid');
  assert.equal(parseInventory('abc').status, 'invalid');
});

test('parseStatus reconoce sinónimos ES/EN', () => {
  assert.deepEqual(parseStatus('activo'), { canonical: 'active', isCanonical: false });
  assert.deepEqual(parseStatus('active'), { canonical: 'active', isCanonical: true });
  assert.deepEqual(parseStatus('Publicado'), { canonical: 'active', isCanonical: false });
  assert.deepEqual(parseStatus('borrador'), { canonical: 'draft', isCanonical: false });
  assert.equal(parseStatus('descatalogado').canonical, null);
});

test('normalizeSku y normalizeHeader', () => {
  assert.equal(normalizeSku(' calcetines-001 '), 'CALCETINES-001');
  assert.equal(normalizeSku('cam 001'), 'CAM-001');
  assert.equal(normalizeSku('   '), '');
  assert.equal(normalizeHeader('Precio Venta (€)'), 'precio_venta');
  assert.equal(normalizeHeader('Código de Barras'), 'codigo_de_barras');
});

test('URLs y pesos', () => {
  assert.equal(inspectImageUrl('https://cdn.ejemplo.com/a.jpg').valid, true);
  assert.equal(inspectImageUrl('cdn.ejemplo.com/a.jpg').suggested, 'https://cdn.ejemplo.com/a.jpg');
  assert.equal(inspectImageUrl('https://').valid, false);
  assert.equal(parseWeight('0.80').canonical, '0.8');
  assert.equal(parseWeight('abc').ok, false);
  assert.equal(parseWeight('-1').ok, false);
});

console.log('\nDetección de columnas');

test('detecta cabeceras en español con acentos, mayúsculas y espacios', () => {
  const mapping = detectColumns([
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
  ]);
  assert.equal(mapping.sku, 0);
  assert.equal(mapping.title, 1);
  assert.equal(mapping.price, 2);
  assert.equal(mapping.compareAtPrice, 3);
  assert.equal(mapping.inventory, 4);
  assert.equal(mapping.category, 5);
  assert.equal(mapping.status, 6);
  assert.equal(mapping.barcode, 7);
  assert.equal(mapping.imageUrl, 8);
  assert.equal(mapping.weight, 9);
});

test('detecta plantillas de Shopify y WooCommerce', () => {
  const shopify = detectColumns(['Handle', 'Title', 'Body (HTML)', 'Type', 'Published', 'Variant SKU', 'Variant Price', 'Variant Compare At Price', 'Variant Inventory Qty', 'Variant Barcode', 'Image Src']);
  assert.equal(shopify.title, 1);
  assert.equal(shopify.description, 2);
  // "Type" es ambiguo (tipo de producto en Shopify, simple/variable en
  // WooCommerce), así que no se asigna automáticamente a Categoría.
  assert.equal(shopify.category, undefined);
  assert.equal(shopify.status, 4);
  assert.equal(shopify.sku, 5);
  assert.equal(shopify.price, 6);
  assert.equal(shopify.compareAtPrice, 7);
  assert.equal(shopify.inventory, 8);
  assert.equal(shopify.barcode, 9);
  assert.equal(shopify.imageUrl, 10);

  const woo = detectColumns(['Type', 'SKU', 'Name', 'Published', 'Description', 'Stock', 'Regular price', 'Sale price', 'Categories', 'Images']);
  assert.equal(woo.category, undefined, 'WooCommerce "Type" (simple/variable) no debe confundirse con categoría');
  assert.equal(woo.sku, 1);
  assert.equal(woo.title, 2);
  assert.equal(woo.status, 3);
  assert.equal(woo.inventory, 5);
  assert.equal(woo.price, 6);
  assert.equal(woo.imageUrl, 9);
});

test('coincidencia parcial y campos obligatorios ausentes', () => {
  const mapping = detectColumns(['Código Producto Interno', 'Descripción del producto', 'Precio venta (EUR)']);
  assert.equal(mapping.sku, 0);
  assert.equal(mapping.title, undefined);
  assert.equal(mapping.price, 2);
  assert.deepEqual(missingRequiredFields(mapping), ['title']);
});

console.log('\nValidación: casos básicos');

test('catálogo limpio sin problemas', () => {
  const table = makeTable(
    ['SKU', 'Nombre', 'Precio', 'Stock', 'Estado'],
    [
      ['ABC-001', 'Producto uno', '19.99', '10', 'active'],
      ['ABC-002', 'Producto dos', '5.00', '0', 'draft'],
    ],
  );
  const result = analyzeTable(table);
  assert.equal(result.issues.length, 0);
  assert.equal(result.cleanRows, 2);
});

test('faltan columnas obligatorias', () => {
  const table = makeTable(['Nombre', 'Precio'], [['Producto', '10.00']]);
  const result = analyzeTable(table);
  const missing = result.issues.filter((issue) => issue.code === 'missing_required_column');
  assert.equal(missing.length, 1);
  assert.equal(missing[0].field, 'sku');
  assert.equal(missing[0].fixable, false);
});

test('cabeceras mal normalizadas y duplicadas', () => {
  const table = makeTable(
    ['SKU', 'Nombre', 'Precio', 'Precio', 'Código de Barras'],
    [['A-1', 'Uno', '10.00', '9.00', '8412345678905']],
  );
  const result = analyzeTable(table);
  // Solo "Código de Barras" (espacios y acento) es poco compatible; "SKU",
  // "Nombre" y "Precio" son nombres simples y válidos.
  const bad = result.issues.filter((issue) => issue.code === 'bad_column_name');
  assert.equal(bad.length, 1);
  assert.equal(bad[0].column, 4);
  assert.equal(bad[0].fixValue, 'codigo_de_barras');
  const dup = result.issues.find((issue) => issue.code === 'duplicate_column');
  assert.equal(dup?.column, 3);
  assert.equal(dup?.fixValue, 'precio_2');
  const fixed = applyAllFixes(table, result, { includeAdvanced: true });
  assert.deepEqual(fixed.table.headers, ['SKU', 'Nombre', 'Precio', 'precio_2', 'codigo_de_barras']);
  assert.equal(fixed.applied, 2);
});

test('fila vacía, SKU y título vacíos', () => {
  const table = makeTable(
    ['SKU', 'Nombre', 'Precio'],
    [
      ['', '', ''],
      ['   ', '   ', '15.00'],
      ['OK-1', 'Producto', '10.00'],
    ],
  );
  const result = analyzeTable(table);
  const list = codes(table);
  assert.ok(list.includes('empty_row'));
  assert.ok(list.includes('empty_sku'));
  assert.ok(list.includes('empty_title'));
  const fixable = applyAllFixes(table, result, { includeAdvanced: false });
  assert.equal(fixable.table.rows.length, 2);
  assert.equal(fixable.table.rows[0][2], '15.00');
});

console.log('\nValidación: SKU');

test('SKU mal formado es corregible; duplicado requiere Pro', () => {
  const table = makeTable(
    ['SKU', 'Nombre', 'Precio'],
    [
      [' cam 001 ', 'Producto A', '10.00'],
      ['CAM-001', 'Producto B', '12.00'],
      ['CAM-002', 'Producto C', '8.00'],
    ],
  );
  const result = analyzeTable(table);
  assert.ok(result.issues.some((issue) => issue.code === 'bad_sku' && issue.row === 0 && issue.fixValue === 'CAM-001'));
  const dup = result.issues.find((issue) => issue.code === 'duplicate_sku');
  assert.equal(dup?.row, 1);
  assert.equal(dup?.advanced, true);
  assert.equal(dup?.params?.firstRow, 2);

  // Sin Pro solo se corrige el formato del SKU.
  const basic = applyAllFixes(table, result, { includeAdvanced: false });
  assert.equal(basic.table.rows.length, 3);
  assert.equal(basic.table.rows[0][0], 'CAM-001');
  assert.equal(analyzeTable(basic.table).issues.filter((i) => i.code === 'duplicate_sku').length, 1);

  // Con Pro se elimina la fila duplicada.
  const pro = applyAllFixes(table, result, { includeAdvanced: true });
  assert.equal(pro.table.rows.length, 2);
  assert.deepEqual(pro.table.rows.map((row) => row[0]), ['CAM-001', 'CAM-002']);
  assert.equal(analyzeTable(pro.table).issues.length, 0);
});

test('fila duplicada exacta se detecta y se elimina', () => {
  const table = makeTable(
    ['SKU', 'Nombre', 'Precio'],
    [
      ['A-1', 'Producto', '10.00'],
      ['B-1', 'Otro', '5.00'],
      ['A-1', 'Producto', '10.00'],
    ],
  );
  const result = analyzeTable(table);
  const dupRow = result.issues.find((issue) => issue.code === 'duplicate_row');
  assert.equal(dupRow?.row, 2);
  assert.equal(dupRow?.params?.firstRow, 2);
  assert.equal(result.issues.some((issue) => issue.code === 'duplicate_sku'), false);
  const fixed = applyAllFixes(table, result, { includeAdvanced: true });
  assert.equal(fixed.table.rows.length, 2);
});

console.log('\nValidación: precios');

test('precios con formatos incorrectos, negativos, cero y precisión', () => {
  const table = makeTable(
    ['SKU', 'Nombre', 'Precio'],
    [
      ['P-1', 'Coma decimal', '19,99'],
      ['P-2', 'Moneda', '29,90 €'],
      ['P-3', 'Precisión', '39.999'],
      ['P-4', 'Negativo', '-8.00'],
      ['P-5', 'Cero', '0'],
      ['P-6', 'Vacío', ''],
      ['P-7', 'Texto', 'gratis'],
      ['P-8', 'Correcto', '22.90'],
    ],
  );
  const result = analyzeTable(table);
  const byRow = (row: number) => result.issues.filter((issue) => issue.row === row);
  assert.equal(byRow(0)[0].code, 'invalid_price');
  assert.equal(byRow(0)[0].fixable, true);
  assert.equal(byRow(0)[0].fixValue, '19.99');
  assert.equal(byRow(1)[0].code, 'invalid_price');
  assert.equal(byRow(1)[0].fixValue, '29.90');
  assert.equal(byRow(2)[0].code, 'price_precision');
  assert.equal(byRow(2)[0].fixValue, '40.00');
  assert.ok(byRow(3).some((issue) => issue.code === 'negative_price' && !issue.fixable));
  assert.ok(byRow(4).some((issue) => issue.code === 'zero_price' && !issue.fixable));
  assert.ok(byRow(5).some((issue) => issue.code === 'missing_price' && !issue.fixable));
  assert.ok(byRow(6).some((issue) => issue.code === 'invalid_price' && !issue.fixable));
  assert.equal(byRow(7).length, 0);

  const fixed = applyAllFixes(table, result, { includeAdvanced: true });
  const remaining = analyzeTable(fixed.table);
  // Quedan los no corregibles: negativo, cero, vacío y texto.
  assert.deepEqual(
    remaining.issues.map((issue) => `${issue.row}:${issue.code}`).sort(),
    ['3:negative_price', '4:zero_price', '5:missing_price', '6:invalid_price'],
  );
  assert.equal(fixed.table.rows[0][2], '19.99');
  assert.equal(fixed.table.rows[2][2], '40.00');
});

test('precio anterior incoherente o inválido se limpia con Pro', () => {
  const table = makeTable(
    ['SKU', 'Nombre', 'Precio', 'Precio_anterior'],
    [
      ['C-1', 'Menor', '34.50', '29.99'],
      ['C-2', 'Igual', '45.00', '45.00'],
      ['C-3', 'Texto', '10.00', 'n/a'],
      ['C-4', 'Correcto', '19.99', '24.99'],
    ],
  );
  const result = analyzeTable(table);
  assert.ok(result.issues.some((i) => i.code === 'compare_at_not_greater' && i.row === 0 && i.advanced));
  assert.ok(result.issues.some((i) => i.code === 'compare_at_not_greater' && i.row === 1));
  assert.ok(result.issues.some((i) => i.code === 'compare_at_invalid' && i.row === 2));
  assert.equal(result.issues.some((i) => i.row === 3), false);

  // Básico: no toca las avanzadas.
  const basic = applyAllFixes(table, result, { includeAdvanced: false });
  assert.equal(basic.applied, 0);
  // Pro: limpia los precios anteriores problemáticos.
  const pro = applyAllFixes(table, result, { includeAdvanced: true });
  assert.equal(pro.table.rows[0][3], '');
  assert.equal(pro.table.rows[1][3], '');
  assert.equal(pro.table.rows[2][3], '');
  assert.equal(pro.table.rows[3][3], '24.99');
  assert.equal(analyzeTable(pro.table).issues.length, 0);
});

console.log('\nValidación: inventario, estado, código de barras, URL y peso');

test('inventario vacío (Pro), decimal corregible y negativo/no numérico', () => {
  const table = makeTable(
    ['SKU', 'Nombre', 'Precio', 'Stock'],
    [
      ['I-1', 'Vacío', '10.00', ''],
      ['I-2', 'Decimal exacto', '10.00', '12.0'],
      ['I-3', 'Fracción', '10.00', '15.5'],
      ['I-4', 'Negativo', '10.00', '-3'],
      ['I-5', 'Texto', '10.00', 'mucho'],
    ],
  );
  const result = analyzeTable(table);
  const at = (row: number) => result.issues.filter((issue) => issue.row === row);
  assert.equal(at(0)[0].code, 'missing_inventory');
  assert.equal(at(0)[0].advanced, true);
  assert.equal(at(0)[0].fixValue, '0');
  assert.equal(at(1)[0].code, 'invalid_inventory');
  assert.equal(at(1)[0].severity, 'warning');
  assert.equal(at(1)[0].fixValue, '12');
  assert.equal(at(2)[0].severity, 'error');
  assert.equal(at(2)[0].fixable, false);
  assert.equal(at(3)[0].code, 'negative_inventory');
  assert.equal(at(4)[0].code, 'invalid_inventory');

  const basic = applyAllFixes(table, result, { includeAdvanced: false });
  assert.equal(basic.table.rows[0][3], '');
  assert.equal(basic.table.rows[1][3], '12');
  const pro = applyAllFixes(table, result, { includeAdvanced: true });
  assert.equal(pro.table.rows[0][3], '0');
});

test('estado, código de barras, URL y peso', () => {
  const table = makeTable(
    ['SKU', 'Nombre', 'Precio', 'Estado', 'Código de Barras', 'URL Imagen', 'Peso (kg)'],
    [
      ['X-1', 'Uno', '10.00', 'activo', '8412345678905', 'https://cdn.ejemplo.com/1.jpg', '0.25'],
      ['X-2', 'Dos', '10.00', 'descatalogado', '8412 3456 7891', 'cdn.ejemplo.com/2.jpg', '0.80'],
      ['X-3', 'Tres', '10.00', 'draft', '123', 'no es una url', 'pesado'],
    ],
  );
  const result = analyzeTable(table);
  const at = (row: number) => result.issues.filter((issue) => issue.row === row);
  // "activo" es un sinónimo conocido: se marca para normalizarlo a "active".
  assert.deepEqual(
    at(0).map((i) => [i.code, i.fixable, i.fixValue]),
    [['invalid_status', true, 'active']],
  );
  const row1 = at(1);
  assert.equal(row1.find((i) => i.code === 'invalid_status')?.fixable, false, '"descatalogado" requiere criterio humano');
  assert.equal(row1.find((i) => i.code === 'invalid_barcode')?.fixValue, '841234567891');
  assert.equal(row1.find((i) => i.code === 'invalid_url')?.fixValue, 'https://cdn.ejemplo.com/2.jpg');
  assert.equal(row1.find((i) => i.code === 'invalid_weight')?.fixValue, '0.8');
  const row2 = at(2);
  assert.equal(row2.some((i) => i.code === 'invalid_status'), false, '"draft" ya es canónico');
  assert.equal(row2.find((i) => i.code === 'invalid_barcode')?.fixable, false);
  assert.equal(row2.find((i) => i.code === 'invalid_url')?.fixable, false);
  assert.equal(row2.find((i) => i.code === 'invalid_weight')?.fixable, false);

  const basic = applyAllFixes(table, result, { includeAdvanced: false });
  assert.deepEqual(basic.table.rows[0], [
    'X-1',
    'Uno',
    '10.00',
    'active',
    '8412345678905',
    'https://cdn.ejemplo.com/1.jpg',
    '0.25',
  ]);
  assert.deepEqual(basic.table.rows[1], [
    'X-2',
    'Dos',
    '10.00',
    'descatalogado',
    '841234567891',
    'https://cdn.ejemplo.com/2.jpg',
    '0.8',
  ]);
  assert.equal(analyzeTable(basic.table).issues.every((issue) => issue.row !== undefined && issue.row >= 1), true);
  assert.deepEqual(
    analyzeTable(basic.table).issues.filter((issue) => issue.row === 1).map((issue) => issue.code),
    ['invalid_status'],
  );
  assert.equal(analyzeTable(basic.table).issues.filter((issue) => issue.row === 2).length, 3);
});

console.log('\nCatálogo de ejemplo (flujo completo)');

test('el ejemplo se analiza y se corrige por completo con Pro', () => {
  const table = buildSampleTable();
  assert.equal(table.rows.length, 14);
  const analysis = analyzeTable(table);
  assert.ok(analysis.errors > 0);
  assert.ok(analysis.warnings > 0);
  assert.ok(analysis.advancedFixable > 0);

  // Básico: los errores no corregibles manualmente siguen ahí (fila 12: estado
  // descatalogado, precio negativo...), pero se resuelven los corregibles.
  const basic = applyAllFixes(table, analysis, { includeAdvanced: false });
  assert.ok(basic.applied > 0);
  const afterBasic = analyzeTable(basic.table);
  assert.ok(afterBasic.errors < analysis.errors);

  // Pro: se corrigen todas las correcciones automáticas (incluidas las avanzadas).
  const pro = applyAllFixes(table, analysis, { includeAdvanced: true });
  const afterPro = analyzeTable(pro.table);
  assert.equal(pro.table.rows.length, 12, 'se eliminan 2 filas duplicadas');
  // Solo quedan problemas que requieren criterio humano (edición manual).
  assert.deepEqual(
    afterPro.issues.map((issue) => `${issue.row}:${issue.code}`).sort(),
    [
      '5:empty_sku',
      '5:empty_title',
      '6:invalid_inventory',
      '7:negative_price',
      '8:invalid_status',
      '8:zero_price',
    ].sort(),
  );
  assert.equal(afterPro.errors, 4);
  assert.equal(afterPro.warnings, 2);
  assert.equal(afterPro.issues.every((issue) => !issue.fixable), true);
  console.log(`    Ejemplo: ${analysis.errors} errores, ${analysis.warnings} advertencias → básicas: ${afterBasic.errors} errores; tras Pro quedan ${afterPro.errors} errores y ${afterPro.warnings} advertencias manuales`);

  // Edición manual (lo que hace la tabla en la interfaz): se resuelven los 6 restantes.
  const editedRows = pro.table.rows.map((row) => row.slice());
  const col = (field: 'sku' | 'title' | 'price' | 'inventory' | 'status') =>
    pro.table.mapping[field] as number;
  editedRows[5][col('sku')] = 'ACC-003';
  editedRows[5][col('title')] = 'Pañuelo de seda';
  editedRows[6][col('inventory')] = '15';
  editedRows[7][col('price')] = '8.00';
  editedRows[8][col('price')] = '9.90';
  editedRows[8][col('status')] = 'archived';
  const final = analyzeTable({ ...pro.table, rows: editedRows });
  assert.equal(final.issues.length, 0, `quedan: ${final.issues.map((i) => `${i.row}:${i.code}`).join(', ')}`);
});

test('corrección individual con applyFixes', () => {
  const table = makeTable(['SKU', 'Nombre', 'Precio'], [['A-1', 'Uno', '19,99']]);
  const analysis = analyzeTable(table);
  const issue = analysis.issues[0];
  const outcome = applyFixes(table, [issue], { includeAdvanced: false });
  assert.equal(outcome.applied, 1);
  assert.equal(outcome.table.rows[0][2], '19.99');
  assert.equal(analyzeTable(outcome.table).issues.length, 0);
  // La tabla original no se muta.
  assert.equal(table.rows[0][2], '19,99');
});

console.log('\nExportación');

test('exportación a Shopify, WooCommerce y genérico', () => {
  const table = makeTable(
    ['SKU', 'Nombre', 'Precio', 'Precio Anterior', 'Stock', 'Categoría', 'Estado', 'Código de Barras', 'URL Imagen', 'Peso (kg)'],
    [
      ['cam 001', 'Camiseta básica', '19,99', '24,99', '120', 'Ropa', 'activo', '8412345678905', 'https://cdn.ejemplo.com/a.jpg', '0.25'],
      ['PANT-002', 'Pantalón jogger', '34.50', 'abc', '15.5', 'Pantalones', 'borrador', '', 'https://cdn.ejemplo.com/b.jpg', '0.6'],
    ],
  );
  const products = extractProducts(table);
  assert.equal(products[0].sku, 'CAM-001');
  assert.equal(products[0].price, 19.99);
  assert.equal(products[0].compareAt, 24.99);
  assert.equal(products[0].status, 'active');
  assert.equal(products[1].compareAt, null, 'precio anterior inválido se descarta');
  assert.equal(products[1].inventory, null, 'inventario no entero se descarta');
  assert.equal(products[1].status, 'draft');

  const shopify = buildExportTable(table, 'shopify');
  assert.equal(shopify.rows.length, 2);
  const sh = Object.fromEntries(shopify.headers.map((h, i) => [h, shopify.rows[0][i]]));
  assert.equal(sh['Handle'], 'camiseta-basica-cam-001');
  assert.equal(sh['Title'], 'Camiseta básica');
  assert.equal(sh['Published'], 'TRUE');
  assert.equal(sh['Variant SKU'], 'CAM-001');
  assert.equal(sh['Variant Grams: Weight'], '250');
  assert.equal(sh['Variant Inventory Qty'], '120');
  assert.equal(sh['Variant Price'], '19.99');
  assert.equal(sh['Variant Compare At Price'], '24.99');
  assert.equal(sh['Variant Barcode'], '8412345678905');
  assert.equal(shopify.rows[1][shopify.headers.indexOf('Published')], 'FALSE');

  const woo = buildExportTable(table, 'woocommerce');
  const w1 = Object.fromEntries(woo.headers.map((h, i) => [h, woo.rows[1][i]]));
  assert.equal(w1['Type'], 'simple');
  assert.equal(w1['Published'], '-1');
  assert.equal(w1['In stock?'], '0');
  assert.equal(w1['Stock'], '');
  const w0 = Object.fromEntries(woo.headers.map((h, i) => [h, woo.rows[0][i]]));
  assert.equal(w0['Regular price'], '24.99');
  assert.equal(w0['Sale price'], '19.99');
  assert.equal(w0['In stock?'], '1');
  assert.equal(w0['Stock'], '120');

  // Sin precio anterior: Regular price = precio, sin Sale price.
  const simple = makeTable(['SKU', 'Nombre', 'Precio'], [['S-1', 'Simple', '10']]);
  const wooSimple = buildExportTable(simple, 'woocommerce');
  const ws = Object.fromEntries(wooSimple.headers.map((h, i) => [h, wooSimple.rows[0][i]]));
  assert.equal(ws['Regular price'], '10.00');
  assert.equal(ws['Sale price'], '');

  const generic = buildExportTable(table, 'generic');
  assert.deepEqual(generic.headers.slice(0, 5), ['SKU', 'Title', 'Price', 'Compare At Price', 'Inventory']);
  assert.equal(generic.rows[0][2], '19.99');
  assert.equal(generic.rows[0][4], '120');
  assert.equal(generic.rows[1][4], '');
});

test('CSV exportado es parseable y conserva los valores', () => {
  const table = buildSampleTable();
  const analysis = analyzeTable(table);
  const fixed = applyAllFixes(table, analysis, { includeAdvanced: true });
  const exportTable = buildExportTable(fixed.table, 'shopify');
  const csv = toCsv(exportTable);
  assert.ok(csv.startsWith('\uFEFF'));
  const parsed = Papa.parse<string[]>(csv.replace(/^\uFEFF/, '').trim(), { skipEmptyLines: true });
  assert.deepEqual(parsed.data[0], exportTable.headers);
  assert.equal(parsed.data.length, exportTable.rows.length + 1);
  assert.equal(parsed.data[1][0], exportTable.rows[0][0]);
  const matrix = toMatrix(exportTable);
  assert.equal(matrix.length, exportTable.rows.length + 1);
  assert.deepEqual(matrix[0], exportTable.headers);
});

console.log('\nLectura de archivos (CSV)');

test('parseCsvText detecta delimitadores , ; y tabulador', () => {
  const comma = parseCsvText('SKU,Nombre,Precio\nA-1,Uno,10.00\n');
  assert.deepEqual(comma.headers, ['SKU', 'Nombre', 'Precio']);
  assert.equal(comma.rows.length, 1);

  const semi = parseCsvText('\uFEFFSKU;Nombre;Precio\r\nA-1;Uno;10,00\r\n');
  assert.deepEqual(semi.headers, ['SKU', 'Nombre', 'Precio']);
  assert.deepEqual(semi.rows[0], ['A-1', 'Uno', '10,00']);

  const tab = parseCsvText('SKU\tNombre\tPrecio\nA-1\tUno\t10.00\n');
  assert.deepEqual(tab.headers, ['SKU', 'Nombre', 'Precio']);
  assert.deepEqual(tab.rows[0], ['A-1', 'Uno', '10.00']);
});

test('parseCsvText con comillas, comas internas y filas vacías', () => {
  const parsed = parseCsvText('SKU,Nombre,Precio\n"A-1","Camiseta, algodón",19.99\n\n"A-2","Otra ""especial""",5.00\n\n');
  assert.equal(parsed.rows.length, 3);
  assert.equal(parsed.rows[0][1], 'Camiseta, algodón');
  assert.equal(parsed.rows[2][1], 'Otra "especial"');
  const table: CatalogTable = { headers: parsed.headers, rows: parsed.rows, mapping: detectColumns(parsed.headers) };
  assert.deepEqual(codes(table), ['empty_row']);
});

test('errores de lectura', () => {
  assert.throws(() => parseCsvText(''), (error: unknown) => error instanceof CatalogParseError && error.code === 'empty_file');
  assert.throws(() => parseCsvText('SKU,Nombre,Precio\n'), (error: unknown) => error instanceof CatalogParseError && error.code === 'no_data');
  assert.throws(
    () => tableFromMatrix([['SKU', 'Nombre', 'Precio'], ['   ', '', '']], 'xlsx'),
    (error: unknown) => error instanceof CatalogParseError && error.code === 'no_data',
  );
});

test('tableFromMatrix normaliza números, fechas y columnas vacías', () => {
  const matrix = [
    ['', '', ''],
    ['SKU', 'Precio', 'Fecha', ''],
    ['A-1', 19.99, new Date('2026-01-15T00:00:00Z'), ''],
    ['A-2', 20, null, ''],
    ['', '', '', ''],
  ];
  const parsed = tableFromMatrix(matrix, 'xlsx');
  assert.deepEqual(parsed.headers, ['SKU', 'Precio', 'Fecha']);
  assert.deepEqual(parsed.rows, [
    ['A-1', '19.99', '2026-01-15'],
    ['A-2', '20', ''],
  ]);
});

test('buildSampleCsv es CSV válido y reutilizable', () => {
  const csv = buildSampleCsv();
  const parsed = parseCsvText(csv);
  assert.equal(parsed.headers.length, 10);
  assert.equal(parsed.rows.length, 14);
  assert.equal(parsed.rows[0][2], '19,99');
});

console.log(`\n${passed} pruebas superadas.\n`);
