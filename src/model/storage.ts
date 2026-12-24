/**
 * Where a dataset is kept. The page only knows the DataStore interface, so a
 * shared database or an API can take the place of the browser by adding one
 * class here and passing it in from main.tsx.
 */
import { START_SETTINGS, startMarket } from '../data/findings';
import { readMarket } from './market';
import { SECTIONS } from './sections';
import { MEASURES, type Dataset, type Measure } from './types';
import { parseDate, weekStart } from './weeks';

export interface DataStore {
  load(): Promise<Dataset | null>;
  /** Resolves to false when the data could not be kept. */
  save(data: Dataset): Promise<boolean>;
}

/** Keeps the dataset in this browser only. Nothing leaves the device. */
export class BrowserStore implements DataStore {
  constructor(private readonly key = 'egypt-dashboard.dataset.v1') {}

  async load(): Promise<Dataset | null> {
    try {
      const text = localStorage.getItem(this.key);
      return text ? readDataset(JSON.parse(text)) : null;
    } catch {
      return null;
    }
  }

  async save(data: Dataset): Promise<boolean> {
    try {
      localStorage.setItem(this.key, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 200;
const isAmount = (v: unknown, max = 1e12): v is number | null =>
  v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max);
const isSource = (v: unknown) => v === 'sample' || v === 'own';
const isList = (v: unknown): v is Record<string, unknown>[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'object' && x !== null);
const unique = (list: unknown[]) => new Set(list).size === list.length;

function isSettings(input: unknown): boolean {
  if (typeof input !== 'object' || input === null) return false;
  const s = input as Record<string, unknown>;
  const limits = s.limits as Record<string, unknown> | null;
  return (
    isText(s.title) &&
    typeof s.currency === 'string' &&
    /^[A-Z]{3}$/.test(s.currency) &&
    typeof s.planStart === 'string' &&
    parseDate(s.planStart) === s.planStart &&
    typeof limits === 'object' &&
    limits !== null &&
    ['behindPlan', 'inStock', 'margin'].every((k) => limits[k] !== null && isAmount(limits[k], 100))
  );
}

/** Checks anything read from storage or a backup file before the page trusts it. null when it does not fit the model. */
export function readDataset(input: unknown): Dataset | null {
  if (typeof input !== 'object' || input === null) return null;
  // The first version held only sales. Those stay, and the settings and findings start fresh.
  const old = (input as { schema?: unknown }).schema === 1;
  const data = (
    old ? { ...input, schema: 2, settings: START_SETTINGS, market: startMarket() } : input
  ) as Record<string, unknown>;
  if (data.schema !== 2 || !Array.isArray(data.weeks)) return null;
  if (!isSettings(data.settings) || !readMarket(data.market, SECTIONS)) return null;
  if (!isList(data.channels) || !isList(data.products) || !isList(data.rows)) return null;
  if (!data.channels.length || !data.products.length) return null;

  const isWeek = (w: unknown) => typeof w === 'string' && parseDate(w) === w && weekStart(w) === w;
  const weeks = data.weeks as unknown[];
  const fits =
    weeks.length > 0 &&
    weeks.every((w, i) => isWeek(w) && (i === 0 || (weeks[i - 1] as string) < (w as string))) &&
    data.channels.every(
      (c) =>
        isText(c.id) &&
        isText(c.name) &&
        isAmount(c.feePct, 100) &&
        isSource(c.feeSource) &&
        typeof c.hidden === 'boolean',
    ) &&
    data.products.every(
      (p) => isText(p.id) && isText(p.name) && isAmount(p.unitCost) && isSource(p.costSource),
    ) &&
    unique(data.channels.map((c) => c.id)) &&
    unique(data.products.map((p) => p.id));
  if (!fits) return null;

  const known = {
    weeks: new Set(weeks),
    channels: new Set(data.channels.map((c) => c.id)),
    products: new Set(data.products.map((p) => p.id)),
  };
  const rowsFit = data.rows.every(
    (r) =>
      known.weeks.has(r.week) &&
      known.channels.has(r.channelId) &&
      known.products.has(r.productId) &&
      MEASURES.every((m) => isAmount(r[m], m === 'inStockPct' ? 100 : undefined)) &&
      Array.isArray(r.own) &&
      r.own.every((m) => MEASURES.includes(m as Measure)),
  );
  return rowsFit && unique(data.rows.map((r) => `${r.week}|${r.channelId}|${r.productId}`))
    ? (data as unknown as Dataset)
    : null;
}
