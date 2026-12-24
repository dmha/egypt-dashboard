import type { Dataset, Filter } from '../model/types';
import { addWeeks } from '../model/weeks';

/** What the person picked. It is turned into exact weeks below, so "last 4 weeks" follows the data. */
export interface SalesFilter {
  channelIds: string[] | null;
  productId: string | null;
  period: '4' | '12' | 'all' | 'custom';
  from: string;
  to: string;
}

export const START_FILTER: SalesFilter = { channelIds: null, productId: null, period: '4', from: '', to: '' };

/** The words after a headline. It counts the weeks there are, which can be fewer than were asked for. */
export function periodText(data: Dataset, filter: Filter, period: SalesFilter['period']): string {
  if (period === 'all') return 'over all weeks';
  if (period === 'custom') return 'in the weeks chosen';
  const weeks = data.weeks.filter((w) => w >= filter.from && w <= filter.to).length;
  return weeks === 1 ? 'in the last week' : `over the last ${weeks} weeks`;
}

export function resolveFilter(data: Dataset, choice: SalesFilter): Filter {
  const first = data.weeks[0]!;
  const end = data.weeks.at(-1)!;
  // The latest week with sales, so a week added for later does not empty the page.
  const last = data.rows.reduce((max, r) => (r.sales !== null && r.week > max ? r.week : max), '') || end;
  const visible = data.channels.filter((c) => !c.hidden).map((c) => c.id);
  const channelIds = choice.channelIds?.filter((id) => visible.includes(id)) ?? [];
  const clamp = (week: string, other: string) => (data.weeks.includes(week) ? week : other);
  const range =
    choice.period === 'all'
      ? { from: first, to: end }
      : choice.period === 'custom'
        ? { from: clamp(choice.from, first), to: clamp(choice.to, last) }
        : { from: addWeeks(last, 1 - Number(choice.period)), to: last };
  return {
    channelIds: channelIds.length ? channelIds : null,
    productId: data.products.some((p) => p.id === choice.productId) ? choice.productId : null,
    from: range.from < first ? first : range.from,
    to: range.to,
  };
}
