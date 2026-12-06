import { expect, test } from "bun:test";
import {
  blank,
  clockFor,
  docMotion,
  docToSvg,
  find,
  gapsOf,
  moved,
  type Node,
  outside,
  parseDoc,
  pathD,
  poseOn,
  rehomed,
  spanOf,
  stepAdded,
  stepAt,
  stepEased,
  stepPosed,
  stepRemoved,
  stepsCleared,
  stepTimed,
  still,
} from "./doc";

const base: Node = {
  ...still,
  id: "a",
  name: "a",
  kind: "ellipse",
  rx: 5,
  ry: 5,
  fill: "paper",
  stroke: "ink",
  width: 2,
  keys: [],
  x: 10,
  y: 20,
};

test("first add gives two steps and selects the second", () => {
  const [n, i] = stepAdded(base);
  expect(i).toBe(1);
  expect(n.keys.map((k) => k.t)).toEqual([0, 1.2]);
  expect(n.loop).toBe("back");
  expect(n.keys[1]).toMatchObject({ x: 10, y: 20 });
});

test("pose, add in the middle, time, remove", () => {
  let [n] = stepAdded(base);
  n = stepPosed(n, 1, { x: 50 });
  expect(n.x).toBe(10);
  let i: number;
  [n, i] = stepAdded(n);
  expect(i).toBe(2);
  expect(n.keys.map((k) => [k.t, k.x])).toEqual([
    [0, 10],
    [1.2, 50],
    [2.4, 50],
  ]);
  [n, i] = stepAdded(n, 0);
  expect(i).toBe(1);
  expect(n.keys.map((k) => [k.t, k.x])).toEqual([
    [0, 10],
    [1.2, 10],
    [2.4, 50],
    [3.6, 50],
  ]);
  n = stepTimed(n, 2, 0.5);
  expect(n.keys.map((k) => k.t)).toEqual([0, 1.2, 1.7, 2.9]);
  expect(gapsOf(n)).toEqual([0, 1.2, 0.5, 1.2]);
  n = stepRemoved(n, 0);
  expect(n.keys.map((k) => k.t)).toEqual([0, 0.5, 1.7]);
  n = stepPosed(n, 0, { x: 99 });
  expect(n.x).toBe(99);
  n = stepRemoved(n, 2);
  n = stepRemoved(n, 1);
  expect(n.keys).toEqual([]);
  expect(n.x).toBe(99);
});

test("a step at a moment between two others", () => {
  let [n] = stepAdded(base);
  n = stepPosed(n, 1, { x: 50 });
  n = { ...n, keys: n.keys.map((k) => ({ ...k, ease: "linear" as const })) };
  const [m, i] = stepAt(n, 0.6);
  expect(i).toBe(1);
  expect(m.keys.map((k) => [k.t, k.x])).toEqual([
    [0, 10],
    [0.6, 30],
    [1.2, 50],
  ]);
  expect(stepAt(n, 0)[1]).toBe(-1);
  expect(stepAt(n, 1.19)[1]).toBe(-1);
  expect(stepAt(n, 5)[1]).toBe(-1);
});

test("clock: over and back, delay", () => {
  let [n] = stepAdded(base);
  n = stepPosed(n, 1, { x: 110 });
  expect(spanOf(n)).toBe(1.2);
  expect(clockFor(n, 1.8)).toBeCloseTo(0.6);
  expect(clockFor(n, 2.4)).toBeCloseTo(0);
  expect(poseOn(n, 1.2).x).toBe(110);
  const over = { ...n, loop: "over" as const };
  expect(clockFor(over, 1.8)).toBeCloseTo(0.6);
  expect(clockFor({ ...over, delay: 0.6 }, 0)).toBeCloseTo(0.6);
  expect(clockFor(base, 5)).toBe(0);
});

test("moved carries the whole journey; cleared and eased", () => {
  let [n] = stepAdded(base);
  n = stepPosed(n, 1, { x: 110 });
  const m = moved(n, { ...still, x: 110, y: 20 }, { x: 120, y: 25 });
  expect(m.keys.map((k) => [k.x, k.y])).toEqual([
    [20, 25],
    [120, 25],
  ]);
  expect(m.x).toBe(20);
  const e = stepEased(n, 1, "hold");
  expect(e.keys[0]?.ease).toBe("hold");
  const c = stepsCleared(n);
  expect(c.keys).toEqual([]);
  expect(c.loop).toBeUndefined();
  const css = docMotion({ ...blank(), nodes: [n] });
  expect(css).toContain("1.2s linear infinite alternate");
  expect(css).toContain("100% { transform: translate(110px, 20px)");
});

test("a part put into a group, or taken out of one, stays where it is on the sheet", () => {
  const dot: Node = {
    ...base,
    id: "dot",
    x: 30,
    y: 10,
    keys: [
      { ...still, x: 30, y: 10, t: 0, ease: "ease" },
      { ...still, x: 50, y: 10, t: 1, ease: "ease" },
    ],
  };
  const inner: Node = {
    ...still,
    id: "inner",
    name: "inner",
    kind: "group",
    keys: [],
    x: 5,
    y: 5,
    scale: 2,
    children: [{ ...base, id: "leaf" }],
  };
  const outer: Node = {
    ...still,
    id: "outer",
    name: "outer",
    kind: "group",
    keys: [],
    x: 10,
    y: 20,
    rotate: 90,
    children: [inner],
  };
  const nodes = [outer, dot];

  const into = rehomed(nodes, "dot", "inner", "leaf", false);
  expect(into.map((one) => one.id)).toEqual(["outer"]);
  const group = find(into, "inner");
  expect(group?.kind === "group" && group.children.map((one) => one.id)).toEqual(["dot", "leaf"]);
  const moved = find(into, "dot") as Node;
  const back = outside(outside(moved, inner), outer);
  expect(back.x).toBeCloseTo(30);
  expect(back.y).toBeCloseTo(10);
  expect(back.rotate).toBeCloseTo(0);
  expect(back.scale).toBeCloseTo(1);
  const key = outside(outside(moved.keys[1] as Node["keys"][number], inner), outer);
  expect(key.x).toBeCloseTo(50);

  const out = rehomed(into, "dot", null, "outer", true);
  expect(out.map((one) => one.id)).toEqual(["outer", "dot"]);
  expect(find(out, "dot")?.x).toBeCloseTo(30);

  expect(rehomed(nodes, "outer", "inner", null)).toBe(nodes);
  const leaf2: Node = { ...base, id: "leaf2" };
  const flat = rehomed([dot, leaf2], "dot", null, "leaf2", true);
  expect(flat.map((one) => one.id)).toEqual(["leaf2", "dot"]);
  expect(flat[1]).toBe(dot);
});

test("a corner with a radius is turned, and shares a side with the next round corner", () => {
  const at = (x: number, y: number, r?: number) => ({ x, y, ax: 0, ay: 0, bx: 0, by: 0, ...(r ? { r } : {}) });
  expect(pathD([at(0, 0), at(10, 0), at(10, 10)], false)).toBe("M0 0L10 0L10 10");
  expect(pathD([at(0, 0), at(10, 0, 4), at(10, 10)], false)).toBe("M0 0L6 0C8.2 0 10 1.8 10 4L10 10");
  expect(pathD([at(0, 0, 4), at(10, 0), at(10, 10, 4)], false)).toBe("M0 0L10 0L10 10");
  const square = pathD([at(0, 0, 99), at(10, 0, 99), at(10, 10, 99), at(0, 10, 99)], true);
  expect(square.startsWith("M5 0L5 0C")).toBe(true);
  expect(square.endsWith("5 0Z")).toBe(true);
});

test("a drawing kept before the themes were renamed still opens", () => {
  const old = JSON.stringify({
    v: 1,
    name: "old",
    w: 100,
    h: 100,
    ground: "paper",
    night: true,
    duration: 4,
    shadow: true,
    nodes: [{ ...base, attrs: { class: "a-night" } }],
  });
  const doc = parseDoc(old);
  expect(doc?.dark).toBe(true);
  expect("night" in (doc ?? {})).toBe(false);
  expect(doc?.nodes[0]?.attrs?.class).toBe("a-dark");
});

test("a shape keeps its keyframe class beside a class of its own", () => {
  const node: Node = {
    ...base,
    keys: [
      { ...still, t: 0, ease: "linear" },
      { ...still, x: 20, t: 1, ease: "linear" },
    ],
    attrs: { class: "a-dark" },
  };
  expect(docToSvg({ ...blank(), nodes: [node] })).toContain('class="k-a a-dark"');
});
