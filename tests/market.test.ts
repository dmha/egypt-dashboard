import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { startDataset } from '../src/data/sample';
import { EditError, newDashboard } from '../src/model/edit';
import { addItem, makeMine, readMarket, removeItem, updateItem } from '../src/model/market';
import {
  basis,
  facts,
  headline,
  isGap,
  letters,
  openDoors,
  positionText,
  tally,
} from '../src/model/marketFacts';
import { applySection, readSectionCsv, sectionTemplate, toSectionCsv } from '../src/model/sectionCsv';
import { SECTIONS } from '../src/model/sections';
import type { Dataset } from '../src/model/types';

const data = startDataset();
const { market } = data;
const money = (v: number) => `EGP ${v}`;
const place = (d: Dataset, id: string) => d.market.places.find((p) => p.id === id)!;

describe('the starting findings', () => {
  it('count to the figures in the headline', () => {
    expect(tally(market).map((t) => [t.brand.name, t.seen, t.checked])).toEqual([
      ['Arise', 5, 20],
      ['Limitless', 16, 20],
      ['LyteSpeed', 11, 19],
      ['Waterkind', 9, 20],
    ]);
    expect(market.places.filter((p) => isGap(market, p))).toHaveLength(14);
    expect(readMarket(market, SECTIONS)).toEqual(market);
  });

  it('say the right thing for each place', () => {
    const say = (id: string) => headline(market, place(data, id));
    expect(say('noon')).toBe('On noon, the first Arise is 2nd for “electrolytes”');
    expect(say('breadfast')).toBe('On Breadfast, the first Arise is about 12th for “electrolytes”');
    expect(say('rabbit')).toBe('On Rabbit, the first Arise is in row 5 for “electrolyte”');
    expect(say('amazon-egypt')).toBe('On Amazon Egypt, a paid Limitless ad comes before Arise for “Arise”');
    expect(say('talabat-mart')).toBe('On talabat mart, 3 rivals are sold and Arise was not found');
    expect(say('noon-minutes')).toBe('On Noon Minutes, Arise was not found, and Waterkind buys ads');
  });

  it('give every brand a letter of its own', () => {
    expect([...letters(market).values()]).toEqual(['A', 'L', 'Y', 'W', 'D']);
  });

  it('offer the what-if the gaps among marketplaces and apps', () => {
    expect(openDoors(data)).toEqual(['Jumia', 'talabat mart', 'Noon Minutes', 'Amazon Now', 'Gourmet Egypt']);
  });
});

describe('no brand, place or price is written into the code', () => {
  it('outside the starting data', () => {
    const names = [...market.brands, ...market.places].map((x) => x.name);
    for (const folder of ['model', 'ui']) {
      for (const file of readdirSync(`src/${folder}`)) {
        const code = readFileSync(`src/${folder}/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
        for (const name of names) expect(code, `${name} in ${file}`).not.toMatch(new RegExp(`\\b${name}\\b`));
      }
    }
  });
});

describe('changing the findings', () => {
  it('never leaves a changed finding marked as checked', () => {
    expect(basis(market).own).toBe(0);
    const next = updateItem(data, 'prices', market.prices[0]!.id, { amount: 28 });
    expect(next.market.prices[0]).toMatchObject({ amount: 28, by: 'own' });
    expect(basis(next.market).own).toBe(1);
  });

  it('drops the checked mark everywhere a renamed brand or place is used', () => {
    const brand = updateItem(data, 'brands', 'limitless', { name: 'Someone else' });
    expect(brand.market.places.every((p) => p.by === 'own')).toBe(true);
    expect(brand.market.prices.find((p) => p.brandId === 'limitless')!.by).toBe('own');
    expect(brand.market.prices.find((p) => p.brandId === 'waterkind')!.by).toBe('checked');
    const shop = updateItem(data, 'places', 'noon', { name: 'Another shop' });
    expect(shop.market.searches.find((s) => s.placeId === 'noon')!.by).toBe('own');
    expect(shop.market.searches.find((s) => s.placeId === 'rabbit')!.by).toBe('checked');
  });

  it('takes a brand or a place out of everything that points at it', () => {
    for (const key of ['brands', 'places'] as const) {
      for (const { id } of market[key]) {
        const next = removeItem(data, key, id);
        expect(readMarket(next.market, SECTIONS), id).not.toBeNull();
        for (const p of [null, ...next.market.places]) {
          const text = JSON.stringify([headline(next.market, p), facts(next.market, p, money)]);
          expect(text).not.toMatch(/undefined|NaN|null/);
        }
      }
    }
  });

  it('refuses what cannot work, with a reason', () => {
    const no = (make: () => unknown, reason: string) => {
      expect(make).toThrow(EditError);
      expect(make).toThrow(reason);
    };
    no(() => updateItem(data, 'places', 'noon', { name: 'NOON minutes' }), 'already a place');
    no(() => updateItem(data, 'moves', 'age', { label: ' ' }), "can't be empty");
    no(() => updateItem(data, 'ratings', 'noon-arise', { average: 9 }), 'up to 5');
    no(() => removeItem(data, 'phases', 'facts'), 'still has moves');
    const bare = { ...data, market: { ...market, places: [], searches: [] } };
    no(() => addItem(bare, 'searches', ''), 'Add a place first');
  });

  it('can turn the page round to a rival', () => {
    const next = makeMine(data, 'limitless');
    expect(headline(next.market, null)).toBe('Limitless is in 16 of 20 places. LyteSpeed is in 11.');
    expect(positionText(next.market.searches[1]!, 'limitless')).toBe('About 1st, 2nd, 5th');
  });
});

describe('lists as files', () => {
  it.each(SECTIONS.map((s) => s.key))('%s come back the same after an export and an import', (key) => {
    const file = readSectionCsv(market, key, toSectionCsv(market, key));
    expect(file.fatal).toBeNull();
    expect(file.errors).toEqual([]);
    expect(file.unused).toEqual([]);
    const back = applySection(data, key, file.lines, 'replace');
    const bare = (d: Dataset) => (d.market[key] as object[]).map((x) => ({ ...x, by: '', id: '' }));
    expect(bare(back)).toEqual(bare(data));
    expect(readMarket(back.market, SECTIONS)).not.toBeNull();
  });

  it.each(SECTIONS.map((s) => s.key))('%s have a template that can be read', (key) => {
    expect(readSectionCsv(market, key, sectionTemplate(market, key, '2026-12-24')).errors).toEqual([]);
  });

  it('name the line and the reason for each bad row', () => {
    const r = readSectionCsv(
      market,
      'prices',
      'Place,Brand,Product,Per serving,Extra\nnoon,Arise,Box,12,x\nMars,Arise,Box,12,\nnoon,Nobody,Box,ten,\n,,,,',
    );
    expect(r.lines).toHaveLength(1);
    expect(r.errors[0]).toMatchObject({ line: 3 });
    expect(r.errors[0]!.message).toContain('no place called Mars');
    expect(r.errors[1]!.message).toMatch(/no brand called Nobody.*“ten” is not a number/);
    expect(r.unused).toEqual(['Extra']);
    expect(readSectionCsv(market, 'prices', 'a,b\n1,2').fatal).toContain('Place');
  });

  it('leave the marks of a brand alone when the file has no column for it', () => {
    const { lines } = readSectionCsv(market, 'places', 'Place,Kind of place,Arise\nJumia,Marketplaces,seen');
    const jumia = applySection(data, 'places', lines, 'update').market.places.find(
      (p) => p.name === 'Jumia',
    )!;
    const before = market.places.find((p) => p.name === 'Jumia')!;
    expect(jumia.marks).toEqual({ ...before.marks, arise: 'seen' });
  });

  it('match places by name, so searches and prices stay with them', () => {
    const { lines } = readSectionCsv(
      market,
      'places',
      'Place,Kind of place,Arise\nNoon,Shops,seen\nNew one,Shops,',
    );
    const next = applySection(data, 'places', lines, 'replace');
    expect(next.market.places.map((p) => p.name)).toEqual(['Noon', 'New one']);
    expect(next.market.searches.map((s) => s.placeId)).toEqual(['noon']);
  });
});

describe('a new dashboard', () => {
  const names = {
    brand: 'Nile Tea',
    currency: 'aed',
    rivals: ['Delta'],
    channels: ['A', 'B'],
    products: ['Mint'],
  };
  it('starts empty and valid, about the new brand only', () => {
    const next = newDashboard(names, '2026-12-24');
    expect(next.settings).toMatchObject({ title: 'Nile Tea', currency: 'AED' });
    expect(readMarket(next.market, SECTIONS)).not.toBeNull();
    expect(headline(next.market, null)).toBe('No places checked yet');
    expect(next.weeks.at(-1)).toBe('2026-12-20');
    expect(JSON.stringify(next)).not.toMatch(/arise|limitless/i);
  });
  it('says what is missing', () => {
    expect(() => newDashboard({ ...names, brand: '' }, '2026-12-24')).toThrow('your brand');
    expect(() => newDashboard({ ...names, channels: [] }, '2026-12-24')).toThrow('channel');
    expect(() => newDashboard({ ...names, currency: 'pounds' }, '2026-12-24')).toThrow('three letters');
  });
});
