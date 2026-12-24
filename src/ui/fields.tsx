/** Boxes that save when they are left, and go back to the old value when the new one can't be used. */
import { useState } from 'react';
import { parseNumber } from '../model/numbers';
import { plain } from './format';

interface TextProps {
  label: string;
  value: string;
  sample?: boolean;
  long?: boolean;
  placeholder?: string;
  /** Names to choose from while typing. */
  list?: string;
  /** Returns false when the text was refused. */
  onCommit: (text: string) => boolean;
}

export function TextInput({ label, value, sample, long, placeholder, list, onCommit }: TextProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const save = () => {
    if (draft !== null && draft.trim() !== value) onCommit(draft);
    setDraft(null);
  };
  const Tag = long ? 'textarea' : 'input';
  return (
    <Tag
      {...(long ? { rows: 2 } : { type: 'text', list })}
      dir="auto"
      autoComplete="off"
      aria-label={label}
      placeholder={placeholder}
      className={sample && draft === null ? 'sample' : undefined}
      value={draft ?? value}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !long) e.currentTarget.blur();
        if (e.key === 'Escape') setDraft(null);
      }}
    />
  );
}

export function NumberInput({
  label,
  value,
  sample,
  percent = false,
  placeholder,
  onCommit,
  onProblem,
}: {
  label: string;
  value: number | null;
  sample?: boolean;
  percent?: boolean;
  placeholder?: string;
  onCommit: (value: number | null) => boolean;
  onProblem: (message: string) => void;
}) {
  return (
    <TextInput
      label={label}
      value={plain(value)}
      sample={sample}
      placeholder={placeholder}
      onCommit={(text) => {
        const number = parseNumber(text, percent);
        if (number.ok) return onCommit(number.value);
        onProblem(`“${text.trim()}” ${number.reason}.`);
        return false;
      }}
    />
  );
}
