import { Fragment, type ReactNode } from "react";
import type { RigMotion as Motion } from "../rig";
import { INK, PAPER, RED } from "./parts";
import type { RigDraft } from "./rigged";

/*
 * The pond's fish, from above, facing right: plain shapes in a thin ink line,
 * a little lighter than the other pieces' line. A body, two front fins, a
 * tail, the fish's own markings and two dark eyes; the shadow under it on the
 * pond floor gives the depth. Each kind is a
 * rig, so it swims: the body bends, the tail follows a beat behind and the
 * front fins paddle.
 *
 * A body is drawn from its outline's half widths along its length, nose to
 * tail root, so every kind is the same drawing in its own proportions. The
 * nose sits at 0.59 of the length ahead of 0 0 and the tail root behind it,
 * as the kit's koi always has: nose at x 26 and tail root at x -18.
 */

export type FishKind =
  | "koi"
  | "koi-showa"
  | "koi-tancho"
  | "koi-ogon"
  | "goldfish"
  | "perch"
  | "pike"
  | "catfish"
  | "minnow";

type Tail = "fan" | "fork" | "fantail" | "paddle";

interface Kind {
  name: string;
  about: string;
  /** Nose to tail root. */
  length: number;
  /** Half widths along the body, nose (0) to tail root (1), as shares of the length. */
  profile: readonly (readonly [number, number])[];
  tail: Tail;
  /** The tail's length, as a share of the body's. */
  tailLength: number;
  body: string;
  fin: string;
  /** Where along the body the front fins root, and how long they are, as shares of the length. */
  fin_at: number;
  finLength: number;
  eyeAt: number;
  /** One beat of the swim, in seconds, and how far the body bends. */
  period: number;
  bend: number;
  markings: (body: Body) => ReactNode;
  whiskers?: boolean;
}

/** A body's outline as functions of t, 0 at the nose and 1 at the tail root. */
interface Body {
  length: number;
  x: (t: number) => number;
  w: (t: number) => number;
}

/** The thin line round a fish's body, fins and tail. */
const line = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const BODY_LINE = 1.3;
const FIN_LINE = 1;

// numbers a person would write: a rig is read as data
const r = (value: number) => {
  const v = Math.round(value * 100) / 100;
  return Object.is(v, -0) ? 0 : v;
};

/** A smooth closed (or open) line through the points, as cubic curves. */
function smooth(points: readonly (readonly [number, number])[], closed = true): string {
  const n = points.length;
  const at = (i: number) => points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))] as readonly [number, number];
  const [x0, y0] = at(0);
  let d = `M${r(x0)} ${r(y0)}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    d += `C${r(p1[0] + (p2[0] - p0[0]) / 6)} ${r(p1[1] + (p2[1] - p0[1]) / 6)} ${r(p2[0] - (p3[0] - p1[0]) / 6)} ${r(p2[1] - (p3[1] - p1[1]) / 6)} ${r(p2[0])} ${r(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

// the profiles were drawn narrow; this is how much broader the fish are
const BROAD = 1.38;

function bodyOf(kind: Kind): Body {
  const { length, profile } = kind;
  const w = (t: number) => {
    for (let i = 1; i < profile.length; i++) {
      const [t1, w1] = profile[i] as readonly [number, number];
      if (t <= t1) {
        const [t0, w0] = profile[i - 1] as readonly [number, number];
        const ease = (1 - Math.cos((Math.PI * (t - t0)) / (t1 - t0))) / 2;
        return (w0 + (w1 - w0) * ease) * length * BROAD;
      }
    }
    return (profile[profile.length - 1]?.[1] ?? 0) * length * BROAD;
  };
  return { length, w, x: (t) => length * 0.59 - t * length };
}

function outline(kind: Kind, body: Body): string {
  const top: [number, number][] = [];
  const bottom: [number, number][] = [];
  for (const [t] of kind.profile) {
    const w = body.w(t);
    if (w < 0.01) {
      top.push([body.x(t), 0]);
      continue;
    }
    top.push([body.x(t), -w]);
    bottom.unshift([body.x(t), w]);
  }
  return smooth([...top, ...bottom]);
}

/** A fin like a rounded leaf from its root at 0 0, pointing back and out to the fish's left. */
function finPath(length: number): string {
  const a = (-140 * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const width = length * 0.55;
  const p = (u: number, v: number): [number, number] => [ux * u - uy * v, uy * u + ux * v];
  return smooth([
    p(0, -width * 0.35),
    p(length * 0.45, -width * 0.55),
    p(length, -width * 0.1),
    p(length * 0.85, width * 0.4),
    p(length * 0.35, width * 0.45),
    p(0, width * 0.3),
  ]);
}

/** The tail from its root at 0 0, opening behind. */
function tailPath(tail: Tail, length: number, root: number): string {
  const x = 1;
  const T = length;
  const w = Math.max(root, 0.9);
  const shapes: Record<Tail, [number, number][]> = {
    fan: [
      [x, -w],
      [x - T * 0.45, -T * 0.28],
      [x - T, -T * 0.6],
      [x - T * 0.82, -T * 0.18],
      [x - T * 0.7, 0],
      [x - T * 0.82, T * 0.18],
      [x - T, T * 0.6],
      [x - T * 0.45, T * 0.28],
      [x, w],
    ],
    fork: [
      [x, -w],
      [x - T * 0.55, -T * 0.3],
      [x - T, -T * 0.62],
      [x - T * 0.72, -T * 0.12],
      [x - T * 0.55, 0],
      [x - T * 0.72, T * 0.12],
      [x - T, T * 0.62],
      [x - T * 0.55, T * 0.3],
      [x, w],
    ],
    paddle: [
      [x, -w],
      [x - T * 0.5, -T * 0.32],
      [x - T * 0.95, -T * 0.42],
      [x - T * 0.9, -T * 0.08],
      [x - T * 0.82, 0],
      [x - T * 0.9, T * 0.08],
      [x - T * 0.95, T * 0.42],
      [x - T * 0.5, T * 0.32],
      [x, w],
    ],
    fantail: [
      [x, -w],
      [x - T * 0.35, -T * 0.4],
      [x - T * 0.85, -T * 0.78],
      [x - T * 1.05, -T * 0.55],
      [x - T * 0.85, -T * 0.32],
      [x - T, -T * 0.12],
      [x - T * 0.62, 0],
      [x - T, T * 0.12],
      [x - T * 0.85, T * 0.32],
      [x - T * 1.05, T * 0.55],
      [x - T * 0.85, T * 0.78],
      [x - T * 0.35, T * 0.4],
      [x, w],
    ],
  };
  return smooth(shapes[tail]);
}

/** A patch of colour on the back, kept inside the body. */
function patch(body: Body, t: number, y: number, rx: number, ry: number, angle: number, fill: string, opacity = 1) {
  const cx = body.x(t);
  return (
    <ellipse
      cx={r(cx)}
      cy={r(y)}
      rx={r(rx)}
      ry={r(ry)}
      transform={angle ? `rotate(${angle} ${r(cx)} ${r(y)})` : undefined}
      fill={fill}
      opacity={opacity < 1 ? opacity : undefined}
    />
  );
}

/** A band across the back from t to t + span, following the body's sides, kept a little inside them. */
function band(body: Body, t: number, span: number, fill: string, opacity: number) {
  const a = t;
  const b = t + span;
  const m = (a + b) / 2;
  const k = 0.86;
  return (
    <path
      d={smooth([
        [body.x(a), -body.w(a) * k],
        [body.x(m), -body.w(m) * k * 1.02],
        [body.x(b), -body.w(b) * k],
        [body.x(m) - span * body.length * 0.15, 0],
        [body.x(b), body.w(b) * k],
        [body.x(m), body.w(m) * k * 1.02],
        [body.x(a), body.w(a) * k],
        [body.x(m) + span * body.length * 0.15, 0],
      ])}
      fill={fill}
      opacity={opacity}
    />
  );
}

const KOI = [
  [0, 0],
  [0.03, 0.06],
  [0.1, 0.105],
  [0.25, 0.14],
  [0.42, 0.13],
  [0.62, 0.095],
  [0.82, 0.055],
  [1, 0.03],
] as const;

const koi = (name: string, about: string, body: string, fin: string, markings: Kind["markings"]): Kind => ({
  name,
  about,
  length: 44,
  profile: KOI,
  tail: "fan",
  tailLength: 0.4,
  body,
  fin,
  fin_at: 0.24,
  finLength: 0.27,
  eyeAt: 0.1,
  period: 1.05,
  bend: 0.19,
  markings,
});

export const fishKinds: Record<FishKind, Kind> = {
  koi: koi("Koi", "A red and white koi from above, swimming.", PAPER, "var(--a-blossom)", (b) => (
    <g>
      {patch(b, 0.13, -0.6, 5.2, 4.3, 10, RED)}
      {patch(b, 0.47, 2.2, 6.2, 3.8, -20, RED)}
      {patch(b, 0.72, -1.2, 3.3, 2, 15, RED)}
    </g>
  )),
  "koi-showa": koi(
    "Koi, red and black",
    "A koi in red, black and white, from above, swimming.",
    PAPER,
    "var(--a-blossom)",
    (b) => (
      <g>
        {patch(b, 0.12, 0.4, 5, 4, 0, RED)}
        {patch(b, 0.33, -3, 5, 3, 15, INK)}
        {patch(b, 0.5, 2.4, 5.4, 3.4, -15, RED)}
        {patch(b, 0.7, -0.8, 3.4, 2.2, 10, INK)}
      </g>
    ),
  ),
  "koi-tancho": koi(
    "Koi, red crown",
    "A white koi with one red spot on its head, from above, swimming.",
    PAPER,
    "var(--a-pink)",
    (b) => <circle cx={r(b.x(0.13))} cy="0" r="4.6" fill={RED} />,
  ),
  "koi-ogon": koi("Gold koi", "An all-gold koi from above, swimming.", "var(--a-glow)", "var(--a-flame)", (b) =>
    patch(b, 0.45, 0, b.length * 0.32, 2.2, 0, PAPER, 0.5),
  ),
  goldfish: {
    name: "Goldfish",
    about: "A round goldfish from above with a long double tail that trails as it swims.",
    length: 33,
    profile: [
      [0, 0],
      [0.04, 0.09],
      [0.15, 0.17],
      [0.35, 0.2],
      [0.58, 0.165],
      [0.8, 0.095],
      [1, 0.04],
    ],
    tail: "fantail",
    tailLength: 0.52,
    body: "var(--a-flame)",
    fin: "var(--a-glow)",
    fin_at: 0.28,
    finLength: 0.24,
    eyeAt: 0.12,
    period: 1.2,
    bend: 0.14,
    markings: (b) => patch(b, 0.45, 0, b.length * 0.32, b.w(0.4) * 0.42, 0, "var(--a-glow)", 0.45),
  },
  perch: {
    name: "Perch",
    about: "A green perch from above with dark bands and orange fins, swimming.",
    length: 41,
    profile: [
      [0, 0],
      [0.04, 0.05],
      [0.15, 0.1],
      [0.35, 0.125],
      [0.55, 0.11],
      [0.8, 0.06],
      [1, 0.03],
    ],
    tail: "fork",
    tailLength: 0.35,
    body: "var(--a-pine)",
    fin: "var(--a-flame)",
    fin_at: 0.24,
    finLength: 0.19,
    eyeAt: 0.1,
    period: 0.9,
    bend: 0.17,
    markings: (b) => (
      <g>
        {[0.27, 0.4, 0.53, 0.66].map((t) => (
          <Fragment key={t}>{band(b, t, 0.065, "var(--a-pine-line)", 0.75)}</Fragment>
        ))}
      </g>
    ),
  },
  pike: {
    name: "Pike",
    about: "A long pike from above, pale spots down its green back, swimming slowly.",
    length: 60,
    profile: [
      [0, 0.018],
      [0.06, 0.035],
      [0.2, 0.055],
      [0.45, 0.068],
      [0.7, 0.06],
      [0.9, 0.038],
      [1, 0.024],
    ],
    tail: "fork",
    tailLength: 0.2,
    body: "var(--a-lily)",
    fin: "var(--a-wood)",
    fin_at: 0.22,
    finLength: 0.1,
    eyeAt: 0.12,
    period: 1.5,
    bend: 0.12,
    markings: (b) => (
      <g>
        {Array.from({ length: 18 }, (_, i) => {
          const t = 0.18 + ((i * 37) % 100) / 135;
          const side = i % 2 ? 1 : -1;
          return (
            <Fragment key={`spot-${t}-${side}`}>
              {patch(
                b,
                t,
                side * b.w(t) * (0.3 + ((i * 13) % 45) / 100),
                1.05,
                0.65,
                (i * 29) % 90,
                "var(--a-sand)",
                0.9,
              )}
            </Fragment>
          );
        })}
      </g>
    ),
  },
  catfish: {
    name: "Catfish",
    about: "A broad-headed catfish from above with long whiskers, swimming slowly along the bottom.",
    length: 48,
    profile: [
      [0, 0.055],
      [0.03, 0.1],
      [0.12, 0.14],
      [0.3, 0.13],
      [0.55, 0.095],
      [0.8, 0.06],
      [1, 0.03],
    ],
    tail: "paddle",
    tailLength: 0.25,
    body: "var(--a-wood)",
    fin: "var(--a-bark)",
    fin_at: 0.2,
    finLength: 0.16,
    eyeAt: 0.09,
    period: 1.4,
    bend: 0.15,
    whiskers: true,
    markings: (b) => (
      <g>
        {(
          [
            [0.2, -3, 2.7],
            [0.36, 2.4, 2.4],
            [0.5, -1.6, 2],
            [0.62, 2, 1.6],
            [0.27, 3.5, 1.6],
            [0.74, -0.8, 1.4],
          ] as const
        ).map(([t, y, k]) => (
          <Fragment key={t}>{patch(b, t, y, k * 1.3, k, 30, "var(--a-wood-dark)", 0.35)}</Fragment>
        ))}
      </g>
    ),
  },
  minnow: {
    name: "Minnow",
    about: "A small quick minnow from above, darker down its back, swimming fast.",
    length: 34,
    profile: [
      [0, 0],
      [0.04, 0.05],
      [0.2, 0.09],
      [0.4, 0.095],
      [0.7, 0.06],
      [1, 0.025],
    ],
    tail: "fork",
    tailLength: 0.33,
    body: "var(--a-stone)",
    fin: "var(--a-rock-shade)",
    fin_at: 0.24,
    finLength: 0.17,
    eyeAt: 0.1,
    period: 0.7,
    bend: 0.2,
    markings: (b) => patch(b, 0.5, 0, b.length * 0.47, 1.25, 0, INK, 0.28),
  },
};

/** A fish's body from above: its shape, its markings and its eyes. */
export function FishBody({ kind = "koi" }: { kind?: FishKind }) {
  const k = fishKinds[kind];
  const b = bodyOf(k);
  const et = k.eyeAt;
  const ex = r(b.x(et));
  const ey = r(b.w(et) - 1);
  const eye = r(Math.max(0.85, k.length * 0.021));
  const nose = b.x(0);
  const nw = b.w(0.02);
  return (
    <g>
      <path d={outline(k, b)} fill={k.body} />
      {k.markings(b)}
      <path d={outline(k, b)} fill="none" {...line} strokeWidth={BODY_LINE} />
      <circle cx={ex} cy={-ey} r={eye} fill={INK} />
      <circle cx={ex} cy={ey} r={eye} fill={INK} />
      {k.whiskers && (
        <path
          d={`M${r(nose - 1.2)} ${r(-nw + 0.8)}q4 -1.6 6.4 -6.4M${r(nose - 1.2)} ${r(nw - 0.8)}q4 1.6 6.4 6.4M${r(nose - 2.4)} ${r(-nw + 0.4)}q1.6 -3.2 0.8 -7.2M${r(nose - 2.4)} ${r(nw - 0.4)}q1.6 3.2 0.8 7.2`}
          fill="none"
          stroke={INK}
          strokeWidth="0.7"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

/** A front fin from its root at 0 0, swept back, on the fish's left; mirrored for the right. */
export function FishFin({ kind = "koi" }: { kind?: FishKind }) {
  const k = fishKinds[kind];
  return <path d={finPath(k.finLength * k.length)} fill={k.fin} {...line} strokeWidth={FIN_LINE} />;
}

/** The tail from its root at 0 0, opening behind. */
export function FishTail({ kind = "koi" }: { kind?: FishKind }) {
  const k = fishKinds[kind];
  const b = bodyOf(k);
  return <path d={tailPath(k.tail, k.tailLength * k.length, b.w(1))} fill={k.fin} {...line} strokeWidth={FIN_LINE} />;
}

/**
 * A fish as a rig: the body bends, the tail follows a beat behind and the front fins paddle.
 * Each part moves by one of the editor's own moves, so a fish can be made again there:
 * the body by Swim, the tail by Trail and the fins by Flap, each with its own How much and
 * How fast. The numbers are those moves' numbers (in src/doc/bend.ts) at that amount and
 * speed; a test checks that every part opens in the editor as its move.
 */
function fishRig(id: FishKind): RigDraft {
  const k = fishKinds[id];
  const b = bodyOf(k);
  const { period } = k;
  const tidy = (value: number) => Math.round(value * 1000) / 1000;
  const nose = tidy(b.x(0));
  const root = tidy(b.x(1));
  const finX = tidy(b.x(k.fin_at));
  const finY = tidy(b.w(k.fin_at) * 0.8);
  // Flap at 24 degrees and a slower beat; the mirrored fin turns the other way, so the two paddle together
  const paddle = (phase: number): Motion => ({ kind: "flap", amplitude: 24, period: tidy(period * 1.7), phase });
  return {
    id,
    name: k.name,
    category: "water",
    about: k.about,
    still: 0.3,
    shadow: { x: 1.6, y: 2.4, opacity: 0.13 },
    parts: [
      {
        id: "tail",
        element: <FishTail kind={id} />,
        spine: { from: [0, 0], to: [tidy(-k.tailLength * k.length), 0] },
        joint: { parent: "body", at: [tidy(root + 1), 0] },
        motions: [
          // Trail, a little more of it, at the body's beat
          { kind: "follow", delay: (0.15 * period) / 1.1, gain: 1.25 },
          { kind: "wave", amplitude: 0.1, period, waves: 0.35, power: 1.4 },
        ],
      },
      {
        id: "fin-left",
        element: <FishFin kind={id} />,
        joint: { parent: "body", at: [finX, -finY] },
        motions: [paddle(0)],
      },
      {
        id: "fin-right",
        element: <FishFin kind={id} />,
        joint: { parent: "body", at: [finX, finY], mirror: true },
        motions: [paddle(0.5)],
      },
      {
        id: "body",
        element: <FishBody kind={id} />,
        spine: { from: [nose, 0], to: [root, 0], pivot: 0.3 },
        // Swim
        motions: [{ kind: "wave", amplitude: k.bend, period, waves: 0.45, power: 1.6 }],
      },
    ],
  };
}

export const fishDrafts: RigDraft[] = (Object.keys(fishKinds) as FishKind[]).map(fishRig);
