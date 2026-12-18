/*
 * A drawing that bends, as an SVG file that moves on its own.
 *
 * Each rig in the drawing is posed at even moments through one loop, and each
 * of its outlines gets an <animate> of its path data through those moments:
 * SVG's own animation, which plays wherever an SVG file does (opened, in an
 * <img>, as a background) with no script. The browser blends between the
 * moments, which works because a rig's outlines keep the same points from one
 * moment to the next.
 *
 * Parts move at their own speeds, so the loop is the shortest length in which
 * every motion comes round a whole number of times, each speed nudged by a
 * few percent at most to fit. Anything that does not bend is written as the
 * still file writes it, ready-made CSS moves included.
 */

import { type Polyline, pose, type Rig, type RigMotion, shadowData } from "../rig";
import { rigsOf } from "./bend";
import type { Doc, Node, RawNode } from "./model";
import { type DocSvgOptions, docToSvg } from "./render";
import { boundsOf } from "./shadows";

export interface MovingSvgOptions extends DocSvgOptions {
  /** Moments per second of loop. More is smoother and larger. Default 12. */
  fps?: number;
  /** The longest loop to look for, in seconds. Default 6. */
  longest?: number;
  /** Decimal places in path data. Default 1. */
  digits?: number;
  /** Leave out points closer than this to the line through their neighbours. Default 0.25. */
  tolerance?: number;
}

const periodsOf = (motions: readonly RigMotion[]) =>
  motions.flatMap((motion) => (motion.kind === "follow" ? [] : [Math.abs(motion.period)])).filter((p) => p > 0);

/**
 * The length of one loop for a set of periods, and how far it nudges the
 * worst of them: the shortest whole number of turns of any one period, up to
 * `longest` seconds, in which every period fits a whole number of times
 * within `slack` (a share of the period). Failing that, the one that nudges least.
 */
export function loopOf(periods: readonly number[], longest = 6, slack = 0.12): { seconds: number; nudge: number } {
  if (!periods.length) return { seconds: 0, nudge: 0 };
  const candidates = new Set<number>();
  for (const period of periods)
    for (let turns = 1; period * turns <= longest + 1e-9; turns++)
      candidates.add(Math.round(period * turns * 1e6) / 1e6);
  candidates.add(Math.max(...periods));
  const nudgeOf = (seconds: number) =>
    Math.max(
      ...periods.map((period) => {
        const turns = Math.max(1, Math.round(seconds / period));
        return Math.abs(seconds / turns - period) / period;
      }),
    );
  let best = { seconds: Math.max(...periods), nudge: Number.POSITIVE_INFINITY };
  for (const seconds of [...candidates].sort((a, b) => a - b)) {
    const nudge = nudgeOf(seconds);
    if (nudge <= slack) return { seconds, nudge };
    if (nudge < best.nudge) best = { seconds, nudge };
  }
  return best;
}

/** A rig with every period fitted to a loop of `seconds`. */
export function fitted(rig: Rig, seconds: number): Rig {
  const fit = (period: number) => {
    const turns = Math.max(1, Math.round(seconds / Math.abs(period)));
    return Math.sign(period) * (seconds / turns);
  };
  return {
    ...rig,
    parts: rig.parts.map((part) =>
      part.motions
        ? {
            ...part,
            motions: part.motions.map(
              (motion): RigMotion => (motion.kind === "follow" ? motion : { ...motion, period: fit(motion.period) }),
            ),
          }
        : part,
    ),
  };
}

/**
 * The points of a line worth keeping, by index: any point closer than
 * `tolerance` to the straight line between the points kept around it, in any
 * of the moments, is left out. The same points are kept in every moment, so
 * the outlines still blend from one moment to the next.
 */
export function keptPoints(moments: readonly (readonly number[])[], tolerance: number): number[] {
  const first = moments[0] ?? [];
  const n = first.length / 2;
  if (!(tolerance > 0) || n < 3) return Array.from({ length: n }, (_, i) => i);
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop() as [number, number];
    let far = -1;
    let most = tolerance;
    for (const points of moments) {
      const ax = points[a * 2] ?? 0;
      const ay = points[a * 2 + 1] ?? 0;
      const dx = (points[b * 2] ?? 0) - ax;
      const dy = (points[b * 2 + 1] ?? 0) - ay;
      const length = Math.hypot(dx, dy);
      for (let i = a + 1; i < b; i++) {
        const px = (points[i * 2] ?? 0) - ax;
        const py = (points[i * 2 + 1] ?? 0) - ay;
        const away = length > 0 ? Math.abs(px * dy - py * dx) / length : Math.hypot(px, py);
        if (away > most) {
          most = away;
          far = i;
        }
      }
    }
    if (far >= 0) {
      keep[far] = 1;
      stack.push([a, far], [far, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(i);
  return out;
}

/** Path data of lines, only the points at `kept[line]`. */
function keptData(lines: readonly Polyline[], kept: readonly number[][], digits: number): string {
  const f = 10 ** digits;
  const r = (value: number) => {
    const v = Math.round(value * f) / f;
    return Object.is(v, -0) ? 0 : v;
  };
  let d = "";
  lines.forEach((line, index) => {
    const at = kept[index] ?? [];
    if (at.length < 2) return;
    at.forEach((i, nth) => {
      d += `${nth ? "L" : "M"}${r(line.points[i * 2] ?? 0)} ${r(line.points[i * 2 + 1] ?? 0)}`;
    });
    if (line.closed) d += "Z";
  });
  return d;
}

const num = (value: number) => {
  const r = Math.round(value * 1000) / 1000;
  return Object.is(r, -0) ? "0" : String(r);
};

const attr = (name: string, value: string | number, skip?: string | number) =>
  value === skip ? "" : ` ${name}="${value}"`;

/** One rig as moving markup, in the root drawing's own units. */
function movingMarkup(rig: Rig, options: { fps: number; longest: number; digits: number; tolerance: number }) {
  const periods = periodsOf(rig.parts.flatMap((part) => part.motions ?? []));
  const { seconds } = loopOf(periods, options.longest);
  const fit = seconds > 0 ? fitted(rig, seconds) : rig;
  const count = seconds > 0 ? Math.max(8, Math.round(seconds * options.fps)) : 0;
  const rest = pose(fit, 0);
  const moments = Array.from({ length: count }, (_, index) => pose(fit, (index / count) * seconds));
  // an outline that is the same in every moment is left still
  const animate = (frames: string[]) =>
    count && frames.some((frame) => frame !== frames[0])
      ? `<animate attributeName="d" dur="${num(seconds)}s" repeatCount="indefinite" values="${[...frames, frames[0]].join(";")}"/>`
      : "";
  const parts: string[] = [];
  if (rest.shadow) {
    const shadowOf = (posed: typeof rest) => shadowData(posed, options.digits);
    parts.push(
      `<path d="${shadowOf(rest)}" fill="var(--a-ink)" opacity="${rest.shadow.opacity}" transform="translate(${rest.shadow.x} ${rest.shadow.y})">${animate(moments.map(shadowOf))}</path>`,
    );
  }
  rest.shapes.forEach((shape, index) => {
    const { paint } = shape;
    const stroked = paint.stroke !== "none";
    const kept = shape.lines.map((_, line) =>
      keptPoints(
        [rest, ...moments].map((moment) => moment.shapes[index]?.lines[line]?.points ?? []),
        options.tolerance,
      ),
    );
    const data = (posed: typeof rest) => keptData(posed.shapes[index]?.lines ?? [], kept, options.digits);
    const frames = moments.map(data);
    parts.push(
      `<path d="${data(rest)}"${attr("fill", paint.fill)}${attr("fill-rule", paint.fillRule, "nonzero")}${attr("fill-opacity", paint.fillOpacity, 1)}${
        stroked
          ? `${attr("stroke", paint.stroke)}${attr("stroke-width", num(paint.strokeWidth))}${attr("stroke-linecap", paint.lineCap, "butt")}${attr("stroke-linejoin", paint.lineJoin, "miter")}${attr("stroke-opacity", paint.strokeOpacity, 1)}`
          : ""
      }${attr("opacity", num(paint.opacity), 1)}>${animate(frames)}</path>`,
    );
  });
  return { markup: parts.join(""), seconds };
}

/**
 * The drawing as an SVG file in which everything that bends moves on its own.
 * A drawing with nothing that bends comes out as `docToSvg` makes it.
 */
export function docToMovingSvg(doc: Doc, options: MovingSvgOptions = {}): string {
  const settings = {
    fps: options.fps ?? 12,
    longest: options.longest ?? 6,
    digits: options.digits ?? 1,
    tolerance: options.tolerance ?? 0.25,
  };
  const rigs = rigsOf(doc).filter((one) => {
    try {
      pose(one.rig, 0);
      return true;
    } catch {
      return false;
    }
  });
  if (!rigs.length) return docToSvg(doc, options);
  const drawnBy = new Map<string, (typeof rigs)[number]>();
  for (const one of rigs) for (const id of one.members) drawnBy.set(id, one);
  const nodes = doc.nodes.flatMap((node): Node[] => {
    const one = drawnBy.get(node.id);
    if (!one) return [node];
    if (one.root !== node.id) return [];
    const { markup } = movingMarkup(one.rig, settings);
    const shift = one.offset[0] || one.offset[1] ? `translate(${one.offset[0]} ${one.offset[1]})` : "";
    const [x0, y0, x1, y1] = boundsOf(node);
    const { bend: _, ...place } = node;
    const raw: RawNode = {
      ...(place as Omit<Node, "kind">),
      kind: "raw",
      markup: shift ? `<g transform="${shift}">${markup}</g>` : markup,
      box: [x0, y0, x1 - x0, y1 - y0],
    } as RawNode;
    return [raw];
  });
  return docToSvg({ ...doc, nodes }, options);
}
