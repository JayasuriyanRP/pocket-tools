import { useState } from 'react';

export function useEditorHistory<T>(initial: T) {
  const [history, setHistory] = useState({
    current: initial,
    past: [] as T[],
    future: [] as T[],
  });
  return {
    value: history.current,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    change(value: T) {
      setHistory((previous) => ({
        current: value,
        past: [...previous.past.slice(-29), previous.current],
        future: [],
      }));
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
