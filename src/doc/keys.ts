import type { Ease, Key, Node, Pose } from "./model";
import { round } from "./round";

function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  return (x: number) => {
    let t = x;
    for (let step = 0; step < 8; step++) {
      const slope = (3 * ax * t + 2 * bx) * t + cx;
      if (Math.abs(slope) < 1e-6) break;
      t -= (((ax * t + bx) * t + cx) * t - x) / slope;
    }
    t = Math.min(1, Math.max(0, t));
    return ((ay * t + by) * t + cy) * t;
  };
}

const eased: Record<Ease, (part: number) => number> = {
  linear: (part) => part,
  ease: bezier(0.42, 0, 0.58, 1),
  in: bezier(0.42, 0, 1, 1),
  out: bezier(0, 0, 0.58, 1),
  hold: () => 0,
};

export const eases: { value: Ease; label: string }[] = [
  { value: "ease", label: "Ease" },
  { value: "linear", label: "Even" },
  { value: "in", label: "Ease in" },
  { value: "out", label: "Ease out" },
  { value: "hold", label: "Hold" },
];

const poseOf = ({ x, y, rotate, scale, opacity }: Pose): Pose => ({ x, y, rotate, scale, opacity });
const mix = (from: number, to: number, part: number) => from + (to - from) * part;

export function poseAt(node: Node, t: number): Pose {
  const { keys } = node;
  const first = keys[0];
  const last = keys.at(-1);
  if (!first || !last) return poseOf(node);
  if (t <= first.t) return poseOf(first);
  if (t >= last.t) return poseOf(last);
  const next = keys.findIndex((key) => key.t > t);
  const from = keys[next - 1] as Key;
  const to = keys[next] as Key;
  const part = eased[from.ease]((t - from.t) / (to.t - from.t));
  return {
    x: mix(from.x, to.x, part),
    y: mix(from.y, to.y, part),
    rotate: mix(from.rotate, to.rotate, part),
    scale: mix(from.scale, to.scale, part),
    opacity: mix(from.opacity, to.opacity, part),
  };
}

export function spanOf(node: Node): number {
  return node.keys.length > 1 ? Math.max(0, (node.keys.at(-1) as Key).t) : 0;
}

export const roundOf = (node: Node) => spanOf(node) * (node.loop === "back" ? 2 : 1);

export function clockFor(node: Node, clock: number): number {
  const span = spanOf(node);
  if (!span) return 0;
  const t = Math.max(0, clock + (node.delay ?? 0));
  if (node.loop !== "back") return t > span ? t % span : t;
  const lap = t % (2 * span);
  return lap > span ? 2 * span - lap : lap;
}

export const poseOn = (node: Node, clock: number): Pose => poseAt(node, clockFor(node, clock));

export function moved<T extends Node>(node: T, seen: Pose, patch: Partial<Pose>): T {
  if (!node.keys.length) return { ...node, ...patch };
  const shift = (pose: Pose): Pose => ({
    x: round(pose.x + (patch.x ?? seen.x) - seen.x),
    y: round(pose.y + (patch.y ?? seen.y) - seen.y),
    rotate: round(pose.rotate + (patch.rotate ?? seen.rotate) - seen.rotate),
    scale: round(pose.scale * ((patch.scale ?? seen.scale) / (seen.scale || 1))),
    opacity: patch.opacity ?? pose.opacity,
  });
  return { ...node, ...shift(node), keys: node.keys.map((key) => ({ ...key, ...shift(key) })) };
}

export const STEP = 1.2;

export const STEP_RANGE = [0.1, 8] as const;

function timed(keys: readonly Key[], gaps: readonly number[]): Key[] {
  let t = 0;
  return keys.map((key, index) => {
    if (index) t += Math.min(STEP_RANGE[1], Math.max(STEP_RANGE[0], gaps[index] ?? STEP));
    return { ...key, t: round(t) };
  });
}

export const gapsOf = (node: Node): number[] =>
  node.keys.map((key, index) => (index ? round(key.t - (node.keys[index - 1] as Key).t) : 0));

export function stepAdded<T extends Node>(node: T, after = node.keys.length - 1): [node: T, index: number] {
  if (node.keys.length < 2) {
    const pose = poseOf(node.keys[0] ?? node);
    const keys: Key[] = [
      { ...pose, t: 0, ease: "ease" },
      { ...pose, t: STEP, ease: "ease" },
    ];
    return [{ ...node, ...pose, keys, loop: node.loop ?? "back" }, 1];
  }
  const at = Math.min(node.keys.length - 1, Math.max(0, after));
  const gaps = gapsOf(node);
  const keys = node.keys.toSpliced(at + 1, 0, { ...(node.keys[at] as Key) });
  const gap = at ? (gaps[at] as number) : (gaps[1] ?? STEP);
  return [{ ...node, keys: timed(keys, gaps.toSpliced(at + 1, 0, gap)) }, at + 1];
}

export function stepAt<T extends Node>(node: T, t: number): [node: T, index: number] {
  const { keys } = node;
  const next = keys.findIndex((key) => key.t > t);
  const from = keys[next - 1];
  const to = keys[next];
  if (!from || !to || t - from.t < 0.05 || to.t - t < 0.05) return [node, -1];
  const pose = poseAt(node, t);
  const key: Key = {
    x: round(pose.x),
    y: round(pose.y),
    rotate: round(pose.rotate),
    scale: round(pose.scale),
    opacity: round(pose.opacity),
    t: round(t),
    ease: from.ease,
  };
  return [{ ...node, keys: keys.toSpliced(next, 0, key) }, next];
}

export function stepRemoved<T extends Node>(node: T, index: number): T {
  if (!node.keys[index]) return node;
  const keys = node.keys.toSpliced(index, 1);
  const left = keys[0];
  if (keys.length < 2) return left ? { ...node, ...poseOf(left), keys: [] } : node;
  const retimed = timed(keys, gapsOf(node).toSpliced(index, 1));
  return { ...node, ...poseOf(retimed[0] as Key), keys: retimed };
}

export function stepsSpanned<T extends Node>(node: T, seconds: number): T {
  const span = spanOf(node);
  if (!span || seconds <= 0) return node;
  return { ...node, keys: node.keys.map((key) => ({ ...key, t: round((key.t * seconds) / span) })) };
}

export function stepsCleared<T extends Node>(node: T): T {
  const first = node.keys[0];
  return { ...node, ...(first ? poseOf(first) : {}), keys: [], loop: undefined };
}

export function stepPosed<T extends Node>(node: T, index: number, patch: Partial<Pose>): T {
  if (!node.keys[index]) return node;
  const keys = node.keys.map((key, at) => (at === index ? { ...key, ...patch } : key));
  return index ? { ...node, keys } : { ...node, ...poseOf(keys[0] as Key), keys };
}

export function stepTimed<T extends Node>(node: T, index: number, seconds: number): T {
  if (index < 1 || !node.keys[index]) return node;
  const gaps = gapsOf(node);
  gaps[index] = seconds;
  return { ...node, keys: timed(node.keys, gaps) };
}

export function stepEased<T extends Node>(node: T, index: number, ease: Ease): T {
  if (index < 1 || !node.keys[index]) return node;
  return { ...node, keys: node.keys.map((key, at) => (at === index - 1 ? { ...key, ease } : key)) };
}

export const easeInto = (node: Node, index: number): Ease => node.keys[index - 1]?.ease ?? "ease";
