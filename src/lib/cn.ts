import clsx from 'clsx';
import type { ClassValue } from 'clsx';

/** Combina clases condicionales. */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
