import {
  type Box,
  chain,
  change,
  find,
  groundOf,
  type Node,
  newId,
  type PathNode,
  type Point,
  type Pose,
  plain,
  still,
  without,
} from "@vastamaki/assets";
import { type MouseEvent, type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";
import { useEditing } from "./context";
import { corner, distance, type Line, recenter, round2, snap, toggled, writing, type XY } from "./geometry";
import { alignPoint, bendEdge, fromStroke, pointsBox, stretched } from "./paths";
import { elementOf, inverseOf, type Spot, sheetBox, sheetOf, toLocal } from "./sheet";
import { free, HALF, settle, stepped } from "./snapping";
import { tinted } from "./style";

type Move = {
  kind: "move";
  marked: boolean;
  from: Spot;
  click?: () => void;
  items: { id: string; inverse: DOMMatrix; start: XY; pose: Pose }[];
  snap?: { box: Box; xs: number[]; ys: number[] };
};
type Scale = {
  kind: "scale";
  marked: boolean;
  id: string;
  inverse: DOMMatrix;
  start: XY;
  pose: Pose;
  about: XY;
};
type Rotate = { kind: "rotate"; marked: boolean; id: string; inverse: DOMMatrix; start: XY; pose: Pose };
type Size = {
  kind: "size";
  marked: boolean;
  id: string;
  inverse: DOMMatrix;
  from?: { points: Point[]; w: number; h: number };
  start: XY;
  size: XY;
  anchored?: { x: number; y: number; box: Box; off: XY };
};
type Make = { kind: "make"; id: string; shape: "rect" | "ellipse" | "line"; from: XY };
type Bend = { kind: "bend"; id: string; index: number };
type Pencil = { kind: "pencil"; points: XY[] };
type PathPoint = { marked: boolean; id: string; index: number; inverse: DOMMatrix };
type Anchor = PathPoint & { kind: "anchor" };
type Edge = PathPoint & { kind: "edge" };
type Drag = Move | Scale | Rotate | Size | Make | Bend | Pencil | Anchor | Edge;

export function useGestures(svg: RefObject<SVGSVGElement | null>, unit: number, grid: boolean) {
  const editing = useEditing();
  const { doc, tool, selection, shaping, point, setPoint } = editing;
  const drag = useRef<Drag | null>(null);
  const pen = useRef<string | null>(null);
  const [cursor, setCursor] = useState<XY | null>(null);
  const [stroke, setStroke] = useState<XY[] | null>(null);
  const [rough, setRough] = useState<{ id: string; node: Node; into: string } | null>(null);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [rules, setRules] = useState<Line[]>([]);
  const [magnet, setMagnet] = useState<number | null>(null);

  const element = (id: string) => elementOf(svg.current, id);
  const onSheet = (spot: Spot) => toLocal(inverseOf(sheetOf(svg.current)), spot);
  const onGrid = (at: XY, event: PointerEvent): XY =>
    grid && !free(event) ? [snap(at[0], HALF), snap(at[1], HALF)] : at;
  const upright = (node: Node | undefined) =>
    !!node && doc.nodes.includes(node) && !node.rotate && node.scale === 1 && !node.keys.length;
  const add = (node: Node, moving = false) => editing.set({ ...doc, nodes: [...doc.nodes, node] }, moving);
  const editPath = (id: string, to: (path: PathNode) => PathNode, moving?: boolean) =>
    editing.edit(id, (node) => to(node as PathNode), moving);
  const stopShaping = () => {
    editing.setShaping(null);
    setPoint(null);
  };

  const hold = (event: PointerEvent) => {
    svg.current?.setPointerCapture(event.pointerId);
    editing.setPlaying(false);
    setRough(null);
  };
  const begin = (going: { marked: boolean }) => {
    if (going.marked) return;
    going.marked = true;
    editing.mark();
  };

  const finishPen = (closed = false) => {
    const id = pen.current;
    pen.current = null;
    setCursor(null);
    const drawn = id ? find(doc.nodes, id) : undefined;
    if (!id || drawn?.kind !== "path") return;
    let points = drawn.points;
    const last = points[points.length - 1];
    const before = points[points.length - 2];
    if (last && before && distance([last.x, last.y], [before.x, before.y]) < 1) points = points.slice(0, -1);
    if (points.length < 2) {
      editing.set({ ...doc, nodes: without(doc.nodes, [id]) }, true);
      editing.select([]);
      return;
    }
    const centred = recenter(points);
    editPath(
      id,
      (path) => {
        const placed = { ...path, points: centred.points, x: centred.x, y: centred.y, closed };
        if (!closed) return { ...placed, fill: "none" };
        if (editing.colour === "paper") return { ...placed, fill: plain.fill };
        const { fill, stroke } = tinted({ ...path, closed, fill: plain.fill }, editing.colour) as PathNode;
        return { ...placed, fill, stroke };
      },
      true,
    );
    editing.select([id]);
    editing.setTool("select");
  };
  const finish = useRef(finishPen);
  finish.current = finishPen;

  useEffect(() => {
    if (tool !== "pen" && pen.current) finish.current();
  }, [tool]);

  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  keys.current = (event) => {
    if (writing(event.target)) return;
    const ends = event.key === "Enter" || event.key === "Escape";
    if (pen.current && ends) {
      event.preventDefault();
      finishPen();
      if (event.key === "Escape") editing.setTool("select");
    } else if (shaping && ends) {
      event.preventDefault();
      stopShaping();
    } else if (shaping && point !== null && (event.key === "Delete" || event.key === "Backspace")) {
      event.preventDefault();
      const shaped = find(doc.nodes, shaping);
      if (shaped?.kind !== "path" || shaped.points.length <= 2) return;
      editPath(shaping, (path) => ({ ...path, points: path.points.filter((_, at) => at !== point) }));
      setPoint(null);
    }
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);

  const hitOf = (event: PointerEvent | MouseEvent) =>
    (
      (event.target as Element).closest("[data-sheet] [data-id]") ??
      document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-sheet] [data-id]")
    )?.getAttribute("data-id") ?? null;

  const partOf = (id: string): [part: string, inScope: boolean] => {
    const path = chain(doc.nodes, id).map((node) => node.id);
    const scope = editing.scope ? path.indexOf(editing.scope) : -1;
    return [(scope >= 0 ? path[scope + 1] : path[0]) ?? id, scope >= 0];
  };

  const boxesOf = (ids: string[]) =>
    ids.flatMap((id) => {
      const box = sheetBox(svg.current, id);
      return box ? [box] : [];
    });

  const startSelect = (event: PointerEvent) => {
    if (shaping) stopShaping();
    const hit = hitOf(event);
    const [over, inScope] = hit ? partOf(hit) : [null, true];
    const [px, py] = onSheet(event);
    const reach = 3 * unit;
    const held =
      !event.shiftKey &&
      boxesOf(selection).some(
        (box) => px >= box[0] - reach && px <= box[2] + reach && py >= box[1] - reach && py <= box[3] + reach,
      );
    if (!over && !held) {
      editing.select([]);
      editing.setScope(null);
      return;
    }
    let ids = selection;
    let click: (() => void) | undefined;
    if (held && !(over && selection.includes(over))) {
      click = () => {
        if (!inScope || !over) editing.setScope(null);
        editing.select(over ? [over] : []);
      };
    } else if (over) {
      if (!inScope) editing.setScope(null);
      if (event.shiftKey && selection.includes(over)) {
        editing.select(selection.filter((one) => one !== over));
        return;
      }
      ids = selection.includes(over) ? selection : event.shiftKey ? [...selection, over] : [over];
      editing.select(ids);
      if (selection.length === 1 && selection[0] === over && !event.shiftKey)
        click = () => {
          const stack = [
            ...new Set(
              document
                .elementsFromPoint(event.clientX, event.clientY)
                .flatMap((one) => one.closest("[data-sheet] [data-id]")?.getAttribute("data-id") ?? [])
                .map((one) => partOf(one)[0]),
            ),
          ];
          const next = stack[(stack.indexOf(over) + 1) % stack.length];
          if (next && next !== over) editing.select([next]);
        };
    }
    const topLevel = ids.every((id) => doc.nodes.some((node) => node.id === id));
    const boxes = topLevel ? boxesOf(ids) : [];
    const others = boxesOf(doc.nodes.filter((node) => !ids.includes(node.id) && !node.hidden).map((node) => node.id));
    drag.current = {
      kind: "move",
      marked: false,
      click,
      snap: boxes.length
        ? {
            box: [
              Math.min(...boxes.map((box) => box[0])),
              Math.min(...boxes.map((box) => box[1])),
              Math.max(...boxes.map((box) => box[2])),
              Math.max(...boxes.map((box) => box[3])),
            ],
            xs: [doc.w / 2, ...others.flatMap((box) => [box[0], (box[0] + box[2]) / 2, box[2]])],
            ys: [groundOf(doc), ...others.flatMap((box) => [box[1], (box[1] + box[3]) / 2, box[3]])],
          }
        : undefined,
      from: { clientX: event.clientX, clientY: event.clientY },
      items: ids.flatMap((id) => {
        const node = find(doc.nodes, id);
        const inverse = inverseOf(element(id)?.parentElement);
        return node ? [{ id, inverse, start: toLocal(inverse, event), pose: editing.seen(node) }] : [];
      }),
    };
  };

  const startShape = (shape: Make["shape"], at: XY) => {
    editing.mark();
    const id = newId();
    const common = { ...still, ...plain, id, keys: [], x: at[0], y: at[1] };
    if (shape === "rect") add({ ...common, kind: "rect", name: "Rectangle", w: 0, h: 0, r: 0 }, true);
    else if (shape === "ellipse") add({ ...common, kind: "ellipse", name: "Ellipse", rx: 0, ry: 0 }, true);
    else
      add(
        { ...common, fill: "none", kind: "path", name: "Line", points: [corner(0, 0), corner(0, 0)], closed: false },
        true,
      );
    editing.select([id]);
    drag.current = { kind: "make", id, shape, from: at };
  };

  const startPen = (at: XY) => {
    const drawn = pen.current ? find(doc.nodes, pen.current) : undefined;
    if (drawn?.kind !== "path") {
      editing.mark();
      const id = newId();
      add(
        {
          ...still,
          ...plain,
          fill: "none",
          id,
          keys: [],
          kind: "path",
          name: "Path",
          points: [corner(...at)],
          closed: false,
        },
        true,
      );
      pen.current = id;
      editing.select([id]);
      drag.current = { kind: "bend", id, index: 0 };
      return;
    }
    const first = drawn.points[0] as Point;
    if (drawn.points.length >= 2 && distance(at, [first.x, first.y]) < 9 * unit) {
      finishPen(true);
      return;
    }
    editPath(drawn.id, (path) => ({ ...path, points: [...path.points, corner(...at)] }), true);
    drag.current = { kind: "bend", id: drawn.id, index: drawn.points.length };
  };

  const down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    hold(event);
    if (tool === "select") startSelect(event);
    else if (tool === "pencil") {
      const at = onSheet(event);
      drag.current = { kind: "pencil", points: [at] };
      setStroke([at]);
    } else if (tool === "pen") startPen(onGrid(onSheet(event), event));
    else startShape(tool, onGrid(onSheet(event), event));
  };

  const dragMove = (going: Move, event: PointerEvent) => {
    if (!going.marked && Math.hypot(event.clientX - going.from.clientX, event.clientY - going.from.clientY) < 3) return;
    begin(going);
    const lead = going.items[0];
    const posed = editing.step !== null && going.items.length === 1 && lead ? find(doc.nodes, lead.id) : undefined;
    let home: number | null = null;
    if (posed && lead && !free(event)) {
      const [x, y] = toLocal(lead.inverse, event);
      const at: XY = [lead.pose.x + x - lead.start[0], lead.pose.y + y - lead.start[1]];
      let nearest = 12 * unit;
      for (const [index, key] of posed.keys.entries()) {
        const off = distance(at, [key.x, key.y]);
        if (index !== editing.step && off < nearest) {
          nearest = off;
          home = index;
        }
      }
    }
    setMagnet(home);
    const onto = home !== null ? posed?.keys[home] : undefined;
    let by: XY | null = null;
    if (onto) setGuides({});
    else if (going.snap && lead && !free(event)) {
      const [x, y] = toLocal(lead.inverse, event);
      const { box, xs, ys } = going.snap;
      const [dx, gx] = settle(box[0], box[2], x - lead.start[0], xs, "lo", 5 * unit, grid);
      const [dy, gy] = settle(box[1], box[3], y - lead.start[1], ys, "hi", 5 * unit, grid);
      by = [dx, dy];
      setGuides({ x: gx, y: gy });
    }
    let nodes = doc.nodes;
    for (const item of going.items) {
      const [x, y] = toLocal(item.inverse, event);
      const patch = onto
        ? { x: onto.x, y: onto.y }
        : by
          ? { x: round2(item.pose.x + by[0]), y: round2(item.pose.y + by[1]) }
          : {
              x: round2(item.pose.x + stepped(x - item.start[0], grid, event)),
              y: round2(item.pose.y + stepped(y - item.start[1], grid, event)),
            };
      nodes = change(nodes, item.id, (node) => editing.reposed(node, patch));
    }
    editing.set({ ...doc, nodes }, true);
  };

  const stepsOf = (id: string) => (editing.step !== null ? (find(doc.nodes, id)?.keys ?? []) : []);

  const dragScale = (going: Scale, event: PointerEvent) => {
    begin(going);
    const at = toLocal(going.inverse, event);
    const was = Math.max(distance(going.about, going.start), 8 * unit);
    const scale = Math.min(20, Math.max(0.05, (going.pose.scale * distance(going.about, at)) / was));
    const sizes = [1, ...stepsOf(going.id).map((key) => key.scale)];
    const same = free(event) ? undefined : sizes.find((size) => Math.abs(size - scale) < 0.05 * Math.max(1, size));
    editing.pose(going.id, { scale: same ?? round2(scale) }, true);
  };

  const dragRotate = (going: Rotate, event: PointerEvent) => {
    begin(going);
    const [x, y] = toLocal(going.inverse, event);
    const { pose } = going;
    const was = Math.atan2(going.start[1] - pose.y, going.start[0] - pose.x);
    let turn = Math.round(pose.rotate + ((Math.atan2(y - pose.y, x - pose.x) - was) * 180) / Math.PI);
    if (event.shiftKey) turn = snap(turn, 15);
    else if (!free(event)) {
      const turns = [0, ...stepsOf(going.id).map((key) => key.rotate)];
      turn = turns.find((one) => Math.abs(one - turn) <= 3) ?? turn;
    }
    editing.pose(going.id, { rotate: turn }, true);
  };

  const dragSize = (going: Size, event: PointerEvent) => {
    begin(going);
    const [x, y] = toLocal(going.inverse, event);
    const sizing = find(doc.nodes, going.id);
    const gridded = grid && !free(event);
    const { anchored, from } = going;
    if (anchored && upright(sizing)) {
      const [x0, y0, x1, y1] = anchored.box;
      const [px, py] = onSheet(event);
      const least = gridded ? HALF : 2;
      const to = (value: number) => (gridded ? snap(value, HALF) : Math.round(value));
      const left = anchored.x + x0;
      const top = anchored.y + y0;
      const fx = x1 - x0 > 0.5 ? Math.max(least, to(px - anchored.off[0]) - left) / (x1 - x0) : 1;
      const fy = y1 - y0 > 0.5 ? Math.max(least, to(py - anchored.off[1]) - top) / (y1 - y0) : 1;
      editing.edit(
        going.id,
        (node) => {
          const placed = { ...node, x: round2(left - x0 * fx), y: round2(top - y0 * fy) };
          if (placed.kind === "rect") {
            const w = round2((x1 - x0) * fx);
            const h = round2((y1 - y0) * fy);
            return { ...placed, w, h, r: Math.min(placed.r, Math.min(w, h) / 2) };
          }
          if (placed.kind === "ellipse")
            return { ...placed, rx: round2(((x1 - x0) * fx) / 2), ry: round2(((y1 - y0) * fy) / 2) };
          if (placed.kind !== "path" || !from) return node;
          return { ...placed, points: stretched(from.points, fx, fy) };
        },
        true,
      );
      return;
    }
    const even = gridded && upright(sizing) && sizing;
    const reach = (half: number, middle: number) =>
      even ? Math.max(HALF, (snap(middle + half, HALF) - middle) * 2) : Math.max(2, Math.round(half * 2));
    const w = reach(going.size[0] / 2 + Math.abs(x) - Math.abs(going.start[0]), even ? even.x : 0);
    const h = reach(going.size[1] / 2 + Math.abs(y) - Math.abs(going.start[1]), even ? even.y : 0);
    editing.edit(
      going.id,
      (node) => {
        if (node.kind === "rect") return { ...node, w, h, r: Math.min(node.r, Math.min(w, h) / 2) };
        if (node.kind === "ellipse") return { ...node, rx: w / 2, ry: h / 2 };
        if (node.kind !== "path" || !from) return node;
        return { ...node, points: stretched(from.points, from.w > 1 ? w / from.w : 1, from.h > 1 ? h / from.h : 1) };
      },
      true,
    );
  };

  const dragMake = (going: Make, event: PointerEvent) => {
    const [x, y] = onGrid(onSheet(event), event);
    const [fx, fy] = going.from;
    const line = going.shape === "line";
    let w = Math.abs(x - fx);
    let h = Math.abs(y - fy);
    if (event.shiftKey && !line) w = h = Math.max(w, h);
    const cx = line ? (fx + x) / 2 : fx + (Math.sign(x - fx) || 1) * (w / 2);
    const cy = line ? (fy + y) / 2 : fy + (Math.sign(y - fy) || 1) * (h / 2);
    editing.edit(
      going.id,
      (node) => {
        const placed = { ...node, x: cx, y: cy };
        if (placed.kind === "rect") return { ...placed, w: Math.round(w), h: Math.round(h) };
        if (placed.kind === "ellipse") return { ...placed, rx: Math.round(w) / 2, ry: Math.round(h) / 2 };
        if (placed.kind === "path") return { ...placed, points: [corner(fx - cx, fy - cy), corner(x - cx, y - cy)] };
        return placed;
      },
      true,
    );
  };

  const dragBend = (going: Bend, event: PointerEvent) => {
    const [x, y] = onSheet(event);
    editPath(
      going.id,
      (path) => {
        const anchor = path.points[going.index];
        if (!anchor || distance([anchor.x, anchor.y], [x, y]) < 3 * unit) return path;
        const bx = x - anchor.x;
        const by = y - anchor.y;
        return {
          ...path,
          points: path.points.map((one, at) => (at === going.index ? { ...one, bx, by, ax: -bx, ay: -by } : one)),
        };
      },
      true,
    );
  };

  const dragAnchor = (going: PathPoint, event: PointerEvent) => {
    begin(going);
    const shaped = find(doc.nodes, going.id);
    const raw = toLocal(going.inverse, event);
    const on = grid && !free(event) && upright(shaped) && shaped;
    let at: XY = on ? [snap(on.x + raw[0], HALF) - on.x, snap(on.y + raw[1], HALF) - on.y] : raw;
    const others = shaped?.kind === "path" ? shaped.points.filter((_, index) => index !== going.index) : [];
    let lines: Line[] = [];
    if (others.length && !free(event)) ({ at, lines } = alignPoint(raw, at, others, unit));
    setRules(lines);
    const [x, y] = at;
    editPath(
      going.id,
      (path) => ({
        ...path,
        points: path.points.map((one, index) => (index === going.index ? { ...one, x, y } : one)),
      }),
      true,
    );
  };

  const dragEdge = (going: PathPoint, event: PointerEvent) => {
    begin(going);
    const at = toLocal(going.inverse, event);
    let lines: Line[] = [];
    editPath(
      going.id,
      (path) => {
        const bent = bendEdge(path, going.index, at, unit, !free(event));
        lines = bent.lines;
        return bent.path;
      },
      true,
    );
    setRules(lines);
  };

  const moved = (event: PointerEvent) => {
    if (tool === "pen") setCursor(onGrid(onSheet(event), event));
    const going = drag.current;
    if (!going) return;
    if (going.kind === "move") dragMove(going, event);
    else if (going.kind === "scale") dragScale(going, event);
    else if (going.kind === "rotate") dragRotate(going, event);
    else if (going.kind === "size") dragSize(going, event);
    else if (going.kind === "make") dragMake(going, event);
    else if (going.kind === "bend") dragBend(going, event);
    else if (going.kind === "anchor") dragAnchor(going, event);
    else if (going.kind === "edge") dragEdge(going, event);
    else {
      going.points.push(onSheet(event));
      setStroke([...going.points]);
    }
  };

  const finishMake = (id: string) => {
    const made = find(doc.nodes, id);
    if (made?.kind === "rect" && made.w < 3 && made.h < 3)
      editing.edit(id, (node) => ({ ...node, w: 80, h: 56 }), true);
    else if (made?.kind === "ellipse" && made.rx < 2 && made.ry < 2)
      editing.edit(id, (node) => ({ ...node, rx: 32, ry: 32 }), true);
    else if (made?.kind === "path") {
      const [from, to] = made.points;
      if (distance([from?.x ?? 0, from?.y ?? 0], [to?.x ?? 0, to?.y ?? 0]) < 3)
        editPath(id, (path) => ({ ...path, points: [corner(-40, 0), corner(40, 0)] }), true);
    }
    editing.setTool("select");
  };

  const up = () => {
    const going = drag.current;
    drag.current = null;
    setGuides({});
    setRules([]);
    setMagnet(null);
    if (going?.kind === "move" && !going.marked) going.click?.();
    else if (going?.kind === "make") finishMake(going.id);
    else if (going?.kind === "pencil") {
      setStroke(null);
      const drawn = fromStroke(going.points, unit, grid, editing.colour);
      if (!drawn) return;
      add(drawn.made);
      editing.select([drawn.made.id]);
      setRough(drawn.into ? { id: drawn.made.id, node: drawn.sketch, into: drawn.into } : null);
    }
  };

  const twice = (event: MouseEvent) => {
    if (tool === "pen") return finishPen();
    if (tool !== "select") return;
    const hit = hitOf(event);
    const path = hit ? chain(doc.nodes, hit) : [];
    const at = path.findIndex((node) => node.id === selection[0]);
    const chosen = path[at];
    const inside = path[at + 1];
    if (chosen?.kind === "group" && inside) {
      editing.setScope(chosen.id);
      editing.select([inside.id]);
    } else if (chosen?.kind === "path") {
      editing.setShaping(chosen.id);
    }
  };

  const grab = (event: PointerEvent, kind: "scale" | "rotate" | "size", id: string) => {
    event.stopPropagation();
    hold(event);
    const node = find(doc.nodes, id);
    if (!node) return;
    if (kind === "size" && editing.step !== null) kind = "scale";
    if (kind !== "size") {
      const inverse = inverseOf(element(id)?.parentElement);
      const seen = element(id)?.getBoundingClientRect();
      const start = toLocal(inverse, event);
      const about = seen
        ? toLocal(inverse, { clientX: seen.x + seen.width / 2, clientY: seen.y + seen.height / 2 })
        : start;
      drag.current = { kind, marked: false, id, inverse, start, pose: editing.seen(node), about };
      return;
    }
    let from: Size["from"];
    let box: Box | null = null;
    let size: XY = [0, 0];
    if (node.kind === "rect") {
      box = [-node.w / 2, -node.h / 2, node.w / 2, node.h / 2];
      size = [node.w, node.h];
    } else if (node.kind === "ellipse") {
      box = [-node.rx, -node.ry, node.rx, node.ry];
      size = [node.rx * 2, node.ry * 2];
    } else if (node.kind === "path") {
      box = pointsBox(node.points);
      size = [
        Math.max(...node.points.map((one) => Math.abs(one.x))) * 2,
        Math.max(...node.points.map((one) => Math.abs(one.y))) * 2,
      ];
      from = { points: node.points, w: size[0], h: size[1] };
    }
    const [px, py] = onSheet(event);
    const anchored =
      box && upright(node) && node.keys.length < 2
        ? { x: node.x, y: node.y, box, off: [px - (node.x + box[2]), py - (node.y + box[3])] as XY }
        : undefined;
    const inverse = inverseOf(element(id));
    drag.current = { kind, marked: false, id, inverse, from, anchored, start: toLocal(inverse, event), size };
  };

  const grabPoint = (event: PointerEvent, id: string, index: number, which?: "mid") => {
    event.stopPropagation();
    hold(event);
    setPoint(index);
    if (!which && event.altKey) {
      editPath(id, (path) => ({ ...path, points: toggled(path.points, index, path.closed) }));
      return;
    }
    drag.current = { kind: which ? "edge" : "anchor", marked: false, id, index, inverse: inverseOf(element(id)) };
  };

  return {
    handlers: { onPointerDown: down, onPointerMove: moved, onPointerUp: up, onPointerCancel: up, onDoubleClick: twice },
    grab,
    grabPoint,
    stopShaping,
    penId: pen.current,
    cursor,
    stroke,
    guides,
    rules,
    magnet,
    rough,
    keepStroke: () => {
      if (!rough) return;
      editing.edit(rough.id, () => rough.node);
      setRough(null);
    },
  };
}
