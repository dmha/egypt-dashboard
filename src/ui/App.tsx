import { useCallback, useEffect, useReducer, useState } from 'react';
import { sampleDataset } from '../data/sample';
import { history, startHistory } from '../model/history';
import type { DataStore } from '../model/storage';
import type { Dataset } from '../model/types';
import { DataView, type SaveState } from './DataView';
import { MarketView } from './MarketView';
import { SalesView } from './SalesView';
import { Tooltip } from './parts';
import { START_FILTER, resolveFilter } from './salesFilter';

const VIEWS = [
  ['market', 'Market check'],
  ['sales', 'Sales'],
  ['data', 'Data'],
] as const;
type ViewId = (typeof VIEWS)[number][0];
const viewFromAddress = (): ViewId => VIEWS.find(([id]) => `#${id}` === location.hash)?.[0] ?? 'market';

export function App({ store, saved }: { store: DataStore; saved: Dataset | null }) {
  const [view, setView] = useState(viewFromAddress);
  const [state, dispatch] = useReducer(history, null, () => startHistory(saved ?? sampleDataset()));
  const [saveState, setSaveState] = useState<SaveState>(saved ? 'saved' : 'none');
  const [note, setNote] = useState<{ text: string; problem?: boolean } | null>(null);
  const [choice, setChoice] = useState(START_FILTER);
  const data = state.present;

  useEffect(() => {
    const follow = () => {
      setView(viewFromAddress());
      setNote(null);
      window.scrollTo?.(0, 0);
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
    <>
      <div className="brand">
        <div className="w">
          <b>Arise Zero, Egypt</b>
          <ul>
            {VIEWS.map(([id, name]) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={view === id ? 'page' : undefined}>
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {view === 'market' && <MarketView />}
      {view === 'sales' && (
        <SalesView data={data} choice={choice} onChoice={setChoice} filter={resolveFilter(data, choice)} />
      )}
      {view === 'data' && (
        <DataView
          data={data}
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
    </>
  );
}
