import { round } from "./round";

export const moves = [
  {
    id: "sway",
    name: "Sway",
    about: "Leans from its foot, like a tree in wind.",
    seconds: 4,
    origin: "50% 100%",
    how: "ease-in-out infinite alternate",
    frames: (a: number) =>
      `from { transform: rotate(${round(-3 * a)}deg); } to { transform: rotate(${round(3 * a)}deg); }`,
  },
  {
    id: "bob",
    name: "Bob",
    about: "Rises and settles, like a boat.",
    seconds: 2.6,
    origin: "50% 50%",
    how: "ease-in-out infinite alternate",
    frames: (a: number) =>
      `from { transform: translateY(${round(2 * a)}px) rotate(${round(-1.5 * a)}deg); } to { transform: translateY(${round(-3 * a)}px) rotate(${round(1.5 * a)}deg); }`,
  },
  {
    id: "drift",
    name: "Drift",
    about: "Slides to one side and back, like a cloud.",
    seconds: 6,
    origin: "50% 50%",
    how: "ease-in-out infinite alternate",
    frames: (a: number) =>
      `from { transform: translate(${round(-9 * a)}px, 0); } to { transform: translate(${round(9 * a)}px, ${round(-3 * a)}px); }`,
  },
  {
    id: "flicker",
    name: "Flicker",
    about: "Stretches and leans from its foot, like a flame.",
    seconds: 0.9,
    origin: "50% 100%",
    how: "ease-in-out infinite alternate",
    frames: (a: number) =>
      `from { transform: scale(${round(1 - 0.14 * a)}, ${round(1 + 0.08 * a)}) skewX(${round(-4 * a)}deg); } to { transform: scale(${round(1 + 0.08 * a)}, ${round(1 - 0.1 * a)}) skewX(${round(5 * a)}deg); }`,
  },
  {
    id: "breathe",
    name: "Breathe",
    about: "Grows a little and shrinks again.",
    seconds: 2.4,
    origin: "50% 50%",
    how: "ease-in-out infinite alternate",
    frames: (a: number) => `from { transform: scale(1); } to { transform: scale(${round(1 + 0.1 * a)}); }`,
  },
  {
    id: "twinkle",
    name: "Twinkle",
    about: "Dims and lights up again, like a star.",
    seconds: 1.6,
    origin: "50% 50%",
    how: "ease-in-out infinite alternate",
    frames: (a: number) => `from { opacity: 1; } to { opacity: ${round(Math.max(0, 1 - 0.75 * a))}; }`,
  },
  {
    id: "wander",
    name: "Wander",
    about: "Roams around where it is, like a firefly.",
    seconds: 5,
    origin: "50% 50%",
    how: "ease-in-out infinite",
    frames: (a: number) =>
      `0%, 100% { transform: translate(0, 0); } 35% { transform: translate(${round(9 * a)}px, ${round(-12 * a)}px); } 70% { transform: translate(${round(-5 * a)}px, ${round(-18 * a)}px); }`,
  },
  {
    id: "rise",
    name: "Rise",
    about: "Floats up, grows and fades away, then starts again: smoke, steam, bubbles.",
    seconds: 4,
    origin: "50% 50%",
    how: "ease-out infinite",
    frames: (a: number) =>
      `from { transform: translate(0, 0) scale(0.6); opacity: 0.9; } to { transform: translate(${round(5 * a)}px, ${round(-22 * a)}px) scale(${round(1 + 0.5 * a)}); opacity: 0; }`,
  },
  {
    id: "fall",
    name: "Fall",
    about: "Drops down on a slant and fades, then starts again: rain, snow, leaves.",
    seconds: 1,
    origin: "50% 50%",
    how: "linear infinite",
    frames: (a: number) =>
      `from { transform: translate(${round(2.5 * a)}px, ${round(-5 * a)}px); opacity: 0; } 25%, 70% { opacity: 1; } to { transform: translate(${round(-2.5 * a)}px, ${round(5 * a)}px); opacity: 0; }`,
  },
  {
    id: "flow",
    name: "Flow",
    about: "Runs dashes along its line, like water. For a line or an outline.",
    seconds: 2.4,
    origin: "50% 50%",
    how: "linear infinite",
    frames: (a: number) => `to { stroke-dashoffset: ${round(-12 * a)}; }`,
  },
  {
    id: "spin",
    name: "Spin",
    about: "Turns around its middle, without stopping.",
    seconds: 8,
    origin: "50% 50%",
    how: "linear infinite",
    frames: () => "from { transform: rotate(0deg); } to { transform: rotate(360deg); }",
  },
] as const;

export type MoveId = (typeof moves)[number]["id"];

export interface Motion {
  id: MoveId;
  amount: number;
  speed: number;
}

const find = (motion: Motion) => moves.find((move) => move.id === motion.id);

export function moveSeconds(motion: Motion): number {
  const move = find(motion);
  return move ? move.seconds / Math.max(0.1, motion.speed) : 1;
}

export function moveStyle(name: string, motion: Motion, delay = 0): [rule: string, frames: string] | null {
  const move = find(motion);
  if (!move) return null;
  const { amount } = motion;
  const late = delay ? ` animation-delay: ${round(-delay)}s;` : "";
  const animation = `animation: ${name} ${round(moveSeconds(motion))}s ${move.how};${late}`;
  return [
    move.id === "flow"
      ? `.${name} :is(path, line, rect, ellipse, circle) { stroke-dasharray: ${round(7 * amount)} ${round(5 * amount)}; ${animation} }`
      : `.${name} { transform-box: fill-box; transform-origin: ${move.origin}; ${animation} }`,
    `@keyframes ${name} { ${move.frames(amount)} }`,
  ];
}
