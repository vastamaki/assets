import { type Node, newId, type Paint, type Point, type Shape, still, type Token } from "@vastamaki/assets";
import { corner, smooth, type XY } from "./geometry";

export const swatches: Token[] = [
  "paper",
  "sand",
  "wood-cut",
  "wood",
  "bark",
  "wood-dark",
  "glow",
  "flame",
  "red",
  "blossom",
  "pink",
  "floor",
  "lily",
  "pine",
  "spruce",
  "water",
  "water-3",
  "rock",
  "stone",
  "ink",
];

const lines: Partial<Record<Token, Token>> = {
  pine: "pine-line",
  spruce: "spruce-line",
  blossom: "blossom-line",
  floor: "hill-line",
  lily: "reed",
  water: "shore",
  "water-3": "shore",
};

const lineOf = (colour: Paint): Paint => lines[colour as Token] ?? "ink";
export const isShape = (node: Node): node is Shape =>
  node.kind === "rect" || node.kind === "ellipse" || node.kind === "path";
export const isLine = (node: Node) => node.kind === "path" && !node.closed && node.fill === "none";

export function tinted(node: Node, colour: Paint): Node {
  if (node.kind === "group") return { ...node, children: node.children.map((child) => tinted(child, colour)) };
  if (node.kind === "text") return { ...node, fill: colour === "none" ? "ink" : colour };
  if (!isShape(node)) return node;
  if (isLine(node)) {
    const stroke = colour === "none" || colour === "paper" ? "ink" : lineOf(colour) === "ink" ? colour : lineOf(colour);
    return { ...node, stroke, width: node.width || 2 };
  }
  if (colour === "none")
    return { ...node, fill: "none", stroke: node.stroke === "none" ? "ink" : node.stroke, width: node.width || 2 };
  return { ...node, fill: colour, stroke: node.stroke === "none" ? "none" : lineOf(colour) };
}

export function outlined(node: Node, on: boolean): Node {
  if (node.kind === "group") return { ...node, children: node.children.map((child) => outlined(child, on)) };
  if (!isShape(node)) return node;
  return on ? { ...node, stroke: lineOf(node.fill), width: node.width || 2 } : { ...node, stroke: "none" };
}

export function colourOf(node: Node): Paint | null {
  if (node.kind === "text") return node.fill;
  if (!isShape(node)) return null;
  return isLine(node) ? node.stroke : node.fill;
}

const line = { fill: "paper", stroke: "ink", width: 2 } as const;
const closed = (name: string, points: Point[]) => ({ ...line, kind: "path", name, points, closed: true }) as const;
const ring = (count: number, radius: (index: number) => number, turn = -Math.PI / 2): XY[] =>
  Array.from({ length: count }, (_, index) => {
    const angle = turn + (index / count) * Math.PI * 2;
    return [
      Math.round(Math.cos(angle) * radius(index) * 10) / 10,
      Math.round(Math.sin(angle) * radius(index) * 10) / 10,
    ];
  });

export const blocks = [
  { ...line, kind: "ellipse", name: "Circle", rx: 20, ry: 20 },
  { ...line, kind: "ellipse", name: "Oval", rx: 30, ry: 15 },
  { ...line, kind: "rect", name: "Box", w: 40, h: 30, r: 3 },
  { ...line, kind: "rect", name: "Pill", w: 60, h: 20, r: 10 },
  closed("Triangle", [corner(0, -20), corner(20, 20), corner(-20, 20)]),
  closed("Dome", [
    { ...corner(-20, 10), bx: 0, by: -26.67 },
    { ...corner(20, 10), ax: 0, ay: -26.67 },
  ]),
  closed("Hill", [
    { ...corner(-40, 10), bx: 12, by: -18 },
    { x: 0, y: -10, ax: -18, ay: 0, bx: 18, by: 0 },
    { ...corner(40, 10), ax: -12, ay: -18 },
  ]),
  closed("Drop", [
    corner(0, -25),
    { x: 15, y: 8, ax: 0, ay: -12, bx: 0, by: 9.4 },
    { x: 0, y: 25, ax: 9, ay: 0, bx: -9, by: 0 },
    { x: -15, y: 8, ax: 0, ay: 9.4, bx: 0, by: -12 },
  ]),
  closed(
    "Blob",
    smooth(
      ring(6, (index) => (index % 2 ? 19 : 25), 0.3),
      true,
    ),
  ),
  closed(
    "Star",
    ring(10, (index) => (index % 2 ? 10 : 23)).map(([x, y]) => corner(x, y)),
  ),
  { ...line, fill: "none", kind: "path", name: "Line", points: [corner(-20, 0), corner(20, 0)], closed: false },
  { kind: "text", name: "Lettering", text: "hello", size: 18, fill: "ink" },
] as const;

export type Block = (typeof blocks)[number];

export const classNames = (node: { attrs?: Record<string, string> }) =>
  node.attrs?.class?.split(/\s+/).filter(Boolean) ?? [];

export function withAttr<T extends { attrs?: Record<string, string> }>(node: T, name: string, value?: string): T {
  const { [name]: _was, ...rest } = node.attrs ?? {};
  const attrs = value ? { ...rest, [name]: value } : rest;
  const { attrs: _attrs, ...bare } = node;
  return (Object.keys(attrs).length ? { ...bare, attrs } : bare) as T;
}

export type Visibility = "always" | "light" | "dark";

export const visibilityOf = (node: Node): Visibility => {
  const classes = classNames(node);
  return classes.includes("a-dark") ? "dark" : classes.includes("a-light") ? "light" : "always";
};

export function withVisibility<T extends Node>(node: T, visibility: Visibility): T {
  const kept = classNames(node).filter((name) => name !== "a-dark" && name !== "a-light");
  if (visibility !== "always") kept.push(`a-${visibility}`);
  return withAttr(node, "class", kept.join(" "));
}

export function fromBlock(block: Block, x: number, y: number, colour: Paint): Node {
  const node = {
    ...still,
    ...block,
    id: newId(),
    keys: [],
    x,
    y,
    ...("points" in block ? { points: block.points.map((point) => ({ ...point })) } : {}),
  } as Node;
  return colour === "paper" || node.kind === "text" ? node : tinted(node, colour);
}
