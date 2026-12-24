import { useEffect, useRef, useState } from 'react';
import { applyImport, readSalesCsv, type ImportResult } from '../model/csv';
import { sameName } from '../model/edit';
import { readDataset } from '../model/storage';
import type { Dataset } from '../model/types';
import { longDate, shortDate } from '../model/weeks';

const MAX_BYTES = 8_000_000;
const SHOWN = 8;

interface Props {
  data: Dataset;
  onChange: (data: Dataset, label: string) => void;
  onClose: () => void;
}

export function ImportPanel({ data, onChange, onClose }: Props) {
  const panel = useRef<HTMLElement>(null);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [mode, setMode] = useState<'replace' | 'update'>('replace');
  const [over, setOver] = useState(false);

  // The Import button stays in view while the page scrolls, so the panel can open above what is on screen.
  useEffect(() => panel.current?.scrollIntoView?.({ block: 'center' }), []);

  const read = (source: string, from: string) => {
    setName(from);
    const next = readSalesCsv(source);
    setProblem(next.fatal ?? '');
    setResult(next.fatal ? null : next);
  };

  const open = async (file: File | undefined) => {
    if (!file) return;
    setResult(null);
    setProblem('');
    setName(file.name);
    if (file.size > MAX_BYTES) return setProblem('This file is over 8 MB. Split it into smaller files.');
    const content = await file.text();
    if (content.startsWith('PK'))
      return setProblem(
        'This is an Excel workbook. In Excel, use Save As and choose CSV UTF-8, then import that file.',
      );
    if (/^\ufeff?\s*\{/.test(content)) return openBackup(content);
    if (content.includes('\ufffd'))
      return setProblem('Some letters in this file cannot be read. Save it again as CSV UTF-8.');
    read(content, file.name);
  };

  const openBackup = (content: string) => {
    let backup: Dataset | null = null;
    try {
      backup = readDataset(JSON.parse(content.replace(/^\ufeff/, '')));
    } catch {
      /* handled below */
    }
    if (!backup) return setProblem('This backup does not fit this dashboard.');
    onChange(backup, 'Opened a backup');
    onClose();
  };

  const weeks = result?.entries.map((e) => e.week).sort() ?? [];
  const names = (pick: 'channel' | 'product') => {
    const list: string[] = [];
    for (const e of result?.entries ?? []) if (!list.some((n) => sameName(n, e[pick]))) list.push(e[pick]);
    return list;
  };
  const isNew = (kind: 'channels' | 'products', item: string) =>
    !data[kind].some((x) => sameName(x.name, item));
  const good = result?.entries.length ?? 0;

  return (
    <section ref={panel} className="box import" aria-label="Import a file">
      <div className="head">
        <div>
          <h2>Import your numbers</h2>
          <p className="sub">
            A CSV file with one line for each week, channel and product. Daily lines are added up into weeks.
          </p>
        </div>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
      <label
        className={`drop${over ? ' over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void open(e.dataTransfer.files[0]);
        }}
      >
        <b>Choose a file</b> or drop it here. The file is read in this browser and is not uploaded.
        <input
          type="file"
          accept=".csv,.tsv,.txt,.json"
          aria-label="Choose a file"
          onChange={(e) => {
            void open(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      <details className="paste">
        <summary>Or paste the lines</summary>
        <textarea
          aria-label="Lines to import"
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="week,channel,product,sales_egp"
        />
        <button
          type="button"
          className="quiet"
          disabled={!text.trim()}
          onClick={() => read(text, 'Pasted lines')}
        >
          Check the lines
        </button>
      </details>

      {problem && (
        <p className="problem" role="alert">
          {name && <b dir="auto">{name}: </b>}
          {problem}
        </p>
      )}
      {result && (
        <div className="checked" role="status">
          <p>
            <b dir="auto">{name}</b>: {good} {good === 1 ? 'line' : 'lines'} ready
            {result.errors.length > 0 && (
              <>
                , <b className="dn">{result.errors.length} left out</b>
              </>
            )}
            {result.combined > 0 && <>, {result.combined} added into the same week</>}.
          </p>
          {good > 0 && (
            <ul className="facts">
              <li>
                <b>Weeks:</b>{' '}
                {weeks[0] === weeks.at(-1)
                  ? longDate(weeks[0]!)
                  : `${shortDate(weeks[0]!)} to ${longDate(weeks.at(-1)!)}`}
              </li>
              <li>
                <b>Channels:</b>{' '}
                {names('channel')
                  .map((n) => `${n}${isNew('channels', n) ? ' (new)' : ''}`)
                  .join(', ')}
              </li>
              <li>
                <b>Products:</b>{' '}
                {names('product')
                  .map((n) => `${n}${isNew('products', n) ? ' (new)' : ''}`)
                  .join(', ')}
              </li>
            </ul>
          )}
          {result.errors.length > 0 && (
            <ul className="errors">
              {result.errors.slice(0, SHOWN).map((e) => (
                <li key={e.line}>
                  <b>Line {e.line}:</b> {e.message}.
                </li>
              ))}
              {result.errors.length > SHOWN && <li>and {result.errors.length - SHOWN} more</li>}
            </ul>
          )}
          {good > 0 && (
            <>
              <fieldset className="modes">
                <legend className="vh">What to do with the numbers already here</legend>
                <label>
                  <input
                    type="radio"
                    name="mode"
                    checked={mode === 'replace'}
                    onChange={() => setMode('replace')}
                  />{' '}
                  Replace everything here with this file
                </label>
                <label>
                  <input
                    type="radio"
                    name="mode"
                    checked={mode === 'update'}
                    onChange={() => setMode('update')}
                  />{' '}
                  Keep what is here, and update the lines in this file
                </label>
              </fieldset>
              <button
                type="button"
                className="main"
                onClick={() => {
                  onChange(
                    applyImport(data, result.entries, mode),
                    `Imported ${good} ${good === 1 ? 'line' : 'lines'}`,
                  );
                  onClose();
                }}
              >
                Import {good} {good === 1 ? 'line' : 'lines'}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
