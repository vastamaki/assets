/*
 * A pose, out: as SVG path data, as SVG markup, or drawn straight onto a
 * canvas. Colours stay palette tokens in the markup, so a page's palette
 * paints them; a canvas cannot read tokens, so it is given a palette.
 */

import { light, type Palette, resolve } from "../palette";
import type { Polyline } from "./path";
import type { Pose, PosedShape } from "./rig";

const round = (value: number, digits: number) => {
  const f = 10 ** digits;
  const r = Math.round(value * f) / f;
  return Object.is(r, -0) ? 0 : r;
};

/**
 * The points of a line that matter: any point closer than `tolerance` to the
 * straight line between the points kept around it is left out (Douglas–Peucker).
 */
export function simplify(points: readonly number[], tolerance: number): number[] {
  const n = points.length / 2;
  if (!(tolerance > 0) || n < 3) return points.slice();
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop() as [number, number];
    const ax = points[a * 2] ?? 0;
    const ay = points[a * 2 + 1] ?? 0;
    const dx = (points[b * 2] ?? 0) - ax;
    const dy = (points[b * 2 + 1] ?? 0) - ay;
    const length = Math.hypot(dx, dy);
    let far = -1;
    let most = tolerance;
    for (let i = a + 1; i < b; i++) {
      const px = (points[i * 2] ?? 0) - ax;
      const py = (points[i * 2 + 1] ?? 0) - ay;
      const away = length > 0 ? Math.abs(px * dy - py * dx) / length : Math.hypot(px, py);
      if (away > most) {
        most = away;
        far = i;
      }
    }
    if (far >= 0) {
      keep[far] = 1;
      stack.push([a, far], [far, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(points[i * 2] ?? 0, points[i * 2 + 1] ?? 0);
  return out;
}

/**
 * Polylines as SVG path data, ready for a <path d> or `new Path2D()`. With a
 * tolerance, points that add less than it to the line are left out.
 */
export function pathData(lines: readonly Polyline[], digits = 2, tolerance = 0): string {
  let d = "";
  for (const line of lines) {
    const p = tolerance > 0 ? simplify(line.points, tolerance) : line.points;
    if (p.length < 2) continue;
    d += `M${round(p[0] ?? 0, digits)} ${round(p[1] ?? 0, digits)}`;
    for (let index = 2; index < p.length; index += 2)
      d += `L${round(p[index] ?? 0, digits)} ${round(p[index + 1] ?? 0, digits)}`;
    if (line.closed) d += "Z";
  }
  return d;
}

/** Signed area of a closed polyline: which way round it goes. */
function area(points: readonly number[]): number {
  let sum = 0;
  for (let index = 0; index < points.length; index += 2) {
    const next = (index + 2) % points.length;
    sum += (points[index] ?? 0) * (points[next + 1] ?? 0) - (points[next] ?? 0) * (points[index + 1] ?? 0);
  }
  return sum / 2;
}

/** Every outline that casts a shadow, all turned the same way round, so they fill as one shape. */
function silhouette(posed: Pose): Polyline[] {
  const lines: Polyline[] = [];
  for (const shape of posed.shapes) {
    if (!shape.shadow || shape.paint.fill === "none" || shape.paint.opacity * shape.paint.fillOpacity < 0.5) continue;
    for (const line of shape.lines) {
      if (line.points.length < 6) continue;
      if (area(line.points) >= 0) {
        lines.push(line);
        continue;
      }
      const points: number[] = [];
      for (let index = line.points.length - 2; index >= 0; index -= 2)
        points.push(line.points[index] ?? 0, line.points[index + 1] ?? 0);
      lines.push({ points, closed: true });
    }
  }
  return lines;
}

/** The pose's shadow as path data, before it is moved by its offset. */
export const shadowData = (posed: Pose, digits = 2, tolerance = 0) => pathData(silhouette(posed), digits, tolerance);

const attr = (name: string, value: string | number, skip?: string | number) =>
  value === skip ? "" : ` ${name}="${value}"`;

function shapeMarkup(shape: PosedShape, digits: number, tolerance: number): string {
  const { paint } = shape;
  const stroked = paint.stroke !== "none";
  return `<path d="${pathData(shape.lines, digits, tolerance)}"${attr("fill", paint.fill)}${attr("fill-rule", paint.fillRule, "nonzero")}${attr("fill-opacity", paint.fillOpacity, 1)}${
    stroked
      ? `${attr("stroke", paint.stroke)}${attr("stroke-width", round(paint.strokeWidth, 3))}${attr("stroke-linecap", paint.lineCap, "butt")}${attr("stroke-linejoin", paint.lineJoin, "miter")}${attr("stroke-opacity", paint.strokeOpacity, 1)}`
      : ""
  }${attr("opacity", round(paint.opacity, 3), 1)}/>`;
}

export interface MarkupOptions {
  /** Draw the shadow. Defaults to true when the rig has one. */
  shadow?: boolean;
  digits?: number;
  /** Leave out points closer than this to the line through their neighbours, for smaller files. Default 0: every point. */
  tolerance?: number;
}

/** A pose as SVG markup, in the rig's units, colours as palette tokens: put it in an <svg> or a <g>. */
export function poseMarkup(posed: Pose, options: MarkupOptions = {}): string {
  const digits = options.digits ?? 2;
  const tolerance = options.tolerance ?? 0;
  const parts: string[] = [];
  if (posed.shadow && options.shadow !== false) {
    parts.push(
      `<path d="${shadowData(posed, digits, tolerance)}" fill="var(--a-ink)" opacity="${posed.shadow.opacity}" transform="translate(${posed.shadow.x} ${posed.shadow.y})"/>`,
    );
  }
  for (const shape of posed.shapes) parts.push(shapeMarkup(shape, digits, tolerance));
  return parts.join("");
}

const cache = new Map<string, string>();

/** A colour as a canvas can take it: a palette token is looked up, anything else passes through. */
export function colour(value: string, palette: Palette = light): string {
  if (!value.includes("var(")) return value;
  const key = `${palette.ink}|${palette.page}|${value}`;
  let out = cache.get(key);
  if (out === undefined) {
    out = resolve(value, palette);
    cache.set(key, out);
  }
  return out;
}

/** The parts of a canvas a pose draws with: a real CanvasRenderingContext2D fits. */
export interface CanvasLike {
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  fill(fillRule?: "nonzero" | "evenodd"): void;
  stroke(): void;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  globalAlpha: number;
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
}

function trace(ctx: CanvasLike, lines: readonly Polyline[]) {
  ctx.beginPath();
  for (const line of lines) {
    const p = line.points;
    if (p.length < 2) continue;
    ctx.moveTo(p[0] ?? 0, p[1] ?? 0);
    for (let index = 2; index < p.length; index += 2) ctx.lineTo(p[index] ?? 0, p[index + 1] ?? 0);
    if (line.closed) ctx.closePath();
  }
}

export interface DrawOptions {
  palette?: Palette;
  /**
   * The shadow's offset, in the canvas's current units. Pass it when the rig
   * is drawn turned, so the shadow still falls the way the light does: false
   * leaves the shadow out.
   */
  shadow?: { x: number; y: number; opacity?: number } | false;
  /** Multiplies every opacity: a fish deeper in the water. */
  alpha?: number;
}

/** Draws a pose on a canvas, in the canvas's current units. */
export function drawPose(ctx: CanvasLike, posed: Pose, options: DrawOptions = {}) {
  const palette = options.palette ?? light;
  const alpha = options.alpha ?? 1;
  const base = ctx.globalAlpha;
  const shadow = options.shadow === false ? undefined : (options.shadow ?? posed.shadow);
  if (shadow) {
    ctx.save();
    ctx.translate(shadow.x, shadow.y);
    trace(ctx, silhouette(posed));
    ctx.globalAlpha = base * alpha * (shadow.opacity ?? posed.shadow?.opacity ?? 0.12);
    ctx.fillStyle = colour("var(--a-ink)", palette);
    ctx.fill("nonzero");
    ctx.restore();
  }
  for (const shape of posed.shapes) {
    const { paint } = shape;
    const opacity = base * alpha * paint.opacity;
    trace(ctx, shape.lines);
    if (paint.fill !== "none") {
      ctx.globalAlpha = opacity * paint.fillOpacity;
      ctx.fillStyle = colour(paint.fill, palette);
      ctx.fill(paint.fillRule);
    }
    if (paint.stroke !== "none" && paint.strokeWidth > 0) {
      ctx.globalAlpha = opacity * paint.strokeOpacity;
      ctx.strokeStyle = colour(paint.stroke, palette);
      ctx.lineWidth = paint.strokeWidth;
      ctx.lineCap = paint.lineCap;
      ctx.lineJoin = paint.lineJoin;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = base;
}
