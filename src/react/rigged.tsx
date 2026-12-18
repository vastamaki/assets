import type { ReactNode } from "react";
import type { RigMotion as Motion, Rig, RigPart } from "../rig";
import type { Category } from "./catalog";
import { fishDrafts } from "./fish";
import { INK, PAPER, RED } from "./parts";

/*
 * Pieces drawn to bend: each is drawn straight, in its rest pose, and a rig
 * says how its parts join and move. The fish are in fish.tsx; a plant stands
 * on 0 0 and grows up; a bird flies right.
 *
 * The drawings are plain kit pieces. The rigs at the end of this file are
 * data: parts, joints and motions. `bun run generate` renders the drawings
 * into the rigs in src/generated/rigs.ts.
 */

const outline = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const fine = { fill: "none", stroke: INK, strokeLinecap: "round", strokeLinejoin: "round" } as const;

// ---------------------------------------------------------------- the plants

/** A ribbon of seaweed standing on 0 0, 64 tall, with a rib up its middle. */
export function SeaweedFrond({ tall = 64, fill = "var(--a-reed)" }: { tall?: number; fill?: string }) {
  const k = tall / 64;
  const y = (v: number) => v * k;
  return (
    <g>
      <path
        d={`M-3 0C-4.4 ${y(-10)}-1.4 ${y(-16)}-3.6 ${y(-26)}-5.6 ${y(-35)}-1.6 ${y(-42)}-3.4 ${y(-51)}-4.4 ${y(-57)}-1.6 ${y(-62)} 0 ${y(-64)}C2 ${y(-61)} 4.6 ${y(-56)} 3.2 ${y(-50)} 1.6 ${y(-42)} 5.6 ${y(-35)} 3.6 ${y(-26)} 1.6 ${y(-16)} 4.4 ${y(-10)} 3 0Z`}
        fill={fill}
        {...outline}
        strokeWidth="1.5"
      />
      <path d={`M0 ${y(-2)}V${y(-58)}`} {...fine} strokeWidth="0.7" opacity="0.4" />
    </g>
  );
}

/** A stone the seaweed holds on to. */
export function Holdfast() {
  return (
    <path
      d="M-14 2C-14-3-8-6-1-6 6-6 13-4 14 1 14 4 8 5 0 5-8 5-14 4.5-14 2Z"
      fill="var(--a-rock)"
      {...outline}
      strokeWidth="1.5"
    />
  );
}

/** A reed stalk with a leaf, standing on 0 0, 58 tall. */
export function ReedStalk() {
  return (
    <g>
      <path d="M0 0V-58" {...fine} stroke="var(--a-spruce-line)" strokeWidth="2.8" />
      <path d="M0 0V-58" {...fine} stroke="var(--a-reed)" strokeWidth="1.4" />
      <path
        d="M0-4C4-14 7-26 6-40 4-30 2-20-1-10Z"
        fill="var(--a-reed)"
        stroke="var(--a-spruce-line)"
        strokeWidth="1"
      />
    </g>
  );
}

/** A cattail head, hanging from 0 0 at the top of its stalk and pointing up. */
export function ReedHead() {
  return (
    <g>
      <path d="M0 2V-18" {...fine} stroke="var(--a-spruce-line)" strokeWidth="1.2" />
      <path
        d="M0-2C2.6-2 3-5 3-8.5S2.6-15 0-15-3-12-3-8.5-2.6-2 0-2Z"
        fill="var(--a-bark)"
        {...outline}
        strokeWidth="1.3"
      />
      <path d="M-1.2-12.5V-5" {...fine} stroke={PAPER} strokeWidth="0.8" opacity="0.4" />
    </g>
  );
}

// ---------------------------------------------------------------- the bird

/** A gull's body, side on, flying right, its shoulder at 0 0. */
export function BirdBody() {
  return (
    <g>
      <path d="M-14 0.5-22 -1.5-20.5 2.5-22 5.5-13.5 3.5Z" fill={PAPER} {...outline} strokeWidth="1.4" />
      <path
        d="M14 -3C16-5 19.5-5 21-3L25.5-1.6 21-0.6C19.5 2.6 15 5 7 5.6-2 6.2-10 4.6-15 2.2-12 -0.6-4-2.4 4-2.6 8-2.6 11-2 14-3Z"
        fill={PAPER}
        {...outline}
        strokeWidth="1.5"
      />
      <path d="M21-2.2 25.5-1.6 21-0.6Z" fill="var(--a-flame)" stroke={INK} strokeWidth="0.9" strokeLinejoin="round" />
      <circle cx="18.6" cy="-2.6" r="0.9" fill={INK} />
    </g>
  );
}

/** A gull's wing from its shoulder at 0 0, spread up and back, the tip dipped in ink. */
export function BirdWing({ far = false }: { far?: boolean }) {
  return (
    <g>
      <path
        d="M4 0C2-6 -4-15-12-23-15-26-19-28-21-27.5-19-22-16-14-14-8-12-3-8 0.5-4 1.5Z"
        fill={far ? "var(--a-stone)" : PAPER}
        {...outline}
        strokeWidth="1.4"
      />
      <path
        d="M-12-23C-15-26-19-28-21-27.5-20.4-25.6-19.6-23.4-18.7-21.2-16.4-21.4-14-22.2-12-23Z"
        fill={INK}
        opacity={far ? 0.6 : 0.85}
      />
      <path d="M0-2C-4-7-8-11-12.6-15" {...fine} strokeWidth="0.6" opacity="0.4" />
    </g>
  );
}

// ---------------------------------------------------------------- the snake

/** A grass snake's body from above, from its neck at 0 0 back to the tip of its tail, a zigzag down its back. */
export function SnakeBody() {
  const zig = Array.from({ length: 15 }, (_, index) => `${-3 - index * 5} ${index % 2 ? 1.6 : -1.6}`).join(" ");
  return (
    <g>
      <path
        d="M1-3.6C-20-3.8-50-3-72-1.2L-80 0-72 1.2C-50 3-20 3.8 1 3.6Z"
        fill="var(--a-pine)"
        {...outline}
        strokeWidth="1.5"
      />
      <path d={`M0 0L${zig}`} {...fine} strokeWidth="1.1" opacity="0.55" />
    </g>
  );
}

/** A grass snake's head from above, its neck at 0 0, with the yellow collar it is named for. */
export function SnakeHead() {
  return (
    <g>
      <path
        d="M-3-3.6C2-4.4 7-5 10-3.6 12.4-2.4 12.4 2.4 10 3.6 7 5 2 4.4-3 3.6Z"
        fill="var(--a-pine)"
        {...outline}
        strokeWidth="1.5"
      />
      <path d="M0.4-3.9C1.6-2 1.6 2 0.4 3.9" fill="none" stroke="var(--a-glow)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="8" cy="-2.6" r="0.9" fill={INK} />
      <circle cx="8" cy="2.6" r="0.9" fill={INK} />
    </g>
  );
}

/** A forked tongue, from its root at 0 0. */
export function SnakeTongue() {
  return <path d="M0 0H5L7.5-1.6M5 0 7.5 1.6" {...fine} stroke={RED} strokeWidth="0.9" />;
}

// ---------------------------------------------------------------- the rigs

/** A rig before its drawings are rendered: each part carries its React element. */
export interface RigDraft extends Omit<Rig, "parts"> {
  name: string;
  category: Category;
  about: string;
  /** The moment shown as the still preview, in seconds. */
  still: number;
  parts: (Omit<RigPart, "svg"> & { element: ReactNode })[];
}

export const rigDrafts: RigDraft[] = [
  ...fishDrafts,
  {
    id: "seaweed",
    name: "Seaweed",
    category: "water",
    about: "Three ribbons of seaweed on a stone, swaying in the current, each at its own pace.",
    still: 0.9,
    parts: [
      ...(
        [
          ["left", -7, -14, 54, 3.2, "var(--a-pine)"],
          ["right", 7, 12, 60, 4, "var(--a-pine)"],
          ["middle", 0, 0, 72, 3.6, "var(--a-reed)"],
        ] as const
      ).map(([side, x, angle, tall, period, fill]) => ({
        id: `frond-${side}`,
        element: <SeaweedFrond tall={tall} fill={fill} />,
        spine: { from: [0, 0], to: [0, -tall] } as const,
        joint: { parent: "stone", at: [x, -3] as const, angle },
        // Sway, each frond at its own speed so they drift in and out of step
        motions: [{ kind: "sway", amplitude: 0.16, period, power: 1.6 } as const],
      })),
      { id: "stone", element: <Holdfast />, shadow: false },
    ],
  },
  {
    id: "reeds-swaying",
    name: "Reeds, swaying",
    category: "water",
    about: "Three cattails bending in the wind, their heads nodding a beat behind their stalks.",
    still: 0.6,
    parts: (
      [
        ["a", -6, -4, 2.8],
        ["b", 2, 3, 2.5],
        ["c", 9, 9, 3.1],
      ] as const
    )
      .flatMap(([name, x, angle, period]): RigDraft["parts"] => [
        {
          id: `stalk-${name}`,
          element: <ReedStalk />,
          spine: { from: [0, 0], to: [0, -58] } as const,
          joint: { parent: "ground", at: [x, 0] as const, angle },
          // Sway, each stalk at its own speed
          motions: [{ kind: "sway", amplitude: 0.12, period, power: 1.6 } as const],
        },
        {
          id: `head-${name}`,
          element: <ReedHead />,
          // hangs on its stalk and turns with it
          joint: { parent: `stalk-${name}`, at: [0, -56] as const },
        },
      ])
      .concat([
        {
          id: "ground",
          element: <path d="M-16 0H22" {...fine} stroke="var(--a-spruce-line)" strokeWidth="1.6" />,
        },
      ]),
  },
  {
    id: "gull-flying",
    name: "Gull, flying",
    category: "life",
    about: "A gull side on, flapping: its wings beat from the shoulder.",
    still: 0.08,
    parts: [
      {
        id: "far-wing",
        element: <BirdWing far />,
        spine: { from: [0, 0], to: [-20, -27] },
        joint: { parent: "body", at: [3, -1.5], angle: 8 },
        // Flap, a little less than the near wing
        motions: [{ kind: "flap", amplitude: 48, period: 0.62 }],
      },
      {
        id: "body",
        element: <BirdBody />,
        spine: { from: [24, 0], to: [-22, 1] },
      },
      {
        id: "near-wing",
        element: <BirdWing />,
        spine: { from: [0, 0], to: [-20, -27] },
        joint: { parent: "body", at: [0, 0] },
        // Flap
        motions: [{ kind: "flap", amplitude: 52, period: 0.62 }],
      },
    ],
  },
  {
    id: "snake",
    name: "Grass snake",
    category: "life",
    about: "A grass snake from above, winding: the wave runs the length of it and its tongue flicks.",
    still: 0.4,
    shadow: { x: 3, y: 4, opacity: 0.1 },
    parts: [
      {
        id: "body",
        element: <SnakeBody />,
        spine: { from: [0, 0], to: [-80, 0], pivot: 0.2, samples: 80 },
        // Wiggle, a little less and slower
        motions: [{ kind: "wave", amplitude: 0.07, period: 1.5, waves: 1.4, power: 0.4 }],
      },
      {
        id: "tongue",
        element: <SnakeTongue />,
        joint: { parent: "head", at: [11.5, 0] },
        motions: [{ kind: "flap", amplitude: 18, period: 0.35 }],
        shadow: false,
      },
      {
        id: "head",
        element: <SnakeHead />,
        // hangs on the body's front end and turns with it
        joint: { parent: "body", at: [0, 0] },
      },
    ],
  },
];
