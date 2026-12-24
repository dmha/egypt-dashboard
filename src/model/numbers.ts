import type { Measure } from './types';

export type Parsed = { ok: true; value: number | null } | { ok: false; reason: string };

const ARABIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

function plainDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(ARABIC.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(PERSIAN.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',')
    .replace(/٪/g, '%');
}

/** Reads a number, with or without a currency code, that a person typed or a file holds. Empty is null, which is not the same as 0. */
export function parseNumber(text: string, percent = false): Parsed {
  let value = plainDigits(text).replace(/[\s\u00a0\u202f]/g, '');
  if (value === '' || value === '-') return { ok: true, value: null };
  value = value.replace(/^[a-z]{3}(?=[\d.])|(?<=\d)[a-z]{3}$/i, '');
  const hasSign = value.endsWith('%');
  if (hasSign && !percent) return { ok: false, reason: 'is a percentage, and this column takes amounts' };
  if (hasSign) value = value.slice(0, -1);
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(value)) value = value.replace(/,/g, '');
  if (/^-/.test(value)) return { ok: false, reason: 'is below zero' };
  if (/^\d+,\d+$/.test(value)) return { ok: false, reason: 'needs a point for decimals, like 12.5' };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(value)) return { ok: false, reason: 'is not a number' };
  const number = Number(value);
  if (number > 1e12) return { ok: false, reason: 'is too large' };
  if (percent && number > 100) return { ok: false, reason: 'is over 100%' };
  if (percent && !hasSign && number > 0 && number < 1) {
    return { ok: false, reason: 'looks like a fraction. Write 95 for 95%' };
  }
  return { ok: true, value: number };
}

export const isPercent = (measure: Measure) => measure === 'inStockPct';
