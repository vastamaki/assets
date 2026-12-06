export interface Animation {
  id: string;
  name: string;
  about: string;
  className: string;
  kind: "whole" | "part";
  rules: string;
  keyframes: string;
}

export const animations = [
  {
    id: "bob",
    name: "Bob",
    about: "Drifts a little to one side and back, like a boat or a cloud.",
    className: "a-bob",
    kind: "whole",
    rules: ".a-bob { animation: a-bob 5s ease-in-out infinite alternate; }",
    keyframes: "@keyframes a-bob { from { transform: translate(-7px, 0); } to { transform: translate(9px, -4px); } }",
  },
  {
    id: "crawl",
    name: "Crawl",
    about: "Walks off slowly, turning as it goes, and comes back.",
    className: "a-crawl",
    kind: "whole",
    rules: ".a-crawl { animation: a-crawl 9s ease-in-out infinite alternate; }",
    keyframes:
      "@keyframes a-crawl { from { transform: translate(0, 0) rotate(0deg); } to { transform: translate(26px, -10px) rotate(24deg); } }",
  },
  {
    id: "drift",
    name: "Drift",
    about: "Crosses the scene from one side to the other, slowly. Set --a-drift-from and --a-drift-to.",
    className: "a-drift",
    kind: "whole",
    rules: ".a-drift { animation: a-drift 70s linear infinite; will-change: transform; }",
    keyframes:
      "@keyframes a-drift { from { transform: translateX(var(--a-drift-from, -260px)); } to { transform: translateX(var(--a-drift-to, 1100px)); } }",
  },
  {
    id: "pulse",
    name: "Pulse",
    about: "Grows from its middle and fades, again and again: a ring around what matters.",
    className: "a-pulse",
    kind: "whole",
    rules: ".a-pulse { transform-box: fill-box; transform-origin: center; animation: a-pulse 2.2s ease-out infinite; }",
    keyframes:
      "@keyframes a-pulse { from { transform: scale(0.5); opacity: 0.9; } to { transform: scale(1.9); opacity: 0; } }",
  },
  {
    id: "flicker",
    name: "Flicker",
    about: "Leans and stretches from its foot, like a flame.",
    className: "a-flicker",
    kind: "whole",
    rules:
      ".a-flicker { transform-box: fill-box; transform-origin: 50% 100%; animation: a-flicker 0.9s ease-in-out infinite alternate; }",
    keyframes:
      "@keyframes a-flicker { from { transform: scale(0.86, 1.08) skewX(-4deg); } to { transform: scale(1.08, 0.9) skewX(5deg); } }",
  },
  {
    id: "firefly",
    name: "Firefly",
    about: "Wanders upward, glowing and dimming.",
    className: "a-firefly",
    kind: "whole",
    rules: ".a-firefly { animation: a-firefly 5s ease-in-out infinite; }",
    keyframes:
      "@keyframes a-firefly { 0%, 100% { opacity: 0; transform: translate(0, 0); } 30% { opacity: 1; } 55% { opacity: 0.2; transform: translate(9px, -12px); } 75% { opacity: 0.9; transform: translate(-4px, -20px); } }",
  },
  {
    id: "flow",
    name: "Flow",
    about: "Runs the dashes of a dashed line along it, like water.",
    className: "a-flow",
    kind: "part",
    rules: ".a-flow { animation: a-flow 2.4s linear infinite; }",
    keyframes: "@keyframes a-flow { to { stroke-dashoffset: -44; } }",
  },
  {
    id: "rain",
    name: "Rain",
    about: "Sends each line in the group down on a slant, one after another.",
    className: "a-rain",
    kind: "part",
    rules: [
      ".a-rain path { animation: a-rain 1s linear infinite; }",
      ".a-rain path:nth-child(2) { animation-delay: -0.6s; }",
      ".a-rain path:nth-child(3) { animation-delay: -0.3s; }",
      ".a-rain path:nth-child(4) { animation-delay: -0.8s; }",
      ".a-rain path:nth-child(5) { animation-delay: -0.45s; }",
    ].join("\n"),
    keyframes:
      "@keyframes a-rain { from { transform: translate(3.75px, -7.5px); opacity: 0; } 25%, 70% { opacity: 1; } to { transform: translate(-3.75px, 7.5px); opacity: 0; } }",
  },
  {
    id: "smoke",
    name: "Smoke",
    about: "Sends each circle in the group up and away, one after another.",
    className: "a-smoke",
    kind: "part",
    rules: [
      ".a-smoke circle { transform-box: fill-box; transform-origin: center; animation: a-smoke 4s ease-out infinite; }",
      ".a-smoke circle:nth-child(2) { animation-delay: -1.3s; }",
      ".a-smoke circle:nth-child(3) { animation-delay: -2.6s; }",
    ].join("\n"),
    keyframes:
      "@keyframes a-smoke { from { transform: translate(0, 0) scale(0.5); opacity: 0.85; } to { transform: translate(14px, -44px) scale(1.7); opacity: 0; } }",
  },
  {
    id: "waves",
    name: "Waves",
    about: "Lights each path in the group in turn: sound from a speaker, a blink in the dark.",
    className: "a-waves",
    kind: "part",
    rules: [
      ".a-waves path { animation: a-waves 1.6s ease-in-out infinite; }",
      ".a-waves path:nth-child(2) { animation-delay: 0.25s; }",
      ".a-waves path:nth-child(3) { animation-delay: 0.5s; }",
    ].join("\n"),
    keyframes: "@keyframes a-waves { 0%, 100% { opacity: 0.15; } 40% { opacity: 1; } }",
  },
  {
    id: "zzz",
    name: "Zzz",
    about: "Lights each letter in the group in turn, slowly.",
    className: "a-zzz",
    kind: "part",
    rules: [
      ".a-zzz text { animation: a-waves 3s ease-in-out infinite; }",
      ".a-zzz text:nth-child(2) { animation-delay: 0.5s; }",
      ".a-zzz text:nth-child(3) { animation-delay: 1s; }",
    ].join("\n"),
    keyframes: "@keyframes a-waves { 0%, 100% { opacity: 0.15; } 40% { opacity: 1; } }",
  },
  {
    id: "turn",
    name: "Turn",
    about: "Turns around its middle, slowly and for ever: a wheel.",
    className: "a-turn",
    kind: "whole",
    rules: ".a-turn { transform-box: fill-box; transform-origin: center; animation: a-turn 48s linear infinite; }",
    keyframes: "@keyframes a-turn { to { transform: rotate(360deg); } }",
  },
  {
    id: "walk",
    name: "Walk",
    about: "Swings the hiker's legs and lifts their step, while the hiker has data-walking.",
    className: "a-hiker",
    kind: "part",
    rules: [
      ".a-hiker[data-walking] .a-hiker-body { animation: a-step 0.36s ease-in-out infinite alternate; }",
      ".a-leg-back, .a-leg-front { transform-box: fill-box; transform-origin: 50% 0%; }",
      ".a-hiker[data-walking] .a-leg-front { animation: a-stride 0.36s ease-in-out infinite alternate; }",
      ".a-hiker[data-walking] .a-leg-back { animation: a-stride 0.36s ease-in-out infinite alternate-reverse; }",
    ].join("\n"),
    keyframes: [
      "@keyframes a-step { from { transform: translateY(0); } to { transform: translateY(-2.5px); } }",
      "@keyframes a-stride { from { transform: rotate(-26deg); } to { transform: rotate(26deg); } }",
    ].join("\n"),
  },
] as const satisfies readonly Animation[];

export type AnimationId = (typeof animations)[number]["id"];

export const animation = (id: AnimationId): Animation => animations.find((one) => one.id === id) as Animation;

const baseRules = {
  "a-hand": '.a-hand { font-family: var(--a-hand, "Caveat", "Bradley Hand", cursive); font-weight: 600; }',
  "a-dark": ".a-dark { opacity: var(--a-dark); pointer-events: none; }",
  "a-light": ".a-light { opacity: calc(var(--a-light, 1) * (1 - var(--a-dark))); }",
  "a-firefly": ".a-firefly { opacity: 0.8; }",
};

export const base = Object.values(baseRules).join("\n");

const classesIn = (markup: string) =>
  new Set([...markup.matchAll(/class="([^"]*)"/g)].flatMap((found) => (found[1] as string).split(/\s+/)));

export function baseFor(markup: string): string {
  const classes = classesIn(markup);
  return Object.entries(baseRules)
    .flatMap(([name, rule]) => (classes.has(name) ? [rule] : []))
    .join("\n");
}

const minified = (styles: string) =>
  styles
    .replace(/\s*\n\s*/g, "")
    .replace(/\s*([{};])\s*/g, "$1")
    .replace(/;}/g, "}")
    .replace(/([:,])\s+/g, "$1");

export function styleTag(...parts: (string | false | undefined)[]): string {
  const styles = minified(parts.filter(Boolean).join("\n"));
  return styles ? `<style>${styles}</style>` : "";
}

export function css(ids: readonly AnimationId[]): string {
  const used = animations.filter((one) => ids.includes(one.id));
  if (!used.length) return "";
  const rules = used.map((one) => one.rules).join("\n");
  const keyframes = [...new Set(used.flatMap((one) => one.keyframes.split("\n")))].join("\n");
  return `@media (prefers-reduced-motion: no-preference) {\n${rules}\n}\n${keyframes}`;
}

export function used(markup: string): AnimationId[] {
  const classes = classesIn(markup);
  return animations.filter((one) => classes.has(one.className)).map((one) => one.id);
}
