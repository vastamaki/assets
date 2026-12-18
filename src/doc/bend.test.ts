import { describe, expect, test } from "bun:test";
import { byId } from "../generated/catalog";
import { pose, type Rig, type RigPose, rigById, rigs } from "../index";
import { type Bend, bendWith, docFromRig, hang, hungPose, motionsOf, namedMove, rigsOf, settle, unhang } from "./bend";
import { blank, type Doc, type KitNode, type Node, still } from "./model";

/** Every point of a pose, placed as the doc places its rig: through the root drawing's pose. */
function placed(posed: RigPose, at: { x: number; y: number }): number[] {
  return posed.shapes.flatMap((shape) =>
    shape.lines.flatMap((line) => line.points.map((v, i) => v + (i % 2 ? at.y : at.x))),
  );
}

const kitTimes = [Number.NaN, 0, 0.3, 0.77, 1.4, 5.25];

describe("kit rigs as drawings", () => {
  for (const kit of rigs) {
    test(`${kit.id} poses as the kit's rig`, () => {
      const doc = docFromRig(kit);
      const found = rigsOf(doc);
      expect(found.length).toBe(1);
      const [one] = found;
      if (!one) throw new Error("no rig");
      const root = doc.nodes.find((node) => node.id === one.root) as Node;
      expect(one.members.length).toBe(kit.parts.length);
      for (const t of kitTimes) {
        const mine = placed(pose(one.rig, t), root);
        const theirs = placed(pose(kit, t), root);
        expect(mine.length).toBe(theirs.length);
        let worst = 0;
        for (let i = 0; i < mine.length; i++) worst = Math.max(worst, Math.abs((mine[i] ?? 0) - (theirs[i] ?? 0)));
        expect(worst).toBeLessThan(1e-6);
      }
      expect(JSON.stringify(pose(one.rig, 0.5).shadow ?? null)).toBe(JSON.stringify(pose(kit, 0.5).shadow ?? null));
    });
  }

  test("a changed motion number shows up (the check can fail)", () => {
    const kit = rigById.koi;
    const doc = docFromRig(kit);
    const nodes = doc.nodes.map((node) =>
      node.id === "tail" && node.bend ? { ...node, bend: { ...node.bend, speed: (node.bend.speed ?? 1) * 0.8 } } : node,
    );
    const [one] = rigsOf({ ...doc, nodes });
    if (!one) throw new Error("no rig");
    const a = placed(pose(one.rig, 0.77), { x: 0, y: 0 });
    const b = placed(pose(kit, 0.77), { x: 0, y: 0 });
    expect(Math.max(...a.map((v, i) => Math.abs(v - (b[i] ?? 0))))).toBeGreaterThan(1e-3);
  });

  test("every moving part of every kit rig opens as one of the editor's moves", () => {
    for (const kit of rigs)
      for (const node of docFromRig(kit).nodes) {
        expect(node.bend?.motions).toBeUndefined();
        const part = kit.parts.find((one) => one.id === node.id);
        expect(!!node.bend?.move).toBe(!!part?.motions?.length);
      }
  });

  test("every part of a kit fish opens as one of the editor's moves", () => {
    for (const id of [
      "koi",
      "koi-showa",
      "koi-tancho",
      "koi-ogon",
      "goldfish",
      "perch",
      "pike",
      "catfish",
      "minnow",
    ] as const) {
      const doc = docFromRig(rigById[id]);
      const moves = Object.fromEntries(doc.nodes.map((node) => [node.id, node.bend?.move]));
      expect(moves).toEqual({ tail: "trail", "fin-left": "flap", "fin-right": "flap", body: "swim" });
      for (const node of doc.nodes) expect(node.bend?.motions).toBeUndefined();
    }
  });

  test("motions no single move makes keep their own numbers", () => {
    expect(namedMove([{ kind: "flap", amplitude: 18, period: 0.9, phase: 0.2 }])).toBeUndefined();
    expect(namedMove([{ kind: "wave", amplitude: 0.16, period: 1.1, waves: 0.5, power: 1.6 }])).toBeUndefined();
    expect(namedMove([{ kind: "flap", amplitude: 36, period: 0.45 }])).toEqual({ move: "flap", amount: 2, speed: 2 });
    expect(namedMove([{ kind: "flap", amplitude: 18, period: 0.9, phase: 0.5 }])).toBeUndefined();
  });

  test("the kit rig's drawings sit at rest where the rig puts them", () => {
    const kit = rigById.koi;
    const doc = docFromRig(kit);
    const rest = pose(kit, Number.NaN);
    const root = doc.nodes.find((node) => node.id === "body") as Node;
    for (const node of doc.nodes) {
      const frame = rest.frames[node.id];
      if (!frame || !node.bend?.hang) continue;
      const [ox, oy] = node.bend.hang.origin;
      const c = Math.cos((node.rotate * Math.PI) / 180);
      const s = Math.sin((node.rotate * Math.PI) / 180);
      expect(node.x + c * ox - s * oy).toBeCloseTo(root.x + frame.x, 6);
      expect(node.y + s * ox + c * oy).toBeCloseTo(root.y + frame.y, 6);
    }
  });
});

const fish = (id: string, x: number, y: number, extra: Partial<KitNode> = {}): KitNode => ({
  ...still,
  id,
  kind: "kit",
  name: id,
  asset: "boat" in byId ? ("boat" as KitNode["asset"]) : (Object.keys(byId)[0] as KitNode["asset"]),
  x,
  y,
  keys: [],
  ...extra,
});

const sheet = (...nodes: Node[]): Doc => ({ ...blank("t", 400, 300), nodes });

describe("one drawing that bends", () => {
  test("Swim makes a single drawing move, and not at rest", () => {
    const doc = bendWith(sheet(fish("a", 100, 100)), "a", "swim");
    const [one] = rigsOf(doc);
    if (!one) throw new Error("no rig");
    expect(one.members).toEqual(["a"]);
    const rest = placed(pose(one.rig, Number.NaN), { x: 0, y: 0 });
    const a = placed(pose(one.rig, 0.2), { x: 0, y: 0 });
    const b = placed(pose(one.rig, 0.2 + 1.1 / 4), { x: 0, y: 0 });
    expect(Math.max(...a.map((v, i) => Math.abs(v - (b[i] ?? 0))))).toBeGreaterThan(0.1);
    const unbent = placed(pose({ id: "x", name: "x", parts: [{ id: "a", svg: one.rig.parts[0]?.svg ?? "" }] }, 0), {
      x: 0,
      y: 0,
    });
    expect(Math.max(...rest.map((v, i) => Math.abs(v - (unbent[i] ?? 0))))).toBeLessThan(1e-9);
  });

  test("every move poses on every kind of drawing", () => {
    for (const move of ["swim", "sway", "ripple", "wiggle", "flap"] as const) {
      const doc = bendWith(sheet(fish("a", 100, 100, { rotate: 20, scale: 1.5 })), "a", move);
      const [one] = rigsOf(doc);
      expect(one).toBeDefined();
      expect(() => pose(one?.rig as Rig, 0.4)).not.toThrow();
    }
  });

  test("no move, no rig", () => {
    const doc = bendWith(bendWith(sheet(fish("a", 100, 100)), "a", "swim"), "a", null);
    expect(rigsOf(doc)).toEqual([]);
    expect(doc.nodes[0]?.bend).toBeUndefined();
  });
});

describe("drawings that hang off each other", () => {
  const two = () =>
    sheet(fish("body", 100, 100, { rotate: 15, scale: 1.2 }), fish("fin", 130, 120, { rotate: -30, scale: 0.6 }));

  test("hanging and letting go never move a drawing", () => {
    const before = two();
    const hung = settle(before, hang(before, "fin", "body"));
    const fin = (doc: Doc) => doc.nodes.find((node) => node.id === "fin") as Node;
    for (const key of ["x", "y", "rotate", "scale"] as const) expect(fin(hung)[key]).toBeCloseTo(fin(before)[key], 6);
    const free = settle(hung, unhang(hung, "fin"));
    for (const key of ["x", "y", "rotate", "scale"] as const) expect(fin(free)[key]).toBeCloseTo(fin(before)[key], 6);
    expect(fin(free).bend).toBeUndefined();
  });

  test("moving the body carries the fin; moving the fin keeps the body", () => {
    const start = settle(null, hang(two(), "fin", "body"));
    const body = start.nodes[0] as Node;
    const fin = start.nodes[1] as Node;
    const carried = settle(start, { ...start, nodes: [{ ...body, x: body.x + 40, rotate: body.rotate + 30 }, fin] });
    const placedFin = carried.nodes[1] as Node;
    const expected = hungPose(fin, fin.bend?.hang as NonNullable<Bend["hang"]>, carried.nodes[0] as Node);
    expect(placedFin.x).toBeCloseTo(expected.x, 6);
    expect(placedFin.y).toBeCloseTo(expected.y, 6);
    expect(placedFin.rotate).toBeCloseTo(body.rotate + 30 + (fin.bend?.hang?.angle ?? 0), 6);

    const dragged = settle(start, { ...start, nodes: [body, { ...fin, x: fin.x + 10, y: fin.y - 5 }] });
    expect(dragged.nodes[0]).toBe(body);
    expect((dragged.nodes[1] as Node).x).toBeCloseTo(fin.x + 10, 6);
    expect((dragged.nodes[1] as Node).bend?.hang?.at).not.toEqual(fin.bend?.hang?.at);
  });

  test("a drawing's rig at rest draws it where the sheet has it", () => {
    let doc = settle(null, hang(two(), "fin", "body"));
    doc = bendWith(doc, "fin", "flap");
    const [one] = rigsOf(doc);
    if (!one) throw new Error("no rig");
    const body = doc.nodes[0] as Node;
    const fin = doc.nodes[1] as Node;
    const rest = pose(one.rig, Number.NaN);
    // the fin's hang point, through the root's pose, is where the fin's own pose puts it
    const frame = rest.frames.fin as { x: number; y: number };
    const r = (body.rotate * Math.PI) / 180;
    const wx = body.x + body.scale * (Math.cos(r) * frame.x - Math.sin(r) * frame.y);
    const wy = body.y + body.scale * (Math.sin(r) * frame.x + Math.cos(r) * frame.y);
    const [ox, oy] = fin.bend?.hang?.origin ?? [0, 0];
    const f = (fin.rotate * Math.PI) / 180;
    // hangs are kept to a millionth of a unit
    expect(wx).toBeCloseTo(fin.x + fin.scale * (Math.cos(f) * ox - Math.sin(f) * oy), 4);
    expect(wy).toBeCloseTo(fin.y + fin.scale * (Math.sin(f) * ox + Math.cos(f) * oy), 4);
  });

  test("refusals: itself, a loop, lettering", () => {
    const doc = settle(null, hang(two(), "fin", "body"));
    expect(() => hang(doc, "fin", "fin")).toThrow();
    expect(() => hang(doc, "body", "fin")).toThrow("already hangs off");
    const text: Node = { ...still, id: "t", kind: "text", name: "t", text: "hi", size: 12, fill: "ink", keys: [] };
    expect(() => hang({ ...doc, nodes: [...doc.nodes, text] }, "t", "body")).toThrow();
  });

  test("deleting what a drawing hangs off lets it go where it is", () => {
    const doc = settle(null, hang(two(), "fin", "body"));
    const fin = doc.nodes[1] as Node;
    const after = settle(doc, { ...doc, nodes: [fin] });
    expect(after.nodes[0]?.bend).toBeUndefined();
    expect(after.nodes[0]?.x).toBe(fin.x);
  });
});

describe("how much and how fast", () => {
  test("amount scales every swing, speed shortens every period and delay", () => {
    const base = motionsOf({ move: "trail" });
    const more = motionsOf({ move: "trail", amount: 2, speed: 2 });
    base.forEach((one, i) => {
      const other = more[i];
      if (one.kind === "follow" && other?.kind === "follow") expect(other.delay).toBeCloseTo(one.delay / 2, 9);
      else if (one.kind !== "follow" && other && other.kind !== "follow") {
        expect(other.amplitude).toBeCloseTo(one.amplitude * 2, 9);
        expect(other.period).toBeCloseTo(one.period / 2, 9);
      } else throw new Error("motions out of order");
    });
    expect(motionsOf({ move: "swim", amount: 1, speed: 1 })).toEqual(motionsOf({ move: "swim" }));
  });

  test("a resized drawing bends in proportion: its rig is the unscaled one, scaled", () => {
    const small = bendWith(sheet(fish("a", 100, 100)), "a", "swim");
    const big = bendWith(sheet(fish("a", 100, 100, { scale: 3 })), "a", "swim");
    const [one] = rigsOf(small);
    const [two] = rigsOf(big);
    if (!one || !two) throw new Error("no rig");
    // the root's own units stay its own: same rig whatever its size
    const a = placed(pose(one.rig, 0.6), { x: 0, y: 0 });
    const b = placed(pose(two.rig, 0.6), { x: 0, y: 0 });
    expect(Math.max(...a.map((v, i) => Math.abs(v - (b[i] ?? 0))))).toBeLessThan(1e-9);
  });

  test("a hung drawing half the size of its body is drawn at half size in the rig", () => {
    let doc = sheet(fish("body", 100, 100, { scale: 2 }), fish("fin", 120, 100));
    doc = settle(null, hang(doc, "fin", "body"));
    doc = bendWith(doc, "body", "swim");
    const [one] = rigsOf(doc);
    const fin = one?.rig.parts.find((part) => part.id === "fin");
    expect(fin?.svg.startsWith('<g transform="scale(0.5)">')).toBe(true);
    const rest = pose(one?.rig as Rig, Number.NaN).frames.fin as { x: number; y: number };
    const body = doc.nodes[0] as Node;
    const f = doc.nodes[1] as Node;
    const [ox, oy] = f.bend?.hang?.origin ?? [0, 0];
    expect(body.x + body.scale * rest.x).toBeCloseTo(f.x + f.scale * ox, 4);
    expect(body.y + body.scale * rest.y).toBeCloseTo(f.y + f.scale * oy, 4);
  });
});
