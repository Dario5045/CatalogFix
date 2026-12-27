/**
 * Motor de validación: recibe una tabla ya mapeada y devuelve todos los
 * problemas detectados (estructura + filas), con sus correcciones sugeridas.
 */

import {
  formatMoney,
  inspectImageUrl,
  round2,
  isValidBarcode,
  normalizeBarcode,
  normalizeHeader,
  normalizeSku,
  parseInventory,
  parseMoney,
  parseStatus,
  parseWeight,
} from './normalize';
import { REQUIRED_FIELDS } from './schema';
import type {
  AnalysisResult,
  CatalogTable,
  FieldKey,
  FixKind,
  Issue,
  IssueCode,
  IssueSeverity,
  Mapping,
} from './types';

export function analyzeTable(table: CatalogTable): AnalysisResult {
  const { headers, rows, mapping } = table;
  const issues: Issue[] = [];
  const rowsWithIssues = new Set<number>();
  const cellSeverity: Record<string, IssueSeverity> = {};
  const issuesByRow: Record<number, Issue[]> = {};
  const rowHasError: boolean[] = new Array(rows.length).fill(false);

  /* --------------------------- Problemas estructurales --------------------------- */

  for (const field of REQUIRED_FIELDS) {
    if (mapping[field] === undefined) {
      issues.push({
        id: `missing_required_column:${field}`,
        code: 'missing_required_column',
        severity: 'error',
        field,
        params: { field },
        fixable: false,
      });
    }
  }

  // Cabeceras: nombres compatibles y sin duplicados. Un nombre simple como
  // "SKU" o "Precio" es válido; solo se marca lo que tiene espacios, acentos
  // o símbolos (p. ej. "Código de Barras", "Peso (kg)", "URL Imagen").
  const SIMPLE_HEADER = /^[A-Za-z0-9_-]+$/;
  const assignedNames = new Set<string>();
  headers.forEach((rawHeader, col) => {
    const original = rawHeader ?? '';
    const raw = original.trim();
    if (!raw) return;
    const canonical = normalizeHeader(raw) || `column_${col + 1}`;
    if (!assignedNames.has(canonical)) {
      assignedNames.add(canonical);
      if (!SIMPLE_HEADER.test(original)) {
        issues.push({
          id: `bad_column_name:${col}`,
          code: 'bad_column_name',
          severity: 'warning',
          column: col,
          value: raw,
          params: { column: raw },
          fixable: true,
          fixKind: 'rename-column',
          fixValue: canonical,
        });
      }
    } else {
      let n = 2;
      let candidate = `${canonical}_${n}`;
      while (assignedNames.has(candidate)) {
        n += 1;
        candidate = `${canonical}_${n}`;
      }
      assignedNames.add(candidate);
      issues.push({
        id: `duplicate_column:${col}`,
        code: 'duplicate_column',
        severity: 'warning',
        column: col,
        value: raw,
        params: { column: raw },
        fixable: true,
        fixKind: 'rename-column',
        fixValue: candidate,
      });
    }
  });

  /* ---------------------------------- Filas ---------------------------------- */

  const seenSku = new Map<string, number>();
  const seenRows = new Map<string, number>();
  const columnCount = Math.max(headers.length, 0);

  rows.forEach((row, i) => {
    const displayRow = i + 2; // +1 por índice 0-based, +1 por la fila de cabecera
    const cell = (col: number | undefined): string => (col === undefined ? '' : row[col] ?? '');
    const get = (field: FieldKey): string => cell(mapping[field]);

    const push = (issue: Issue, column?: number) => {
      issues.push(issue);
      (issuesByRow[i] ||= []).push(issue);
      rowsWithIssues.add(i);
      if (issue.severity === 'error') rowHasError[i] = true;
      if (column !== undefined) {
        const key = `${i}:${column}`;
        if (cellSeverity[key] !== 'error') cellSeverity[key] = issue.severity;
      }
    };

    const cellIssue = (
      code: IssueCode,
      field: FieldKey,
      severity: IssueSeverity,
      value: string,
      options: { fixable?: boolean; fixKind?: FixKind; fixValue?: string; advanced?: boolean; params?: Record<string, string | number> } = {},
    ) => {
      const column = mapping[field];
      push(
        {
          id: `${code}:${i}:${field}`,
          code,
          severity,
          row: i,
          field,
          column,
          value,
          params: { value, ...options.params },
          fixable: options.fixable ?? false,
          fixKind: options.fixable ? options.fixKind ?? 'cell' : undefined,
          fixValue: options.fixValue,
          advanced: options.advanced,
        },
        column,
      );
    };

    // 1. Fila vacía
    const isBlank = row.every((c) => (c ?? '').trim() === '');
    if (isBlank) {
      push(
        {
          id: `empty_row:${i}`,
          code: 'empty_row',
          severity: 'warning',
          row: i,
          value: '',
          fixable: true,
          fixKind: 'remove-row',
          advanced: false,
        },
        undefined,
      );
      return;
    }

    // 2. Fila duplicada exactamente igual a una anterior
    const rowKey = Array.from({ length: columnCount }, (_, c) => (row[c] ?? '').trim()).join('\u0001');
    const firstSameRow = seenRows.get(rowKey);
    if (firstSameRow !== undefined) {
      push(
        {
          id: `duplicate_row:${i}`,
          code: 'duplicate_row',
          severity: 'error',
          row: i,
          params: { firstRow: firstSameRow + 2 },
          fixable: true,
          fixKind: 'remove-row',
          advanced: true,
        },
        undefined,
      );
      return;
    }
    seenRows.set(rowKey, i);

    // 3. SKU
    const skuColumn = mapping.sku;
    const rawSku = get('sku');
    if (skuColumn !== undefined) {
      const normalizedSku = normalizeSku(rawSku);
      if (normalizedSku === '') {
        cellIssue('empty_sku', 'sku', 'error', rawSku);
      } else {
        if (rawSku !== normalizedSku) {
          cellIssue('bad_sku', 'sku', 'warning', rawSku, { fixable: true, fixValue: normalizedSku });
        }
        const firstSkuRow = seenSku.get(normalizedSku);
        if (firstSkuRow !== undefined) {
          cellIssue('duplicate_sku', 'sku', 'error', rawSku, {
            fixable: true,
            fixKind: 'remove-row',
            advanced: true,
            params: { sku: rawSku.trim(), firstRow: firstSkuRow + 2 },
          });
        } else {
          seenSku.set(normalizedSku, i);
        }
      }
    }

    // 4. Título
    if (mapping.title !== undefined) {
      const title = get('title');
      if (title.trim() === '') {
        cellIssue('empty_title', 'title', 'error', title);
      }
    }

    // 5. Precio
    let priceValue: number | null = null;
    if (mapping.price !== undefined) {
      const rawPrice = get('price');
      const trimmed = rawPrice.trim();
      if (trimmed === '') {
        cellIssue('missing_price', 'price', 'error', rawPrice);
      } else {
        const money = parseMoney(rawPrice);
        if (!money.ok || money.value === null || money.canonical === null) {
          cellIssue('invalid_price', 'price', 'error', rawPrice);
        } else {
          const value = money.value;
          const canonical = money.canonical;
          if (value < 0) {
            cellIssue('negative_price', 'price', 'error', rawPrice);
          } else {
            priceValue = value;
            if (trimmed !== canonical) {
              if (Math.abs(round2(value) - value) > 1e-9) {
                // Más de 2 decimales: se redondea.
                cellIssue('price_precision', 'price', 'warning', rawPrice, { fixable: true, fixValue: canonical });
              } else {
                // Formato no canónico (coma decimal, símbolo de moneda, etc.).
                cellIssue('invalid_price', 'price', 'error', rawPrice, { fixable: true, fixValue: canonical });
              }
            }
            if (Math.round(value * 100) === 0) {
              cellIssue('zero_price', 'price', 'warning', rawPrice);
            }
          }
        }
      }
    }

    // 6. Precio anterior (comparativo)
    if (mapping.compareAtPrice !== undefined) {
      const rawCompare = get('compareAtPrice');
      const trimmed = rawCompare.trim();
      if (trimmed !== '') {
        const money = parseMoney(rawCompare);
        if (!money.ok || money.value === null || money.value < 0) {
          cellIssue('compare_at_invalid', 'compareAtPrice', 'warning', rawCompare, {
            fixable: true,
            advanced: true,
            fixValue: '',
          });
        } else if (priceValue !== null && money.value <= priceValue) {
          cellIssue('compare_at_not_greater', 'compareAtPrice', 'warning', rawCompare, {
            fixable: true,
            advanced: true,
            fixValue: '',
            params: { price: formatMoney(priceValue), compare: formatMoney(money.value) },
          });
        }
      }
    }

    // 7. Inventario
    if (mapping.inventory !== undefined) {
      const rawInventory = get('inventory');
      const trimmed = rawInventory.trim();
      if (trimmed === '') {
        cellIssue('missing_inventory', 'inventory', 'warning', rawInventory, {
          fixable: true,
          advanced: true,
          fixValue: '0',
        });
      } else {
        const inventory = parseInventory(rawInventory);
        if (inventory.status === 'invalid') {
          cellIssue('invalid_inventory', 'inventory', 'error', rawInventory);
        } else if (inventory.value < 0) {
          cellIssue('negative_inventory', 'inventory', 'error', rawInventory);
        } else if (rawInventory !== inventory.canonical) {
          cellIssue('invalid_inventory', 'inventory', 'warning', rawInventory, {
            fixable: true,
            fixValue: inventory.canonical,
          });
        }
      }
    }

    // 8. URL de imagen
    if (mapping.imageUrl !== undefined) {
      const rawUrl = get('imageUrl');
      if (rawUrl.trim() !== '') {
        const inspection = inspectImageUrl(rawUrl);
        if (!inspection.valid) {
          if (inspection.suggested) {
            cellIssue('invalid_url', 'imageUrl', 'warning', rawUrl, { fixable: true, fixValue: inspection.suggested });
          } else {
            cellIssue('invalid_url', 'imageUrl', 'warning', rawUrl);
          }
        }
      }
    }

    // 9. Estado
    if (mapping.status !== undefined) {
      const rawStatus = get('status');
      if (rawStatus.trim() !== '') {
        const status = parseStatus(rawStatus);
        if (status.canonical === null) {
          cellIssue('invalid_status', 'status', 'warning', rawStatus);
        } else if (!status.isCanonical) {
          cellIssue('invalid_status', 'status', 'warning', rawStatus, { fixable: true, fixValue: status.canonical });
        }
      }
    }

    // 10. Código de barras
    if (mapping.barcode !== undefined) {
      const rawBarcode = get('barcode');
      if (rawBarcode.trim() !== '') {
        const digits = normalizeBarcode(rawBarcode);
        if (!isValidBarcode(digits)) {
          cellIssue('invalid_barcode', 'barcode', 'warning', rawBarcode);
        } else if (digits !== rawBarcode) {
          cellIssue('invalid_barcode', 'barcode', 'warning', rawBarcode, { fixable: true, fixValue: digits });
        }
      }
    }

    // 11. Peso
    if (mapping.weight !== undefined) {
      const rawWeight = get('weight');
      const trimmed = rawWeight.trim();
      if (trimmed !== '') {
        const weight = parseWeight(rawWeight);
        if (!weight.ok || weight.canonical === null) {
          cellIssue('invalid_weight', 'weight', 'warning', rawWeight);
        } else if (trimmed !== weight.canonical) {
          cellIssue('invalid_weight', 'weight', 'warning', rawWeight, { fixable: true, fixValue: weight.canonical });
        }
      }
    }
  });

  const rowStatus: Array<'ok' | 'warning' | 'error'> = rows.map((_, i) => {
    if (rowHasError[i]) return 'error';
    if (issuesByRow[i]?.length) return 'warning';
    return 'ok';
  });

  let errors = 0;
  let warnings = 0;
  let basicFixable = 0;
  let advancedFixable = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') errors += 1;
    else warnings += 1;
    if (issue.fixable) {
      if (issue.advanced) advancedFixable += 1;
      else basicFixable += 1;
    }
  }

  return {
    issues,
    errors,
    warnings,
    basicFixable,
    advancedFixable,
    cleanRows: rowStatus.filter((s) => s === 'ok').length,
    rowsWithErrors: rowStatus.filter((s) => s === 'error').length,
    rowsWithIssues,
    cellSeverity,
    issuesByRow,
    rowStatus,
  };
}

/** ¿Hay algún error (no advertencia) pendiente? */
export function hasBlockingErrors(mapping: Mapping, analysis: AnalysisResult): boolean {
  const missingRequired = REQUIRED_FIELDS.some((f) => mapping[f] === undefined);
  return missingRequired || analysis.errors > 0;
}
