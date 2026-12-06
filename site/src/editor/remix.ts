import {
  type Asset,
  boundsOf,
  type GroupNode,
  type Key,
  light,
  type Motion,
  type Node,
  newId,
  type Paint,
  type PathNode,
  type Point,
  type Pose,
  still,
} from "@vastamaki/assets";
import { corner, recenter } from "./geometry";
import { classNames, withAttr } from "./style";

const NS = "http://www.w3.org/2000/svg";

export function remix(asset: Asset): Node[] {
  const host = document.createElementNS(NS, "svg");
  host.setAttribute("width", "0");
  host.setAttribute("height", "0");
  host.style.cssText = "position:absolute;visibility:hidden";
  host.innerHTML = asset.body;
  document.body.append(host);
  try {
    return [...host.children].flatMap((child) => walk(child as SVGGraphicsElement, {}));
  } finally {
    host.remove();
  }
}

interface Given {
  fill?: string;
  stroke?: string;
  width?: string;
}

const kept = ["class", "stroke-dasharray", "stroke-dashoffset", "fill-rule", "fill-opacity", "stroke-opacity"];

const byHex = new Map(
  (Object.entries(light) as [string, string][])
    .filter(([, value]) => /^#[0-9a-f]{6}$/i.test(value))
    .reverse()
    .map(([name, value]) => [value.toLowerCase(), name]),
);

function paintOf(value: string | undefined, otherwise: Paint): Paint | null {
  if (value === undefined) return otherwise;
  if (value === "none" || value === "transparent") return "none";
  const named = /^var\(--a-([a-z0-9-]+)\)$/.exec(value)?.[1];
  if (named && named in light) return named;
  if (/^#[0-9a-f]{3,8}$/i.test(value)) return byHex.get(value.toLowerCase()) ?? value;
  if (value === "currentColor") return "ink";
  return null;
}

function poseOf(element: SVGGraphicsElement): Partial<Pose> | null {
  const matrix = element.transform.baseVal.consolidate()?.matrix;
  if (!matrix) return {};
  const { a, b, c, d, e, f } = matrix;
  if (Math.abs(a - d) > 1e-4 || Math.abs(b + c) > 1e-4) return null;
  return { x: e, y: f, rotate: (Math.atan2(b, a) * 180) / Math.PI, scale: Math.hypot(a, b) };
}

function common(element: Element, name: string) {
  const attrs: Record<string, string> = {};
  for (const key of kept) {
    const value = element.getAttribute(key);
    if (value) attrs[key] = value;
  }
  const opacity = Number(element.getAttribute("opacity") ?? 1);
  return {
    ...still,
    id: newId(),
    name,
    keys: [],
    opacity: Number.isFinite(opacity) ? opacity : 1,
    ...(Object.keys(attrs).length ? { attrs } : {}),
  };
}

function centred(group: GroupNode): GroupNode {
  const [x0, y0, x1, y1] = boundsOf(group);
  const cx = Math.round((x0 + x1) / 2);
  const cy = Math.round((y0 + y1) / 2);
  const turn = (group.rotate * Math.PI) / 180;
  return {
    ...group,
    x: group.x + group.scale * (cx * Math.cos(turn) - cy * Math.sin(turn)),
    y: group.y + group.scale * (cx * Math.sin(turn) + cy * Math.cos(turn)),
    children: group.children.map(
      (child) =>
        ({
          ...child,
          x: child.x - cx,
          y: child.y - cy,
          keys: child.keys.map((key) => ({ ...key, x: key.x - cx, y: key.y - cy })),
        }) as Node,
    ),
  };
}

function raw(element: SVGGraphicsElement, given: Given): Node {
  let x = 0;
  let y = 0;
  let w = 0;
  let h = 0;
  try {
    const box = element.getBBox();
    const matrix = element.transform.baseVal.consolidate()?.matrix;
    const corners = [
      [box.x, box.y],
      [box.x + box.width, box.y],
      [box.x + box.width, box.y + box.height],
      [box.x, box.y + box.height],
    ].map(([px, py]) => {
      const at = new DOMPoint(px, py).matrixTransform(matrix ?? new DOMMatrix());
      return [at.x, at.y] as const;
    });
    const xs = corners.map((one) => one[0]);
    const ys = corners.map((one) => one[1]);
    x = (Math.min(...xs) + Math.max(...xs)) / 2;
    y = (Math.min(...ys) + Math.max(...ys)) / 2;
    w = Math.max(...xs) - Math.min(...xs);
    h = Math.max(...ys) - Math.min(...ys);
  } catch {}
  const passed = [
    given.fill !== undefined && `fill="${given.fill}"`,
    given.stroke !== undefined && `stroke="${given.stroke}"`,
    given.width !== undefined && `stroke-width="${given.width}"`,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    ...still,
    id: newId(),
    name: element.tagName === "text" ? "Lettering" : "Part",
    keys: [],
    kind: "raw",
    x,
    y,
    markup: `<g transform="translate(${-x} ${-y})" ${passed}>${element.outerHTML}</g>`,
    box: [-w / 2, -h / 2, Math.max(w, 8), Math.max(h, 8)],
  };
}

const lively = [
  "a-bob",
  "a-crawl",
  "a-drift",
  "a-pulse",
  "a-flicker",
  "a-firefly",
  "a-flow",
  "a-smoke",
  "a-rain",
  "a-waves",
  "a-zzz",
  "a-turn",
  "a-hiker",
  "a-hiker-body",
  "a-leg-back",
  "a-leg-front",
];
const whole = ["a-bob", "a-crawl", "a-drift", "a-pulse", "a-flicker", "a-firefly", "a-flow", "a-turn", "a-hiker-body"];
const legs = ["a-leg-back", "a-leg-front"];

const classesOf = (element: Element) => new Set((element.getAttribute("class") ?? "").split(/\s+/).filter(Boolean));

const withoutAnimationClasses = <T extends { attrs?: Record<string, string> }>(node: T): T =>
  withAttr(
    node,
    "class",
    classNames(node)
      .filter((name) => !lively.includes(name))
      .join(" "),
  );

function enlivened(node: Node, classes: ReadonlySet<string>): Node {
  const at = (t: number, patch: Partial<Pose> = {}, ease: Key["ease"] = "ease"): Key => ({
    x: node.x,
    y: node.y,
    rotate: node.rotate,
    scale: node.scale,
    opacity: node.opacity,
    ...patch,
    t,
    ease,
  });
  const through = (keys: Key[], loop: "back" | "over"): Node => {
    const { t: _t, ease: _ease, ...first } = keys[0] as Key;
    return { ...node, ...first, keys, loop };
  };
  const { x, y, scale, opacity } = node;
  if (classes.has("a-bob")) return { ...node, motion: { id: "drift", amount: 1, speed: 1.2 } };
  if (classes.has("a-flicker")) return { ...node, motion: { id: "flicker", amount: 1, speed: 1 } };
  if (classes.has("a-turn")) return { ...node, motion: { id: "spin", amount: 1, speed: 0.25 } };
  if (classes.has("a-flow")) return { ...node, motion: { id: "flow", amount: 1, speed: 1 } };
  if (classes.has("a-crawl"))
    return through([at(0), at(9, { x: x + 26, y: y - 10, rotate: node.rotate + 24 })], "back");
  if (classes.has("a-drift")) return through([at(0, { x: x - 260 }, "linear"), at(70, { x: x + 1100 })], "over");
  if (classes.has("a-pulse"))
    return through([at(0, { opacity: opacity * 0.9 }, "out"), at(2.2, { scale: scale * 1.9, opacity: 0 })], "over");
  if (classes.has("a-firefly"))
    return through(
      [
        at(0, { x: x + 5, y: y - 6.7 }),
        at(1.25, { x: x + 9, y: y - 12, opacity: opacity * 0.2 }),
        at(2.25, { x: x - 4, y: y - 20, opacity: opacity * 0.9 }),
        at(3.5, { opacity: 0 }),
        at(5, { x: x + 5, y: y - 6.7 }),
      ],
      "over",
    );
  if (classes.has("a-hiker-body")) return { ...through([at(0), at(0.36, { y: y - 2.5 })], "back"), name: "Body" };
  return node;
}

function leg(node: Node, element: SVGGraphicsElement, back: boolean): Node {
  let px = node.x;
  let py = node.y;
  try {
    const box = element.getBBox();
    px = box.x + box.width / 2;
    py = box.y;
  } catch {}
  const [from, to] = back ? [26, -26] : [-26, 26];
  const hip = { ...still, x: px, y: py };
  return {
    ...hip,
    id: newId(),
    name: back ? "Back leg" : "Front leg",
    kind: "group",
    rotate: from,
    children: [{ ...node, x: node.x - px, y: node.y - py }],
    keys: [
      { ...hip, rotate: from, t: 0, ease: "ease" },
      { ...hip, rotate: to, t: 0.36, ease: "ease" },
    ],
    loop: "back",
  };
}

const turns: Record<string, { kind: Node["kind"]; motion: Motion; ahead: number[] }> = {
  "a-smoke": { kind: "ellipse", motion: { id: "rise", amount: 2, speed: 1 }, ahead: [0, 1.3, 2.6] },
  "a-rain": { kind: "path", motion: { id: "fall", amount: 1.5, speed: 1 }, ahead: [0, 0.6, 0.3, 0.8, 0.45] },
  "a-waves": { kind: "path", motion: { id: "twinkle", amount: 1.1, speed: 2 }, ahead: [0, 1.35, 1.1] },
  "a-zzz": { kind: "text", motion: { id: "twinkle", amount: 1.1, speed: 1.07 }, ahead: [0, 2.5, 2] },
};

function inTurn(drawn: Node[][], classes: ReadonlySet<string>): Node[] {
  const turn = Object.entries(turns).find(([name]) => classes.has(name))?.[1];
  if (!turn) return drawn.flat();
  let nth = 0;
  return drawn.flatMap((shapes) => {
    if (!shapes.some((child) => child.kind === turn.kind)) return shapes;
    const delay = turn.ahead[nth++] ?? 0;
    return shapes.map((child) =>
      child.kind === turn.kind ? { ...child, motion: turn.motion, ...(delay ? { delay } : {}) } : child,
    );
  });
}

function walk(element: SVGGraphicsElement, given: Given): Node[] {
  const classes = classesOf(element);
  const moves = whole.some((name) => classes.has(name));
  const tag = element.tagName;
  const get = (name: string) => element.getAttribute(name) ?? undefined;
  const number = (name: string) => Number(get(name) ?? 0);
  const own: Given = {
    fill: get("fill") ?? given.fill,
    stroke: get("stroke") ?? given.stroke,
    width: get("stroke-width") ?? given.width,
  };
  const pose = poseOf(element);
  const fill = paintOf(own.fill, "#000000");
  const stroke = paintOf(own.stroke, "none");
  if (!pose || !fill || !stroke) return [raw(element, given)];
  const style = { fill, stroke, width: stroke === "none" ? 0 : Number(own.width ?? 1) };
  const moved = Object.keys(pose).length > 0;

  if (tag === "g") {
    const children = inTurn(
      [...element.children].map((child) => walk(child as SVGGraphicsElement, own)),
      classes,
    );
    const base = withoutAnimationClasses(common(element, "Group"));
    if (!moved && !moves && base.opacity === 1 && !("attrs" in base)) return children;
    if (!children.length) return [];
    return [enlivened(centred({ ...base, ...pose, kind: "group", children }), classes)];
  }

  let shapes: Node[];
  if (tag === "circle" || tag === "ellipse") {
    const rx = tag === "circle" ? number("r") : number("rx");
    const ry = tag === "circle" ? number("r") : number("ry");
    shapes = [{ ...common(element, "Round"), ...style, kind: "ellipse", x: number("cx"), y: number("cy"), rx, ry }];
  } else if (tag === "rect") {
    const w = number("width");
    const h = number("height");
    shapes = [
      {
        ...common(element, "Box"),
        ...style,
        kind: "rect",
        x: number("x") + w / 2,
        y: number("y") + h / 2,
        w,
        h,
        r: number("rx") || number("ry"),
      },
    ];
  } else if (tag === "path" || tag === "line" || tag === "polyline" || tag === "polygon") {
    const d =
      tag === "path"
        ? (get("d") ?? "")
        : tag === "line"
          ? `M${number("x1")} ${number("y1")}L${number("x2")} ${number("y2")}`
          : `M${get("points") ?? ""}${tag === "polygon" ? "Z" : ""}`;
    const parts = pathsOf(d);
    if (!parts || (parts.length > 1 && fill !== "none" && get("fill-rule") === "evenodd")) return [raw(element, given)];
    shapes = parts.map((part): PathNode => {
      const placed = recenter(part.points);
      const straight = !part.closed && part.points.length === 2;
      return {
        ...common(element, part.closed ? "Shape" : "Line"),
        ...style,
        ...(straight ? { fill: "none" } : {}),
        kind: "path",
        points: placed.points,
        closed: part.closed,
        x: placed.x,
        y: placed.y,
      };
    });
  } else if (tag === "text" && !element.children.length && fill !== "none") {
    const size = Number(get("font-size") ?? 16);
    const anchor = get("text-anchor") ?? "start";
    let wide = 0;
    try {
      wide = (element as unknown as SVGTextContentElement).getComputedTextLength();
    } catch {}
    const { attrs: _attrs, ...base } = common(element, "Lettering");
    shapes = [
      {
        ...base,
        kind: "text",
        text: element.textContent ?? "",
        size,
        fill,
        x: number("x") + (anchor === "middle" ? 0 : anchor === "end" ? -wide / 2 : wide / 2),
        y: number("y") - size * 0.3,
      },
    ];
  } else return [raw(element, given)];

  shapes = shapes.map(withoutAnimationClasses);
  const only = shapes.length === 1 ? shapes[0] : undefined;
  if (!moved && only) {
    const swings = legs.find((name) => classes.has(name));
    return [swings ? leg(only, element, swings === "a-leg-back") : enlivened(only, classes)];
  }
  if (!moved && !moves) return shapes;
  const first = shapes[0] as Node;
  return [
    enlivened(
      centred({
        ...still,
        id: newId(),
        name: "Group",
        keys: [],
        ...pose,
        kind: "group",
        children: shapes.map((shape) => ({ ...shape, opacity: 1 })),
        opacity: first.opacity,
      }),
      classes,
    ),
  ];
}

type Cubic = [c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number];

function arc(
  x1: number,
  y1: number,
  rx: number,
  ry: number,
  angle: number,
  large: boolean,
  sweep: boolean,
  x2: number,
  y2: number,
): Cubic[] {
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (!rx || !ry || (x1 === x2 && y1 === y2)) return [[x1, y1, x2, y2, x2, y2]];
  const phi = (angle * Math.PI) / 180;
  const sin = Math.sin(phi);
  const cos = Math.cos(phi);
  const xp = (cos * (x1 - x2)) / 2 + (sin * (y1 - y2)) / 2;
  const yp = (-sin * (x1 - x2)) / 2 + (cos * (y1 - y2)) / 2;
  const over = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (over > 1) {
    rx *= Math.sqrt(over);
    ry *= Math.sqrt(over);
  }
  const top = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const bottom = rx * rx * yp * yp + ry * ry * xp * xp;
  const by = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, top / bottom));
  const cxp = (by * rx * yp) / ry;
  const cyp = (-by * ry * xp) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const start = Math.atan2((yp - cyp) / ry, (xp - cxp) / rx);
  let turn = Math.atan2((-yp - cyp) / ry, (-xp - cxp) / rx) - start;
  if (!sweep && turn > 0) turn -= 2 * Math.PI;
  if (sweep && turn < 0) turn += 2 * Math.PI;
  const count = Math.max(1, Math.ceil(Math.abs(turn) / (Math.PI / 2) - 1e-9));
  const step = turn / count;
  const pull = (4 / 3) * Math.tan(step / 4);
  const at = (u: number, v: number): [number, number] => [
    cx + cos * rx * u - sin * ry * v,
    cy + sin * rx * u + cos * ry * v,
  ];
  const curves: Cubic[] = [];
  for (let index = 0; index < count; index++) {
    const from = start + index * step;
    const to = from + step;
    const c1 = at(Math.cos(from) - pull * Math.sin(from), Math.sin(from) + pull * Math.cos(from));
    const c2 = at(Math.cos(to) + pull * Math.sin(to), Math.sin(to) - pull * Math.cos(to));
    const end = index === count - 1 ? ([x2, y2] as [number, number]) : at(Math.cos(to), Math.sin(to));
    curves.push([...c1, ...c2, ...end]);
  }
  return curves;
}

const takes: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

function pathsOf(d: string): { points: Point[]; closed: boolean }[] | null {
  const parts: { points: Point[]; closed: boolean }[] = [];
  let points: Point[] = [];
  let at = 0;
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let hx = 0;
  let hy = 0;
  let before = "";

  const space = () => {
    while (at < d.length && /[\s,]/.test(d[at] as string)) at++;
  };
  const read = (): number | null => {
    space();
    const found = /^[+-]?(?:\d*\.\d+|\d+\.?)(?:e[+-]?\d+)?/i.exec(d.slice(at));
    if (!found) return null;
    at += found[0].length;
    return Number(found[0]);
  };
  const flag = (): number | null => {
    space();
    const letter = d[at];
    if (letter !== "0" && letter !== "1") return null;
    at++;
    return Number(letter);
  };
  const end = (closed: boolean) => {
    if (closed && points.length > 2) {
      const first = points[0] as Point;
      const last = points[points.length - 1] as Point;
      if (Math.hypot(last.x - first.x, last.y - first.y) < 0.01) {
        first.ax = last.ax;
        first.ay = last.ay;
        points.pop();
      }
    }
    if (points.length > 1) parts.push({ points, closed });
    points = [];
  };
  const curve = (c1x: number, c1y: number, c2x: number, c2y: number, tx: number, ty: number) => {
    const from = points[points.length - 1];
    if (from) {
      from.bx = c1x - from.x;
      from.by = c1y - from.y;
    }
    points.push({ ...corner(tx, ty), ax: c2x - tx, ay: c2y - ty });
    x = tx;
    y = ty;
  };
  const line = (tx: number, ty: number) => {
    points.push(corner(tx, ty));
    x = tx;
    y = ty;
  };

  let command = "";
  while (true) {
    space();
    if (at >= d.length) break;
    const letter = d[at] as string;
    if (/[a-z]/i.test(letter)) {
      command = letter;
      at++;
    } else if (!command || command.toLowerCase() === "z") return null;
    else if (command === "M") command = "L";
    else if (command === "m") command = "l";

    const kind = command.toLowerCase();
    const count = takes[kind];
    if (count === undefined) return null;
    const args: number[] = [];
    for (let index = 0; index < count; index++) {
      const value = kind === "a" && (index === 3 || index === 4) ? flag() : read();
      if (value === null) return null;
      args.push(value);
    }
    const [a = 0, b = 0, c = 0, e = 0, f = 0, g = 0, h = 0] = args;
    const rel = command === kind;
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;

    if (kind === "m") {
      end(false);
      line(ox + a, oy + b);
      startX = x;
      startY = y;
    } else if (kind === "l") line(ox + a, oy + b);
    else if (kind === "h") line(ox + a, y);
    else if (kind === "v") line(x, oy + a);
    else if (kind === "c") {
      hx = ox + c;
      hy = oy + e;
      curve(ox + a, oy + b, hx, hy, ox + f, oy + g);
    } else if (kind === "s") {
      const c1x = "cs".includes(before) ? 2 * x - hx : x;
      const c1y = "cs".includes(before) ? 2 * y - hy : y;
      hx = ox + a;
      hy = oy + b;
      curve(c1x, c1y, hx, hy, ox + c, oy + e);
    } else if (kind === "q" || kind === "t") {
      const qx = kind === "q" ? ox + a : "qt".includes(before) ? 2 * x - hx : x;
      const qy = kind === "q" ? oy + b : "qt".includes(before) ? 2 * y - hy : y;
      const tx = kind === "q" ? ox + c : ox + a;
      const ty = kind === "q" ? oy + e : oy + b;
      hx = qx;
      hy = qy;
      curve(x + ((qx - x) * 2) / 3, y + ((qy - y) * 2) / 3, tx + ((qx - tx) * 2) / 3, ty + ((qy - ty) * 2) / 3, tx, ty);
    } else if (kind === "a") {
      for (const one of arc(x, y, a, b, c, e === 1, f === 1, ox + g, oy + h)) curve(...one);
    } else {
      end(true);
      x = startX;
      y = startY;
      points = [corner(x, y)];
    }
    before = kind;
    if (!points.length && kind !== "z") return null;
  }
  end(false);
  return parts.length ? parts : null;
}
