import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { startDataset } from '../data/sample';
import { history, startHistory } from '../model/history';
import { basis } from '../model/marketFacts';
import type { DataStore } from '../model/storage';
import type { Dataset } from '../model/types';
import { DataView, type SaveState } from './DataView';
import { GuideView } from './GuideView';
import { MarketView } from './MarketView';
import { Present } from './Present';
import { SalesView } from './SalesView';
import { MoneyProvider, moneyFormat } from './format';
import { MixedFindings, Tooltip } from './parts';
import { START_FILTER, resolveFilter } from './salesFilter';

const VIEWS = [
  ['market', 'Market check'],
  ['sales', 'Sales'],
  ['data', 'Edit'],
  ['guide', 'Guide'],
] as const;
type ViewId = (typeof VIEWS)[number][0] | 'present';
/** #data/market/places is the view "data" with the path ['market', 'places']. */
function readAddress(): { view: ViewId; path: string[] } {
  const [first, ...path] = location.hash.slice(1).split('/').filter(Boolean);
  if (first === 'present') return { view: 'present', path };
  return { view: VIEWS.find(([id]) => id === first)?.[0] ?? 'market', path };
}

export function App({ store, saved }: { store: DataStore; saved: Dataset | null }) {
  const [{ view, path }, setAddress] = useState(readAddress);
  const shown = useRef(view);
  const [state, dispatch] = useReducer(history, null, () => startHistory(saved ?? startDataset()));
  const [saveState, setSaveState] = useState<SaveState>(saved ? 'saved' : 'none');
  const [note, setNote] = useState<{ text: string; problem?: boolean } | null>(null);
  const [choice, setChoice] = useState(START_FILTER);
  const data = state.present;

  useEffect(() => {
    const follow = () => {
      const next = readAddress();
      setAddress(next);
      setNote((old) => (old?.problem ? null : old));
      if (next.view !== shown.current) window.scrollTo?.(0, 0);
      shown.current = next.view;
    };
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, []);

  // A plain confirmation goes away by itself. A problem stays until it is closed.
  useEffect(() => {
    if (!note || note.problem) return;
    const timer = setTimeout(() => setNote(null), 8000);
    return () => clearTimeout(timer);
  }, [note]);

  const { title, currency } = data.settings;
  const money = useMemo(() => moneyFormat(currency), [currency]);
  useEffect(() => {
    document.title = `${title}: dashboard`;
  }, [title]);

  // Saves after a change, never on first load, so an untouched page leaves nothing behind.
  const touched = state.past.length > 0 || state.future.length > 0;
  useEffect(() => {
    if (!touched) return;
    let current = true;
    void store.save(data).then((ok) => {
      if (current) setSaveState(ok ? 'saved' : 'failed');
    });
    return () => {
      current = false;
    };
  }, [store, data, touched]);

  const change = useCallback((next: Dataset, label: string) => {
    dispatch({ type: 'change', data: next, label });
    setNote({ text: `${label}.` });
  }, []);
  const problem = useCallback((text: string) => setNote({ text, problem: true }), []);
  const step = (type: 'undo' | 'redo', label: string) => {
    dispatch({ type });
    setNote({ text: `${type === 'undo' ? 'Undone' : 'Done again'}: ${label}.` });
  };
  const back = state.past.at(-1);
  const forward = state.future.at(-1);

  return (
    <MoneyProvider value={money}>
      <MixedFindings.Provider value={basis(data.market).checked > 0}>
        {view === 'present' && <Present data={data} step={Number(path[0]) || 1} />}
        {view !== 'present' && (
          <div className="brand">
            <div className="w">
              <b dir="auto">{title}</b>
              <ul>
                {VIEWS.map(([id, name]) => (
                  <li key={id}>
                    <a href={`#${id}`} aria-current={view === id ? 'page' : undefined}>
                      {name}
                    </a>
                  </li>
                ))}
              </ul>
              <a className="go" href="#present/1">
                Present
              </a>
            </div>
          </div>
        )}
        {view === 'market' && <MarketView data={data} />}
        {view === 'guide' && <GuideView data={data} />}
        {view === 'sales' && (
          <SalesView data={data} choice={choice} onChoice={setChoice} filter={resolveFilter(data, choice)} />
        )}
        {view === 'data' && (
          <DataView
            data={data}
            path={path}
            saveState={saveState}
            onChange={change}
            onProblem={problem}
            undo={back && { label: back.label, run: () => step('undo', back.label) }}
            redo={forward && { label: forward.label, run: () => step('redo', forward.label) }}
          />
        )}
        <div
          className="note"
          role="status"
          data-show={note ? '' : undefined}
          data-problem={note?.problem ? '' : undefined}
        >
          {note && (
            <>
              <span>{note.text}</span>
              {!note.problem && back && !note.text.startsWith('Undone') && (
                <button type="button" onClick={() => step('undo', back.label)}>
                  Undo
                </button>
              )}
              <button type="button" onClick={() => setNote(null)}>
                Close
              </button>
            </>
          )}
        </div>
        <Tooltip />
      </MixedFindings.Provider>
    </MoneyProvider>
  );
}
