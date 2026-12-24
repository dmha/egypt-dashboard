import type { Dataset } from './types';

const LIMIT = 100;

export interface History {
  past: { data: Dataset; label: string }[];
  present: Dataset;
  future: { data: Dataset; label: string }[];
}

export type Action = { type: 'change'; data: Dataset; label: string } | { type: 'undo' } | { type: 'redo' };

export const startHistory = (present: Dataset): History => ({ past: [], present, future: [] });

export function history(state: History, action: Action): History {
  if (action.type === 'change') {
    if (action.data === state.present) return state;
    return {
      past: [...state.past, { data: state.present, label: action.label }].slice(-LIMIT),
      present: action.data,
      future: [],
    };
  }
  const [from, to] = action.type === 'undo' ? (['past', 'future'] as const) : (['future', 'past'] as const);
  const step = state[from].at(-1);
  if (!step) return state;
  return {
    ...state,
    [from]: state[from].slice(0, -1),
    [to]: [...state[to], { data: state.present, label: step.label }],
    present: step.data,
  };
}
