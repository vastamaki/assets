import type { Doc, Node, Paint, Pose } from "@vastamaki/assets";
import { createContext, useContext } from "react";

export type Tool = "select" | "rect" | "ellipse" | "line" | "pen" | "pencil";

export interface Editing {
  doc: Doc;
  set: (doc: Doc, moving?: boolean) => void;
  mark: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  edit: (id: string, to: (node: Node) => Node, moving?: boolean) => void;
  pose: (id: string, patch: Partial<Pose>, moving?: boolean) => void;
  seen: (node: Node) => Pose;
  reposed: (node: Node, patch: Partial<Pose>) => Node;
  selection: string[];
  select: (ids: string[]) => void;
  scope: string | null;
  setScope: (id: string | null) => void;
  shaping: string | null;
  setShaping: (id: string | null) => void;
  point: number | null;
  setPoint: (index: number | null) => void;
  tool: Tool;
  setTool: (tool: Tool) => void;
  clock: number;
  playing: boolean;
  setPlaying: (playing: boolean) => void;
  colour: Paint;
  setColour: (colour: Paint) => void;
  step: number | null;
  setStep: (index: number | null) => void;
  openStep: (id: string, index: number) => void;
  /** The drawing waiting for a click on what it should hang off. */
  hanging: string | null;
  setHanging: (id: string | null) => void;
  actions: Actions;
}

export interface Actions {
  duplicate: () => void;
  mirror: () => void;
  remove: () => void;
  group: () => void;
  ungroup: () => void;
  layer: (to: "up" | "down") => void;
  remix: () => void;
}

export const EditingContext = createContext<Editing | null>(null);

export function useEditing(): Editing {
  const editing = useContext(EditingContext);
  if (!editing) throw new Error("used outside the editor");
  return editing;
}
