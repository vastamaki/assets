import { byId } from "../generated/catalog";
import { type Doc, type EllipseNode, type Key, type Node, still } from "./model";
import { round } from "./round";
import { outside } from "./tree";

export type Box = [x0: number, y0: number, x1: number, y1: number];

export function boundsOf(node: Node): Box {
  if (node.kind === "rect") return [-node.w / 2, -node.h / 2, node.w / 2, node.h / 2];
  if (node.kind === "ellipse") return [-node.rx, -node.ry, node.rx, node.ry];
  if (node.kind === "kit") {
    const [x, y, w, h] = byId[node.asset].viewBox;
    return [x, y, x + w, y + h];
  }
  if (node.kind === "raw") {
    const [x, y, w, h] = node.box;
    return [x, y, x + w, y + h];
  }
  if (node.kind === "text") {
    const half = Math.max(node.size * 0.3, node.text.length * node.size * 0.2);
    return [-half, -node.size / 2, half, node.size / 2];
  }
  const xs: number[] = [];
  const ys: number[] = [];
  if (node.kind === "path") {
    for (const point of node.points) {
      xs.push(point.x, point.x + point.ax, point.x + point.bx);
      ys.push(point.y, point.y + point.ay, point.y + point.by);
    }
  } else {
    for (const child of node.children) {
      if (child.hidden) continue;
      const [x0, y0, x1, y1] = boundsOf(child);
      for (const [x, y] of [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ] as const) {
        const corner = outside({ ...still, x, y }, child);
        xs.push(corner.x);
        ys.push(corner.y);
      }
    }
  }
  if (!xs.length) return [0, 0, 0, 0];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

export function drawnBox(doc: Doc): Box {
  return boundsOf({ ...still, id: "", name: "", keys: [], kind: "group", children: doc.nodes });
}

export const groundOf = (doc: Pick<Doc, "h">) => Math.round((doc.h * 0.8) / 10) * 10;

const ownShadow = /<ellipse[^>]*fill="var\(--a-ink\)"[^>]*opacity="0?\.1\d*"/;

export function shaded(node: Node): boolean {
  if (node.kind === "kit") return ownShadow.test(byId[node.asset].body);
  if (node.kind === "raw") return ownShadow.test(node.markup);
  if (node.kind === "ellipse") return node.opacity <= 0.2;
  return node.kind === "group" && node.children.some((child) => !child.hidden && shaded(child));
}

export function shadowsOf(doc: Doc): { id: string; cx: number; cy: number; rx: number; ry: number }[] {
  const apart = (node: Node): Node[] =>
    node.kind === "group" && !shaded(node)
      ? node.children
          .filter((child) => !child.hidden)
          .flatMap((child) => apart(child).map((part) => ({ ...node, children: [part] })))
      : [node];
  const boxesOf = (node: Node) => apart(node).map((part) => drawnBox({ ...doc, nodes: [part] }));

  const visible = doc.nodes.filter((node) => !node.hidden);
  const all = visible.flatMap(boxesOf);
  return visible
    .filter((node) => (node.shadow ?? doc.shadow) && !shaded(node))
    .flatMap((node) =>
      boxesOf(node).flatMap(([x0, , x1, y1]) => {
        if (x1 - x0 <= 0) return [];
        const above = all.some(
          ([ox0, , ox1, oy1]) =>
            oy1 > y1 + 2 && Math.min(x1, ox1) - Math.max(x0, ox0) > Math.min(x1 - x0, ox1 - ox0) * 0.3,
        );
        if (above && !node.shadow) return [];
        const rx = Math.max(4, (x1 - x0) * 0.46);
        return [
          {
            id: node.id,
            cx: round((x0 + x1) / 2 + rx * 0.1),
            cy: round(y1 - 1),
            rx: round(rx),
            ry: round(Math.min(8, Math.max(2.5, rx * 0.2))),
          },
        ];
      }),
    );
}

export const SHADOW = 0.13;

export function shadowNodes(doc: Doc): (EllipseNode & { of: string })[] {
  return shadowsOf(doc).flatMap(({ id, cx, cy, rx, ry }, index) => {
    const caster = doc.nodes.find((node) => node.id === id);
    if (!caster) return [];
    const rest = caster.keys[0] ?? caster;
    const keys: Key[] =
      caster.keys.length > 1
        ? caster.keys.map((key) => {
            const by = key.scale / (rest.scale || 1);
            return {
              x: round(key.x + (cx - rest.x) * by),
              y: cy,
              rotate: 0,
              scale: round(by),
              opacity: key.opacity,
              t: key.t,
              ease: key.ease,
            };
          })
        : [];
    return [
      {
        ...still,
        kind: "ellipse",
        id: `shadow-${index}`,
        of: id,
        name: "Shadow",
        x: cx,
        y: cy,
        rx,
        ry,
        fill: "ink",
        stroke: "none",
        width: 0,
        keys,
        loop: caster.loop,
        delay: caster.delay,
      },
    ];
  });
}
