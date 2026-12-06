import type { Doc } from "@vastamaki/assets";
import { useCallback, useReducer } from "react";

const LIMIT = 80;

interface History {
  past: Doc[];
  doc: Doc;
  future: Doc[];
}

type Change =
  | { type: "set"; doc: Doc }
  | { type: "move"; doc: Doc }
  | { type: "mark" }
  | { type: "undo" }
  | { type: "redo" };

function reduce(state: History, change: Change): History {
  switch (change.type) {
    case "set":
      return { past: [...state.past.slice(-LIMIT), state.doc], doc: change.doc, future: [] };
    case "move":
      return { ...state, doc: change.doc };
    case "mark":
      return { past: [...state.past.slice(-LIMIT), state.doc], doc: state.doc, future: [] };
    case "undo": {
      const before = state.past.at(-1);
      return before ? { past: state.past.slice(0, -1), doc: before, future: [state.doc, ...state.future] } : state;
    }
    case "redo": {
      const [after, ...rest] = state.future;
      return after ? { past: [...state.past, state.doc], doc: after, future: rest } : state;
    }
  }
}

export function useHistory(start: Doc) {
  const [{ doc, past, future }, dispatch] = useReducer(reduce, { past: [], doc: start, future: [] });
  const set = useCallback((next: Doc, moving = false) => dispatch({ type: moving ? "move" : "set", doc: next }), []);
  const mark = useCallback(() => dispatch({ type: "mark" }), []);
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);
  return { doc, set, mark, undo, redo, canUndo: past.length > 0, canRedo: future.length > 0 };
}
