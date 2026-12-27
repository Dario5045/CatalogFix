/**
 * Aplicación de correcciones automáticas sobre una tabla de catálogo.
 * Las correcciones son deterministas: cada problema corregible sabe qué valor
 * debe escribir (`fixValue`) o si debe eliminar la fila.
 */

import type { AnalysisResult, CatalogTable, Issue } from './types';

export interface FixOptions {
  /** Permite aplicar también las correcciones avanzadas (plan Pro). */
  includeAdvanced: boolean;
}

export interface FixOutcome {
  table: CatalogTable;
  /** Número de problemas resueltos (las celdas de filas eliminadas no cuentan). */
  applied: number;
}

function isAllowed(issue: Issue, options: FixOptions): boolean {
  return issue.fixable && issue.fixKind !== undefined && (!issue.advanced || options.includeAdvanced);
}

/** Aplica un subconjunto concreto de problemas (p. ej. una sola corrección). */
export function applyFixes(table: CatalogTable, issues: Issue[], options: FixOptions): FixOutcome {
  const rowsToRemove = new Set<number>();
  const headerFixes = new Map<number, string>();
  const cellFixes = new Map<string, { row: number; col: number; value: string }>();

  for (const issue of issues) {
    if (!isAllowed(issue, options)) continue;
    const value = issue.fixValue ?? '';

    if (issue.fixKind === 'remove-row') {
      if (issue.row !== undefined) rowsToRemove.add(issue.row);
    } else if (issue.fixKind === 'rename-column') {
      if (issue.column !== undefined) headerFixes.set(issue.column, value);
    } else if (issue.fixKind === 'cell') {
      if (issue.row === undefined || issue.field === undefined) continue;
      const col = table.mapping[issue.field];
      if (col === undefined) continue;
      cellFixes.set(`${issue.row}:${col}`, { row: issue.row, col, value });
    }
  }

  if (rowsToRemove.size === 0 && headerFixes.size === 0 && cellFixes.size === 0) {
    return { table, applied: 0 };
  }

  const headers =
    headerFixes.size > 0
      ? table.headers.map((header, index) => (headerFixes.has(index) ? (headerFixes.get(index) as string) : header))
      : table.headers;

  let rows = table.rows.map((row) => row.slice());

  let applied = 0;
  for (const fix of cellFixes.values()) {
    if (rowsToRemove.has(fix.row)) continue; // la fila se elimina: no hace falta tocar la celda
    const target = rows[fix.row];
    if (!target) continue;
    while (target.length <= fix.col) target.push('');
    target[fix.col] = fix.value;
    applied += 1;
  }
  for (const rowIndex of rowsToRemove) {
    if (rows[rowIndex]) applied += 1;
  }
  for (const column of headerFixes.keys()) {
    if (headers[column] !== undefined) applied += 1;
  }

  if (rowsToRemove.size > 0) {
    rows = rows.filter((_, index) => !rowsToRemove.has(index));
  }

  return { table: { headers, rows, mapping: table.mapping }, applied };
}

/** Aplica todas las correcciones disponibles según el plan. */
export function applyAllFixes(table: CatalogTable, analysis: AnalysisResult, options: FixOptions): FixOutcome {
  return applyFixes(table, analysis.issues, options);
}
