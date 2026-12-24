/** Every change to a dataset. Each function returns a new dataset and leaves the old one alone, which is what makes undo simple. */
import { MEASURES, type Channel, type Dataset, type Measure, type Product, type SalesRow } from './types';
import { addWeeks } from './weeks';

/** A change that can't be made. The message is written for the person using the page. */
export class EditError extends Error {}

export const NAME_LIMIT = 60;

export interface CellChange {
  week: string;
  channelId: string;
  productId: string;
  measure: Measure;
  value: number | null;
}

export const rowKey = (r: { week: string; channelId: string; productId: string }) =>
  `${r.week}|${r.channelId}|${r.productId}`;

export const sameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('en') === b.trim().toLocaleLowerCase('en');

export function newId(name: string, taken: readonly { id: string }[]): string {
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'item';
  let id = base;
  for (let n = 2; taken.some((t) => t.id === id); n++) id = `${base}-${n}`;
  return id;
}

function checkName(name: string, others: readonly { name: string }[], what: string): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean) throw new EditError(`Give the ${what} a name.`);
  if (clean.length > NAME_LIMIT) throw new EditError(`Keep the name under ${NAME_LIMIT} characters.`);
  if (others.some((o) => sameName(o.name, clean)))
    throw new EditError(`There is already a ${what} called ${clean}.`);
  return clean;
}

export function setCells(data: Dataset, changes: readonly CellChange[]): Dataset {
  if (!changes.length) return data;
  const rows = new Map(data.rows.map((r) => [rowKey(r), r]));
  for (const { measure, value, ...place } of changes) {
    const key = rowKey(place);
    const old: SalesRow = rows.get(key) ?? {
      ...place,
      sales: null,
      plan: null,
      units: null,
      inStockPct: null,
      adSpend: null,
      own: [],
    };
    const own = old.own.filter((m) => m !== measure);
    if (value !== null) own.push(measure);
    const next = { ...old, [measure]: value, own };
    if (MEASURES.every((m) => next[m] === null)) rows.delete(key);
    else rows.set(key, next);
  }
  return { ...data, rows: [...rows.values()] };
}

/** Moves the plan up or down by a percentage for the rows given. */
export function scalePlan(data: Dataset, rows: readonly SalesRow[], pct: number): Dataset {
  return setCells(
    data,
    rows
      .filter((r) => r.plan !== null)
      .map(({ week, channelId, productId, plan }) => ({
        week,
        channelId,
        productId,
        measure: 'plan' as const,
        value: Math.round(plan! * (1 + pct / 100)),
      })),
  );
}

export function addWeek(data: Dataset): Dataset {
  const last = data.weeks.at(-1);
  if (!last) throw new EditError('Import a file first, so there is a week to continue from.');
  return { ...data, weeks: [...data.weeks, addWeeks(last, 1)] };
}

export function addChannel(data: Dataset, name: string): Dataset {
  const clean = checkName(name, data.channels, 'channel');
  const channel: Channel = {
    id: newId(clean, data.channels),
    name: clean,
    feePct: null,
    feeSource: 'own',
    hidden: false,
  };
  return { ...data, channels: [...data.channels, channel] };
}

export function updateChannel(
  data: Dataset,
  id: string,
  change: Partial<Pick<Channel, 'name' | 'feePct' | 'hidden'>>,
): Dataset {
  const next = { ...change };
  if (next.name !== undefined)
    next.name = checkName(
      next.name,
      data.channels.filter((c) => c.id !== id),
      'channel',
    );
  return {
    ...data,
    channels: data.channels.map((c) =>
      c.id === id ? { ...c, ...next, feeSource: change.feePct === undefined ? c.feeSource : 'own' } : c,
    ),
  };
}

export function removeChannel(data: Dataset, id: string): Dataset {
  if (data.channels.length === 1) throw new EditError('Keep at least one channel. You can rename this one.');
  return {
    ...data,
    channels: data.channels.filter((c) => c.id !== id),
    rows: data.rows.filter((r) => r.channelId !== id),
  };
}

export function addProduct(data: Dataset, name: string): Dataset {
  const clean = checkName(name, data.products, 'product');
  const product: Product = {
    id: newId(clean, data.products),
    name: clean,
    unitCost: null,
    costSource: 'own',
  };
  return { ...data, products: [...data.products, product] };
}

export function updateProduct(
  data: Dataset,
  id: string,
  change: Partial<Pick<Product, 'name' | 'unitCost'>>,
): Dataset {
  const next = { ...change };
  if (next.name !== undefined)
    next.name = checkName(
      next.name,
      data.products.filter((p) => p.id !== id),
      'product',
    );
  return {
    ...data,
    products: data.products.map((p) =>
      p.id === id ? { ...p, ...next, costSource: change.unitCost === undefined ? p.costSource : 'own' } : p,
    ),
  };
}

export function removeProduct(data: Dataset, id: string): Dataset {
  if (data.products.length === 1) throw new EditError('Keep at least one product. You can rename this one.');
  return {
    ...data,
    products: data.products.filter((p) => p.id !== id),
    rows: data.rows.filter((r) => r.productId !== id),
  };
}

/** Empties every number and keeps the weeks, channels and products. Sample fees and costs go too. */
export function clearNumbers(data: Dataset): Dataset {
  return {
    ...data,
    rows: [],
    channels: data.channels.map((c) =>
      c.feeSource === 'sample' ? { ...c, feePct: null, feeSource: 'own' } : c,
    ),
    products: data.products.map((p) =>
      p.costSource === 'sample' ? { ...p, unitCost: null, costSource: 'own' } : p,
    ),
  };
}
