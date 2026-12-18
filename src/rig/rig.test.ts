import { describe, expect, test } from "bun:test";
import { Resvg } from "@resvg/resvg-js";
import { builtRigs, STILL } from "../../scripts/rigs";
import { byId, assets as generated } from "../generated/catalog";
import { rigById, rigs } from "../generated/rigs";
import { dark, declarations, light, resolve } from "../palette";
import { catalog } from "../react/catalog";
import { type Asset, toSvg } from "../svg";

const assets: readonly Asset[] = generated;

import {
  bounds,
  colour,
  drawPose,
  flattenPath,
  pathData,
  pose,
  poseMarkup,
  type Rig,
  readMarkup,
  simplify,
} from "./index";
import { parseTransform } from "./path";

const close = (a: number, b: number, within = 1e-6) => Math.abs(a - b) <= within;

/** Where a tiny dot drawn at a point of a part ends up: the point, posed. */
function marked(rig: Rig, partId: string, at: readonly [number, number]): Rig {
  return {
    ...rig,
    parts: rig.parts.map((part) =>
      part.id === partId
        ? { ...part, svg: `${part.svg}<circle cx="${at[0]}" cy="${at[1]}" r="0.001" fill="#f0f"/>` }
        : part,
    ),
  };
}

function dotOf(posed: ReturnType<typeof pose>, partId: string): [number, number] {
  const shapes = posed.shapes.filter((shape) => shape.part === partId && shape.paint.fill === "#f0f");
  const line = shapes[shapes.length - 1]?.lines[0];
  if (!line) throw new Error(`no dot on ${partId}`);
  let x = 0;
  let y = 0;
  for (let index = 0; index < line.points.length; index += 2) {
    x += line.points[index] ?? 0;
    y += line.points[index + 1] ?? 0;
  }
  return [x / (line.points.length / 2), y / (line.points.length / 2)];
}

const TIMES = [0, 0.13, 0.5, 1.7, 3.33, 12.25, 1234.5];

describe("path data", () => {
  test("lines are cut into short steps, so they can bend", () => {
    const [line] = flattenPath("M0 0H10", undefined, { step: 1 });
    expect(line?.points.length).toBe(22);
    expect(line?.points.slice(-2)).toEqual([10, 0]);
  });

  test("relative and absolute commands land in the same place", () => {
    const a = flattenPath("M1 1L4 5H8V2C9 3 10 4 11 2S13 0 14 2Q15 4 16 2T18 2A2 2 0 0 1 22 2Z");
    const b = flattenPath("m1 1l3 4h4v-3c1 1 2 2 3 0s2-2 3 0q1 2 2 0t2 0a2 2 0 0 1 4 0z");
    expect(a.length).toBe(1);
    expect(a[0]?.closed).toBe(true);
    expect(a[0]?.points.length).toBe(b[0]?.points.length);
    a[0]?.points.forEach((value, index) => {
      expect(close(value, b[0]?.points[index] ?? Number.NaN, 1e-9)).toBe(true);
    });
  });

  test("an arc of half a circle passes through its far side", () => {
    const [line] = flattenPath("M0 0A5 5 0 0 1 10 0", undefined, { step: 0.1 });
    const ys = [];
    for (let index = 1; index < (line?.points.length ?? 0); index += 2) ys.push(line?.points[index] ?? 0);
    expect(close(Math.min(...ys), -5, 1e-3)).toBe(true);
  });

  test("arc flags may run into the next number", () => {
    expect(flattenPath("M0 0a5 5 0 0110 0")[0]?.points.slice(-2)).toEqual(
      flattenPath("M0 0a5 5 0 0 1 10 0")[0]?.points.slice(-2) ?? [],
    );
  });

  test("transforms compose as SVG composes them", () => {
    const m = parseTransform("translate(10 5) rotate(90) scale(2)");
    const [line] = flattenPath("M1 0H1.0001", m);
    expect(close(line?.points[0] ?? 0, 10)).toBe(true);
    expect(close(line?.points[1] ?? 0, 7)).toBe(true);
  });

  test("markup keeps the paint its groups hand down", () => {
    const [shape] = readMarkup(
      '<g fill="var(--a-red)" stroke="#000" stroke-width="2" opacity="0.5"><g transform="scale(2)"><path d="M0 0H4V4Z"/></g></g>',
    );
    expect(shape?.paint.fill).toBe("var(--a-red)");
    expect(shape?.paint.strokeWidth).toBe(4);
    expect(shape?.paint.opacity).toBe(0.5);
  });
});

/** Every shape and command the reader understands, each in a box of its own. */
const FIXTURES: [string, [number, number, number, number]][] = [
  ['<path d="M10 10C20 0 30 20 40 10S60 0 70 10Q80 20 90 10T110 10" fill="none"/>', [5, 0, 110, 22]],
  ['<path d="M10 40A20 10 30 0 1 50 40A12 12 0 1 0 80 45L95 30Z" fill="#c33" fill-opacity="0.6"/>', [5, 20, 95, 45]],
  ['<path d="m110 40 a8 14 -20 1 1 10 20 h-10 v-8z" fill="#3a3"/>', [95, 20, 35, 45]],
  ['<path d="M0 0H20V20H0ZM5 5H15V15H5Z" fill="#c33" fill-rule="evenodd"/>', [-3, -3, 26, 26]],
  ['<rect x="10" y="70" width="30" height="20" rx="6" fill="#36c"/>', [5, 65, 40, 30]],
  ['<rect x="10" y="70" width="30" height="20" ry="8" fill="#36c"/>', [5, 65, 40, 30]],
  [
    '<rect x="50" y="70" width="20" height="25" fill="#c93" stroke-linecap="butt" stroke-linejoin="miter" stroke-width="4"/>',
    [45, 65, 30, 35],
  ],
  ['<circle cx="90" cy="80" r="9" fill="#999"/>', [78, 68, 24, 24]],
  ['<ellipse cx="115" cy="80" rx="11" ry="5" fill="#6c6" transform="rotate(30 115 80)"/>', [100, 68, 30, 24]],
  ['<polygon points="10,110 30,100 40,120" fill="#939"/>', [5, 95, 40, 30]],
  [
    '<polyline points="50,100 60,120 70,100 80,120" fill="#ddd" stroke-width="3" stroke-linecap="butt"/>',
    [45, 95, 40, 30],
  ],
  ['<line x1="90" y1="100" x2="120" y2="125" stroke-width="4" stroke-linecap="square"/>', [84, 94, 42, 38]],
  [
    '<g transform="translate(20 140) skewX(20) scale(1.5 1)"><rect width="12" height="10" fill="#f80"/></g>',
    [15, 135, 30, 20],
  ],
  ['<g transform="translate(60 140) skewY(25)"><rect width="12" height="10" fill="#08f"/></g>', [55, 135, 20, 22]],
  [
    '<g transform="matrix(0.8 0.3 -0.3 0.8 100 135)" opacity="0.7"><rect width="14" height="10" rx="2" ry="4" fill="#0a8"/></g>',
    [92, 132, 22, 22],
  ],
];
const WRAP = (body: string) =>
  `<g stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;

/** What the reader made of some markup, drawn back as plain paths. */
const asPaths = (markup: string) =>
  readMarkup(markup, { step: 0.25 })
    .map(
      ({ lines, paint: p }) =>
        `<path d="${pathData(lines, 4)}" fill="${p.fill}" fill-opacity="${p.fillOpacity}" fill-rule="${p.fillRule}" stroke="${p.stroke}" stroke-width="${p.strokeWidth}" stroke-linecap="${p.lineCap}" stroke-linejoin="${p.lineJoin}" stroke-opacity="${p.strokeOpacity}" opacity="${p.opacity}"/>`,
    )
    .join("");

/** The share of painted pixels where two drawings of the same box differ clearly. */
function differ(a: string, b: string, box: [number, number, number, number], scale = 4) {
  const render = (body: string) =>
    new Resvg(
      resolve(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}" width="${Math.ceil(box[2] * scale)}"><rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="#fff"/>${body}</svg>`,
        light,
      ),
    ).render().pixels;
  const pa = render(a);
  const pb = render(b);
  let off = 0;
  let painted = 0;
  for (let index = 0; index < pa.length; index += 4) {
    const diff = Math.max(
      Math.abs((pa[index] ?? 0) - (pb[index] ?? 0)),
      Math.abs((pa[index + 1] ?? 0) - (pb[index + 1] ?? 0)),
      Math.abs((pa[index + 2] ?? 0) - (pb[index + 2] ?? 0)),
    );
    if ((pa[index] ?? 0) < 250 || (pa[index + 1] ?? 0) < 250 || (pa[index + 2] ?? 0) < 250) painted++;
    if (diff > 48) off++;
  }
  return off / Math.max(1, painted);
}

describe("reading kit markup", () => {
  test("draws every shape, command, transform and paint exactly as SVG does", () => {
    const wrong = FIXTURES.filter(([body, box]) => differ(WRAP(body), asPaths(WRAP(body)), box, 8) >= 0.02).map(
      ([body]) => body,
    );
    expect(wrong).toEqual([]);
  });

  test("reads each paint and shape attribute by its own name", () => {
    const [line] = readMarkup(
      '<g stroke-linecap="round" fill-rule="nonzero"><line x1="0" y1="0" x2="9" y2="0" stroke="#000" stroke-linecap="square" stroke-linejoin="bevel" fill-rule="evenodd" fill-opacity="0.25" stroke-opacity="0.5"/></g>',
    );
    expect(line?.paint).toMatchObject({
      lineCap: "square",
      lineJoin: "bevel",
      fillRule: "evenodd",
      fillOpacity: 0.25,
      strokeOpacity: 0.5,
      fill: "none",
    });
    // a rect rounded by rx alone, or ry alone, has no corner point
    for (const corner of ['rx="4"', 'ry="4"']) {
      const points = readMarkup(`<rect width="20" height="10" ${corner}/>`)[0]?.lines[0]?.points ?? [];
      let nearest = Number.POSITIVE_INFINITY;
      for (let index = 0; index < points.length; index += 2)
        nearest = Math.min(nearest, Math.hypot(points[index] ?? 0, points[index + 1] ?? 0));
      expect(nearest).toBeGreaterThan(1);
    }
    expect(readMarkup('<ellipse rx="3" ry="0"/><ellipse rx="0" ry="3"/><circle r="0"/>')).toEqual([]);
    expect(readMarkup('<polyline points="0,0 5,5 10,0"/>')[0]?.lines[0]?.closed).toBe(false);
    expect(readMarkup('<polygon points="0,0 5,5 10,0"/>')[0]?.lines[0]?.closed).toBe(true);
  });

  test("turns, skews and scales points as SVG does", () => {
    const at = (transform: string, x: number, y: number) => {
      const [line] = flattenPath(`M${x} ${y}H${x + 1e-4}`, parseTransform(transform));
      return [Math.round((line?.points[0] ?? 0) * 1e6) / 1e6, Math.round((line?.points[1] ?? 0) * 1e6) / 1e6];
    };
    expect(at("rotate(90 10 0)", 20, 0)).toEqual([10, 10]);
    expect(at("skewY(45)", 2, 0)).toEqual([2, 2]);
    expect(at("skewX(45)", 0, 2)).toEqual([2, 2]);
    expect(at("scale(2 3)", 1, 1)).toEqual([2, 3]);
    expect(at("scale(2)", 1, 1)).toEqual([2, 2]);
    expect(at("matrix(1 2 3 4 5 6)", 1, 1)).toEqual([9, 12]);
  });

  test("an arc too small for its ends grows to fit, and its flags pick the way round", () => {
    const end = (d: string) =>
      flattenPath(d)[0]
        ?.points.slice(-2)
        .map((v) => Math.round(v * 1e6) / 1e6);
    expect(end("M0 0A1 1 0 0 1 10 0")).toEqual([10, 0]);
    const ys = (d: string) => (flattenPath(d)[0]?.points ?? []).filter((_, index) => index % 2 === 1);
    expect(Math.min(...ys("M0 0A5 5 0 0 1 10 0"))).toBeLessThan(-4.9);
    expect(Math.max(...ys("M0 0A5 5 0 0 0 10 0"))).toBeGreaterThan(4.9);
    expect(Math.min(...ys("M0 0A10 10 0 1 1 10 0"))).toBeLessThan(-18);
    expect(Math.max(...ys("M0 0A10 10 0 0 0 10 0"))).toBeLessThan(1.4);
    expect(flattenPath("M0 0A0 5 0 0 1 10 0")[0]?.points.slice(-2)).toEqual([10, 0]);
  });

  test("curves pass through the points their maths says, absolute or relative, one or many to a command", () => {
    const point = (d: string, at: number) => {
      const p = flattenPath(d, undefined, { step: 100, minSteps: 4 })[0]?.points ?? [];
      return [p[at * 2], p[at * 2 + 1]];
    };
    expect(point("M0 0C1 10 9 10 10 0", 2)).toEqual([5, 7.5]);
    expect(point("M1 2c1 10 9 10 10 0", 2)).toEqual([6, 9.5]);
    expect(point("M0 0C1 10 9 10 10 0 11 -10 19 -10 20 0", 8)).toEqual([20, 0]);
    expect(point("M0 0Q5 10 10 0", 2)).toEqual([5, 5]);
    expect(point("m1 1 2 2", 1)).toEqual([3, 3]);
    expect(point("M1 1 2 2", 1)).toEqual([2, 2]);
  });

  test("a stroke grows with the scale it is drawn at, turned or not", () => {
    expect(
      readMarkup('<g transform="rotate(90) scale(2)"><path d="M0 0H5" stroke="#000" stroke-width="1.5"/></g>')[0]?.paint
        .strokeWidth,
    ).toBeCloseTo(3, 9);
    expect(
      readMarkup('<g transform="rotate(30) scale(2 0.5)"><path d="M0 0H5" stroke="#000"/></g>')[0]?.paint.strokeWidth,
    ).toBeCloseTo(1, 9);
  });

  test("leaves out what is not drawn", () => {
    expect(
      readMarkup('<defs><path d="M0 0H5V5Z"/></defs><title>x</title><path d="M0 0H5V5Z" display="none"/>'),
    ).toEqual([]);
  });
});

describe("a rig", () => {
  test("is the same pose at the same time, however it got there", () => {
    for (const rig of rigs) {
      for (const t of TIMES) {
        const first = poseMarkup(pose(rig, t), { digits: 9 });
        // a fresh copy of the rig is compiled again from scratch
        const again = poseMarkup(pose(structuredClone(rig) as Rig, t), { digits: 9 });
        pose(rig, t + 0.37);
        expect(poseMarkup(pose(rig, t), { digits: 9 })).toBe(first);
        expect(again).toBe(first);
      }
    }
  });

  test("at rest is the pieces as drawn, joined at their joints", () => {
    for (const rig of rigs) {
      const unmoved: Rig = { ...rig, parts: rig.parts.map(({ motions: _, ...part }) => part) };
      const reference = pose(unmoved, 0);
      for (const t of TIMES) {
        const rest = pose(rig, t, { amount: 0 });
        rest.shapes.forEach((shape, index) => {
          const other = reference.shapes[index];
          shape.lines.forEach((line, at) => {
            line.points.forEach((value, k) => {
              expect(close(value, other?.lines[at]?.points[k] ?? Number.NaN)).toBe(true);
            });
          });
        });
      }
    }
  });

  test("at rest looks exactly like its drawings, placed by hand", () => {
    for (const rig of rigs) {
      // the drawings as SVG, each part placed with a plain transform down its chain of joints
      const place = (id: string): string => {
        const part = rig.parts.find((one) => one.id === id);
        const joint = part?.joint;
        if (!joint) return "";
        const origin = joint.origin ?? [0, 0];
        return `${place(joint.parent)} translate(${joint.at[0]} ${joint.at[1]}) rotate(${joint.angle ?? 0}) scale(1 ${joint.mirror ? -1 : 1}) translate(${-origin[0]} ${-origin[1]})`;
      };
      const drawn = rig.parts.map((part) => `<g transform="${place(part.id)}">${part.svg}</g>`).join("");
      const rest = poseMarkup(pose(rig, 0, { amount: 0 }), { shadow: false, digits: 4 });
      const [x, y, w, h] = bounds(pose(rig, 0, { amount: 0 }));
      const scale = 4;
      const render = (body: string) =>
        new Resvg(
          resolve(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x - 2} ${y - 2} ${w + 4} ${h + 4}" width="${Math.ceil((w + 4) * scale)}"><rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${h + 4}" fill="#fff"/>${body}</svg>`,
            light,
          ),
        ).render().pixels;
      const a = render(drawn);
      const b = render(rest);
      expect(a.length).toBe(b.length);
      let off = 0;
      let painted = 0;
      for (let index = 0; index < a.length; index += 4) {
        const diff = Math.max(
          Math.abs((a[index] ?? 0) - (b[index] ?? 0)),
          Math.abs((a[index + 1] ?? 0) - (b[index + 1] ?? 0)),
          Math.abs((a[index + 2] ?? 0) - (b[index + 2] ?? 0)),
        );
        if ((a[index] ?? 0) < 250 || (a[index + 1] ?? 0) < 250) painted++;
        if (diff > 64) off++;
      }
      // flattening curves into short steps moves an edge by a hair, never a shape
      expect(off / painted).toBeLessThan(0.01);
    }
  });

  test("keeps every joint attached, however hard it bends", () => {
    for (const rig of rigs) {
      for (const part of rig.parts) {
        const joint = part.joint;
        if (!joint) continue;
        const origin = joint.origin ?? [0, 0];
        const both = marked(marked(rig, joint.parent, joint.at), part.id, origin);
        for (const t of TIMES) {
          for (const amount of [1, 2.5]) {
            const posed = pose(both, t, { amount, curl: 40 });
            const onParent = dotOf(posed, joint.parent);
            const onChild = dotOf(posed, part.id);
            const frame = posed.frames[part.id];
            expect(Math.hypot(onParent[0] - onChild[0], onParent[1] - onChild[1])).toBeLessThan(1e-6);
            expect(
              Math.hypot(onParent[0] - (frame?.x ?? Number.NaN), onParent[1] - (frame?.y ?? Number.NaN)),
            ).toBeLessThan(1e-6);
          }
        }
      }
    }
  });

  test("never comes apart into nothing: every point is a number, at any time", () => {
    for (const rig of rigs) {
      for (const t of [-1e6, -3.5, 0, 1e-9, 7.77, 1e7]) {
        for (const shape of pose(rig, t, { curl: -90 }).shapes) {
          for (const line of shape.lines) expect(line.points.every(Number.isFinite)).toBe(true);
        }
      }
    }
  });
});

describe("rig data that makes no sense", () => {
  const one = (part: Partial<Rig["parts"][number]>, step?: number): Rig => ({
    id: "bad",
    name: "bad",
    ...(step === undefined ? {} : { step }),
    parts: [{ id: "p", svg: '<path d="M0 0H10V4Z"/>', spine: { from: [0, 0], to: [10, 0] }, ...part }],
  });
  const quick = (rig: Rig) => {
    const start = performance.now();
    try {
      pose(rig, 0.5);
    } catch {}
    return performance.now() - start;
  };

  test("is refused with a reason that names the part, never drawn as NaN", () => {
    expect(() => pose(one({ motions: [{ kind: "wave", amplitude: 0.1, period: 0 }] }), 1)).toThrow(
      /part p: wave period/,
    );
    expect(() => pose(one({ motions: [{ kind: "nope" } as never] }), 1)).toThrow(/no motion called nope/);
    expect(() => pose(one({ motions: [{ kind: "flap", amplitude: Number.NaN, period: 1 }] }), 1)).toThrow(/amplitude/);
    expect(() => pose(one({ spine: { from: [0, 0], to: [0, Number.NaN] } }), 1)).toThrow(/spine/);
    expect(() => pose(one({ joint: { parent: "nobody", at: [0, 0] } }), 1)).toThrow(/not in the rig/);
    expect(() => pose(one({}, 0), 1)).toThrow(/step/);
  });

  test("never hangs, however many points it asks for", () => {
    expect(quick(one({ spine: { from: [0, 0], to: [10, 0], samples: 1e8 } }))).toBeLessThan(250);
    expect(quick(one({ svg: '<path d="M0 0L1e9 0L0 5Z"/>' }))).toBeLessThan(250);
    expect(quick(one({ svg: '<circle r="1e9"/>' }))).toBeLessThan(250);
    expect(() => pose(one({ svg: '<path d="M0 0L1e9 0L0 5Z"/>' }), 0)).toThrow(/too large/);
  });

  test("at a time that is not a number, is at rest", () => {
    const fish = rigById.koi;
    const rest = poseMarkup(pose(fish, 0, { amount: 0 }), { digits: 9 });
    for (const t of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])
      expect(poseMarkup(pose(fish, t), { digits: 9 })).toBe(rest);
    for (const shape of pose(fish, 1, { amount: Number.NaN, curl: Number.NaN }).shapes)
      for (const line of shape.lines) expect(line.points.every(Number.isFinite)).toBe(true);
  });
});

describe("motions", () => {
  const strip: Rig = {
    id: "strip",
    name: "strip",
    parts: [
      {
        id: "strip",
        svg: '<path d="M0 0H100"/>',
        spine: { from: [0, 0], to: [100, 0] },
        motions: [{ kind: "wave", amplitude: 0.1, period: 1, waves: 0.5, power: 2 }],
      },
      {
        id: "flag",
        svg: '<path d="M0 0H10"/>',
        joint: { parent: "strip", at: [100, 0] },
        motions: [{ kind: "follow", delay: 0.25, gain: 1 }],
      },
      {
        id: "paddle",
        svg: '<path d="M0 0H10"/>',
        joint: { parent: "strip", at: [0, 0] },
        motions: [{ kind: "flap", amplitude: 30, period: 1 }],
      },
    ],
  };

  test("a wave grows towards the end of the spine, and travels along it", () => {
    let mid = 0;
    let end = 0;
    for (let t = 0; t < 1; t += 0.01) {
      const p = pose(strip, t).shapes[0]?.lines[0]?.points ?? [];
      const at = (x: number) => Math.abs(p[Math.round((x / 100) * (p.length / 2 - 1)) * 2 + 1] ?? 0);
      mid = Math.max(mid, at(50));
      end = Math.max(end, at(100));
    }
    expect(end).toBeGreaterThan(mid * 2.5);
  });

  test("the spine keeps its length as it bends", () => {
    const p = pose(strip, 0.3).shapes[0]?.lines[0]?.points ?? [];
    let length = 0;
    for (let index = 2; index < p.length; index += 2)
      length += Math.hypot((p[index] ?? 0) - (p[index - 2] ?? 0), (p[index + 1] ?? 0) - (p[index - 1] ?? 0));
    expect(close(length, 100, 0.5)).toBe(true);
  });

  test("follow turns a part as its parent turned a moment ago", () => {
    for (const t of [0.1, 0.6, 2.3]) {
      const now = pose(
        { ...strip, parts: strip.parts.map((part) => (part.id === "flag" ? { ...part, motions: [] } : part)) },
        t - 0.25,
      ).frames.flag?.angle;
      expect(close(pose(strip, t).frames.flag?.angle ?? Number.NaN, now ?? Number.NaN, 1e-9)).toBe(true);
    }
  });

  test("flap rotates a part about its joint", () => {
    const still: Rig = {
      ...strip,
      parts: strip.parts.map((part) => (part.id === "paddle" ? { ...part, motions: [] } : part)),
    };
    const turn = (t: number) => (pose(strip, t).frames.paddle?.angle ?? 0) - (pose(still, t).frames.paddle?.angle ?? 0);
    expect(close(turn(0.25), Math.PI / 6, 1e-9)).toBe(true);
    expect(close(turn(0.75), -Math.PI / 6, 1e-9)).toBe(true);
    expect(close(turn(0.5), 0, 1e-9)).toBe(true);
  });

  test("a mirrored part mirrors its motion too", () => {
    const pair: Rig = {
      id: "pair",
      name: "pair",
      parts: [
        { id: "body", svg: '<path d="M0 0H10"/>' },
        {
          id: "left",
          svg: '<path d="M0 0H10"/>',
          joint: { parent: "body", at: [0, -1] },
          motions: [{ kind: "flap", amplitude: 20, period: 1 }],
        },
        {
          id: "right",
          svg: '<path d="M0 0H10"/>',
          joint: { parent: "body", at: [0, 1], mirror: true },
          motions: [{ kind: "flap", amplitude: 20, period: 1 }],
        },
      ],
    };
    const p = pose(pair, 0.25);
    expect(close(p.frames.left?.angle ?? 0, -(p.frames.right?.angle ?? 0), 1e-9)).toBe(true);
  });
});

describe("output", () => {
  test("simplify keeps the ends and every point that strays more than the tolerance", () => {
    const line = [0, 0, 1, 0.01, 2, 0, 3, 2, 4, 0, 5, 0.02, 6, 0];
    const kept = simplify(line, 0.05);
    expect(kept.slice(0, 2)).toEqual([0, 0]);
    expect(kept.slice(-2)).toEqual([6, 0]);
    expect(kept).toEqual([0, 0, 2, 0, 3, 2, 4, 0, 6, 0]);
    expect(simplify(line, 0)).toEqual(line);
    // a tolerance of 0 leaves every point, even ones in a straight line
    expect(simplify([0, 0, 1, 0, 2, 0, 3, 0], 0)).toEqual([0, 0, 1, 0, 2, 0, 3, 0]);
    // path data on its own keeps every point, to two decimals
    expect(pathData([{ points: [0, 0, 1, 0, 2, 0, 3.256, 0], closed: false }])).toBe("M0 0L1 0L2 0L3.26 0");
    // no left-out point is further than the tolerance from the line that replaces it
    const wavy = Array.from({ length: 400 }, (_, i) => (i % 2 ? Math.sin(i / 20) * 5 : i / 10));
    const fewer = simplify(wavy, 0.05);
    expect(fewer.length).toBeLessThan(wavy.length / 2);
    for (let i = 0; i < wavy.length; i += 2) {
      const x = wavy[i] ?? 0;
      const y = wavy[i + 1] ?? 0;
      let j = 0;
      while (j + 2 < fewer.length && (fewer[j + 2] ?? 0) < x) j += 2;
      const [ax, ay, bx, by] = [fewer[j] ?? 0, fewer[j + 1] ?? 0, fewer[j + 2] ?? 0, fewer[j + 3] ?? 0];
      const away = Math.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / Math.hypot(bx - ax, by - ay);
      expect(away).toBeLessThanOrEqual(0.05 + 1e-9);
    }
  });

  test("still svg files are smaller and draw the same as every point", () => {
    for (const rig of rigs) {
      const posed = pose(rig, rig.still);
      const [x, y, w, h] = bounds(posed);
      const full = poseMarkup(posed);
      const small = poseMarkup(posed, STILL);
      expect(small.length).toBeLessThan(full.length * 0.75);
      expect(differ(full, small, [x - 4, y - 4, w + 12, h + 12], 6)).toBeLessThan(0.01);
    }
  });

  test("path data is plain numbers a Path2D takes", () => {
    const d = pathData(pose(rigById.koi, 0.4).shapes[0]?.lines ?? []);
    expect(d).toMatch(/^M[-\d. LZM]+$/);
  });

  test("a canvas is drawn in real colours, never palette tokens", () => {
    const styles: unknown[] = [];
    const ctx = {
      globalAlpha: 1,
      fillStyle: "" as unknown,
      strokeStyle: "" as unknown,
      lineWidth: 1,
      lineCap: "butt",
      lineJoin: "miter",
      beginPath() {},
      moveTo() {},
      lineTo() {},
      closePath() {},
      fill() {
        styles.push(this.fillStyle);
      },
      stroke() {
        styles.push(this.strokeStyle);
      },
      save() {},
      restore() {},
      translate() {},
    };
    drawPose(ctx, pose(rigById["koi-showa"], 1), { palette: dark });
    expect(styles.length).toBeGreaterThan(10);
    for (const style of styles) expect(String(style)).not.toContain("var(");
    expect(colour("var(--a-red)", dark)).toBe(dark.red);
    expect(ctx.globalAlpha).toBe(1);
  });
});

describe("the kit", () => {
  test("every piece from before is still there, drawn the same way", () => {
    for (const entry of catalog) expect(byId[entry.id as keyof typeof byId]?.component).toBe(entry.component);
    expect(toSvg(byId.koi)).toContain("<svg");
  });

  test("every rig has a still in the catalog, drawn from the rig", () => {
    for (const rig of rigs) {
      const asset = assets.find((one) => one.id === rig.id);
      expect(asset?.rig).toBe(rig.id);
      expect(asset?.body).toBe(poseMarkup(pose(rig, rig.still), STILL));
      expect(toSvg(asset as Asset, { palette: "dark" })).not.toContain("var(");
    }
  });

  test("the generated rigs are the drawings as they are now", () => {
    expect(JSON.parse(JSON.stringify(builtRigs()))).toEqual(JSON.parse(JSON.stringify(rigs)));
  });

  test("the palette in JS, in JSON and in the CSS are the same colours", async () => {
    const root = new URL("../../", import.meta.url).pathname;
    const css = await Bun.file(`${root}assets.css`).text();
    expect(css).toContain(declarations(light));
    expect(css).toContain(declarations(dark));
    expect(await Bun.file(`${root}palette.json`).json()).toEqual({ light, dark });
  });
});
