/** Reading and writing the sales file. The built-in sample goes through this same reader. */
import Papa from 'papaparse';
import { NAME_LIMIT, newId, rowKey, sameName } from './edit';
import { isPercent, parseNumber } from './numbers';
import {
  MEASURES,
  type Channel,
  type Dataset,
  type Measure,
  type Product,
  type SalesRow,
  type Source,
} from './types';
import { addWeeks, parseDate, weekStart } from './weeks';

const COLUMNS = {
  week: 'week',
  channel: 'channel',
  product: 'product',
  sales: 'sales',
  plan: 'plan',
  units: 'units',
  inStockPct: 'in_stock_pct',
  adSpend: 'ad_spend',
} as const;
type Column = keyof typeof COLUMNS;
const MONEY: readonly Column[] = ['sales', 'plan', 'adSpend'];
/** Money columns end in the currency, such as sales_egp. */
const columnName = (column: Column, currency: string) =>
  MONEY.includes(column) ? `${COLUMNS[column]}_${currency.toLowerCase()}` : COLUMNS[column];

/** Other headings people use for the same thing. */
const ALSO: Record<Column, string[]> = {
  week: ['date', 'day', 'week_start'],
  channel: ['platform', 'sales_channel', 'retailer'],
  product: ['item', 'sku', 'flavour', 'flavor', 'product_name'],
  sales: ['net_sales', 'revenue'],
  plan: ['target', 'budget'],
  units: ['qty', 'quantity', 'units_sold'],
  inStockPct: ['in_stock', 'availability', 'availability_pct'],
  adSpend: ['ads'],
};

const MAX_ROWS = 50_000;
const MAX_WEEKS = 260;

export interface RowError {
  /** Line in the file, counting the heading as line 1. */
  line: number;
  message: string;
}

interface Entry {
  week: string;
  channel: string;
  product: string;
  values: Partial<Record<Measure, number>>;
}

export interface ImportResult {
  /** The file can't be used at all. */
  fatal: string | null;
  entries: Entry[];
  errors: RowError[];
  /** Good lines that were added into another line for the same week, channel and product. */
  combined: number;
}

export const heading = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/^\ufeff/, '')
    .replace(/%/g, ' pct')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

/** Money columns may carry any currency, so sales, sales_egp and sales_aed are all sales. */
const isColumn = (head: string, column: Column) =>
  [head, ...(MONEY.includes(column) ? [head.replace(/_[a-z]{3}$/, '')] : [])].some(
    (h) => h === COLUMNS[column] || ALSO[column].includes(h),
  );

/** Undoes the quote mark that toCsv adds in front of names a spreadsheet would run as a formula. */
export const readName = (text: string) =>
  text
    .trim()
    .replace(/^'(?=[=+\-@])/, '')
    .replace(/\s+/g, ' ');

export function readSalesCsv(text: string): ImportResult {
  const fail = (fatal: string): ImportResult => ({ fatal, entries: [], errors: [], combined: 0 });
  if (!text.trim()) return fail('This file is empty.');
  const parsed = Papa.parse<string[]>(text, { delimitersToGuess: [',', ';', '\t'], skipEmptyLines: false });
  const lines = parsed.data;
  const broken = parsed.errors.find((e) => e.type === 'Quotes');
  if (broken) return fail(`Line ${(broken.row ?? 0) + 1} has a quote mark that is never closed.`);

  const heads = (lines[0] ?? []).map(heading);
  const at = {} as Record<Column, number>;
  for (const column of Object.keys(COLUMNS) as Column[]) {
    at[column] = heads.findIndex((h) => isColumn(h, column));
  }
  const missing = (['week', 'channel', 'product'] as const).filter((c) => at[c] < 0);
  if (missing.length) {
    return fail(
      `The first line needs a column called ${missing.join(' and one called ')}. The template has them all.`,
    );
  }
  if (MEASURES.every((m) => at[m] < 0))
    return fail('There is no column with numbers. Add one called sales, or start from the template.');
  if (lines.length - 1 > MAX_ROWS)
    return fail(
      `This file has more than ${MAX_ROWS.toLocaleString('en')} lines. Split it into smaller files.`,
    );

  const errors: RowError[] = [];
  const found = new Map<string, Entry & { stock: number[] }>();
  let combined = 0;
  lines.slice(1).forEach((cells, index) => {
    const line = index + 2;
    if (cells.every((c) => !c.trim())) return;
    const cell = (column: Column) => (at[column] < 0 ? '' : (cells[at[column]] ?? '').trim());
    const problems: string[] = [];

    const date = parseDate(cell('week'));
    if (!cell('week')) problems.push('the week is empty');
    else if (!date) problems.push(`“${cell('week')}” is not a date. Write it like 2026-12-13`);
    const channel = readName(cell('channel'));
    const product = readName(cell('product'));
    for (const [what, name] of [
      ['channel', channel],
      ['product', product],
    ] as const) {
      if (!name) problems.push(`the ${what} is empty`);
      else if (name.length > NAME_LIMIT) problems.push(`the ${what} name is over ${NAME_LIMIT} characters`);
    }
    const values: Entry['values'] = {};
    for (const measure of MEASURES) {
      const number = parseNumber(cell(measure), isPercent(measure));
      if (!number.ok) problems.push(`${heads[at[measure]]} “${cell(measure)}” ${number.reason}`);
      else if (number.value !== null) values[measure] = number.value;
    }
    if (!problems.length && !Object.keys(values).length) problems.push('there are no numbers on this line');
    if (problems.length) {
      errors.push({ line, message: problems.join('; ') });
      return;
    }

    const week = weekStart(date!);
    const key = [week, channel.toLowerCase(), product.toLowerCase()].join('\u0000');
    const old = found.get(key);
    if (!old) {
      found.set(key, {
        week,
        channel,
        product,
        values,
        stock: values.inStockPct === undefined ? [] : [values.inStockPct],
      });
      return;
    }
    combined++;
    for (const measure of MEASURES) {
      const value = values[measure];
      if (value === undefined) continue;
      if (measure === 'inStockPct') {
        old.stock.push(value);
        old.values.inStockPct = old.stock.reduce((a, b) => a + b, 0) / old.stock.length;
      } else old.values[measure] = (old.values[measure] ?? 0) + value;
    }
  });

  const entries = [...found.values()].map(({ stock: _stock, ...entry }) => entry);
  const weeks = entries.map((e) => e.week).sort();
  if (weeks.length && weeksBetween(weeks[0]!, weeks.at(-1)!).length > MAX_WEEKS) {
    return fail('The dates run over more than five years. Check the week column for a wrong year.');
  }
  return { fatal: null, entries, errors, combined };
}

function weeksBetween(from: string, to: string): string[] {
  const list: string[] = [];
  for (let week = from; week <= to && list.length <= MAX_WEEKS; week = addWeeks(week, 1)) list.push(week);
  return list;
}

/**
 * replace: the file becomes the whole dataset. Fees and costs stay for channels and products it still has.
 * update:  numbers in the file go over the ones already there, and everything else stays.
 */
export function applyImport(
  data: Dataset,
  entries: readonly Entry[],
  mode: 'replace' | 'update',
  source: Source = 'own',
): Dataset {
  if (!entries.length) return data;
  const channels: Channel[] = mode === 'update' ? [...data.channels] : [];
  const products: Product[] = mode === 'update' ? [...data.products] : [];
  const rows = new Map(mode === 'update' ? data.rows.map((r) => [rowKey(r), r]) : []);

  const channelId = (name: string) => {
    let channel = channels.find((c) => sameName(c.name, name));
    if (!channel) {
      channel = data.channels.find((c) => sameName(c.name, name)) ?? {
        id: newId(name, [...data.channels, ...channels]),
        name,
        feePct: null,
        feeSource: source,
        hidden: false,
      };
      channels.push({ ...channel, hidden: false });
    }
    return channel.id;
  };
  const productId = (name: string) => {
    let product = products.find((p) => sameName(p.name, name));
    if (!product) {
      product = data.products.find((p) => sameName(p.name, name)) ?? {
        id: newId(name, [...data.products, ...products]),
        name,
        unitCost: null,
        costSource: source,
      };
      products.push(product);
    }
    return product.id;
  };

  for (const entry of entries) {
    const place = {
      week: entry.week,
      channelId: channelId(entry.channel),
      productId: productId(entry.product),
    };
    const old: SalesRow = rows.get(rowKey(place)) ?? {
      ...place,
      sales: null,
      plan: null,
      units: null,
      inStockPct: null,
      adSpend: null,
      own: [],
    };
    const given = Object.keys(entry.values) as Measure[];
    const own = source === 'own' ? [...new Set([...old.own, ...given])] : old.own;
    rows.set(rowKey(place), { ...old, ...entry.values, own });
  }

  const dates = [...entries.map((e) => e.week), ...(mode === 'update' ? data.weeks : [])].sort();
  return {
    ...data,
    weeks: weeksBetween(dates[0]!, dates.at(-1)!),
    channels,
    products,
    rows: [...rows.values()],
  };
}

/** A name that starts like a formula gets a quote mark, so a spreadsheet shows it as text. */
export const safeName = (name: string) => (/^[=+\-@]/.test(name) ? `'${name}` : name);

export function toCsv(data: Dataset): string {
  const channels = new Map(data.channels.map((c) => [c.id, c.name]));
  const products = new Map(data.products.map((p) => [p.id, p.name]));
  const rows = [...data.rows].sort((a, b) => rowKey(a).localeCompare(rowKey(b), 'en'));
  return (
    Papa.unparse(
      {
        fields: (['week', 'channel', 'product', ...MEASURES] as const).map((c) =>
          columnName(c, data.settings.currency),
        ),
        data: rows.map((r) => [
          r.week,
          safeName(channels.get(r.channelId) ?? ''),
          safeName(products.get(r.productId) ?? ''),
          ...MEASURES.map((m) => r[m] ?? ''),
        ]),
      },
      { newline: '\n' },
    ) + '\n'
  );
}

/** An empty file with the right headings, the latest week, and a line for each channel and product. */
export function templateCsv(data: Dataset): string {
  const week = data.weeks.at(-1) ?? '2026-12-13';
  const rows = data.channels.flatMap((c) =>
    data.products.map((p) => ({
      week,
      channelId: c.id,
      productId: p.id,
      sales: null,
      plan: null,
      units: null,
      inStockPct: null,
      adSpend: null,
      own: [],
    })),
  );
  return toCsv({ ...data, rows });
}
