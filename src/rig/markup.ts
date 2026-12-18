/*
 * Kit markup, read into shapes: what a bend works on.
 *
 * A piece is plain SVG (a React component rendered to markup). Here it is
 * read back into a flat list of shapes, each a set of polylines in the piece's
 * own units with the transforms of its groups applied, and the paint it
 * inherited from them. Text, images, gradients and clip paths are not kit
 * material and are left out.
 */

import {
  type FlattenOptions,
  flattenEllipse,
  flattenPath,
  IDENTITY,
  type Matrix,
  multiply,
  numbers,
  type Polyline,
  parseTransform,
  scaleOf,
} from "./path";

/** How a shape is painted. Colours stay as the kit writes them, palette tokens included. */
export interface Paint {
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
  fillOpacity: number;
  strokeOpacity: number;
  lineCap: "butt" | "round" | "square";
  lineJoin: "miter" | "round" | "bevel";
  fillRule: "nonzero" | "evenodd";
}

export interface Shape {
  lines: Polyline[];
  paint: Paint;
}

const PAINTED = [
  "fill",
  "stroke",
  "stroke-width",
  "fill-opacity",
  "stroke-opacity",
  "stroke-linecap",
  "stroke-linejoin",
  "fill-rule",
];

interface Context {
  matrix: Matrix;
  /** Inherited presentation attributes, as written. */
  style: Record<string, string>;
  opacity: number;
}

function attributes(source: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [, name, value] of source.matchAll(/([a-zA-Z_:][-\w:.]*)\s*=\s*"([^"]*)"/g)) {
    if (name) out[name] = decode(value ?? "");
  }
  // an inline style wins over attributes
  for (const rule of (out.style ?? "").split(";")) {
    const [name, value] = rule.split(":").map((part) => part.trim());
    if (name && value) out[name] = value;
  }
  return out;
}

const decode = (value: string) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

function paintOf(style: Record<string, string>, opacity: number, matrix: Matrix): Paint {
  const number = (value: string | undefined, fallback: number) => {
    const n = value === undefined ? Number.NaN : Number.parseFloat(value);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    fill: style.fill ?? "#000",
    stroke: style.stroke ?? "none",
    strokeWidth: number(style["stroke-width"], 1) * scaleOf(matrix),
    opacity,
    fillOpacity: number(style["fill-opacity"], 1),
    strokeOpacity: number(style["stroke-opacity"], 1),
    lineCap: (style["stroke-linecap"] as Paint["lineCap"]) ?? "butt",
    lineJoin: (style["stroke-linejoin"] as Paint["lineJoin"]) ?? "miter",
    fillRule: (style["fill-rule"] as Paint["fillRule"]) ?? "nonzero",
  };
}

function geometry(tag: string, a: Record<string, string>, matrix: Matrix, options: FlattenOptions): Polyline[] {
  const n = (name: string) => Number.parseFloat(a[name] ?? "0") || 0;
  switch (tag) {
    case "path":
      return a.d ? flattenPath(a.d, matrix, options) : [];
    case "circle":
      return flattenEllipse(n("cx"), n("cy"), n("r"), n("r"), matrix, options);
    case "ellipse":
      return flattenEllipse(n("cx"), n("cy"), n("rx"), n("ry"), matrix, options);
    case "rect": {
      const [x, y, w, h] = [n("x"), n("y"), n("width"), n("height")];
      if (w <= 0 || h <= 0) return [];
      const rx = Math.min(w / 2, a.rx !== undefined ? n("rx") : n("ry"));
      const ry = Math.min(h / 2, a.ry !== undefined ? n("ry") : rx);
      const d =
        rx > 0 && ry > 0
          ? `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`
          : `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      return flattenPath(d, matrix, options);
    }
    case "line":
      return flattenPath(`M${n("x1")} ${n("y1")}L${n("x2")} ${n("y2")}`, matrix, options);
    case "polygon":
    case "polyline": {
      const v = numbers(a.points ?? "");
      if (v.length < 4) return [];
      const d = `M${v.slice(0, 2).join(" ")}L${v.slice(2).join(" ")}${tag === "polygon" ? "Z" : ""}`;
      return flattenPath(d, matrix, options);
    }
    default:
      return [];
  }
}

const SHAPES = new Set(["path", "circle", "ellipse", "rect", "line", "polygon", "polyline"]);

/** Reads kit markup (one or more elements, with or without an <svg> around them) into shapes. */
export function readMarkup(markup: string, options: FlattenOptions = {}): Shape[] {
  const shapes: Shape[] = [];
  const stack: Context[] = [{ matrix: IDENTITY, style: {}, opacity: 1 }];
  // elements whose insides are not drawn
  let hidden = 0;
  for (const [, closing, tag = "", rest = "", selfClosing] of markup.matchAll(
    /<(\/)?([a-zA-Z][\w:-]*)([^>]*?)(\/)?>/g,
  )) {
    const name = tag.toLowerCase();
    if (closing) {
      if (hidden > 0) {
        if (/^(defs|clippath|mask|title|desc|style|text|lineargradient|radialgradient|pattern|symbol)$/.test(name))
          hidden--;
        continue;
      }
      if (name === "g" || name === "svg" || name === "a") stack.pop();
      continue;
    }
    if (/^(defs|clippath|mask|title|desc|style|text|lineargradient|radialgradient|pattern|symbol)$/.test(name)) {
      if (!selfClosing) hidden++;
      continue;
    }
    if (hidden > 0) continue;
    const parent = stack[stack.length - 1] ?? { matrix: IDENTITY, style: {}, opacity: 1 };
    const a = attributes(rest);
    const matrix = multiply(parent.matrix, parseTransform(a.transform));
    const style = { ...parent.style };
    for (const key of PAINTED) if (a[key] !== undefined) style[key] = a[key];
    const opacity = parent.opacity * (a.opacity !== undefined ? Number.parseFloat(a.opacity) : 1);
    if (name === "g" || name === "svg" || name === "a") {
      // an <svg> sets up its own units only through viewBox, which a piece never needs here
      if (!selfClosing) stack.push({ matrix: name === "svg" ? parent.matrix : matrix, style, opacity });
      continue;
    }
    if (!SHAPES.has(name)) continue;
    if (a.display === "none" || a.visibility === "hidden") continue;
    const lines = geometry(name, a, matrix, options);
    if (lines.length === 0) continue;
    // a line has nothing inside to fill
    if (name === "line") style.fill = "none";
    shapes.push({ lines, paint: paintOf(style, opacity, matrix) });
  }
  return shapes;
}
