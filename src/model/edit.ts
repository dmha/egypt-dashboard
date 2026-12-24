/** Every change to a dataset. Each function returns a new dataset and leaves the old one alone, which is what makes undo simple. */
import {
  MEASURES,
  type Channel,
  type Dataset,
  type Measure,
  type Product,
  type SalesRow,
  type Settings,
} from './types';
import { addWeeks, parseDate, weekStart } from './weeks';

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

export function checkName(name: string, others: readonly { name: string }[], what: string): string {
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

export function updateSettings(data: Dataset, change: Partial<Settings>): Dataset {
  const next = { ...data.settings, ...change };
  next.title = next.title.trim();
  if (!next.title) throw new EditError('Give the dashboard a name.');
  if (next.title.length > NAME_LIMIT) throw new EditError(`Keep the name under ${NAME_LIMIT} characters.`);
  next.currency = next.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(next.currency))
    throw new EditError('Write the currency as three letters, like EGP.');
  if (parseDate(next.planStart) !== next.planStart) throw new EditError('Pick the first day of the plan.');
  if (Object.values(next.limits).some((v) => !(v >= 0 && v <= 100)))
    throw new EditError('Write a limit from 0 to 100.');
  return { ...data, settings: next };
}

export interface NewDashboard {
  brand: string;
  currency: string;
  rivals: string[];
  channels: string[];
  products: string[];
}

/** An empty dashboard for any brand. The channels also become the first places to check. */
export function newDashboard(names: NewDashboard, today: string): Dataset {
  const build = <T>(list: string[], what: string, make: (name: string, id: string) => T): T[] => {
    const taken: { id: string; name: string }[] = [];
    return list
      .filter((n) => n.trim())
      .map((text) => {
        const name = checkName(text, taken, what);
        const id = newId(name, taken);
        taken.push({ id, name });
        return make(name, id);
      });
  };
  if (!names.brand.trim()) throw new EditError('Write the name of your brand.');
  const by = 'own' as const;
  const channels = build(names.channels, 'channel', (name, id) => ({
    id,
    name,
    feePct: null,
    feeSource: 'own' as const,
    hidden: false,
  }));
  const products = build(names.products, 'product', (name, id) => ({
    id,
    name,
    unitCost: null,
    costSource: 'own' as const,
  }));
  if (!channels.length) throw new EditError('Write at least one channel you sell on.');
  if (!products.length) throw new EditError('Write at least one product.');
  const week = weekStart(today);
  const empty: Dataset = {
    schema: 2,
    settings: {
      title: names.brand.trim().slice(0, NAME_LIMIT),
      currency: names.currency,
      planStart: today,
      limits: { behindPlan: 5, inStock: 85, margin: 10 },
    },
    market: {
      brands: build([names.brand, ...names.rivals], 'brand', (name, id) => ({
        id,
        name,
        compared: true,
        by,
      })),
      places: channels.map(({ id, name }) => ({
        id,
        name,
        group: 'Sales channels',
        marks: {},
        date: '',
        note: '',
        target: '',
        by,
      })),
      searches: [],
      prices: [],
      packs: [],
      ratings: [],
      fixes: [],
      moves: [],
      phases: [1, 2, 3].map((n) => ({
        id: `stage-${n}`,
        name: `stage ${n}`,
        from: n * 30 - 29,
        to: n * 30,
        by,
      })),
      notes: [],
    },
    weeks: [3, 2, 1, 0].map((n) => addWeeks(week, -n)),
    channels,
    products,
    rows: [],
  };
  return updateSettings(empty, {});
}
