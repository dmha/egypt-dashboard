/** Choosing, dropping or pasting a file, and the list of what is wrong in it. Shared by every import. */
import { useState, type ReactNode } from 'react';
import type { RowError } from '../model/csv';

const MAX_BYTES = 8_000_000;
const SHOWN = 8;

interface Props {
  children?: ReactNode;
  placeholder: string;
  onText: (text: string, name: string) => void;
  onProblem: (message: string, name: string) => void;
}

export function DropFile({ placeholder, onText, onProblem }: Props) {
  const [over, setOver] = useState(false);
  const [text, setText] = useState('');

  const open = async (file: File | undefined) => {
    if (!file) return;
    const problem = (message: string) => onProblem(message, file.name);
    if (file.size > MAX_BYTES) return problem('This file is over 8 MB. Split it into smaller files.');
    const content = await file.text();
    if (content.startsWith('PK'))
      return problem(
        'This is an Excel workbook. In Excel, use Save As and choose CSV UTF-8, or copy the cells and paste them below.',
      );
    if (content.includes('\ufffd'))
      return problem('Some letters in this file cannot be read. Save it again as CSV UTF-8.');
    onText(content.replace(/^\ufeff/, ''), file.name);
  };

  return (
    <>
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
        <b>Choose a file</b> or drop it here. It is read in this browser and is not uploaded.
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
        <summary>Or paste cells from a spreadsheet</summary>
        <textarea
          aria-label="Lines to import"
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
        />
        <button
          type="button"
          className="quiet"
          disabled={!text.trim()}
          onClick={() => onText(text, 'Pasted lines')}
        >
          Check the lines
        </button>
      </details>
    </>
  );
}

export function Problem({ name, text }: { name: string; text: string }) {
  return text ? (
    <p className="problem" role="alert">
      {name && <b dir="auto">{name}: </b>}
      {text}
    </p>
  ) : null;
}

export function LineErrors({ errors }: { errors: RowError[] }) {
  return errors.length ? (
    <ul className="errors">
      {errors.slice(0, SHOWN).map((e) => (
        <li key={e.line}>
          <b>Line {e.line}:</b> {e.message}.
        </li>
      ))}
      {errors.length > SHOWN && <li>and {errors.length - SHOWN} more</li>}
    </ul>
  ) : null;
}

export function Modes({
  value,
  onChange,
}: {
  value: 'replace' | 'update';
  onChange: (v: 'replace' | 'update') => void;
}) {
  return (
    <fieldset className="modes">
      <legend className="vh">What to do with what is already here</legend>
      {(
        [
          ['replace', 'Replace everything here with this file'],
          ['update', 'Keep what is here, and add or update the lines in this file'],
        ] as const
      ).map(([mode, text]) => (
        <label key={mode}>
          <input type="radio" name="mode" checked={value === mode} onChange={() => onChange(mode)} /> {text}
        </label>
      ))}
    </fieldset>
  );
}
