/** The Edit page: sales, market check and settings, with one Undo for all of them. */
import * as edit from '../model/edit';
import type { Dataset } from '../model/types';
import { MarketData } from './MarketData';
import { SalesData } from './SalesData';
import { SettingsView } from './SettingsView';
import { saveFile } from './saveFile';

export type SaveState = 'none' | 'saved' | 'failed';

export interface EditorProps {
  data: Dataset;
  onChange: (data: Dataset, label: string) => void;
  onProblem: (message: string) => void;
  /** Runs a change and says why when it can't be made. Returns whether it worked. */
  change: (make: () => Dataset, label: string) => boolean;
  download: (name: string, text: string) => void;
}

interface Props {
  data: Dataset;
  /** The part of the address after #data, such as ['market', 'places']. */
  path: string[];
  saveState: SaveState;
  onChange: EditorProps['onChange'];
  onProblem: EditorProps['onProblem'];
  undo?: { label: string; run: () => void };
  redo?: { label: string; run: () => void };
}

const TABS = [
  ['', 'Sales', 'Your sales, channels and plan'],
  ['market', 'Market check', 'What you see in the market'],
  ['settings', 'Settings', 'Name, limits and backup'],
] as const;

export function DataView({ data, path, saveState, onChange, onProblem, undo, redo }: Props) {
  const tab = TABS.find(([id]) => id === path[0]) ?? TABS[0];
  const editor: EditorProps = {
    data,
    onChange,
    onProblem,
    change: (make, label) => {
      try {
        onChange(make(), label);
        return true;
      } catch (error) {
        if (!(error instanceof edit.EditError)) throw error;
        onProblem(error.message);
        return false;
      }
    },
    download: (name, text) =>
      void saveFile(name, text, name.endsWith('.json') ? 'application/json' : 'text/csv').catch(() =>
        onProblem('The file was not saved.'),
      ),
  };

  return (
    <>
      <header className="low">
        <div className="w hero one">
          <h1>{tab[2]}</h1>
          <p className="notice">
            {saveState === 'failed' ? (
              <>
                <b>This browser did not keep your changes.</b> Save a backup in Settings before you close the
                page.
              </>
            ) : (
              <>
                <b>{saveState === 'saved' ? 'Saved in this browser.' : 'Changes save by themselves.'}</b> Your
                changes stay on this device, and nobody else who opens this page sees them.
              </>
            )}
          </p>
        </div>
      </header>
      <nav aria-label="What to edit">
        <div className="w tools">
          <ul className="tabs">
            {TABS.map(([id, name]) => (
              <li key={id}>
                <a href={`#data${id && `/${id}`}`} aria-current={id === tab[0] ? 'page' : undefined}>
                  {name}
                </a>
              </li>
            ))}
          </ul>
          <span className="gap" />
          <button type="button" disabled={!undo} title={undo?.label} onClick={undo?.run}>
            Undo
          </button>
          <button type="button" disabled={!redo} title={redo?.label} onClick={redo?.run}>
            Redo
          </button>
        </div>
      </nav>
      <main className="w">
        {tab[0] === '' && <SalesData {...editor} />}
        {tab[0] === 'market' && <MarketData {...editor} section={path[1]} />}
        {tab[0] === 'settings' && <SettingsView {...editor} />}
      </main>
    </>
  );
}
