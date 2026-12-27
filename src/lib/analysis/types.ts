/**
 * Tipos compartidos del motor de análisis de catálogos.
 */

export type FieldKey =
  | 'sku'
  | 'title'
  | 'price'
  | 'compareAtPrice'
  | 'inventory'
  | 'category'
  | 'description'
  | 'imageUrl'
  | 'status'
  | 'barcode'
  | 'weight';

export type IssueSeverity = 'error' | 'warning';

export type IssueCode =
  | 'missing_required_column'
  | 'duplicate_column'
  | 'bad_column_name'
  | 'empty_row'
  | 'duplicate_row'
  | 'empty_sku'
  | 'duplicate_sku'
  | 'bad_sku'
  | 'empty_title'
  | 'missing_price'
  | 'invalid_price'
  | 'negative_price'
  | 'zero_price'
  | 'price_precision'
  | 'compare_at_invalid'
  | 'compare_at_not_greater'
  | 'missing_inventory'
  | 'invalid_inventory'
  | 'negative_inventory'
  | 'invalid_url'
  | 'invalid_status'
  | 'invalid_barcode'
  | 'invalid_weight';

export type FixKind = 'cell' | 'remove-row' | 'rename-column';

/** Mapa de campos canónicos a índice de columna en la tabla original. */
export type Mapping = Partial<Record<FieldKey, number>>;

export interface CatalogTable {
  /** Nombres de columna tal como vienen en el archivo. */
  headers: string[];
  /** Filas de datos (sin la fila de cabecera), como cadenas. */
  rows: string[][];
  /** Columnas reconocidas automáticamente. */
  mapping: Mapping;
}

export interface Issue {
  /** Identificador único y estable dentro de un mismo análisis. */
  id: string;
  code: IssueCode;
  severity: IssueSeverity;
  /** Índice (0-based) de la fila de datos. Ausente en problemas estructurales. */
  row?: number;
  /** Campo canónico afectado. */
  field?: FieldKey;
  /** Índice de columna afectado (problemas estructurales). */
  column?: number;
  /** Valor original causante del problema. */
  value?: string;
  /** Parámetros para interpolar el mensaje traducido. */
  params?: Record<string, string | number>;
  /** Si existe una corrección automática. */
  fixable: boolean;
  fixKind?: FixKind;
  /** Valor que se aplicará al corregir (celda o nombre de columna). */
  fixValue?: string;
  /** Requiere un plan de pago (corrección avanzada). */
  advanced?: boolean;
}

export interface AnalysisResult {
  issues: Issue[];
  errors: number;
  warnings: number;
  /** Correcciones automáticas disponibles en el plan gratuito. */
  basicFixable: number;
  /** Correcciones automáticas que requieren Pro. */
  advancedFixable: number;
  /** Filas sin ningún error. */
  cleanRows: number;
  /** Filas con al menos un error (no advertencia). */
  rowsWithErrors: number;
  /** Índice de filas que contienen al menos un problema. */
  rowsWithIssues: Set<number>;
  /** Peor severidad por celda: clave `${row}:${col}`. */
  cellSeverity: Record<string, IssueSeverity>;
  /** Problemas por fila (para badges en la tabla). */
  issuesByRow: Record<number, Issue[]>;
  /** Estado de cada fila: 'ok' | 'warning' | 'error'. */
  rowStatus: Array<'ok' | 'warning' | 'error'>;
}

export type Platform = 'shopify' | 'woocommerce' | 'generic';

export type ExportFormat = 'csv' | 'xlsx';

export type ParseErrorCode =
  | 'unsupported_format'
  | 'empty_file'
  | 'no_data'
  | 'parse_failed'
  | 'file_too_large';

export class CatalogParseError extends Error {
  code: ParseErrorCode;
  constructor(code: ParseErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'CatalogParseError';
    this.code = code;
  }
}

export interface ParsedCatalog {
  headers: string[];
  rows: string[][];
  /** Filas originales totales antes de recortar filas vacías finales. */
  format: 'csv' | 'xlsx';
}
