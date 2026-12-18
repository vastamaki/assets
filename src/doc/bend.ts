/*
 * Drawings that bend, inside a drawing.
 *
 * Any drawing on the sheet that is not lettering can bend: give it a named
 * move (Swim, Sway, Ripple, Wiggle, Flap, Trail) and it bends along its own
 * length while the drawing plays. A drawing can also hang off another one,
 * at a point on it, and then goes where that one goes and turns as it turns.
 *
 * Underneath it is a rig (`src/rig`): each drawing that bends or hangs off
 * another is one part, and a drawing with others hanging off it is the root
 * of one rig. `rigsOf` reads those rigs out of a drawing; `docFromRig` turns
 * a kit rig into drawings. Units are each drawing's own, the way the editor
 * shows them; the rig works in the root's own units.
 */

import {
  type Joint,
  pose,
  bounds as poseBounds,
  type Rig,
  type RigMotion,
  type RigPart,
  type Spine,
  type Vec,
} from "../rig";
import { blank, type Doc, type Node, type Pose, type RawNode, still } from "./model";
import { localMarkup } from "./render";
import { boundsOf } from "./shadows";

export type BendId = "swim" | "sway" | "ripple" | "wiggle" | "flap" | "trail";
export type Side = "left" | "right" | "top" | "bottom";

/** Where a drawing hangs off another: points in each drawing's own units, the turn in degrees. */
export interface Hang {
  /** The id of the drawing it hangs off. */
  on: string;
  /** Where on that drawing. */
  at: Vec;
  /** The point of this drawing that sits there, and that it turns about. */
  origin: Vec;
  /** How far it is turned from the drawing it hangs off. */
  angle: number;
}

export interface Bend {
  /** A named move. Left out, `motions` are used exactly as they are, as a kit rig has them. */
  move?: BendId;
  /** The end it is held at and bends away from. Left out, the move picks one from the drawing's shape. */
  from?: Side;
  /** How much of the move: 1 is as made. */
  amount?: number;
  /** How fast: 2 is twice as fast. */
  speed?: number;
  /** The line it bends along, in its own units. Left out, it runs through the middle of its box. */
  spine?: Spine;
  /** The motions exactly, for a drawing that came from a kit rig. */
  motions?: RigMotion[];
  /** What it hangs off. */
  hang?: Hang;
  /** Leaves this drawing out of its rig's shadow. */
  noShadow?: true;
  /** The soft shadow of a whole rig, kept from a kit rig. */
  shadow?: { x: number; y: number; opacity?: number };
}

export interface BendMove {
  id: BendId;
  name: string;
  about: string;
  /** Whether it bends along a spine, or only turns about where it hangs. */
  bends: boolean;
  /** Only makes sense hanging off another drawing. */
  hangs?: boolean;
  /** The end it is held at, for a drawing wider than tall and one taller than wide. */
  wide: Side;
  tall: Side;
  /** Where along the spine it holds its place, 0 the held end. */
  pivot: number;
  motions: (a: number) => RigMotion[];
}

export const bendMoves: readonly BendMove[] = [
  {
    id: "swim",
    name: "Swim",
    about: "The whole body bends in a wave from head to tail, like a fish.",
    bends: true,
    wide: "right",
    tall: "top",
    pivot: 0.3,
    motions: (a) => [{ kind: "wave", amplitude: 0.16 * a, period: 1.1, waves: 0.45, power: 1.6 }],
  },
  {
    id: "sway",
    name: "Sway",
    about: "Bends from its foot one way and the other, like a reed in the wind.",
    bends: true,
    wide: "left",
    tall: "bottom",
    pivot: 0,
    motions: (a) => [{ kind: "sway", amplitude: 0.12 * a, period: 2.6, power: 1.6 }],
  },
  {
    id: "ripple",
    name: "Ripple",
    about: "Waves run along it from the held end, like a flag or a ribbon.",
    bends: true,
    wide: "left",
    tall: "top",
    pivot: 0,
    motions: (a) => [{ kind: "wave", amplitude: 0.07 * a, period: 1.3, waves: 1.1, power: 1 }],
  },
  {
    id: "wiggle",
    name: "Wiggle",
    about: "Curls side to side all along, like a snake or a worm.",
    bends: true,
    wide: "right",
    tall: "top",
    pivot: 0.5,
    motions: (a) => [{ kind: "wave", amplitude: 0.09 * a, period: 1, waves: 1.4, power: 0.4 }],
  },
  {
    id: "flap",
    name: "Flap",
    about: "Turns back and forth where it is held, like a fin or a wing.",
    bends: false,
    wide: "left",
    tall: "bottom",
    pivot: 0,
    motions: (a) => [{ kind: "flap", amplitude: 18 * a, period: 0.9 }],
  },
  {
    id: "trail",
    name: "Trail",
    about: "Swings after what it hangs off, a beat late, like a tail fan or a scarf.",
    bends: true,
    hangs: true,
    wide: "left",
    tall: "top",
    pivot: 0,
    motions: (a) => [
      { kind: "follow", delay: 0.15, gain: 1 + 0.25 * a },
      { kind: "wave", amplitude: 0.08 * a, period: 1.1, waves: 0.35, power: 1.4 },
    ],
  },
];

export const bendMove = (id: BendId | undefined) => bendMoves.find((move) => move.id === id);

/** Whether a drawing can bend or hang: a drawing on the sheet itself, with something to draw. Lettering cannot. */
export function bendable(doc: Doc, node: Node): boolean {
  if (node.kind === "text" || !doc.nodes.includes(node)) return false;
  const [x0, y0, x1, y1] = boundsOf(node);
  return x1 - x0 > 0 && y1 - y0 > 0;
}

const DEG = Math.PI / 180;

/** The end a move holds a drawing at. */
export function heldAt(node: Node, bend: Bend): Side {
  if (bend.from) return bend.from;
  const move = bendMove(bend.move);
  const [x0, y0, x1, y1] = boundsOf(node);
  const wide = x1 - x0 >= y1 - y0;
  return move ? (wide ? move.wide : move.tall) : wide ? "left" : "bottom";
}

/** The middle of one side of a drawing's box, in its own units. */
export function sidePoint(node: Node, side: Side): [number, number] {
  const [x0, y0, x1, y1] = boundsOf(node);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return side === "left" ? [x0, cy] : side === "right" ? [x1, cy] : side === "top" ? [cx, y0] : [cx, y1];
}

const opposite: Record<Side, Side> = { left: "right", right: "left", top: "bottom", bottom: "top" };

/** The line a drawing bends along, in its own units: from the held end to the far end. */
export function spineOf(node: Node, bend: Bend): Spine {
  if (bend.spine) return bend.spine;
  const side = heldAt(node, bend);
  return { from: sidePoint(node, side), to: sidePoint(node, opposite[side]), pivot: bendMove(bend.move)?.pivot ?? 0 };
}

/** The motions a bend makes, its amount and speed worked in. */
export function motionsOf(bend: Bend): RigMotion[] {
  const amount = bend.amount ?? 1;
  const speed = bend.speed ?? 1;
  const made = bend.motions ?? bendMove(bend.move)?.motions(1) ?? [];
  if (amount === 1 && speed === 1) return made.map((motion) => ({ ...motion }));
  return made.map((motion): RigMotion => {
    if (motion.kind === "follow") return { ...motion, delay: motion.delay / speed };
    return { ...motion, amplitude: motion.amplitude * amount, period: motion.period / speed };
  });
}

/**
 * The named move, with how much and how fast, that makes exactly these motions, if one
 * does. A motion half a turn late is the same motion turned the other way.
 */
export function namedMove(motions: RigMotion[]): Pick<Bend, "move" | "amount" | "speed"> | undefined {
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  const plain = motions.map((motion): RigMotion => {
    if (motion.kind === "follow") return motion;
    const { phase = 0, ...rest } = motion;
    const turn = ((phase % 1) + 1) % 1;
    return near(turn, 0.5) ? { ...rest, amplitude: -rest.amplitude } : near(turn, 0) || near(turn, 1) ? rest : motion;
  });
  for (const move of bendMoves) {
    const made = move.motions(1);
    if (made.length !== plain.length || made.some((one, i) => one.kind !== plain[i]?.kind)) continue;
    const first = made.findIndex((one) => one.kind !== "follow");
    const mine = plain[first];
    const theirs = made[first];
    let amount = 1;
    let speed = 1;
    if (mine && theirs && mine.kind !== "follow" && theirs.kind !== "follow") {
      amount = mine.amplitude / theirs.amplitude;
      speed = theirs.period / mine.period;
    } else if (plain[0]?.kind === "follow" && made[0]?.kind === "follow") speed = made[0].delay / plain[0].delay;
    if (!(amount > 0 && speed > 0 && Number.isFinite(amount) && Number.isFinite(speed))) continue;
    const named: Pick<Bend, "move" | "amount" | "speed"> = { move: move.id };
    if (!near(amount, 1)) named.amount = amount;
    if (!near(speed, 1)) named.speed = speed;
    const again = motionsOf(named);
    const same = again.every((one, i) => {
      const other = plain[i] as Record<string, unknown>;
      const keys = new Set([...Object.keys(one), ...Object.keys(other)]);
      return [...keys].every((key) => {
        const a = (one as Record<string, unknown>)[key];
        const b = other[key];
        return typeof a === "number" && typeof b === "number" ? near(a, b) : a === b;
      });
    });
    if (same) return named;
  }
  return undefined;
}

/** Whether a bend makes the drawing move, or only hangs it off another. */
export const moving = (bend: Bend | undefined) => !!bend && (!!bend.move || !!bend.motions?.length);

// ---- places: a pose as a matrix, and back

type Matrix = [number, number, number, number, number, number];

const matrixOf = (pose: Pose): Matrix => {
  const c = Math.cos(pose.rotate * DEG) * pose.scale;
  const s = Math.sin(pose.rotate * DEG) * pose.scale;
  return [c, s, -s, c, pose.x, pose.y];
};

const apply = (m: Matrix, [x, y]: Vec): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

function invert(m: Matrix): Matrix {
  const det = m[0] * m[3] - m[1] * m[2];
  return [
    m[3] / det,
    -m[1] / det,
    -m[2] / det,
    m[0] / det,
    (m[2] * m[5] - m[3] * m[4]) / det,
    (m[1] * m[4] - m[0] * m[5]) / det,
  ];
}

const poseOf = (node: Pose): Pose => ({
  x: node.x,
  y: node.y,
  rotate: node.rotate,
  scale: node.scale,
  opacity: node.opacity,
});

/** Where a hanging drawing sits, from where the drawing it hangs off sits: its origin on that one's `at`. */
export function hungPose(child: Node, hang: Hang, parent: Pose): Pose {
  const [ax, ay] = apply(matrixOf(parent), hang.at);
  const rotate = parent.rotate + hang.angle;
  const c = Math.cos(rotate * DEG) * child.scale;
  const s = Math.sin(rotate * DEG) * child.scale;
  const [ox, oy] = hang.origin;
  return { ...poseOf(child), x: ax - (c * ox - s * oy), y: ay - (s * ox + c * oy), rotate };
}

/** The hang that keeps a drawing exactly where it is now, on another drawing. */
export function hangHere(child: Pose, parent: Pose, on: string, origin: Vec): Hang {
  const world = apply(matrixOf(child), origin);
  const [x, y] = apply(invert(matrixOf(parent)), world);
  return {
    on,
    at: [round6(x), round6(y)],
    origin: [origin[0], origin[1]],
    angle: round6(child.rotate - parent.rotate),
  };
}

const round6 = (value: number) => Math.round(value * 1e6) / 1e6;

/** The hanging drawings of a doc, in an order where each comes after what it hangs off. */
function hangOrder(nodes: readonly Node[]): Node[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const out: Node[] = [];
  const state = new Map<string, number>();
  const visit = (node: Node) => {
    if (state.get(node.id) === 2) return;
    if (state.get(node.id) === 1) return; // a loop: leave it, `settle` cuts it
    state.set(node.id, 1);
    const on = node.bend?.hang?.on;
    const parent = on ? byId.get(on) : undefined;
    if (parent) visit(parent);
    state.set(node.id, 2);
    out.push(node);
  };
  for (const node of nodes) visit(node);
  return out;
}

/** The drawing a drawing hangs off, if it is on the sheet. */
const parentOf = (nodes: readonly Node[], node: Node) => {
  const on = node.bend?.hang?.on;
  return on ? nodes.find((one) => one.id === on) : undefined;
};

/** Whether `node` hangs off `ancestor`, directly or through others. */
export function hangsOff(doc: Doc, node: string, ancestor: string): boolean {
  const byId = new Map(doc.nodes.map((one) => [one.id, one]));
  let at = byId.get(node)?.bend?.hang?.on;
  for (let steps = 0; at !== undefined && steps <= doc.nodes.length; steps++) {
    if (at === ancestor) return true;
    at = byId.get(at)?.bend?.hang?.on;
  }
  return false;
}

const withBend = <T extends Node>(node: T, bend: Bend): T => {
  const { bend: _, ...rest } = node;
  const kept = Object.fromEntries(Object.entries(bend).filter(([, value]) => value !== undefined)) as Bend;
  return (Object.keys(kept).length ? { ...rest, bend: kept } : rest) as T;
};

/** Takes away a drawing's hang. */
const unhung = <T extends Node>(node: T): T => {
  if (!node.bend?.hang) return node;
  const { hang: _, ...rest } = node.bend;
  return withBend(node, rest);
};

/**
 * Keeps hanging drawings where their hangs say, after any change to a doc.
 *
 * A drawing that was moved, turned or resized by itself, while what it hangs
 * off stayed put, keeps its new place: its hang is worked out again from
 * there. Every other hanging drawing is put where its hang says, so moving a
 * body carries its fins. A hang on a drawing that is gone, inside a group, or
 * round in a loop is taken away, leaving the drawing where it is.
 */
export function settle(before: Doc | null, after: Doc): Doc {
  if (!after.nodes.some((node) => node.bend?.hang)) return after;
  const was = new Map((before?.nodes ?? []).map((node) => [node.id, node]));
  const nodes = [...after.nodes];
  const at = new Map(nodes.map((node, index) => [node.id, index]));
  let changed = false;
  for (const node of hangOrder(nodes)) {
    const index = at.get(node.id) as number;
    const current = nodes[index] as Node;
    const hang = current.bend?.hang;
    if (!hang) continue;
    const parent = parentOf(nodes, current);
    if (!parent || parent.kind === "text" || hangsOff({ ...after, nodes }, parent.id, current.id)) {
      nodes[index] = unhung(current);
      changed = true;
      continue;
    }
    const old = was.get(current.id);
    const oldParent = was.get(parent.id);
    const movedSelf =
      old?.bend?.hang &&
      oldParent &&
      samePose(oldParent, parent) &&
      !samePose(old, current) &&
      sameHang(old.bend.hang, hang);
    if (movedSelf) {
      const next = hangHere(current, parent, parent.id, hang.origin);
      if (!sameHang(next, hang)) {
        nodes[index] = withBend(current, { ...current.bend, hang: next });
        changed = true;
      }
      continue;
    }
    const placed = hungPose(current, hang, parent);
    if (!samePose(placed, current) || current.keys.length) {
      nodes[index] = { ...current, ...placed, opacity: current.opacity, keys: [] };
      changed = true;
    }
  }
  return changed ? { ...after, nodes } : after;
}

const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const samePose = (a: Pose, b: Pose) =>
  close(a.x, b.x) && close(a.y, b.y) && close(a.rotate, b.rotate) && close(a.scale, b.scale);
const sameHang = (a: Hang, b: Hang) =>
  a.on === b.on &&
  close(a.at[0], b.at[0]) &&
  close(a.at[1], b.at[1]) &&
  close(a.origin[0], b.origin[0]) &&
  close(a.origin[1], b.origin[1]) &&
  close(a.angle, b.angle);

/**
 * The point a drawing hangs by, in its own units: the middle of the side of
 * its box nearest the drawing it hangs off. A fin hangs by its root, a tail
 * by the end that meets the body.
 */
export function hangPoint(child: Node, parent: Node): [number, number] {
  const [px0, py0, px1, py1] = boundsOf(parent);
  const centre = apply(matrixOf(parent), [(px0 + px1) / 2, (py0 + py1) / 2]);
  const toChild = invert(matrixOf(child));
  const [cx, cy] = apply(toChild, centre);
  const sides: Side[] = ["left", "right", "top", "bottom"];
  let best: [number, number] = sidePoint(child, "left");
  let nearest = Number.POSITIVE_INFINITY;
  for (const side of sides) {
    const point = sidePoint(child, side);
    const distance = Math.hypot(point[0] - cx, point[1] - cy);
    if (distance < nearest) {
      nearest = distance;
      best = point;
    }
  }
  return best;
}

/** The side of a drawing a point of it is on: which end a hanging drawing is held at. */
export function sideOf(node: Node, [x, y]: Vec): Side {
  const [x0, y0, x1, y1] = boundsOf(node);
  const dx = (x - (x0 + x1) / 2) / Math.max(1e-9, x1 - x0);
  const dy = (y - (y0 + y1) / 2) / Math.max(1e-9, y1 - y0);
  return Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "top" : "bottom";
}

/**
 * Hangs `child` off `parent` where it is now, by the side nearest `parent`.
 * It does not move. Throws when the two are the same, either is not on the
 * sheet itself, or `parent` already hangs off `child`.
 */
export function hang(doc: Doc, child: string, parent: string): Doc {
  const node = doc.nodes.find((one) => one.id === child);
  const on = doc.nodes.find((one) => one.id === parent);
  if (!node || !on) throw new Error("both drawings must be on the sheet itself, not inside a group");
  if (child === parent) throw new Error("a drawing cannot hang off itself");
  if (node.kind === "text" || on.kind === "text") throw new Error("lettering cannot hang or be hung from");
  if (hangsOff(doc, parent, child)) throw new Error(`${on.name} already hangs off ${node.name}`);
  const origin = hangPoint(node, on);
  const bend: Bend = { ...node.bend, hang: hangHere(node, on, on.id, origin) };
  // a drawing that hangs bends away from where it hangs
  if (moving(bend) && !bend.spine) bend.from = sideOf(node, origin);
  const nodes = doc.nodes.map((one) => (one.id === child ? { ...withBend(one, bend), keys: [] } : one));
  return { ...doc, nodes };
}

/** Lets a drawing go: it stays where it is and hangs off nothing. */
export function unhang(doc: Doc, child: string): Doc {
  return { ...doc, nodes: doc.nodes.map((one) => (one.id === child ? unhung(one) : one)) };
}

/** Gives a drawing a named move, keeping what it hangs off. `null` takes the move away. */
export function bendWith(doc: Doc, id: string, move: BendId | null): Doc {
  return {
    ...doc,
    nodes: doc.nodes.map((node) => {
      if (node.id !== id) return node;
      const { move: _, motions: __, from: ___, spine: ____, ...kept } = node.bend ?? {};
      if (!move) return withBend(node, kept);
      const hang = kept.hang;
      return withBend(node, {
        ...kept,
        move,
        from: hang ? sideOf(node, hang.origin) : undefined,
      });
    }),
  };
}

/** Changes some of a drawing's bend. */
export function bendChanged(doc: Doc, id: string, patch: Partial<Bend>): Doc {
  return {
    ...doc,
    nodes: doc.nodes.map((node) => (node.id === id ? withBend(node, { ...node.bend, ...patch }) : node)),
  };
}

// ---- rigs

/** One rig in a drawing: the drawing at its root, and the drawings in it in drawing order. */
export interface DocRig {
  root: string;
  members: string[];
  rig: Rig;
  /** Where the rig's own 0 0 sits in the root drawing's units: the point a flapping root turns about. */
  offset: [number, number];
}

const scaleBy = (k: number, [x, y]: Vec): [number, number] => [x * k, y * k];

const wrap = (markup: string, k: number, shift: Vec = [0, 0]) => {
  const parts = [(shift[0] || shift[1]) && `translate(${-shift[0]} ${-shift[1]})`, k !== 1 && `scale(${k})`].filter(
    Boolean,
  );
  return parts.length ? `<g transform="${parts.join(" ")}">${markup}</g>` : markup;
};

/**
 * The rigs in a drawing: one for each drawing that bends or has others hanging
 * off it and hangs off nothing itself, with every drawing that hangs off it.
 * Each is data `pose()` takes, in the root drawing's own units.
 */
export function rigsOf(doc: Doc): DocRig[] {
  const nodes = doc.nodes.filter((node) => !node.hidden && node.kind !== "text");
  const children = new Map<string, Node[]>();
  for (const node of nodes) {
    const on = node.bend?.hang?.on;
    if (on && nodes.some((one) => one.id === on)) children.set(on, [...(children.get(on) ?? []), node]);
  }
  const rigs: DocRig[] = [];
  for (const root of nodes) {
    const hung = root.bend?.hang && nodes.some((one) => one.id === root.bend?.hang?.on);
    if (hung || !(moving(root.bend) || children.has(root.id))) continue;
    const members = new Set<string>([root.id]);
    const grow = (id: string) => {
      for (const child of children.get(id) ?? []) {
        if (members.has(child.id)) continue;
        members.add(child.id);
        grow(child.id);
      }
    };
    grow(root.id);
    const inRig = nodes.filter((node) => members.has(node.id));
    // a root that flaps turns about the end it is held at; a root that only bends stays at its own 0 0
    const flaps = motionsOf(root.bend ?? {}).some((motion) => motion.kind === "flap");
    const offset: [number, number] = flaps ? sidePoint(root, heldAt(root, root.bend ?? {})) : [0, 0];
    const parts = inRig.map((node): RigPart => {
      const k = node.scale / root.scale;
      const bend = node.bend ?? {};
      const part: RigPart = { id: node.id, svg: wrap(localMarkup(node), k, node === root ? offset : [0, 0]) };
      const motions = motionsOf(bend);
      const move = bendMove(bend.move);
      if (bend.spine || (move?.bends ?? motions.some((one) => one.kind === "wave" || one.kind === "sway"))) {
        const spine = spineOf(node, bend);
        const shift: Vec = node === root ? offset : [0, 0];
        part.spine = {
          ...spine,
          from: scaleBy(k, [spine.from[0] - shift[0] / k, spine.from[1] - shift[1] / k]),
          to: scaleBy(k, [spine.to[0] - shift[0] / k, spine.to[1] - shift[1] / k]),
        };
      }
      const hang = bend.hang;
      if (hang && node !== root) {
        const parent = inRig.find((one) => one.id === hang.on) as Node;
        const kp = parent.scale / root.scale;
        const at = scaleBy(kp, hang.at);
        if (parent === root) {
          at[0] -= offset[0];
          at[1] -= offset[1];
        }
        const joint: Joint = { parent: hang.on, at };
        const origin = scaleBy(k, hang.origin);
        if (origin[0] || origin[1]) joint.origin = origin;
        if (hang.angle) joint.angle = hang.angle;
        part.joint = joint;
      }
      if (motions.length) part.motions = motions;
      if (bend.noShadow) part.shadow = false;
      return part;
    });
    const rig: Rig = { id: root.id, name: root.name, parts };
    if (root.bend?.shadow) rig.shadow = { ...root.bend.shadow };
    rigs.push({ root: root.id, members: inRig.map((node) => node.id), rig, offset });
  }
  return rigs;
}

/**
 * A kit rig as drawings: one for each part, each with its own motions and
 * hang, the rig's root in the middle of a sheet that holds it as it moves.
 * A mirrored part is drawn mirrored, with its motions turned the other way,
 * so it moves just as it did.
 */
export function docFromRig(rig: Rig): Doc {
  const flipped = new Map<string, boolean>();
  const byId = new Map(rig.parts.map((part) => [part.id, part]));
  const flipOf = (part: RigPart): boolean => {
    const known = flipped.get(part.id);
    if (known !== undefined) return known;
    const parent = part.joint ? byId.get(part.joint.parent) : undefined;
    const value = (parent ? flipOf(parent) : false) !== (part.joint?.mirror === true);
    flipped.set(part.id, value);
    return value;
  };
  const mirrorY = ([x, y]: Vec): [number, number] => [x, y === 0 ? 0 : -y];

  // the sheet: the rig through two seconds of moving, with room around it
  let [x0, y0, x1, y1] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, -Infinity, -Infinity];
  for (let t = 0; t < 2; t += 0.1) {
    const [x, y, w, h] = poseBounds(pose(rig, t));
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x + w);
    y1 = Math.max(y1, y + h);
  }
  const w = Math.max(120, Math.ceil((x1 - x0) * 1.5 + 40));
  const h = Math.max(90, Math.ceil((y1 - y0) * 1.5 + 40));
  const centre: Pose = { ...still, x: round6(w / 2 - (x0 + x1) / 2), y: round6(h / 2 - (y0 + y1) / 2) };

  const rest = pose(rig, Number.NaN);
  const nodes: Node[] = rig.parts.map((part): RawNode => {
    const flip = flipOf(part);
    const parentFlip = part.joint ? flipOf(byId.get(part.joint.parent) as RigPart) : false;
    const markup = flip ? `<g transform="scale(1 -1)">${part.svg}</g>` : part.svg;
    const [bx, by, bw, bh] = poseBounds(
      pose({ id: "box", name: "box", parts: [{ id: "p", svg: markup }] }, Number.NaN),
    );
    const bend: Bend = {};
    if (part.spine)
      bend.spine = flip
        ? { ...part.spine, from: mirrorY(part.spine.from), to: mirrorY(part.spine.to) }
        : { ...part.spine };
    if (part.motions?.length) {
      const motions = part.motions.map((motion): RigMotion => {
        if (!flip || motion.kind === "follow") return { ...motion };
        return { ...motion, amplitude: -motion.amplitude };
      });
      // a part that moves by one of the editor's moves opens as that move, to change like any other
      const named = namedMove(motions);
      if (named) Object.assign(bend, named);
      else bend.motions = motions;
    }
    if (part.joint) {
      const { parent, at, origin = [0, 0], angle = 0 } = part.joint;
      bend.hang = {
        on: parent,
        at: parentFlip ? mirrorY(at) : [at[0], at[1]],
        origin: flip ? mirrorY(origin) : [origin[0], origin[1]],
        angle: parentFlip ? -angle : angle,
      };
    }
    if (!part.joint && rig.shadow) bend.shadow = { ...rig.shadow };
    if (part.shadow === false) bend.noShadow = true;
    const frame = rest.frames[part.id];
    const node: RawNode = {
      ...still,
      id: part.id,
      kind: "raw",
      name: part.id.replace(/-/g, " "),
      markup,
      box: [bx, by, bw, bh],
      keys: [],
      bend,
    };
    if (part.joint && frame) {
      // where the rig puts it at rest, on the sheet
      const angle = frame.angle / DEG;
      const origin = bend.hang?.origin ?? [0, 0];
      const c = Math.cos(frame.angle);
      const s = Math.sin(frame.angle);
      return {
        ...node,
        x: round6(centre.x + frame.x - (c * origin[0] - s * origin[1])),
        y: round6(centre.y + frame.y - (s * origin[0] + c * origin[1])),
        rotate: round6(angle),
      };
    }
    return { ...node, x: centre.x, y: centre.y };
  });
  const doc: Doc = { ...blank(rig.name, w, h), shadow: false, nodes };
  return settle(null, doc);
}
