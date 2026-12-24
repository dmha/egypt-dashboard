import { useEffect, useRef, useState } from 'react';
import { applyImport, readSalesCsv, type ImportResult } from '../model/csv';
import { sameName } from '../model/edit';
import { readDataset } from '../model/storage';
import type { Dataset } from '../model/types';
import { longDate, shortDate } from '../model/weeks';
import { DropFile, LineErrors, Modes, Problem } from './DropFile';

interface Props {
  data: Dataset;
  onChange: (data: Dataset, label: string) => void;
  onClose: () => void;
}

export function ImportPanel({ data, onChange, onClose }: Props) {
  const panel = useRef<HTMLElement>(null);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [mode, setMode] = useState<'replace' | 'update'>('replace');

  // The Import button stays in view while the page scrolls, so the panel can open above what is on screen.
  useEffect(() => {
    // Some browsers return a promise here, which React must not take for a cleanup.
    void panel.current?.scrollIntoView?.({ block: 'center' });
  }, []);

  const read = (source: string, from: string) => {
    setName(from);
    const next = readSalesCsv(source);
    setProblem(next.fatal ?? '');
    setResult(next.fatal ? null : next);
  };

  const open = (content: string, from: string) => {
    setResult(null);
    setProblem('');
    setName(from);
    if (/^\s*\{/.test(content)) return openBackup(content);
    read(content, from);
  };

  const openBackup = (content: string) => {
    let backup: Dataset | null = null;
    try {
      backup = readDataset(JSON.parse(content));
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
            A backup opens here too.
          </p>
        </div>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
      <DropFile
        placeholder="week,channel,product,sales"
        onText={open}
        onProblem={(message, from) => {
          setResult(null);
          setName(from);
          setProblem(message);
        }}
      />
      <Problem name={name} text={problem} />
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
          <LineErrors errors={result.errors} />
          {good > 0 && (
            <>
              <Modes value={mode} onChange={setMode} />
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
