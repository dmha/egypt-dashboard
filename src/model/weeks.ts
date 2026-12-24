/** Dates are plain YYYY-MM-DD strings and all arithmetic is in UTC, so no time zone can move a week. */

const DAY = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const toTime = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const toIso = (time: number) => new Date(time).toISOString().slice(0, 10);

function build(year: number, month: number, day: number): string | null {
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const time = toTime(iso);
  // Rejects days that do not exist, such as 31 February.
  return Number.isNaN(time) || toIso(time) !== iso || year < 2000 || year > 2100 ? null : iso;
}

/** Reads 2026-12-13, or 13/12/2026 with the day first. Anything else is null. */
export function parseDate(text: string): string | null {
  const value = text.trim();
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (match) return build(+match[1]!, +match[2]!, +match[3]!);
  match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value);
  if (match) return build(+match[3]!, +match[2]!, +match[1]!);
  return null;
}

/** The Sunday that starts the week a date falls in. */
export function weekStart(iso: string): string {
  const time = toTime(iso);
  return toIso(time - new Date(time).getUTCDay() * DAY);
}

export const addWeeks = (iso: string, count: number) => toIso(toTime(iso) + count * 7 * DAY);

export function shortDate(iso: string): string {
  return `${+iso.slice(8)} ${MONTHS[+iso.slice(5, 7) - 1]}`;
}

export const longDate = (iso: string) => `${shortDate(iso)} ${iso.slice(0, 4)}`;

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Monday 4 Jan 2027 */
export const weekdayDate = (iso: string) => `${DAYS[new Date(toTime(iso)).getUTCDay()]} ${longDate(iso)}`;

/** Today where the person is, as YYYY-MM-DD. */
export function today(now = new Date()): string {
  return build(now.getFullYear(), now.getMonth() + 1, now.getDate())!;
}
