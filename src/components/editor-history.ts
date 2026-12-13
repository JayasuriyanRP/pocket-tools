import { useState } from 'react';
import type { EditorHistoryState } from '../types/editor.ts';

export function useEditorHistory<T>(initial: T) {
  const [history, setHistory] = useState<EditorHistoryState<T>>({
    current: initial,
    past: [],
    future: [],
  });
  function advance(previous: EditorHistoryState<T>, current: T) {
    return {
      current,
      past: [...previous.past.slice(-29), previous.current],
      future: [],
    };
  }
  return {
    value: history.current,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    change(value: T) {
      setHistory((previous) => advance(previous, value));
    },
    update(updater: (current: T) => T) {
      setHistory((previous) => advance(previous, updater(previous.current)));
    },
    reset(value: T) {
      setHistory({ current: value, past: [], future: [] });
    },
    undo() {
      setHistory((previous) => {
        if (!previous.past.length) return previous;
        return {
          current: previous.past[previous.past.length - 1],
          past: previous.past.slice(0, -1),
          future: [previous.current, ...previous.future],
        };
      });
    },
    redo() {
      setHistory((previous) => {
        if (!previous.future.length) return previous;
        return {
          current: previous.future[0],
          past: [...previous.past, previous.current],
          future: previous.future.slice(1),
        };
      });
    },
  };
}
