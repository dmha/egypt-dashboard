import type { Origin } from '../model/types';

const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const fine = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

export const NONE = 'No data';
export const count = (v: number | null) => (v === null ? NONE : whole.format(v));
export const plain = (v: number | null) => (v === null ? '' : fine.format(v));

export function egp(v: number | null): string {
  if (v === null) return NONE;
  return `${v < 0 && Math.round(v) !== 0 ? '−' : ''}EGP ${whole.format(Math.abs(v))}`;
}

/** Large amounts in a small space: EGP 1.25m, EGP 84k. */
export function shortEgp(v: number | null): string {
  if (v === null) return NONE;
  const size = Math.abs(v);
  const sign = v < 0 ? '−' : '';
  if (size >= 999_500) return `${sign}EGP ${fine.format(size / 1e6)}m`;
  if (size >= 9_995) return `${sign}EGP ${whole.format(size / 1e3)}k`;
  return egp(v);
}

/** 0.053 becomes +5.3%. */
export function change(v: number | null): string {
  if (v === null) return NONE;
  const text = Math.abs(v * 100).toFixed(1);
  return text === '0.0' ? '0.0%' : `${v < 0 ? '−' : '+'}${text}%`;
}

export const percent = (v: number | null) =>
  v === null ? NONE : `${v < 0 && Math.round(v) !== 0 ? '−' : ''}${whole.format(Math.abs(v))}%`;

export const ORIGIN_LABEL: Record<Origin, string> = {
  sample: 'Sample numbers',
  mixed: 'Part sample numbers',
  own: 'Your numbers',
  none: '',
};
