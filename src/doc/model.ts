import { type AssetId, byId } from "../generated/catalog";
import type { Bend } from "./bend";
import type { Motion } from "./moves";

export type Paint = string;

export interface Pose {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  opacity: number;
}

export type Ease = "linear" | "ease" | "in" | "out" | "hold";

export interface Key extends Pose {
  t: number;
  ease: Ease;
}

interface Common extends Pose {
  id: string;
  name: string;
  hidden?: boolean;
  keys: Key[];
  motion?: Motion;
  loop?: "back" | "over";
  delay?: number;
  shadow?: boolean;
  attrs?: Record<string, string>;
  /** How the drawing bends and what it hangs off: see `bend.ts`. */
  bend?: Bend;
}

export interface Style {
  fill: Paint;
  stroke: Paint;
  width: number;
}

export interface RectNode extends Common, Style {
  kind: "rect";
  w: number;
  h: number;
  r: number;
}

export interface EllipseNode extends Common, Style {
  kind: "ellipse";
  rx: number;
  ry: number;
}

export interface Point {
  x: number;
  y: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r?: number;
}

export interface PathNode extends Common, Style {
  kind: "path";
  points: Point[];
  closed: boolean;
}

export interface KitNode extends Common {
  kind: "kit";
  asset: AssetId;
}

export interface GroupNode extends Common {
  kind: "group";
  children: Node[];
}

export interface RawNode extends Common {
  kind: "raw";
  markup: string;
  box: [number, number, number, number];
}

export interface TextNode extends Common {
  kind: "text";
  text: string;
  size: number;
  fill: Paint;
}

export type Shape = RectNode | EllipseNode | PathNode;
export type Node = Shape | KitNode | GroupNode | RawNode | TextNode;

export const grounds = {
  paper: "var(--a-page)",
  meadow: "var(--a-floor)",
  water: "var(--a-water)",
  none: "none",
} as const;
export type Ground = keyof typeof grounds;

export interface Doc {
  v: 1;
  name: string;
  w: number;
  h: number;
  ground: Ground;
  dark: boolean;
  duration: number;
  shadow?: boolean;
  nodes: Node[];
}

let created = 0;
export const newId = () => `n${Date.now().toString(36)}${(created++).toString(36)}`;

export const still: Pose = { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 };

export const plain: Style = { fill: "paper", stroke: "ink", width: 2 };

export function blank(name = "Untitled", w = 200, h = 150): Doc {
  return { v: 1, name, w, h, ground: "paper", dark: false, duration: 4, shadow: true, nodes: [] };
}

const valid = (node: Node): boolean =>
  Array.isArray(node.keys) &&
  (node.kind !== "kit" || node.asset in byId) &&
  (node.kind !== "group" || node.children.every(valid));

/**
 * Kit pieces that were renamed when the fish were redrawn in 0.3: the swimming
 * fish lost "-swimming", and the old still fish became the new swimming ones.
 */
export const renamedAssets: Readonly<Record<string, string>> = {
  "koi-swimming": "koi",
  "koi-showa-swimming": "koi-showa",
  "koi-tancho-swimming": "koi-tancho",
  "koi-ogon-swimming": "koi-ogon",
  "minnow-swimming": "minnow",
};

/** Kit pieces that are gone: the old fish tails, now part of each fish. */
const goneAssets = new Set(["koi-tail", "koi-ogon-tail", "minnow-tail"]);

/** A saved drawing's nodes with renamed pieces under their new names and gone ones left out. */
function upgrade(nodes: Node[]): Node[] {
  return nodes.flatMap((node): Node[] => {
    if (node.kind === "kit") {
      if (goneAssets.has(node.asset)) return [];
      const asset = renamedAssets[node.asset];
      return [asset ? ({ ...node, asset } as Node) : node];
    }
    if (node.kind === "group") return [{ ...node, children: upgrade(node.children) }];
    return [node];
  });
}

export function parseDoc(text: string): Doc | null {
  try {
    const renamed = text.replace(/\ba-night\b/g, "a-dark").replace(/\ba-day\b/g, "a-light");
    const doc = JSON.parse(renamed) as Doc & { night?: boolean };
    if (doc && "night" in doc) {
      doc.dark = !!doc.night;
      delete doc.night;
    }
    if (doc?.v !== 1 || !Array.isArray(doc.nodes) || !Number.isFinite(doc.w) || !Number.isFinite(doc.h)) return null;
    doc.nodes = upgrade(doc.nodes);
    return doc.nodes.every(valid) ? doc : null;
  } catch {
    return null;
  }
}
