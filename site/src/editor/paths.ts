import { type Box, type Node, newId, type Paint, type PathNode, type Point, plain, still } from "@vastamaki/assets";
import { corner, distance, freehand, type Line, recenter, round2, simplify, snap, tidy, type XY } from "./geometry";
import { HALF } from "./snapping";
import { tinted } from "./style";

export const stretched = (points: readonly Point[], fx: number, fy: number): Point[] =>
  points.map((one) => ({
    x: one.x * fx,
    y: one.y * fy,
    ax: one.ax * fx,
    ay: one.ay * fy,
    bx: one.bx * fx,
    by: one.by * fy,
  }));

export function pointsBox(points: readonly Point[]): Box {
  const xs = points.map((one) => one.x);
  const ys = points.map((one) => one.y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

export const edgeMiddle = (from: Point, to: Point): XY => [
  (from.x + to.x) / 2 + (3 * (from.bx + to.ax)) / 8,
  (from.y + to.y) / 2 + (3 * (from.by + to.ay)) / 8,
];

export function splitEdge(path: PathNode, index: number): PathNode {
  const next = (index + 1) % path.points.length;
  const from = path.points[index];
  const to = path.points[next];
  if (!from || !to) return path;
  const [x, y] = edgeMiddle(from, to);
  const points = path.points.map((one, at) => {
    let point = one;
    if (at === index) point = { ...point, bx: 0, by: 0 };
    if (at === next) point = { ...point, ax: 0, ay: 0 };
    return point;
  });
  return {
    ...path,
    points: [...points.slice(0, index + 1), corner(Math.round(x), Math.round(y)), ...points.slice(index + 1)],
  };
}

export function alignPoint(raw: XY, at: XY, others: readonly Point[], unit: number): { at: XY; lines: Line[] } {
  const xs = others.map((one) => one.x);
  const ys = others.map((one) => one.y);
  const [left, top, right, bottom] = pointsBox(others);
  const near = (to: number, among: number[]) =>
    among.reduce<number | undefined>(
      (best, one) =>
        Math.abs(one - to) < 7 * unit && (best === undefined || Math.abs(one - to) < Math.abs(best - to)) ? one : best,
      undefined,
    );
  const sx = near(raw[0], [...xs, (left + right) / 2]);
  const sy = near(raw[1], [...ys, (top + bottom) / 2]);
  const x = sx ?? at[0];
  const y = sy ?? at[1];
  const lines: Line[] = [];
  if (sx !== undefined) lines.push([sx, Math.min(top, y) - 12 * unit, sx, Math.max(bottom, y) + 12 * unit]);
  if (sy !== undefined) lines.push([Math.min(left, x) - 12 * unit, sy, Math.max(right, x) + 12 * unit, sy]);
  return { at: [x, y], lines };
}

export function bendEdge(
  path: PathNode,
  index: number,
  to: XY,
  unit: number,
  snapping: boolean,
): { path: PathNode; lines: Line[] } {
  const next = (index + 1) % path.points.length;
  const from = path.points[index];
  const end = path.points[next];
  if (!from || !end) return { path, lines: [] };
  const cx = (from.x + end.x) / 2;
  const cy = (from.y + end.y) / 2;
  let mx = to[0] - cx;
  let my = to[1] - cy;
  const long = Math.hypot(end.x - from.x, end.y - from.y) || 1;
  const [ux, uy] = [(end.x - from.x) / long, (end.y - from.y) / long];
  const along = mx * ux + my * uy;
  const out = my * ux - mx * uy;
  const lines: Line[] = [];
  const flat = snapping && Math.abs(out) < 7 * unit && Math.abs(along) < long / 2;
  if (flat) lines.push([from.x, from.y, end.x, end.y]);
  else if (snapping && Math.abs(along) < 7 * unit) {
    mx = -uy * out;
    my = ux * out;
    lines.push([cx, cy, cx + mx, cy + my]);
  }
  const dx = flat ? 0 : round2((mx * 4) / 3);
  const dy = flat ? 0 : round2((my * 4) / 3);
  const points = path.points.map((one, at) => {
    let point = one;
    if (at === index) point = { ...point, bx: dx, by: dy };
    if (at === next) point = { ...point, ax: dx, ay: dy };
    return point;
  });
  return { path: { ...path, points }, lines };
}

function fitted(middle: number, size: number, grid: boolean): [middle: number, size: number] {
  if (!grid) return [Math.round(middle), Math.round(size)];
  const lo = snap(middle - size / 2, HALF);
  const hi = Math.max(lo + HALF, snap(middle + size / 2, HALF));
  return [(lo + hi) / 2, hi - lo];
}

export function fromStroke(
  stroke: readonly XY[],
  unit: number,
  grid: boolean,
  colour: Paint,
): { made: Node; sketch: Node; into: string } | null {
  const drawn = simplify(stroke, 2 * unit);
  const first = drawn[0];
  const last = drawn[drawn.length - 1];
  if (!first || !last || stroke.length < 3) return null;
  const xs = stroke.map((one) => one[0]);
  const ys = stroke.map((one) => one[1]);
  const across = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const closed = drawn.length > 3 && distance(first, last) < Math.max(12 * unit, across * 0.18);
  const centred = recenter(freehand(stroke, unit, closed));
  const base = { ...still, ...plain, id: newId(), keys: [] };
  const sketch: Node = {
    ...base,
    fill: closed ? plain.fill : "none",
    kind: "path",
    name: closed ? "Shape" : "Line",
    points: centred.points,
    closed,
    x: centred.x,
    y: centred.y,
  };

  const shape = tidy(stroke);
  let made: Node = sketch;
  let into = "";
  if (shape?.kind === "line") {
    const onGrid = (at: XY): XY => (grid ? [snap(at[0], HALF), snap(at[1], HALF)] : at);
    const line = recenter([corner(...onGrid(shape.from)), corner(...onGrid(shape.to))]);
    made = { ...sketch, fill: "none", closed: false, name: "Line", points: line.points, x: line.x, y: line.y };
    into = "a straight line";
  } else if (shape?.kind === "ellipse") {
    const [x, w] = fitted(shape.x, shape.rx * 2, grid);
    const [y, h] = fitted(shape.y, shape.ry * 2, grid);
    let [rx, ry] = [w / 2, h / 2];
    const even = Math.abs(rx - ry) < Math.max(rx, ry) * 0.12;
    if (even && !grid) rx = ry = (rx + ry) / 2;
    made = { ...base, kind: "ellipse", name: "Round", x, y, rx, ry };
    into = even ? "a circle" : "an oval";
  } else if (shape?.kind === "rect") {
    const [x, w] = fitted(shape.x, shape.w, grid);
    const [y, h] = fitted(shape.y, shape.h, grid);
    made = { ...base, kind: "rect", name: "Box", x, y, w, h, r: Math.min(shape.r, Math.round(Math.min(w, h) / 2)) };
    into = shape.r >= Math.min(w, h) * 0.45 ? "a pill" : "a box";
  }
  const filled = made.kind !== "path" || made.closed;
  if (filled && colour !== "paper") made = tinted(made, colour);
  return { made, sketch, into };
}
