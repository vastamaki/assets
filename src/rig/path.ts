/*
 * SVG path data, read and flattened into polylines dense enough to bend.
 *
 * Every command of the path grammar is understood (M L H V C S Q T A Z, in
 * absolute and relative form). Curves are sampled evenly in their parameter
 * and straight lines are cut into short steps as well: a straight edge has to
 * become a curve once its piece is bent, so it needs points along it.
 */

/** A run of points, x y x y …, and whether it closes back to its start. */
export interface Polyline {
  points: number[];
  closed: boolean;
}

/** An affine transform, as SVG writes it: [a b c d e f] maps x y to a x + c y + e, b x + d y + f. */
export type Matrix = readonly [number, number, number, number, number, number];

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export const apply = (m: Matrix, x: number, y: number): [number, number] => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];

/** How much a transform scales lengths, on average: what a stroke width is multiplied by. */
export const scaleOf = (m: Matrix) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

/** Reads an SVG transform attribute: translate, rotate (with or without a centre), scale, matrix, skewX, skewY. */
export function parseTransform(source: string | undefined): Matrix {
  let m = IDENTITY;
  if (!source) return m;
  for (const [, name, args] of source.matchAll(/([a-zA-Z]+)\s*\(([^)]*)\)/g)) {
    const v = numbers(args ?? "");
    const [a = 0, b, c] = v;
    let n: Matrix = IDENTITY;
    switch (name) {
      case "translate":
        n = [1, 0, 0, 1, a, b ?? 0];
        break;
      case "scale":
        n = [a, 0, 0, b ?? a, 0, 0];
        break;
      case "rotate": {
        const r = (a * Math.PI) / 180;
        const cos = Math.cos(r);
        const sin = Math.sin(r);
        n = [cos, sin, -sin, cos, 0, 0];
        if (b !== undefined && c !== undefined) n = multiply(multiply([1, 0, 0, 1, b, c], n), [1, 0, 0, 1, -b, -c]);
        break;
      }
      case "skewX":
        n = [1, 0, Math.tan((a * Math.PI) / 180), 1, 0, 0];
        break;
      case "skewY":
        n = [1, Math.tan((a * Math.PI) / 180), 0, 1, 0, 0];
        break;
      case "matrix":
        n = [a, b ?? 0, c ?? 0, v[3] ?? 1, v[4] ?? 0, v[5] ?? 0];
        break;
    }
    m = multiply(m, n);
  }
  return m;
}

export function numbers(source: string): number[] {
  return (source.match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) ?? []).map(Number);
}

const ARGS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

/** Splits path data into commands with their numbers; arc flags may be written without separators, as in "a1 1 0 011 1". */
function tokens(d: string): { command: string; args: number[] }[] {
  const out: { command: string; args: number[] }[] = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|([-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?)/g;
  let command = "";
  let args: number[] = [];
  const flush = () => {
    if (!command) return;
    const size = ARGS[command.toLowerCase()] ?? 0;
    if (size === 0) {
      out.push({ command, args: [] });
    } else {
      for (let index = 0; index + size <= args.length; index += size) {
        // a moveto followed by more pairs means linetos
        const name = index > 0 && command.toLowerCase() === "m" ? (command === "m" ? "l" : "L") : command;
        out.push({ command: name, args: args.slice(index, index + size) });
      }
    }
    args = [];
  };
  for (const match of d.matchAll(re)) {
    if (match[1]) {
      flush();
      command = match[1];
    } else if (match[2] !== undefined) {
      // arc flags are single digits that may run into the next number
      const size = ARGS[command.toLowerCase()];
      if (size === 7) {
        const at = args.length % 7;
        if ((at === 3 || at === 4) && /^[01]\d/.test(match[2].replace(/^[-+]/, ""))) {
          const text = match[2];
          args.push(Number(text[0]));
          const rest = text.slice(1);
          if (args.length % 7 === 4 && /^[01]/.test(rest)) {
            args.push(Number(rest[0]));
            if (rest.length > 1) args.push(Number(rest.slice(1)));
          } else if (rest) {
            args.push(Number(rest));
          }
          continue;
        }
      }
      args.push(Number(match[2]));
    }
  }
  flush();
  return out;
}

export interface FlattenOptions {
  /** The longest step along a line or a curve, in the path's units. */
  step?: number;
  /** The fewest steps a curve is cut into, however short. */
  minSteps?: number;
}

const DEFAULT_STEP = 0.75;
/** The finest step a path is cut into: anything finer only costs time. */
const FINEST = 0.05;
/** The most points one flattened line may have: past this a drawing is not a kit piece. */
export const MOST_POINTS = 20000;

const stepOf = (options: FlattenOptions) => {
  const step = options.step ?? DEFAULT_STEP;
  return Number.isFinite(step) ? Math.max(FINEST, step) : DEFAULT_STEP;
};

const tooMany = () => new Error(`a line of more than ${MOST_POINTS} points: a drawing too large for its step`);

/** Flattens path data into polylines, in the path's own units, with a transform applied. */
export function flattenPath(d: string, matrix: Matrix = IDENTITY, options: FlattenOptions = {}): Polyline[] {
  const step = stepOf(options);
  const minSteps = options.minSteps ?? 4;
  const lines: Polyline[] = [];
  let current: number[] = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  // the last control point, for the smooth curve commands
  let cx = 0;
  let cy = 0;
  let last = "";

  const end = (closed: boolean) => {
    if (current.length >= 4) lines.push({ points: current, closed });
    current = [];
  };
  const push = (px: number, py: number) => {
    if (current.length >= MOST_POINTS * 2) throw tooMany();
    const [tx, ty] = apply(matrix, px, py);
    current.push(tx, ty);
  };
  const lineTo = (nx: number, ny: number) => {
    const n = Math.max(1, Math.ceil(Math.hypot(nx - x, ny - y) / step));
    for (let index = 1; index <= n; index++) push(x + ((nx - x) * index) / n, y + ((ny - y) * index) / n);
    x = nx;
    y = ny;
  };
  const cubicTo = (x1: number, y1: number, x2: number, y2: number, nx: number, ny: number) => {
    const rough = Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(nx - x2, ny - y2);
    const n = Math.max(minSteps, Math.ceil(rough / step));
    for (let index = 1; index <= n; index++) {
      const t = index / n;
      const u = 1 - t;
      push(
        u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * nx,
        u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ny,
      );
    }
    x = nx;
    y = ny;
  };
  const quadTo = (x1: number, y1: number, nx: number, ny: number) => {
    const rough = Math.hypot(x1 - x, y1 - y) + Math.hypot(nx - x1, ny - y1);
    const n = Math.max(minSteps, Math.ceil(rough / step));
    for (let index = 1; index <= n; index++) {
      const t = index / n;
      const u = 1 - t;
      push(u * u * x + 2 * u * t * x1 + t * t * nx, u * u * y + 2 * u * t * y1 + t * t * ny);
    }
    x = nx;
    y = ny;
  };
  const arcTo = (rx: number, ry: number, angle: number, large: number, sweep: number, nx: number, ny: number) => {
    if (rx === 0 || ry === 0 || (nx === x && ny === y)) {
      lineTo(nx, ny);
      return;
    }
    // endpoint to centre form, from the SVG implementation notes
    const phi = (angle * Math.PI) / 180;
    const cos = Math.cos(phi);
    const sin = Math.sin(phi);
    const dx = (x - nx) / 2;
    const dy = (y - ny) / 2;
    const x1 = cos * dx + sin * dy;
    const y1 = -sin * dx + cos * dy;
    let ax = Math.abs(rx);
    let ay = Math.abs(ry);
    const grow = (x1 * x1) / (ax * ax) + (y1 * y1) / (ay * ay);
    if (grow > 1) {
      ax *= Math.sqrt(grow);
      ay *= Math.sqrt(grow);
    }
    const num = ax * ax * ay * ay - ax * ax * y1 * y1 - ay * ay * x1 * x1;
    const den = ax * ax * y1 * y1 + ay * ay * x1 * x1;
    const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
    const ccx = (k * ax * y1) / ay;
    const ccy = (-k * ay * x1) / ax;
    const mx = cos * ccx - sin * ccy + (x + nx) / 2;
    const my = sin * ccx + cos * ccy + (y + ny) / 2;
    const theta = Math.atan2((y1 - ccy) / ay, (x1 - ccx) / ax);
    let delta = Math.atan2((-y1 - ccy) / ay, (-x1 - ccx) / ax) - theta;
    if (sweep && delta < 0) delta += Math.PI * 2;
    if (!sweep && delta > 0) delta -= Math.PI * 2;
    const n = Math.max(minSteps, Math.ceil((Math.abs(delta) * Math.max(ax, ay)) / step));
    for (let index = 1; index <= n; index++) {
      const a = theta + (delta * index) / n;
      if (index === n) push(nx, ny);
      else
        push(
          mx + ax * Math.cos(a) * cos - ay * Math.sin(a) * sin,
          my + ax * Math.cos(a) * sin + ay * Math.sin(a) * cos,
        );
    }
    x = nx;
    y = ny;
  };

  for (const { command, args } of tokens(d)) {
    const rel = command === command.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    const a = args;
    switch (command.toLowerCase()) {
      case "m":
        end(false);
        x = ox + (a[0] ?? 0);
        y = oy + (a[1] ?? 0);
        startX = x;
        startY = y;
        push(x, y);
        break;
      case "l":
        lineTo(ox + (a[0] ?? 0), oy + (a[1] ?? 0));
        break;
      case "h":
        lineTo(ox + (a[0] ?? 0), y);
        break;
      case "v":
        lineTo(x, oy + (a[0] ?? 0));
        break;
      case "c": {
        const x2 = ox + (a[2] ?? 0);
        const y2 = oy + (a[3] ?? 0);
        cubicTo(ox + (a[0] ?? 0), oy + (a[1] ?? 0), x2, y2, ox + (a[4] ?? 0), oy + (a[5] ?? 0));
        cx = x2;
        cy = y2;
        break;
      }
      case "s": {
        const smooth = /[cs]/i.test(last);
        const x1 = smooth ? 2 * x - cx : x;
        const y1 = smooth ? 2 * y - cy : y;
        const x2 = ox + (a[0] ?? 0);
        const y2 = oy + (a[1] ?? 0);
        cubicTo(x1, y1, x2, y2, ox + (a[2] ?? 0), oy + (a[3] ?? 0));
        cx = x2;
        cy = y2;
        break;
      }
      case "q": {
        const x1 = ox + (a[0] ?? 0);
        const y1 = oy + (a[1] ?? 0);
        quadTo(x1, y1, ox + (a[2] ?? 0), oy + (a[3] ?? 0));
        cx = x1;
        cy = y1;
        break;
      }
      case "t": {
        const smooth = /[qt]/i.test(last);
        const x1 = smooth ? 2 * x - cx : x;
        const y1 = smooth ? 2 * y - cy : y;
        quadTo(x1, y1, ox + (a[0] ?? 0), oy + (a[1] ?? 0));
        cx = x1;
        cy = y1;
        break;
      }
      case "a":
        arcTo(a[0] ?? 0, a[1] ?? 0, a[2] ?? 0, a[3] ?? 0, a[4] ?? 0, ox + (a[5] ?? 0), oy + (a[6] ?? 0));
        break;
      case "z":
        if (x !== startX || y !== startY) lineTo(startX, startY);
        // the closing point repeats the first: drop it, the polyline is marked closed
        current.splice(-2, 2);
        end(true);
        x = startX;
        y = startY;
        // a path may go on from where it closed
        push(x, y);
        break;
    }
    last = command;
  }
  end(false);
  return lines;
}

/** An ellipse as a closed polyline. */
export function flattenEllipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  matrix: Matrix = IDENTITY,
  options: FlattenOptions = {},
): Polyline[] {
  if (!(rx > 0 && ry > 0)) return [];
  const step = stepOf(options);
  const around = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  const n = Math.max(16, Math.ceil((around * scaleOf(matrix)) / step));
  if (!(n <= MOST_POINTS)) throw tooMany();
  const points: number[] = [];
  for (let index = 0; index < n; index++) {
    const a = (index / n) * Math.PI * 2;
    points.push(...apply(matrix, cx + rx * Math.cos(a), cy + ry * Math.sin(a)));
  }
  return [{ points, closed: true }];
}
