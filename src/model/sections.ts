/**
 * What the lists on the Market check page hold. The editor, the CSV files and the check on saved data
 * all follow this one description, so a new field is added here once.
 */
import type { Market, SectionKey } from './types';

export type FieldType =
  'text' | 'long' | 'number' | 'date' | 'yes' | 'brand' | 'place' | 'places' | 'phase' | 'marks' | 'results';

export interface Field {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** Kept behind "Details" in the editor. */
  more?: boolean;
  max?: number;
}

export interface Section {
  key: SectionKey;
  name: string;
  /** One of them, as in "Add a place". */
  one: string;
  about: string;
  fields: Field[];
}

const date: Field = { key: 'date', label: 'Checked on', type: 'date' };
const brand: Field = { key: 'brandId', label: 'Brand', type: 'brand' };
const place: Field = { key: 'placeId', label: 'Place', type: 'place', required: true };
const places: Field = { key: 'placeIds', label: 'Places', type: 'places' };
const main: Field = { key: 'main', label: 'In the overview', type: 'yes' };

export const SECTIONS: Section[] = [
  {
    key: 'brands',
    name: 'Brands',
    one: 'brand',
    about: 'The first brand is yours. The others are its rivals.',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'compared', label: 'Compare in the table of places', type: 'yes' },
    ],
  },
  {
    key: 'places',
    name: 'Places',
    one: 'place',
    about: 'Every shop or app you checked, and whether each brand was there.',
    fields: [
      { key: 'name', label: 'Place', type: 'text', required: true },
      { key: 'marks', label: 'Brands seen', type: 'marks' },
      { ...date, more: true },
      { key: 'group', label: 'Kind of place', type: 'text', required: true, more: true },
      { key: 'note', label: 'Note', type: 'text', more: true },
      { key: 'target', label: 'Target by the end of the plan', type: 'text', more: true },
    ],
  },
  {
    key: 'searches',
    name: 'Searches',
    one: 'search',
    about: 'What a shopper meets first. List the results in order, from the first one down to yours.',
    fields: [
      place,
      { key: 'words', label: 'Search words', type: 'text', required: true },
      date,
      { key: 'results', label: 'Results in order', type: 'results' },
      { key: 'note', label: 'Note', type: 'text' },
      { key: 'byRow', label: 'Each result is a row of products', type: 'yes' },
      { key: 'approx', label: 'Positions are approximate', type: 'yes' },
    ],
  },
  {
    key: 'prices',
    name: 'Prices',
    one: 'price',
    about: 'The price of one serving, so different box sizes compare fairly.',
    fields: [
      place,
      brand,
      { key: 'item', label: 'Product', type: 'text', required: true },
      { key: 'amount', label: 'Per serving', type: 'number' },
      { key: 'before', label: 'Without the offer', type: 'number' },
      date,
    ],
  },
  {
    key: 'packs',
    name: 'First purchase',
    one: 'first purchase',
    about: 'The least a shopper can spend to try each brand.',
    fields: [
      brand,
      { key: 'item', label: 'Product', type: 'text', required: true },
      { key: 'amount', label: 'Price', type: 'number' },
      date,
    ],
  },
  {
    key: 'ratings',
    name: 'Ratings',
    one: 'rating',
    about: 'How many buyers rated each product, and the average if it is shown.',
    fields: [
      place,
      brand,
      { key: 'item', label: 'Product', type: 'text', required: true },
      { key: 'count', label: 'Number of ratings', type: 'number' },
      { key: 'average', label: 'Average, out of 5', type: 'number', max: 5 },
      date,
    ],
  },
  {
    key: 'fixes',
    name: 'Page fixes',
    one: 'page fix',
    about: 'Mistakes on product pages that can be put right quickly.',
    fields: [
      { key: 'label', label: 'Title', type: 'text', required: true },
      { key: 'text', label: 'What is wrong', type: 'long', required: true },
      places,
      main,
      date,
    ],
  },
  {
    key: 'moves',
    name: 'Next moves',
    one: 'move',
    about: 'What to do, in which stage of the plan, and what has to be decided first.',
    fields: [
      { key: 'phaseId', label: 'Stage', type: 'phase', required: true },
      { key: 'label', label: 'Title', type: 'text', required: true },
      { key: 'text', label: 'What to do', type: 'long', required: true },
      { key: 'decide', label: 'To decide', type: 'text' },
      { key: 'why', label: 'Why it matters', type: 'long' },
      places,
      main,
    ],
  },
  {
    key: 'phases',
    name: 'Plan stages',
    one: 'stage',
    about: 'The stages of the plan, counted in days from its first day. The first day is in Settings.',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'from', label: 'From day', type: 'number' },
      { key: 'to', label: 'To day', type: 'number' },
    ],
  },
  {
    key: 'notes',
    name: 'How it was checked',
    one: 'note',
    about: 'What a reader should know before relying on the findings.',
    fields: [{ key: 'text', label: 'Note', type: 'long', required: true }],
  },
];

export const sectionOf = (key: string): Section | undefined => SECTIONS.find((s) => s.key === key);

/** The section a reference field points into. */
export const REFERS: Partial<Record<FieldType, 'brands' | 'places' | 'phases'>> = {
  brand: 'brands',
  place: 'places',
  places: 'places',
  phase: 'phases',
};

export const nameOf = (list: Market['brands' | 'places' | 'phases'], id: unknown): string =>
  list.find((x) => x.id === id)?.name ?? '';
