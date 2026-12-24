import { describe, expect, it } from 'vitest';
import { START_SETTINGS, startMarket } from '../src/data/findings';
import { startDataset } from '../src/data/sample';
import { applyImport, readSalesCsv, templateCsv, toCsv } from '../src/model/csv';
import * as edit from '../src/model/edit';
import { history, startHistory } from '../src/model/history';
import {
  alerts,
  byChannel,
  byWeek,
  growth,
  marginOf,
  originOf,
  previousPeriod,
  selectRows,
  summarise,
} from '../src/model/metrics';
import { parseNumber } from '../src/model/numbers';
import { NO_CHANGE, runScenario } from '../src/model/scenario';
import { BrowserStore, readDataset } from '../src/model/storage';
import type { Dataset, Filter } from '../src/model/types';
import { addWeeks, parseDate, weekStart } from '../src/model/weeks';

const EMPTY: Dataset = {
  schema: 2,
  settings: START_SETTINGS,
  market: startMarket(),
  weeks: [],
  channels: [],
  products: [],
  rows: [],
};
const load = (csv: string) => applyImport(EMPTY, readSalesCsv(csv).entries, 'replace');
const all: Filter = { channelIds: null, productId: null, from: '2000-01-01', to: '2100-01-01' };

/** Small enough to check by hand: two channels, one product, two weeks. */
function small(): Dataset {
  let data = load(`week,channel,product,sales_egp,plan_egp,units,in_stock_pct,ad_spend_egp
2026-12-06,Shop A,Tea,1000,1000,10,100,100
2026-12-13,Shop A,Tea,900,1200,9,80,100
2026-12-06,Shop B,Tea,500,400,5,90,0
2026-12-13,Shop B,Tea,600,400,6,90,50`);
  data = edit.updateChannel(data, 'shop-a', { feePct: 10 });
  data = edit.updateChannel(data, 'shop-b', { feePct: 20 });
  return edit.updateProduct(data, 'tea', { unitCost: 40 });
}

describe('figures', () => {
  it('match a sum done by hand', () => {
    const data = small();
    const s = summarise(data, selectRows(data, all));
    expect(s.sales).toBe(3000);
    expect(s.againstPlan).toBeCloseTo(0); // 3000 against 3000
    expect(s.inStockPct).toBe(90);
    expect(s.salesPerAd).toBe(12); // 3000 / 250
    // 1900 x 0.9 + 1100 x 0.8 - 30 x 40 - 250
    expect(s.margin.value).toBeCloseTo(1710 + 880 - 1200 - 250);
    expect(s.margin.rate).toBeCloseTo(1140 / 3000);
  });

  it('follow the channel, product and period filters', () => {
    const data = small();
    const f = { ...all, channelIds: ['shop-a'], from: '2026-12-13', to: '2026-12-13' };
    const s = summarise(data, selectRows(data, f));
    expect(s.sales).toBe(900);
    expect(s.againstPlan).toBeCloseTo(-0.25);
    expect(selectRows(data, { ...all, productId: 'coffee' })).toEqual([]);
  });

  it('leave hidden channels out of every total', () => {
    const data = edit.updateChannel(small(), 'shop-b', { hidden: true });
    expect(summarise(data, selectRows(data, all)).sales).toBe(1900);
    expect(byChannel(data, all).map((c) => c.channel.name)).toEqual(['Shop A']);
  });

  it('compare with the period before, and only when there is one', () => {
    const data = small();
    const last = { ...all, from: '2026-12-13', to: '2026-12-13' };
    expect(growth(data, last)).toBeCloseTo(0);
    expect(previousPeriod(data, { ...last, from: '2026-12-06', to: '2026-12-13' })).toBeNull();
  });

  it('say what is missing instead of guessing a margin', () => {
    const data = load('week,channel,product,sales\n2026-12-13,New shop,Tea,100');
    const m = marginOf(data, data.rows);
    expect(m.value).toBeNull();
    expect(m.missing).toEqual(['units sold', 'the fee for New shop', 'the unit cost of Tea']);
  });

  it('keep an empty number apart from zero', () => {
    const data = load('week,channel,product,sales,plan\n2026-12-13,A,Tea,,100\n2026-12-13,B,Tea,0,100');
    const s = summarise(data, data.rows);
    expect(s.sales).toBe(0);
    expect(s.againstPlan).toBe(-1); // only B counts: 0 against 100
    expect(
      summarise(
        data,
        data.rows.filter((r) => r.channelId === 'a'),
      ).sales,
    ).toBeNull();
  });

  it('list what needs attention, plan first', () => {
    const data = small();
    const list = alerts(data, { ...all, from: '2026-12-13', to: '2026-12-13' });
    expect(list.map((a) => [a.kind, a.where])).toEqual([
      ['plan', 'Shop A'],
      ['stock', 'Tea on Shop A'],
    ]);
  });

  it('add up the same by week, by channel and in total on the sample', () => {
    const data = startDataset();
    const total = data.rows.reduce((t, r) => t + r.sales!, 0);
    expect(byWeek(data, all).reduce((t, w) => t + w.sales!, 0)).toBe(total);
    expect(byChannel(data, all).reduce((t, c) => t + c.summary.sales!, 0)).toBe(total);
    expect(summarise(data, selectRows(data, all)).sales).toBe(total);
  });
});

describe('the sample mark', () => {
  it('goes only for numbers the person entered', () => {
    let data = startDataset();
    const row = data.rows[0]!;
    expect(originOf(data.rows, ['sales'])).toBe('sample');
    data = edit.setCells(data, [
      { week: row.week, channelId: row.channelId, productId: row.productId, measure: 'sales', value: 5000 },
    ]);
    expect(originOf(data.rows, ['sales'])).toBe('mixed');
    expect(originOf(data.rows, ['plan'])).toBe('sample');
    const edited = data.rows.filter((r) => r.own.length);
    expect(edited).toHaveLength(1);
    expect(originOf(edited, ['sales'])).toBe('own');
  });

  it('stays on the margin while fees or costs are still sample ones', () => {
    const data = applyImport(
      startDataset(),
      readSalesCsv('week,channel,product,sales,units\n2026-12-13,noon,Lemon,1500,10').entries,
      'replace',
    );
    expect(originOf(data.rows, ['sales', 'units'])).toBe('own');
    expect(marginOf(data, data.rows).origin).toBe('mixed');
    const fixed = edit.updateProduct(edit.updateChannel(data, 'noon', { feePct: 20 }), 'lemon', {
      unitCost: 60,
    });
    expect(marginOf(fixed, fixed.rows).origin).toBe('own');
  });
});

describe('changes', () => {
  it('add, rename and remove a channel', () => {
    let data = edit.addChannel(small(), '  talabat   mart ');
    expect(data.channels.at(-1)).toMatchObject({ id: 'talabat-mart', name: 'talabat mart', feePct: null });
    expect(() => edit.addChannel(data, 'Talabat Mart')).toThrow('already a channel');
    expect(() => edit.addChannel(data, ' ')).toThrow('a name');
    data = edit.updateChannel(data, 'shop-a', { name: 'Shop One' });
    expect(summarise(data, selectRows(data, all)).sales).toBe(3000);
    data = edit.removeChannel(data, 'shop-a');
    expect(data.rows.every((r) => r.channelId === 'shop-b')).toBe(true);
    data = edit.removeChannel(data, 'talabat-mart');
    expect(() => edit.removeChannel(data, 'shop-b')).toThrow('at least one');
  });

  it('give channels in Arabic their own ids', () => {
    const data = edit.addChannel(edit.addChannel(small(), 'رابيت'), 'طلبات');
    expect(new Set(data.channels.map((c) => c.id)).size).toBe(4);
  });

  it('undo and redo, one step at a time', () => {
    const first = small();
    const second = edit.addWeek(first);
    let h = history(startHistory(first), { type: 'change', data: second, label: 'Added a week' });
    h = history(h, { type: 'undo' });
    expect(h.present).toBe(first);
    h = history(h, { type: 'redo' });
    expect(h.present).toBe(second);
    expect(history(h, { type: 'redo' })).toBe(h);
  });

  it('move the plan and drop rows that end up empty', () => {
    let data = small();
    data = edit.scalePlan(data, data.rows, 10);
    expect(data.rows[0]!.plan).toBe(1100);
    const one = load('week,channel,product,sales\n2026-12-13,A,Tea,100');
    expect(
      edit.setCells(one, [
        { week: '2026-12-13', channelId: 'a', productId: 'tea', measure: 'sales', value: null },
      ]).rows,
    ).toEqual([]);
  });
});

describe('the sales file', () => {
  it('comes back the same after an export and an import', () => {
    const data = startDataset();
    const again = applyImport(EMPTY, readSalesCsv(toCsv(data)).entries, 'replace');
    const plain = (d: Dataset) =>
      d.rows.map(({ own: _own, ...r }) => r).sort((a, b) => edit.rowKey(a).localeCompare(edit.rowKey(b)));
    expect(plain(again)).toEqual(plain(data));
  });

  it('names the line and the reason for each bad row, and keeps the good ones', () => {
    const r = readSalesCsv(`week,channel,product,sales_egp,in_stock_pct
2026-12-13,noon,Lemon,1500,95
31/02/2026,noon,Lemon,1500,95
2026-12-13,,Lemon,1500,95
2026-12-13,noon,Lemon,abc,140
2026-12-13,noon,Tangerine,"1,250",0.95
2026-12-13,noon,Tangerine,,

2026-12-13,noon,Tangerine,"1,250",95%`);
    expect(r.entries).toHaveLength(2);
    expect(r.errors.map((e) => e.line)).toEqual([3, 4, 5, 6, 7]);
    expect(r.errors[0]!.message).toContain('is not a date');
    expect(r.errors[1]!.message).toContain('channel is empty');
    expect(r.errors[2]!.message).toMatch(/not a number.*over 100%/);
    expect(r.errors[3]!.message).toContain('Write 95');
    expect(r.entries[1]!.values).toEqual({ sales: 1250, inStockPct: 95 });
  });

  it('turns days into weeks', () => {
    const r = readSalesCsv(
      'date;platform;item;revenue;availability\n13/12/2026;noon;Lemon;100;90\n15/12/2026;Noon;lemon;50;100',
    );
    expect(r.entries).toEqual([
      { week: '2026-12-13', channel: 'noon', product: 'Lemon', values: { sales: 150, inStockPct: 95 } },
    ]);
    expect(r.combined).toBe(1);
  });

  it('refuses files it cannot use, with a reason', () => {
    expect(readSalesCsv('').fatal).toContain('empty');
    expect(readSalesCsv('a,b\n1,2').fatal).toContain('week');
    expect(readSalesCsv('week,channel,product\n2026-12-13,a,b').fatal).toContain('numbers');
    expect(readSalesCsv('week,channel,product,sales\n2026-12-13,a,b,1\n2016-12-13,a,b,1').fatal).toContain(
      'wrong year',
    );
    expect(readSalesCsv('week,channel,product,sales\n2026-12-13,"a,b,1\n').fatal).toContain('never closed');
  });

  it('can update a dataset without losing the rest', () => {
    const data = applyImport(
      small(),
      readSalesCsv('week,channel,product,sales\n2026-12-20,Shop A,Tea,700\n2026-12-13,shop b,tea,1').entries,
      'update',
    );
    expect(data.weeks).toEqual(['2026-12-06', '2026-12-13', '2026-12-20']);
    expect(data.channels).toHaveLength(2);
    expect(data.rows.find((r) => r.week === '2026-12-13' && r.channelId === 'shop-b')).toMatchObject({
      sales: 1,
      plan: 400,
    });
  });

  it('writes names a spreadsheet would run as plain text', () => {
    const data = edit.updateChannel(small(), 'shop-a', { name: '=1+1' });
    expect(toCsv(data)).toContain("'=1+1");
    expect(readSalesCsv(toCsv(data)).entries.some((e) => e.channel === '=1+1')).toBe(true);
  });

  it('offers a template with every heading and no numbers', () => {
    const text = templateCsv(small());
    expect(text.split('\n')[0]).toBe(
      'week,channel,product,sales_egp,plan_egp,units,in_stock_pct,ad_spend_egp',
    );
    expect(text.split('\n')[1]).toBe('2026-12-13,Shop A,Tea,,,,,');
  });
});

describe('numbers and dates', () => {
  it.each([
    ['1,250', 1250],
    ['EGP 90.5', 90.5],
    ['١٢٣٫٥', 123.5],
    ['0', 0],
    ['', null],
  ])('reads %s', (text, value) => {
    expect(parseNumber(text)).toEqual({ ok: true, value });
  });
  it.each(['-5', '12,5', 'ten', '1.2.3', '5%'])('refuses %s', (text) => {
    expect(parseNumber(text).ok).toBe(false);
  });
  it('starts weeks on Sunday, across a new year', () => {
    expect(weekStart('2026-12-19')).toBe('2026-12-13');
    expect(weekStart('2027-01-01')).toBe('2026-12-27');
    expect(addWeeks('2026-12-27', 1)).toBe('2027-01-03');
    expect(parseDate('5/7/2026')).toBe('2026-07-05');
  });
});

describe('the what-if', () => {
  it('changes nothing when no assumption changes', () => {
    const data = small();
    const r = runScenario(data, data.rows, NO_CHANGE);
    expect(r.after).toBe(3000);
    expect(r.marginAfter).toBeCloseTo(r.marginBefore!);
  });

  it('follows its written formula', () => {
    const data = small();
    const r = runScenario(data, data.rows, {
      inStockTarget: 95,
      pricePct: 10,
      sensitivity: -2,
      newChannels: 1,
      newChannelShare: 50,
    });
    const stock = 1000 + 900 * (95 / 80) + 1100 * (95 / 90);
    const price = stock * 0.8 * 1.1;
    expect(r.fromStock).toBeCloseTo(stock - 3000);
    expect(r.fromPrice).toBeCloseTo(price - stock);
    expect(r.fromNewChannels).toBeCloseTo((price / 2) * 0.5);
    expect(r.after).toBeCloseTo(price * 1.25);
  });

  it('never sells fewer than nothing', () => {
    const data = small();
    expect(runScenario(data, data.rows, { ...NO_CHANGE, pricePct: 50, sensitivity: -5 }).after).toBe(0);
  });
});

describe('storage', () => {
  it('keeps and reads back a dataset', async () => {
    const store = new BrowserStore('test');
    expect(await store.load()).toBeNull();
    const data = small();
    expect(await store.save(data)).toBe(true);
    expect(await store.load()).toEqual(data);
  });

  it('ignores anything that does not fit the model', async () => {
    const data = JSON.parse(JSON.stringify(small()));
    expect(readDataset(data)).not.toBeNull();
    expect(readDataset({ ...data, schema: 3 })).toBeNull();
    expect(readDataset({ ...data, settings: { ...data.settings, currency: '<b>' } })).toBeNull();
    const [search] = data.market.searches;
    const market = { ...data.market, searches: [{ ...search, placeId: 'gone' }] };
    expect(readDataset({ ...data, market })).toBeNull();
    expect(readDataset({ ...data, rows: [{ ...data.rows[0], channelId: 'gone' }] })).toBeNull();
    expect(readDataset({ ...data, rows: [{ ...data.rows[0], sales: '<b>' }] })).toBeNull();
    localStorage.setItem('test2', '{broken');
    expect(await new BrowserStore('test2').load()).toBeNull();
  });
});

describe('a dataset saved by the first version', () => {
  it('keeps its sales and gets the settings and findings', () => {
    const { settings: _settings, market: _market, ...data } = small();
    const read = readDataset({ ...data, schema: 1 })!;
    expect(read.rows).toEqual(data.rows);
    expect(read.schema).toBe(2);
    expect(read.market.places).toHaveLength(20);
  });
});
