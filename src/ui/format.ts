import { createContext, useContext } from 'react';
import type { Origin } from '../model/types';

const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const fine = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

export const NONE = 'No data';
export const count = (v: number | null) => (v === null ? NONE : whole.format(v));
export const plain = (v: number | null) => (v === null ? '' : fine.format(v));

export interface MoneyFormat {
  currency: string;
  /** EGP 1,250. Prices keep their decimals. */
  price: (v: number) => string;
  full: (v: number | null) => string;
  /** Large amounts in a small space: EGP 1.25m, EGP 84k. */
  short: (v: number | null) => string;
  /** The same without the currency, for the chart axis. */
  bare: (v: number) => string;
}

export function moneyFormat(currency: string): MoneyFormat {
  const sign = (v: number) => (v < 0 && Math.round(v) !== 0 ? '−' : '');
  const amount = (v: number) => {
    const size = Math.abs(v);
    if (size >= 999_500) return `${fine.format(size / 1e6)}m`;
    if (size >= 9_995) return `${whole.format(size / 1e3)}k`;
    return whole.format(size);
  };
  return {
    currency,
    price: (v) => `${currency} ${Number.isInteger(v) ? whole.format(v) : v.toFixed(2)}`,
    full: (v) => (v === null ? NONE : `${sign(v)}${currency} ${whole.format(Math.abs(v))}`),
    short: (v) => (v === null ? NONE : `${sign(v)}${currency} ${amount(v)}`),
    bare: amount,
  };
}

const MoneyContext = createContext(moneyFormat('EGP'));
export const MoneyProvider = MoneyContext.Provider;
export const useMoney = () => useContext(MoneyContext);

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
