import { FIELD_KEYS, REQUIRED_FIELDS, headerLookupKey } from './normalize';
import type { FieldKey, Mapping } from './types';

export { FIELD_KEYS, REQUIRED_FIELDS };

/**
 * Sinónimos de cabeceras reconocidos por campo canónico (ES + EN + plantillas
 * habituales de Shopify y WooCommerce). La comparación ignora acentos,
 * mayúsculas, espacios y signos de puntuación.
 */
const FIELD_SYNONYMS: Record<FieldKey, string[]> = {
  compareAtPrice: [
    'compare at price',
    'compare at',
    'precio anterior',
    'precio comparativo',
    'precio tachado',
    'precio lista',
    'precio de lista',
    'precio original',
    'precio antes',
    'old price',
    'msrp',
    'precio alto',
    'precio de referencia',
    'precio referencia',
    'precio sin descuento',
    'variant compare at price',
  ],
  sku: [
    'sku',
    'variant sku',
    'sku variante',
    'variante sku',
    'sku code',
    'codigo sku',
    'codigo',
    'codigo producto',
    'codigo de producto',
    'codigo del producto',
    'cod producto',
    'codigo de articulo',
    'referencia',
    'referencia producto',
    'ref',
    'reference',
    'clave',
    'clave producto',
    'codigo interno',
    'product id',
    'item code',
    'modelo',
    'model',
    'code',
    'cod',
  ],
  title: [
    'title',
    'nombre',
    'nombre del producto',
    'nombre producto',
    'nombre comercial',
    'producto',
    'product',
    'product name',
    'name',
    'titulo',
    'titulo del producto',
    'titulo producto',
    'denominacion',
  ],
  price: [
    'price',
    'precio',
    'precio venta',
    'precio de venta',
    'precio unitario',
    'precio final',
    'precio regular',
    'regular price',
    'pvp',
    'valor',
    'valor unitario',
    'variant price',
    'precio variante',
    'precio publico',
    'precio al publico',
    'precio bruto',
    'unit price',
  ],
  inventory: [
    'inventory',
    'inventario',
    'stock',
    'stock quantity',
    'cantidad',
    'cantidad disponible',
    'cantidad en stock',
    'existencias',
    'unidades',
    'disponible',
    'disponibles',
    'inventory quantity',
    'inventario disponible',
    'stock disponible',
    'stock actual',
    'variant inventory qty',
    'qty',
    'quantity',
  ],
  category: [
    'category',
    'categoria',
    'categoria producto',
    'categoria del producto',
    'tipo de producto',
    'product type',
    'coleccion',
    'collection',
    'departamento',
    'familia',
    'linea',
    'rubro',
    'seccion',
  ],
  description: [
    'description',
    'descripcion',
    'descripcion larga',
    'descripcion del producto',
    'descripcion corta',
    'short description',
    'detalle',
    'detalles',
    'body',
    'body html',
    'descripcion html',
    'texto',
  ],
  imageUrl: [
    'image url',
    'image',
    'imagen',
    'imagen url',
    'url de imagen',
    'url imagen',
    'url de la imagen',
    'link imagen',
    'enlace imagen',
    'foto',
    'fotos',
    'imagen principal',
    'imagen destacada',
    'featured image',
    'image src',
    'images',
    'src',
  ],
  status: [
    'status',
    'estado',
    'estado del producto',
    'estado publicacion',
    'estado de publicacion',
    'published',
    'publicado',
    'publicada',
    'publicar',
    'publish',
    'activo',
    'active',
  ],
  barcode: [
    'barcode',
    'variant barcode',
    'barcode variante',
    'codigo de barras',
    'cod barras',
    'ean',
    'ean13',
    'upc',
    'gtin',
    'gtin13',
  ],
  weight: [
    'weight',
    'peso',
    'peso kg',
    'weight kg',
    'peso en kg',
    'peso unitario',
    'variant weight',
    'variant grams weight',
  ],
};

/** Claves normalizadas (solo alfanumérico) para comparar cabeceras. */
const SYNONYM_KEYS: Record<FieldKey, string[]> = Object.fromEntries(
  FIELD_KEYS.map((field) => [field, FIELD_SYNONYMS[field].map(headerLookupKey)]),
) as Record<FieldKey, string[]>;

/** Orden de prioridad en coincidencias difusas: lo más específico primero. */
const FUZZY_ORDER: FieldKey[] = [
  'compareAtPrice',
  'barcode',
  'imageUrl',
  'sku',
  'title',
  'inventory',
  'price',
  'category',
  'description',
  'status',
  'weight',
];

/**
 * Detecta qué columnas del archivo corresponden a cada campo canónico.
 * 1ª pasada: coincidencia exacta con algún sinónimo.
 * 2ª pasada: coincidencia parcial (la cabecera contiene el sinónimo).
 */
export function detectColumns(headers: string[]): Mapping {
  const lookupKeys = headers.map(headerLookupKey);
  const mapping: Mapping = {};
  const usedColumns = new Set<number>();

  for (const field of FIELD_KEYS) {
    const keys = SYNONYM_KEYS[field];
    const index = lookupKeys.findIndex((key, i) => !usedColumns.has(i) && key.length > 0 && keys.includes(key));
    if (index >= 0) {
      mapping[field] = index;
      usedColumns.add(index);
    }
  }

  // Coincidencia parcial para cabeceras más descriptivas, p. ej. "Precio venta (EUR)".
  for (const field of FUZZY_ORDER) {
    if (mapping[field] !== undefined) continue;
    // Los sinónimos muy cortos ("name", "code", "ref") quedan fuera para evitar
    // falsos positivos; "sku" sí se admite por ser suficientemente distintivo.
    const keys = SYNONYM_KEYS[field].filter((k) => k.length >= 5 || k === 'sku');
    let best = -1;
    let bestLength = 0;
    lookupKeys.forEach((key, i) => {
      if (usedColumns.has(i) || key.length === 0) return;
      for (const synonym of keys) {
        if (key.includes(synonym) && synonym.length > bestLength) {
          // Evita que "precio" capture "precio anterior" si ya está libre.
          const isPriceTrap = field === 'price' && /precio(anterior|comparativo|tachado|lista|original)/.test(key);
          if (isPriceTrap) continue;
          best = i;
          bestLength = synonym.length;
        }
      }
    });
    if (best >= 0) {
      mapping[field] = best;
      usedColumns.add(best);
    }
  }

  return mapping;
}

/** Devuelve el valor de un campo canónico en una fila, o '' si no está mapeado. */
export function getFieldValue(row: string[], mapping: Mapping, field: FieldKey): string {
  const index = mapping[field];
  if (index === undefined) return '';
  return row[index] ?? '';
}

/** ¿Están mapeados todos los campos obligatorios? */
export function missingRequiredFields(mapping: Mapping): FieldKey[] {
  return REQUIRED_FIELDS.filter((field) => mapping[field] === undefined);
}
