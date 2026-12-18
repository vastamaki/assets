import { baseFor, css, styleTag, used } from "../animations";
import { byId } from "../generated/catalog";
import { declarations, palettes, resolve } from "../palette";
import { poseAt, spanOf } from "./keys";
import {
  type Doc,
  type Ease,
  grounds,
  type Key,
  type Node,
  type Paint,
  type Point,
  type Pose,
  type Shape,
  type Style,
  type TextNode,
} from "./model";
import { moveStyle } from "./moves";
import { round } from "./round";
import { SHADOW, shadowNodes } from "./shadows";
import { each } from "./tree";

type Attrs = Record<string, string | number | false | undefined>;

export function paint(value: Paint): string {
  return value === "none" || value.startsWith("#") ? value : `var(--a-${value})`;
}

export function transformOf(pose: Pose): string {
  return [
    (pose.x || pose.y) && `translate(${round(pose.x)} ${round(pose.y)})`,
    pose.rotate && `rotate(${round(pose.rotate)})`,
    pose.scale !== 1 && `scale(${round(pose.scale)})`,
  ]
    .filter(Boolean)
    .join(" ");
}

const hasHandles = (point: Point) => !!(point.ax || point.ay || point.bx || point.by);

export function pathD(points: readonly Point[], closed: boolean): string {
  const count = points.length;
  const first = points[0];
  if (!first) return "";
  const beside = (index: number, by: number) => (closed ? points[(index + by + count) % count] : points[index + by]);
  const isRounded = (index: number) => {
    const point = points[index];
    const before = beside(index, -1);
    const after = beside(index, 1);
    return (
      !!point?.r &&
      count > 2 &&
      !hasHandles(point) &&
      !!before &&
      !!after &&
      !(before.bx || before.by || after.ax || after.ay)
    );
  };
  const cut = (index: number) => {
    if (!isRounded(index)) return null;
    const point = points[index] as Point;
    const side = (by: number) => {
      const other = beside(index, by) as Point;
      const length = Math.hypot(other.x - point.x, other.y - point.y);
      return { other, length, most: length * (isRounded((index + by + count) % count) ? 0.5 : 1) };
    };
    const before = side(-1);
    const after = side(1);
    if (!before.length || !after.length) return null;
    const reach = Math.min(point.r ?? 0, before.most, after.most);
    const stop = ({ other, length }: typeof before) => ({
      x: point.x + ((other.x - point.x) / length) * reach,
      y: point.y + ((other.y - point.y) / length) * reach,
    });
    return { from: stop(before), to: stop(after) };
  };
  const pull = 0.55;
  const segment = (from: Point, index: number) => {
    const point = points[index] as Point;
    const corner = cut(index);
    if (corner) {
      const { from: a, to: b } = corner;
      return `L${round(a.x)} ${round(a.y)}C${round(a.x + (point.x - a.x) * pull)} ${round(a.y + (point.y - a.y) * pull)} ${round(b.x + (point.x - b.x) * pull)} ${round(b.y + (point.y - b.y) * pull)} ${round(b.x)} ${round(b.y)}`;
    }
    return from.bx || from.by || point.ax || point.ay
      ? `C${round(from.x + from.bx)} ${round(from.y + from.by)} ${round(point.x + point.ax)} ${round(point.y + point.ay)} ${round(point.x)} ${round(point.y)}`
      : `L${round(point.x)} ${round(point.y)}`;
  };
  const start = (closed && cut(0)?.to) || first;
  let d = `M${round(start.x)} ${round(start.y)}`;
  for (let index = 1; index < count; index++) d += segment(points[index - 1] as Point, index);
  if (closed && count > 1) d += `${segment(points[count - 1] as Point, 0)}Z`;
  return d;
}

function styleOf(node: Style): Attrs {
  const stroked = node.stroke !== "none" && !!node.width;
  return {
    fill: paint(node.fill),
    stroke: stroked ? paint(node.stroke) : undefined,
    "stroke-width": stroked ? round(node.width) : undefined,
    "stroke-linejoin": stroked ? "round" : undefined,
    "stroke-linecap": stroked ? "round" : undefined,
  };
}

export function shapeAttrs(node: Shape): { name: string; attrs: Attrs } {
  if (node.kind === "rect")
    return {
      name: "rect",
      attrs: {
        x: round(-node.w / 2),
        y: round(-node.h / 2),
        width: round(node.w),
        height: round(node.h),
        rx: node.r ? round(node.r) : undefined,
        ...styleOf(node),
      },
    };
  if (node.kind === "ellipse")
    return { name: "ellipse", attrs: { rx: round(node.rx), ry: round(node.ry), ...styleOf(node) } };
  return { name: "path", attrs: { d: pathD(node.points, node.closed), ...styleOf(node) } };
}

export function textAttrs(node: TextNode): Attrs {
  return {
    y: round(node.size * 0.3),
    "font-size": round(node.size),
    "text-anchor": "middle",
    fill: paint(node.fill),
    class: "a-hand",
  };
}

const jsxNames: Record<string, string> = {
  class: "className",
  "stroke-width": "strokeWidth",
  "stroke-linejoin": "strokeLinejoin",
  "stroke-linecap": "strokeLinecap",
  "font-size": "fontSize",
  "text-anchor": "textAnchor",
};

function tag(name: string, attrs: Attrs, inner: string | null, jsx: boolean): string {
  const written = Object.entries(attrs)
    .filter(([, value]) => value !== undefined && value !== false && value !== "")
    .map(([key, value]) => ` ${jsx ? (jsxNames[key] ?? key) : key}="${value}"`)
    .join("");
  return inner === null ? `<${name}${written}${jsx ? " /" : "/"}>` : `<${name}${written}>${inner}</${name}>`;
}

const camel = (name: string) => name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

const escaped = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/[{}]/g, (brace) => `&#${brace.charCodeAt(0)};`);

function nodeMarkup(node: Node, animate: boolean, jsx: boolean): string {
  if (node.hidden) return "";
  const pose = poseAt(node, 0);
  const placed: Attrs = {
    class: animate && node.keys.length > 1 ? `k-${node.id}` : undefined,
    transform: transformOf(pose),
    opacity: pose.opacity === 1 ? undefined : round(pose.opacity),
  };
  const own = node.attrs ?? {};
  const extra = jsx ? Object.fromEntries(Object.entries(own).map(([key, value]) => [camel(key), value])) : own;
  const { class: given, className, ...rest } = extra;
  const classes = (...before: Attrs[string][]) =>
    [...before, given ?? className].filter(Boolean).join(" ") || undefined;
  const moving = animate && !!node.motion;
  const container = node.kind === "group" || node.kind === "kit" || node.kind === "raw";

  let inner: string;
  if (node.kind === "group") {
    inner = node.children.map((child) => nodeMarkup(child, animate, jsx)).join("");
  } else if (node.kind === "kit") {
    inner = jsx ? `<${byId[node.asset].component} />` : byId[node.asset].body;
  } else if (node.kind === "raw") {
    inner = jsx ? `<g dangerouslySetInnerHTML={{ __html: ${JSON.stringify(node.markup)} }} />` : node.markup;
  } else if (node.kind === "text") {
    const { class: hand, ...attrs } = textAttrs(node);
    const text = escaped(node.text);
    if (!moving) return tag("text", { ...placed, ...attrs, ...rest, class: classes(placed.class, hand) }, text, jsx);
    inner = tag("text", { ...attrs, ...rest, class: classes(hand) }, text, jsx);
  } else {
    const { name, attrs } = shapeAttrs(node);
    if (!moving) return tag(name, { ...placed, ...attrs, ...rest, class: classes(placed.class) }, null, jsx);
    inner = tag(name, { ...attrs, ...rest, class: classes() }, null, jsx);
  }

  if (moving) {
    const motion = `m-${node.id}`;
    inner = tag("g", container ? { ...rest, class: classes(motion) } : { class: motion }, inner, jsx);
  }
  if (!moving && container && Object.keys(extra).length) inner = tag("g", extra, inner, jsx);
  return tag("g", placed, inner, jsx);
}

function bodyOf(doc: Doc, animate: boolean, jsx: boolean): string[] {
  const shadows = shadowNodes(doc).map(({ of: _, ...node }) => nodeMarkup(node, animate, jsx));
  return [
    shadows.length ? tag("g", { opacity: SHADOW }, shadows.join(""), jsx) : "",
    ...doc.nodes.map((node) => nodeMarkup(node, animate, jsx)),
  ].filter(Boolean);
}

/** A node drawn in its own units: no place, turn, size, fade, stops or move. What a bend works on. */
export function localMarkup(node: Node): string {
  if (node.kind === "raw" && !node.attrs) return node.markup;
  const { motion: _, ...plain } = node;
  return nodeMarkup(
    { ...plain, x: 0, y: 0, rotate: 0, scale: 1, opacity: 1, keys: [], hidden: false } as Node,
    false,
    false,
  );
}

export function docBody(doc: Doc, animate = true): string {
  return bodyOf(doc, animate, false).join("\n");
}

const motionOf = (node: Node) =>
  node.motion && !node.hidden ? moveStyle(`m-${node.id}`, node.motion, node.delay) : null;

export function docMoves(doc: Doc): string {
  const all: string[] = [];
  each(doc.nodes, (node) => {
    all.push(...(motionOf(node) ?? []));
  });
  return all.join("\n");
}

const timing: Record<Ease, string> = {
  linear: "linear",
  ease: "ease-in-out",
  in: "ease-in",
  out: "ease-out",
  hold: "steps(1, end)",
};

export function docMotion(doc: Doc): string {
  const rules: string[] = [];
  const frames: string[] = [];
  each([...shadowNodes(doc), ...doc.nodes], (node) => {
    const span = spanOf(node);
    if (node.hidden || !span) return;
    const first = node.keys[0] as Key;
    const stops: [percent: number, pose: Pose, ease: Ease][] = node.keys.map((key) => [
      (Math.max(0, key.t) / span) * 100,
      key,
      key.ease,
    ]);
    if (first.t > 0) stops.unshift([0, first, "linear"]);
    const steps = stops.map(
      ([percent, pose, ease]) =>
        `${round(percent)}% { transform: translate(${round(pose.x)}px, ${round(pose.y)}px) rotate(${round(pose.rotate)}deg) scale(${round(pose.scale)}); opacity: ${round(pose.opacity)}; animation-timing-function: ${timing[ease]}; }`,
    );
    const back = node.loop === "back" ? " alternate" : "";
    const late = node.delay ? ` animation-delay: ${round(-node.delay)}s;` : "";
    rules.push(`.k-${node.id} { animation: k-${node.id} ${round(span)}s linear infinite${back};${late} }`);
    frames.push(`@keyframes k-${node.id} {\n${steps.join("\n")}\n}`);
  });
  each(doc.nodes, (node) => {
    const motion = motionOf(node);
    if (!motion) return;
    rules.push(motion[0]);
    frames.push(motion[1]);
  });
  if (!rules.length) return "";
  return `@media (prefers-reduced-motion: no-preference) {\n${rules.join("\n")}\n}\n${frames.join("\n")}`;
}

export interface DocSvgOptions {
  animate?: boolean;
  live?: boolean;
  trim?: readonly [number, number, number, number];
  scale?: number;
}

export function docToSvg(doc: Doc, options: DocSvgOptions = {}): string {
  const { animate = true, live = false, trim, scale = 1 } = options;
  const palette = palettes[doc.dark ? "dark" : "light"];
  const body = docBody(doc, animate);
  const [x, y, w, h] = trim ?? [0, 0, doc.w, doc.h];
  const style = styleTag(
    live && `svg {\n${declarations(palette)}\n}`,
    baseFor(body),
    animate && css(used(body)),
    animate && docMotion(doc),
  );
  const ground = grounds[doc.ground];
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${round(x)} ${round(y)} ${round(w)} ${round(h)}" width="${round(w * scale)}" height="${round(h * scale)}">`,
    `<title>${doc.name.replace(/[<>&]/g, "")}</title>`,
    style,
    !trim && ground !== "none" && `<rect width="${doc.w}" height="${doc.h}" fill="${ground}"/>`,
    body,
    "</svg>",
  ]
    .filter(Boolean)
    .join("\n");
  return live ? svg : resolve(svg, palette);
}

export function componentName(name: string): string {
  const joined = (name.match(/[a-zA-Z0-9]+/g) ?? [])
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  return /^[A-Z]/.test(joined) ? joined : `Piece${joined}`;
}

export function docToTsx(doc: Doc, around: readonly [number, number] = [0, 0]): string {
  const name = componentName(doc.name);
  const kit = new Set<string>();
  each(doc.nodes, (node) => {
    if (node.kind === "kit" && !node.hidden) kit.add(byId[node.asset].component);
  });
  const moving = docMotion(doc);
  const body = bodyOf(doc, true, true)
    .map((line) => `        ${line}`)
    .join("\n");
  const shift = around[0] || around[1] ? ` transform="translate(${round(-around[0])} ${round(-around[1])})"` : "";
  return `import { ${[...kit].sort().join(", ")}${kit.size ? ", " : ""}Piece, type PieceProps } from "@vastamaki/assets/react";
${moving ? `\nconst motion = \`\n${moving}\n\`;\n` : ""}
export function ${name}(piece: PieceProps) {
  return (
    <Piece {...piece}>${moving ? "\n      <style>{motion}</style>" : ""}
      <g${shift}>
${body}
      </g>
    </Piece>
  );
}
`;
}
