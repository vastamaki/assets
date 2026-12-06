import type { Point } from "@vastamaki/assets";

export type XY = [number, number];
export type Line = [number, number, number, number];

export const snap = (value: number, to: number) => Math.round(value / to) * to;
export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const round2 = (value: number) => Math.round(value * 100) / 100;
export const distance = (from: XY, to: XY) => Math.hypot(to[0] - from[0], to[1] - from[1]);

export const corner = (x: number, y: number): Point => ({ x, y, ax: 0, ay: 0, bx: 0, by: 0 });

export function recenter(points: readonly Point[]): { points: Point[]; x: number; y: number } {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const x = Math.round((Math.min(...xs) + Math.max(...xs)) / 2);
  const y = Math.round((Math.min(...ys) + Math.max(...ys)) / 2);
  return { points: points.map((point) => ({ ...point, x: point.x - x, y: point.y - y })), x, y };
}

export function simplify(points: readonly XY[], within: number): XY[] {
  if (points.length < 3) return [...points];
  const first = points[0] as XY;
  const last = points[points.length - 1] as XY;
  const length = Math.hypot(last[0] - first[0], last[1] - first[1]) || 1;
  let furthest = 0;
  let at = 0;
  for (let index = 1; index < points.length - 1; index++) {
    const [x, y] = points[index] as XY;
    const off = Math.abs((last[0] - first[0]) * (first[1] - y) - (first[0] - x) * (last[1] - first[1])) / length;
    if (off > furthest) {
      furthest = off;
      at = index;
    }
  }
  if (furthest <= within) return [first, last];
  return [...simplify(points.slice(0, at + 1), within).slice(0, -1), ...simplify(points.slice(at), within)];
}

export function smooth(points: readonly XY[], closed: boolean): Point[] {
  const count = points.length;
  return points.map(([x, y], index) => {
    const before = points[closed ? (index - 1 + count) % count : index - 1];
    const after = points[closed ? (index + 1) % count : index + 1];
    if (!before || !after) return corner(x, y);
    const bx = (after[0] - before[0]) / 6;
    const by = (after[1] - before[1]) / 6;
    return { x, y, ax: -bx, ay: -by, bx, by };
  });
}

export function freehand(raw: readonly XY[], unit: number, closed: boolean): Point[] {
  const first = raw[0];
  if (!first) return [];
  const step = 3 * unit;
  const source = closed ? [...raw, first] : raw;
  let line: XY[] = [first];
  let left = step;
  for (let index = 1; index < source.length; index++) {
    let [ax, ay] = source[index - 1] as XY;
    const [bx, by] = source[index] as XY;
    let run = Math.hypot(bx - ax, by - ay);
    while (run >= left && run > 0) {
      ax += ((bx - ax) * left) / run;
      ay += ((by - ay) * left) / run;
      line.push([ax, ay]);
      run -= left;
      left = step;
    }
    left -= run;
  }
  const end = source[source.length - 1] as XY;
  const tail = line[line.length - 1] as XY;
  if (closed) {
    if (line.length > 1 && Math.hypot(tail[0] - first[0], tail[1] - first[1]) < step / 2) line.pop();
  } else if (Math.hypot(tail[0] - end[0], tail[1] - end[1]) > step / 4) line.push(end);
  const count = line.length;
  if (count < 4) return line.map(([x, y]) => corner(x, y));
  const at = (index: number): XY =>
    (closed ? line[((index % count) + count) % count] : line[Math.min(count - 1, Math.max(0, index))]) as XY;

  const reach = 3;
  const turn = (index: number) => {
    if (!closed && (index < reach || index > count - 1 - reach)) return 0;
    const [px, py] = at(index);
    const [ax, ay] = at(index - reach);
    const [bx, by] = at(index + reach);
    return Math.abs(
      Math.atan2((px - ax) * (by - py) - (py - ay) * (bx - px), (px - ax) * (bx - px) + (py - ay) * (by - py)),
    );
  };
  const turned = line.map((_, index) => turn(index));
  const sharp = new Set<number>();
  turned.forEach((angle, index) => {
    if (angle < 1.3) return;
    for (let by = -reach; by <= reach; by++) {
      const other = closed ? (((index + by) % count) + count) % count : index + by;
      if (other !== index && (turned[other] ?? 0) > angle) return;
      if (other < index && turned[other] === angle && sharp.has(other)) return;
    }
    sharp.add(index);
  });
  const held = (index: number) => sharp.has(index) || (!closed && (index === 0 || index === count - 1));

  for (let pass = 0; pass < 40; pass++)
    line = line.map((one, index) => {
      if (held(index)) return one;
      const [ax, ay] = at(index - 1);
      const [bx, by] = at(index + 1);
      return [(ax + 2 * one[0] + bx) / 4, (ay + 2 * one[1] + by) / 4];
    });
  if (!closed)
    for (const [end, one, two] of [
      [0, 1, 2],
      [count - 1, count - 2, count - 3],
    ] as const) {
      if (sharp.has(one) || sharp.has(two)) continue;
      const [ax, ay] = line[one] as XY;
      const [bx, by] = line[two] as XY;
      line[end] = [2 * ax - bx, 2 * ay - by];
    }

  const stays = [...sharp];
  if (closed && stays.length < 2) {
    let far = 0;
    const from = stays[0] ?? 0;
    line.forEach(([x, y], index) => {
      const [fx, fy] = at(from);
      if (Math.hypot(x - fx, y - fy) > Math.hypot(at(far)[0] - fx, at(far)[1] - fy)) far = index;
    });
    if (!stays.length) stays.push(0);
    stays.push(far);
  }
  if (!closed) stays.push(0, count - 1);
  const anchors = [...new Set(stays)].sort((a, b) => a - b);
  const keep: number[] = [];
  const thin = (from: number, to: number) => {
    const [fx, fy] = at(from);
    const [tx, ty] = at(to);
    const long = Math.hypot(tx - fx, ty - fy) || 1;
    let most = 0;
    let where = -1;
    for (let index = from + 1; index < to; index++) {
      const [x, y] = at(index);
      const off = Math.abs((tx - fx) * (fy - y) - (fx - x) * (ty - fy)) / long;
      if (off > most) {
        most = off;
        where = index;
      }
    }
    if (where < 0 || (most <= 2.5 * unit && to - from < 40)) return;
    if (most <= 2.5 * unit) where = Math.round((from + to) / 2);
    thin(from, where);
    keep.push(where);
    thin(where, to);
  };
  anchors.forEach((anchor, index) => {
    keep.push(anchor);
    const next = anchors[index + 1] ?? (closed ? (anchors[0] as number) + count : undefined);
    if (next !== undefined) thin(anchor, next);
  });

  return keep.map((index, order) => {
    const [x, y] = at(index);
    const whole = ((index % count) + count) % count;
    if (held(whole)) return corner(round2(x), round2(y));
    const before = at(keep[order - 1] ?? (keep[keep.length - 1] as number) - count);
    const after = at(keep[order + 1] ?? (keep[0] as number) + count);
    const [ax, ay] = at(index - 1);
    const [bx, by] = at(index + 1);
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const back = Math.hypot(x - before[0], y - before[1]) / 3;
    const on = Math.hypot(after[0] - x, after[1] - y) / 3;
    const [ux, uy] = [(bx - ax) / long, (by - ay) / long];
    return {
      x: round2(x),
      y: round2(y),
      ax: round2(-ux * back),
      ay: round2(-uy * back),
      bx: round2(ux * on),
      by: round2(uy * on),
    };
  });
}

export const ROUND = 8;

export function rounded(point: Point, r: number): Point {
  const { r: _was, ...rest } = point;
  return r > 0 ? { ...rest, r } : rest;
}

export function turns(points: readonly Point[], index: number, closed: boolean): boolean {
  const count = points.length;
  const point = points[index];
  const before = closed ? points[(index - 1 + count) % count] : points[index - 1];
  const after = closed ? points[(index + 1) % count] : points[index + 1];
  if (!point || !before || !after || count < 3) return false;
  return !(point.ax || point.ay || point.bx || point.by || before.bx || before.by || after.ax || after.ay);
}

export function toggled(points: readonly Point[], index: number, closed: boolean): Point[] {
  const point = points[index] as Point;
  if (point.ax || point.ay || point.bx || point.by)
    return points.map((one, at) => (at === index ? corner(one.x, one.y) : one));
  if (!turns(points, index, closed)) return [...points];
  return points.map((one, at) => (at === index ? rounded(one, one.r ? 0 : ROUND) : one));
}

type Tidied =
  | { kind: "line"; from: XY; to: XY }
  | { kind: "ellipse"; x: number; y: number; rx: number; ry: number }
  | { kind: "rect"; x: number; y: number; w: number; h: number; r: number };

export function tidy(points: readonly XY[]): Tidied | null {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last || points.length < 4) return null;
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const w = x1 - x0;
  const h = y1 - y0;
  const across = Math.hypot(w, h);
  if (across < 14) return null;
  let length = 0;
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1] as XY;
    const to = points[index] as XY;
    length += Math.hypot(to[0] - from[0], to[1] - from[1]);
  }
  const chord = Math.hypot(last[0] - first[0], last[1] - first[1]);

  if (chord > across * 0.9 && length < chord * 1.2) {
    let off = 0;
    for (const [x, y] of points)
      off = Math.max(
        off,
        Math.abs((last[0] - first[0]) * (first[1] - y) - (first[0] - x) * (last[1] - first[1])) / chord,
      );
    if (off < chord * 0.045) return { kind: "line", from: first, to: last };
  }

  if (chord > across * 0.3 || length < across * 1.8 || w < 8 || h < 8) return null;
  const x = (x0 + x1) / 2;
  const y = (y0 + y1) / 2;
  const least = Math.min(w, h);
  const off = (r: number) => {
    let sum = 0;
    for (const [px, py] of points) {
      const qx = Math.abs(px - x) - (w / 2 - r);
      const qy = Math.abs(py - y) - (h / 2 - r);
      sum += Math.abs(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r);
    }
    return sum / points.length / least;
  };
  let round = 0;
  for (const [px, py] of points) round += Math.abs(Math.hypot((px - x) / (w / 2), (py - y) / (h / 2)) - 1);
  round = (round / points.length) * 0.5;
  const boxes = [0.5, 0.22, 0].map((part) => ({ r: least * part, error: off(least * part) }));
  const box = boxes.reduce((best, one) => (one.error < best.error ? one : best));
  if (Math.min(round, box.error) > 0.085) return null;
  if (round <= box.error) return { kind: "ellipse", x, y, rx: w / 2, ry: h / 2 };
  return { kind: "rect", x, y, w, h, r: Math.max(3, Math.round(box.r)) };
}

export function writing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)
    return true;
  return target instanceof HTMLInputElement && !["range", "checkbox", "radio", "button", "color"].includes(target.type);
}
