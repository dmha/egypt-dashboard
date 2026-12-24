import { useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { addWeek, rowKey, setCells, type CellChange } from '../model/edit';
import { sum } from '../model/metrics';
import { isPercent, parseNumber } from '../model/numbers';
import { MEASURES, type Dataset, type Measure, type SalesRow } from '../model/types';
import { shortDate } from '../model/weeks';
import { count, percent, plain } from './format';
import { Segment } from './parts';

const tabs = (currency: string) =>
  [
    ['sales', `Sales, ${currency}`],
    ['plan', `Plan, ${currency}`],
    ['units', 'Units'],
    ['inStockPct', 'In stock, %'],
    ['adSpend', `Ads, ${currency}`],
  ] as const satisfies readonly (readonly [Measure, string])[];
const WEEKS_SHOWN = 6;
const WEEKS_ON_A_PHONE = 3;

interface Props {
  data: Dataset;
  onChange: (data: Dataset, label: string) => void;
  onProblem: (message: string) => void;
}

export function SalesGrid({ data, onChange, onProblem }: Props) {
  const measures = tabs(data.settings.currency);
  const [measure, setMeasure] = useState<Measure>('sales');
  const [channelId, setChannelId] = useState('');
  /** How many pages back from the latest week. */
  const [back, setBack] = useState(0);
  const [size] = useState(() => (window.innerWidth < 640 ? WEEKS_ON_A_PHONE : WEEKS_SHOWN));
  const table = useRef<HTMLTableElement>(null);

  const measureName = measures.find(([key]) => key === measure)![1];
  const pages = Math.max(1, Math.ceil(data.weeks.length / size));
  const page = Math.min(back, pages - 1);
  const end = data.weeks.length - page * size;
  const weeks = data.weeks.slice(Math.max(0, end - size), end);
  const channels = data.channels.filter((c) => !channelId || c.id === channelId);
  const lines = useMemo(
    () => channels.flatMap((channel) => data.products.map((product) => ({ channel, product }))),
    [channels, data.products],
  );
  const rows = useMemo(() => new Map(data.rows.map((r) => [rowKey(r), r])), [data.rows]);
  const cellOf = (week: string, line: (typeof lines)[number]): SalesRow | undefined =>
    rows.get(rowKey({ week, channelId: line.channel.id, productId: line.product.id }));

  const total = (list: (SalesRow | undefined)[]) => {
    const filled = list.filter((r): r is SalesRow => r != null && r[measure] !== null);
    if (!filled.length) return '';
    const value = sum(filled, (r) => r[measure]);
    return isPercent(measure) ? percent(value / filled.length) : count(value);
  };

  const place = (line: (typeof lines)[number], week: string) => ({
    week,
    channelId: line.channel.id,
    productId: line.product.id,
    measure,
  });

  const commit = (row: number, col: number, text: string): string | null => {
    const number = parseNumber(text, isPercent(measure));
    if (!number.ok) return `“${text.trim()}” ${number.reason}.`;
    const line = lines[row]!;
    if ((cellOf(weeks[col]!, line)?.[measure] ?? null) !== number.value) {
      onChange(
        setCells(data, [{ ...place(line, weeks[col]!), value: number.value }]),
        `Changed ${line.product.name} on ${line.channel.name}, week of ${shortDate(weeks[col]!)}`,
      );
    }
    return null;
  };

  /** Fills the grid from a block copied out of a spreadsheet, starting at the cell it is pasted into. */
  const paste = (event: ClipboardEvent, row: number, col: number): boolean => {
    const text = event.clipboardData.getData('text').replace(/\r/g, '').replace(/\n$/, '');
    if (!/[\t\n]/.test(text)) return false;
    event.preventDefault();
    const changes: CellChange[] = [];
    let bad = 0;
    let outside = 0;
    text.split('\n').forEach((lineText, r) =>
      lineText.split('\t').forEach((cell, c) => {
        const line = lines[row + r];
        const week = weeks[col + c];
        if (!line || !week) {
          outside++;
          return;
        }
        const number = parseNumber(cell, isPercent(measure));
        if (!number.ok) {
          bad++;
          return;
        }
        changes.push({ ...place(line, week), value: number.value });
      }),
    );
    if (changes.length) onChange(setCells(data, changes), `Pasted ${changes.length} numbers`);
    const left = [bad && `${bad} not a usable number`, outside && `${outside} outside the table`].filter(
      Boolean,
    );
    if (left.length) onProblem(`Pasted ${changes.length}. Left out: ${left.join(', ')}.`);
    return true;
  };

  const focus = (row: number, col: number) => {
    const input = table.current?.querySelector<HTMLInputElement>(`input[data-at="${row}-${col}"]`);
    input?.focus();
    input?.select();
  };

  return (
    <>
      <div className="bar">
        <Segment
          label="Number to edit"
          hideLabel
          small
          value={measure}
          onChange={setMeasure}
          options={measures}
        />
        <label>
          Channel
          <select value={channelId} onChange={(e) => setChannelId(e.target.value)}>
            <option value="">All</option>
            {data.channels.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="pager">
          <button
            type="button"
            className="quiet"
            disabled={page >= pages - 1}
            onClick={() => setBack(page + 1)}
          >
            Earlier
          </button>
          <button type="button" className="quiet" disabled={page === 0} onClick={() => setBack(page - 1)}>
            Later
          </button>
          <button
            type="button"
            className="quiet"
            onClick={() => {
              onChange(addWeek(data), 'Added a week');
              setBack(0);
            }}
          >
            Add a week
          </button>
        </div>
      </div>
      <div className="scroll">
        <table className="edit" ref={table}>
          <caption className="vh">{measureName} by channel, product and week</caption>
          <thead>
            <tr>
              <th scope="col">Week of</th>
              {weeks.map((w) => (
                <th scope="col" key={w}>
                  {shortDate(w)}
                </th>
              ))}
            </tr>
          </thead>
          {channels.map((channel) => (
            <tbody key={channel.id}>
              <tr className="grp">
                <th scope="rowgroup">
                  <span dir="auto">{channel.name}</span>
                  {channel.hidden && <small> hidden</small>}
                </th>
                {weeks.map((w) => (
                  <td key={w}>
                    {total(lines.filter((l) => l.channel.id === channel.id).map((l) => cellOf(w, l)))}
                  </td>
                ))}
              </tr>
              {lines.map(
                (line, row) =>
                  line.channel.id === channel.id && (
                    <tr key={line.product.id}>
                      <th scope="row" dir="auto">
                        {line.product.name}
                      </th>
                      {weeks.map((week, col) => {
                        const cell = cellOf(week, line);
                        const value = cell?.[measure] ?? null;
                        return (
                          <td key={week}>
                            <Cell
                              key={`${measure}|${week}`}
                              at={`${row}-${col}`}
                              label={`${measureName}, ${line.product.name} on ${channel.name}, week of ${shortDate(week)}`}
                              value={value}
                              sample={value !== null && !cell!.own.includes(measure)}
                              onCommit={(text) => commit(row, col, text)}
                              onPaste={(event) => paste(event, row, col)}
                              onMove={(by) => focus(row + by, col)}
                              onProblem={onProblem}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ),
              )}
            </tbody>
          ))}
          <tfoot>
            <tr>
              <th scope="row">{isPercent(measure) ? 'Average' : 'Total'}</th>
              {weeks.map((w) => (
                <td key={w}>{total(lines.map((l) => cellOf(w, l)))}</td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="key">
        {data.rows.some((r) => MEASURES.some((m) => r[m] !== null && !r.own.includes(m))) && (
          <>
            <span>
              <i className="sw sample" />
              Sample number
            </span>
            <span>
              <i className="sw own" />
              Your number
            </span>
          </>
        )}
        <span>Enter and the arrow keys move up and down. You can paste a block from a spreadsheet.</span>
      </p>
    </>
  );
}

interface CellProps {
  at: string;
  label: string;
  value: number | null;
  sample: boolean;
  /** Returns what is wrong with the text, or null when it was saved. */
  onCommit: (text: string) => string | null;
  onPaste: (event: ClipboardEvent) => boolean;
  onMove: (by: -1 | 1) => void;
  onProblem: (message: string) => void;
}

function Cell({ at, label, value, sample, onCommit, onPaste, onMove, onProblem }: CellProps) {
  const [draft, setText] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  // Enter saves and then moves on, which also fires blur before the next render. The ref keeps that from saving twice.
  const pending = useRef<string | null>(null);
  const setDraft = (text: string | null) => {
    pending.current = text;
    setText(text);
  };

  const save = () => {
    if (pending.current === null) return true;
    const problem = onCommit(pending.current);
    setWrong(problem !== null);
    if (problem) onProblem(problem);
    else setDraft(null);
    return !problem;
  };
  const key = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setDraft(null);
      setWrong(false);
      return;
    }
    const by = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' || event.key === 'Enter' ? 1 : 0;
    if (!by) return;
    event.preventDefault();
    if (save()) onMove(by);
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      data-at={at}
      aria-label={label}
      aria-invalid={wrong}
      className={sample && draft === null ? 'sample' : undefined}
      value={draft ?? plain(value)}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={save}
      onKeyDown={key}
      onPaste={(e) => {
        if (onPaste(e)) setDraft(null);
      }}
    />
  );
}
