/*
 * Pieces that bend.
 *
 * A rig is a few kit pieces, drawn straight in their rest pose, joined to
 * each other and moved by motions declared as data. A part with a spine is
 * bent along it: every point of its drawing is read as a distance along the
 * spine and an offset from it, and put back at that distance along the bent
 * spine, at that offset from it. The spine keeps its length as it bends, so
 * a body swims instead of stretching.
 *
 * A part with a joint hangs off its parent: its origin sits on the parent's
 * bent drawing at the joint and turns with the parent's spine there, so a
 * tail stays on the end of a body and a fin on its side, each keeping its own
 * shape.
 *
 * Everything is a pure function of the rig and the time: the same rig at the
 * same time is always the same pose, on any machine, in any frame order.
 */

import { readMarkup, type Shape } from "./markup";
import { IDENTITY, type Matrix, multiply, type Polyline } from "./path";

export type Vec = readonly [number, number];

/**
 * A motion, declared as data. Amplitudes of bends are a fraction of the
 * spine's length, angles are in degrees, periods and delays in seconds,
 * phases in turns (0.25 is a quarter of a cycle later).
 */
export type Motion =
  /** A sine that travels from the start of the spine to its end, growing towards the end. */
  | { kind: "wave"; amplitude: number; period: number; waves?: number; power?: number; phase?: number }
  /** The whole spine bending one way and the other, more towards its end. */
  | { kind: "sway"; amplitude: number; period: number; power?: number; phase?: number }
  /** The part turns as its parent turned at the joint a moment ago. */
  | { kind: "follow"; delay: number; gain?: number }
  /** The part rotates back and forth about its joint. */
  | { kind: "flap"; amplitude: number; period: number; phase?: number };

/** The line a part bends along, in the part's own units: from its root to its tip. */
export interface Spine {
  from: Vec;
  to: Vec;
  /**
   * Where along the spine (0 to 1) the part holds its place and heading as it
   * bends. 0 holds the root, as a plant holds its stem; a fish holds about a
   * third of the way back, so its head swings a little against its tail.
   */
  pivot?: number;
  /** How many points the bent spine is worked out at. */
  samples?: number;
}

export interface Joint {
  /** The part this one hangs off. */
  parent: string;
  /** Where on the parent, in the parent's own units. */
  at: Vec;
  /** The point of this part that sits there, in its own units. Defaults to 0 0. */
  origin?: Vec;
  /** A fixed turn, in degrees, part of the rest pose. */
  angle?: number;
  /** Drawn mirrored across its own x axis: one fin drawing serves both sides. Its motions mirror too. */
  mirror?: boolean;
}

export interface RigPart {
  id: string;
  /** The part's drawing: kit markup, in its own units. */
  svg: string;
  spine?: Spine;
  joint?: Joint;
  motions?: readonly Motion[];
  /** Whether the part casts the rig's shadow. Defaults to true. */
  shadow?: boolean;
}

export interface Rig {
  id: string;
  name: string;
  /** In drawing order: the first is drawn first, underneath. */
  parts: readonly RigPart[];
  /** A soft shadow under the rig, offset from it in the rig's units. */
  shadow?: { x: number; y: number; opacity?: number };
  /** The longest straight step in a flattened outline, in the rig's units. Smaller bends smoother. */
  step?: number;
}

/** A rig as the kit ships it: with a name, a place in the catalog and the moment its still preview shows. */
export interface RigAsset extends Rig {
  name: string;
  category: string;
  about: string;
  /** The time, in seconds, its still preview is posed at. */
  still: number;
}

export interface PoseOptions {
  /** How much of each motion: 0 is the rest pose, 1 as declared. */
  amount?: number;
  /** A steady bend through the spine of every root part, in degrees from end to end: a fish turning. */
  curl?: number;
}

export interface PosedShape extends Shape {
  part: string;
  /** Whether it counts towards the shadow. */
  shadow: boolean;
}

/** Where a part's origin is in the pose, and which way its x axis points, in radians. */
export interface PartFrame {
  x: number;
  y: number;
  angle: number;
  mirror: boolean;
}

export interface Pose {
  rig: string;
  t: number;
  shapes: PosedShape[];
  frames: Record<string, PartFrame>;
  /** Each bent part's spine, as points x y x y …: to show how a rig bends. */
  spines: Record<string, number[]>;
  shadow?: { x: number; y: number; opacity: number };
}

interface Compiled {
  parts: CompiledPart[];
  order: CompiledPart[];
  byId: Map<string, CompiledPart>;
}

interface CompiledPart {
  spec: RigPart;
  shapes: Shape[];
  spine?: {
    from: Vec;
    /** Unit vectors along the spine and across it. */
    dir: Vec;
    normal: Vec;
    length: number;
    pivot: number;
    samples: number;
    /** Each shape's points as distance along the spine and offset from it. */
    along: Float64Array[][];
  };
}

const compiled = new WeakMap<Rig, Compiled>();

const DEG = Math.PI / 180;

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const point = (value: unknown) => Array.isArray(value) && value.length === 2 && finite(value[0]) && finite(value[1]);

/** Says what is wrong with a rig, part by part, before any of it is drawn. */
function check(rig: Rig) {
  if (rig.step !== undefined && !(finite(rig.step) && rig.step > 0))
    throw new Error(`rig ${rig.id}: step must be a number above 0`);
  for (const part of rig.parts) {
    const where = `rig ${rig.id}, part ${part.id}`;
    if (typeof part.svg !== "string") throw new Error(`${where}: svg must be markup`);
    if (part.spine) {
      if (!point(part.spine.from) || !point(part.spine.to))
        throw new Error(`${where}: a spine runs from [x, y] to [x, y]`);
      if (part.spine.pivot !== undefined && !finite(part.spine.pivot))
        throw new Error(`${where}: pivot must be a number from 0 to 1`);
      if (part.spine.samples !== undefined && !finite(part.spine.samples))
        throw new Error(`${where}: samples must be a number`);
    }
    if (part.joint) {
      if (!point(part.joint.at)) throw new Error(`${where}: a joint is at [x, y] on its parent`);
      if (part.joint.origin !== undefined && !point(part.joint.origin))
        throw new Error(`${where}: origin must be [x, y]`);
      if (part.joint.angle !== undefined && !finite(part.joint.angle))
        throw new Error(`${where}: angle must be a number`);
    }
    for (const motion of part.motions ?? []) {
      const kind = (motion as { kind?: unknown }).kind;
      if (kind !== "wave" && kind !== "sway" && kind !== "follow" && kind !== "flap")
        throw new Error(`${where}: no motion called ${String(kind)}; there are wave, sway, follow and flap`);
      for (const [name, value] of Object.entries(motion)) {
        if (name !== "kind" && !finite(value)) throw new Error(`${where}: ${kind} ${name} must be a number`);
      }
      if ("period" in motion && !(motion.period > 0))
        throw new Error(`${where}: ${kind} period must be above 0 seconds`);
      if (motion.kind === "follow" && !finite(motion.delay))
        throw new Error(`${where}: follow needs a delay in seconds`);
      if ((motion.kind === "wave" || motion.kind === "sway" || motion.kind === "flap") && !finite(motion.amplitude))
        throw new Error(`${where}: ${kind} needs an amplitude`);
    }
  }
}

/** Reads a rig's pieces once; later poses reuse the work. */
function compile(rig: Rig): Compiled {
  const cached = compiled.get(rig);
  if (cached) return cached;
  check(rig);
  const byId = new Map<string, CompiledPart>();
  const parts = rig.parts.map((spec): CompiledPart => {
    if (byId.has(spec.id)) throw new Error(`rig ${rig.id}: two parts called ${spec.id}`);
    const shapes = readMarkup(spec.svg, { step: rig.step });
    const part: CompiledPart = { spec, shapes };
    if (spec.spine) {
      const { from, to } = spec.spine;
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (!(length > 0)) throw new Error(`rig ${rig.id}: part ${spec.id} has a spine of no length`);
      const dir: Vec = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
      const normal: Vec = [-dir[1], dir[0]];
      const along = shapes.map((shape) =>
        shape.lines.map((line) => {
          const out = new Float64Array(line.points.length);
          for (let index = 0; index < line.points.length; index += 2) {
            const dx = (line.points[index] ?? 0) - from[0];
            const dy = (line.points[index + 1] ?? 0) - from[1];
            out[index] = dx * dir[0] + dy * dir[1];
            out[index + 1] = dx * normal[0] + dy * normal[1];
          }
          return out;
        }),
      );
      part.spine = {
        from,
        dir,
        normal,
        length,
        pivot: Math.min(1, Math.max(0, spec.spine.pivot ?? 0)),
        samples: Math.round(Math.min(400, Math.max(8, spec.spine.samples ?? 48))),
        along,
      };
    }
    byId.set(spec.id, part);
    return part;
  });
  // parents before children, whatever order the parts are drawn in
  const order: CompiledPart[] = [];
  const state = new Map<string, "visiting" | "done">();
  const visit = (part: CompiledPart) => {
    const seen = state.get(part.spec.id);
    if (seen === "done") return;
    if (seen === "visiting") throw new Error(`rig ${rig.id}: joints go round in a loop at ${part.spec.id}`);
    state.set(part.spec.id, "visiting");
    const parent = part.spec.joint?.parent;
    if (parent !== undefined) {
      const found = byId.get(parent);
      if (!found) throw new Error(`rig ${rig.id}: part ${part.spec.id} hangs off ${parent}, which is not in the rig`);
      visit(found);
    }
    state.set(part.spec.id, "done");
    order.push(part);
  };
  for (const part of parts) visit(part);
  const result = { parts, order, byId };
  compiled.set(rig, result);
  return result;
}

/** A spine, bent: points along it and the angle of the spine at each, in spine units (along, across). */
interface Bent {
  x: Float64Array;
  y: Float64Array;
  angle: Float64Array;
  step: number;
}

function bend(part: CompiledPart, t: number, amount: number, curl: number): Bent | undefined {
  const spine = part.spine;
  if (!spine) return undefined;
  const n = spine.samples;
  const step = spine.length / (n - 1);
  const lateral = new Float64Array(n);
  for (const motion of part.spec.motions ?? []) {
    if (motion.kind !== "wave" && motion.kind !== "sway") continue;
    const power = motion.power ?? (motion.kind === "wave" ? 2 : 1.5);
    const waves = motion.kind === "wave" ? (motion.waves ?? 0.5) : 0;
    const size = motion.amplitude * spine.length * amount;
    for (let index = 0; index < n; index++) {
      const u = index / (n - 1);
      lateral[index] =
        (lateral[index] ?? 0) +
        size * u ** power * Math.sin(Math.PI * 2 * (t / motion.period - waves * u + (motion.phase ?? 0)));
    }
  }
  // the spine keeps its length: each step turns towards where the wave puts it, then walks one step
  const segment = new Float64Array(n - 1);
  for (let index = 0; index < n - 1; index++) {
    const u = (index + 0.5) / (n - 1);
    segment[index] = Math.atan2((lateral[index + 1] ?? 0) - (lateral[index] ?? 0), step) + curl * u;
  }
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const angle = new Float64Array(n);
  for (let index = 1; index < n; index++) {
    const a = segment[index - 1] ?? 0;
    x[index] = (x[index - 1] ?? 0) + step * Math.cos(a);
    y[index] = (y[index - 1] ?? 0) + step * Math.sin(a);
  }
  for (let index = 0; index < n; index++) {
    const before = segment[Math.max(0, index - 1)] ?? 0;
    const after = segment[Math.min(n - 2, index)] ?? 0;
    angle[index] = (before + after) / 2;
  }
  const bent: Bent = { x, y, angle, step };
  // hold the pivot where it was, heading the way it was
  if (spine.pivot > 0) {
    const [px, py, pa] = onSpine(bent, spine.pivot * spine.length);
    const cos = Math.cos(-pa);
    const sin = Math.sin(-pa);
    const home = spine.pivot * spine.length;
    for (let index = 0; index < n; index++) {
      const dx = (x[index] ?? 0) - px;
      const dy = (y[index] ?? 0) - py;
      x[index] = home + dx * cos - dy * sin;
      y[index] = dx * sin + dy * cos;
      angle[index] = (angle[index] ?? 0) - pa;
    }
  }
  return bent;
}

/** The point at a distance along a bent spine, and the spine's angle there. Past either end it runs on straight. */
function onSpine(bent: Bent, s: number): [number, number, number] {
  const last = bent.x.length - 1;
  if (s <= 0) {
    const a = bent.angle[0] ?? 0;
    return [(bent.x[0] ?? 0) + s * Math.cos(a), (bent.y[0] ?? 0) + s * Math.sin(a), a];
  }
  const f = s / bent.step;
  if (f >= last) {
    const a = bent.angle[last] ?? 0;
    const over = s - last * bent.step;
    return [(bent.x[last] ?? 0) + over * Math.cos(a), (bent.y[last] ?? 0) + over * Math.sin(a), a];
  }
  const index = Math.floor(f);
  const k = f - index;
  return [
    (bent.x[index] ?? 0) + ((bent.x[index + 1] ?? 0) - (bent.x[index] ?? 0)) * k,
    (bent.y[index] ?? 0) + ((bent.y[index + 1] ?? 0) - (bent.y[index] ?? 0)) * k,
    (bent.angle[index] ?? 0) + ((bent.angle[index + 1] ?? 0) - (bent.angle[index] ?? 0)) * k,
  ];
}

/** A point of a part's drawing, bent: in the part's own units. Also the turn of the spine there. */
function bendPoint(part: CompiledPart, bent: Bent | undefined, x: number, y: number): [number, number, number] {
  const spine = part.spine;
  if (!spine || !bent) return [x, y, 0];
  const dx = x - spine.from[0];
  const dy = y - spine.from[1];
  return fromSpine(spine, bent, dx * spine.dir[0] + dy * spine.dir[1], dx * spine.normal[0] + dy * spine.normal[1]);
}

function fromSpine(
  spine: NonNullable<CompiledPart["spine"]>,
  bent: Bent,
  s: number,
  h: number,
): [number, number, number] {
  const [sx, sy, a] = onSpine(bent, s);
  const u = sx - Math.sin(a) * h;
  const v = sy + Math.cos(a) * h;
  return [
    spine.from[0] + u * spine.dir[0] + v * spine.normal[0],
    spine.from[1] + u * spine.dir[1] + v * spine.normal[1],
    a,
  ];
}

const rotation = (a: number): Matrix => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0];
const translation = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];

/** The rig at a time, in seconds. */
export function pose(rig: Rig, t: number, options: PoseOptions = {}): Pose {
  const { order, parts } = compile(rig);
  // a time that is not a number has no motion in it: the rest pose
  const still = !Number.isFinite(t);
  if (still) t = 0;
  const amount = still ? 0 : Number.isFinite(options.amount) ? (options.amount as number) : 1;
  const curl = (Number.isFinite(options.curl) ? (options.curl as number) : 0) * DEG;
  const matrices = new Map<string, Matrix>();
  const bents = new Map<string, Bent | undefined>();
  const frames: Record<string, PartFrame> = {};
  const curlOf = (part: CompiledPart) => (part.spec.joint ? 0 : curl);

  for (const part of order) {
    const bent = bend(part, t, amount, curlOf(part));
    bents.set(part.spec.id, bent);
    const joint = part.spec.joint;
    let matrix: Matrix = IDENTITY;
    let mirror = false;
    let turn = 0;
    for (const motion of part.spec.motions ?? []) {
      if (motion.kind === "flap")
        turn += motion.amplitude * DEG * amount * Math.sin(Math.PI * 2 * (t / motion.period + (motion.phase ?? 0)));
    }
    if (joint) {
      const parent = compile(rig).byId.get(joint.parent) as CompiledPart;
      const parentMatrix = matrices.get(joint.parent) ?? IDENTITY;
      const [ax, ay, along] = bendPoint(parent, bents.get(joint.parent), joint.at[0], joint.at[1]);
      let follow = 0;
      for (const motion of part.spec.motions ?? []) {
        if (motion.kind !== "follow") continue;
        // the parent's turn at the joint a moment ago, in place of its turn now
        const earlier = bend(parent, t - motion.delay, amount, curlOf(parent));
        const [, , before] = bendPoint(parent, earlier, joint.at[0], joint.at[1]);
        follow += (motion.gain ?? 1) * before - along;
      }
      const origin = joint.origin ?? [0, 0];
      mirror = joint.mirror === true;
      const placed = multiply(
        multiply(multiply(parentMatrix, translation(ax, ay)), rotation(along + follow + (joint.angle ?? 0) * DEG)),
        mirror ? [1, 0, 0, -1, 0, 0] : IDENTITY,
      );
      matrix = multiply(multiply(placed, rotation(turn)), translation(-origin[0], -origin[1]));
    } else if (turn !== 0) {
      matrix = rotation(turn);
    }
    matrices.set(part.spec.id, matrix);
    const parentMirror = joint ? (frames[joint.parent]?.mirror ?? false) : false;
    frames[part.spec.id] = {
      x: matrix[4] + matrix[0] * (joint?.origin?.[0] ?? 0) + matrix[2] * (joint?.origin?.[1] ?? 0),
      y: matrix[5] + matrix[1] * (joint?.origin?.[0] ?? 0) + matrix[3] * (joint?.origin?.[1] ?? 0),
      angle: Math.atan2(matrix[1], matrix[0]),
      mirror: mirror !== parentMirror,
    };
  }

  const spines: Record<string, number[]> = {};
  for (const part of parts) {
    const bent = bents.get(part.spec.id);
    const spine = part.spine;
    if (!spine || !bent) continue;
    const matrix = matrices.get(part.spec.id) ?? IDENTITY;
    const points: number[] = [];
    for (let index = 0; index < spine.samples; index++) {
      const [x, y] = fromSpine(spine, bent, index * bent.step, 0);
      points.push(matrix[0] * x + matrix[2] * y + matrix[4], matrix[1] * x + matrix[3] * y + matrix[5]);
    }
    spines[part.spec.id] = points;
  }

  const shapes: PosedShape[] = [];
  for (const part of parts) {
    const matrix = matrices.get(part.spec.id) ?? IDENTITY;
    const bent = bents.get(part.spec.id);
    const spine = part.spine;
    part.shapes.forEach((shape, shapeIndex) => {
      const lines: Polyline[] = shape.lines.map((line, lineIndex) => {
        const points = new Array<number>(line.points.length);
        const along = spine?.along[shapeIndex]?.[lineIndex];
        for (let index = 0; index < line.points.length; index += 2) {
          let x = line.points[index] ?? 0;
          let y = line.points[index + 1] ?? 0;
          if (spine && bent && along) [x, y] = fromSpine(spine, bent, along[index] ?? 0, along[index + 1] ?? 0);
          points[index] = matrix[0] * x + matrix[2] * y + matrix[4];
          points[index + 1] = matrix[1] * x + matrix[3] * y + matrix[5];
        }
        return { points, closed: line.closed };
      });
      shapes.push({
        lines,
        paint: shape.paint,
        part: part.spec.id,
        shadow: part.spec.shadow !== false,
      });
    });
  }
  const shadow = rig.shadow && { x: rig.shadow.x, y: rig.shadow.y, opacity: rig.shadow.opacity ?? 0.12 };
  return { rig: rig.id, t, shapes, frames, spines, ...(shadow ? { shadow } : {}) };
}

/** The box around a pose's drawing, strokes included: x y width height. */
export function bounds(posed: Pose): [number, number, number, number] {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const shape of posed.shapes) {
    const pad = shape.paint.stroke !== "none" ? shape.paint.strokeWidth / 2 : 0;
    for (const line of shape.lines) {
      for (let index = 0; index < line.points.length; index += 2) {
        const x = line.points[index] ?? 0;
        const y = line.points[index + 1] ?? 0;
        x0 = Math.min(x0, x - pad);
        y0 = Math.min(y0, y - pad);
        x1 = Math.max(x1, x + pad);
        y1 = Math.max(y1, y + pad);
      }
    }
  }
  if (!Number.isFinite(x0)) return [0, 0, 0, 0];
  return [x0, y0, x1 - x0, y1 - y0];
}
