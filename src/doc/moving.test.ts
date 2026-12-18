import { describe, expect, test } from "bun:test";
import { pose, rigById, rigs } from "../index";
import { bendWith, docFromRig } from "./bend";
import { blank, type Doc, parseDoc, type RectNode, still } from "./model";
import { docToMovingSvg, fitted, keptPoints, loopOf } from "./moving";
import fish from "./moving.fixture.json";
import { docToSvg } from "./render";

const animates = (svg: string) => [
  ...svg.matchAll(/<animate attributeName="d" dur="([^"]+)s" repeatCount="indefinite" values="([^"]+)"\/>/g),
];
const shapeOf = (d: string) => d.replace(/-?\d+(\.\d+)?/g, "#");

describe("a moving SVG file", () => {
  for (const kit of rigs) {
    test(`${kit.id}: every outline keeps its points in every moment, and the loop closes`, () => {
      const svg = docToMovingSvg(docFromRig(kit));
      const found = animates(svg);
      expect(found.length).toBeGreaterThan(0);
      const durations = new Set(found.map((one) => one[1]));
      expect(durations.size).toBe(1);
      for (const [, , values] of found) {
        const frames = (values as string).split(";");
        expect(frames.length).toBeGreaterThan(8);
        expect(frames[0]).toBe(frames[frames.length - 1]);
        const first = shapeOf(frames[0] as string);
        for (const frame of frames) expect(shapeOf(frame)).toBe(first);
        // it moves: not every moment is the same
        expect(new Set(frames).size).toBeGreaterThan(1);
      }
    });
  }

  test("a fish drawn from scratch in the editor (a swimming oval, a triangle tail hung on it that trails) saves moving", () => {
    const doc = parseDoc(JSON.stringify(fish));
    if (!doc) throw new Error("the fixture is not a drawing");
    const svg = docToMovingSvg(doc);
    const found = animates(svg);
    expect(found.length).toBe(2);
    expect(svg.length).toBeLessThan(20000);
    // the tail is drawn by the rig, not also as a still triangle
    expect(svg).not.toContain('d="M0 -20');
  });

  test("a drawing with nothing that bends saves exactly as the still file", () => {
    const box: RectNode = {
      ...still,
      id: "r",
      kind: "rect",
      name: "r",
      w: 20,
      h: 10,
      r: 0,
      fill: "paper",
      stroke: "ink",
      width: 2,
      x: 40,
      y: 40,
      keys: [],
    } as RectNode;
    const doc: Doc = { ...blank("plain"), nodes: [box] };
    expect(docToMovingSvg(doc)).toBe(docToSvg(doc));
  });

  test("one bent drawing moves, and the others stay as they were", () => {
    const a: RectNode = {
      ...still,
      id: "a",
      kind: "rect",
      name: "a",
      w: 60,
      h: 12,
      r: 0,
      fill: "paper",
      stroke: "ink",
      width: 2,
      x: 50,
      y: 50,
      keys: [],
    } as RectNode;
    const b: RectNode = { ...a, id: "b", name: "b", y: 100 };
    const doc = bendWith({ ...blank("two"), nodes: [a, b] }, "a", "swim");
    const svg = docToMovingSvg(doc);
    expect(animates(svg).length).toBeGreaterThan(0);
    expect(svg).toContain(docToSvg({ ...doc, nodes: [b] }).match(/<rect[^>]*>/)?.[0] ?? "no rect");
  });
});

describe("the loop", () => {
  test("periods that fit whole are kept exactly", () => {
    expect(loopOf([1, 0.5, 0.25])).toEqual({ seconds: 1, nudge: 0 });
  });

  test("the koi's body and fins share a loop, each nudged by at most 12 percent", () => {
    const periods = rigById.koi.parts.flatMap((part) =>
      (part.motions ?? []).flatMap((motion) => (motion.kind === "follow" ? [] : [motion.period])),
    );
    const { seconds, nudge } = loopOf(periods);
    expect(nudge).toBeLessThanOrEqual(0.12);
    for (const period of periods) {
      const turns = seconds / period;
      expect(Math.abs(turns - Math.round(turns)) / Math.round(turns)).toBeLessThanOrEqual(0.12 + 1e-9);
    }
    // the fitted rig comes back to where it started after one loop
    const fit = fitted(rigById.koi, seconds);
    const a = pose(fit, 0.3).shapes.flatMap((shape) => shape.lines.flatMap((line) => line.points));
    const b = pose(fit, 0.3 + seconds).shapes.flatMap((shape) => shape.lines.flatMap((line) => line.points));
    expect(Math.max(...a.map((v, i) => Math.abs(v - (b[i] ?? 0))))).toBeLessThan(1e-6);
  });

  test("points are kept the same in every moment, ends always", () => {
    const straight = [0, 0, 1, 0, 2, 0, 3, 0];
    const bent = [0, 0, 1, 1, 2, 0, 3, 0];
    expect(keptPoints([straight], 0.1)).toEqual([0, 3]);
    expect(keptPoints([straight, bent], 0.1)).toEqual([0, 1, 2, 3]);
  });
});
