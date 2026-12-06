import type { Box } from "@vastamaki/assets";
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { clamp, type XY } from "./geometry";

export type Spot = { clientX: number; clientY: number };
type Rect = Pick<DOMRect, "x" | "y" | "width" | "height">;

export const inverseOf = (element: Element | null | undefined): DOMMatrix =>
  (element as SVGGraphicsElement | null)?.getScreenCTM()?.inverse() ?? new DOMMatrix();

export function toLocal(inverse: DOMMatrix, spot: Spot): XY {
  const at = new DOMPoint(spot.clientX, spot.clientY).matrixTransform(inverse);
  return [at.x, at.y];
}

export function mapPoint(matrix: DOMMatrix, x: number, y: number): XY {
  const at = new DOMPoint(x, y).matrixTransform(matrix);
  return [at.x, at.y];
}

export const cornersOf = ({ x, y, width, height }: Rect): [XY, XY, XY, XY] => [
  [x, y],
  [x + width, y],
  [x + width, y + height],
  [x, y + height],
];

export const sheetOf = (svg: SVGSVGElement | null) => svg?.querySelector<SVGGElement>("[data-sheet]") ?? null;

export const elementOf = (svg: SVGSVGElement | null, id: string) =>
  svg?.querySelector<SVGGElement>(`[data-id="${id}"]`) ?? null;

function sheetMatrix(svg: SVGSVGElement | null, element: SVGGraphicsElement | null): DOMMatrix | null {
  const sheet = sheetOf(svg)?.getScreenCTM();
  const own = element?.getScreenCTM();
  return sheet && own ? sheet.inverse().multiply(own) : null;
}

export function sheetBox(svg: SVGSVGElement | null, id: string): Box | null {
  const element = elementOf(svg, id);
  const matrix = sheetMatrix(svg, element);
  if (!element || !matrix) return null;
  const corners = cornersOf(element.getBBox()).map(([x, y]) => mapPoint(matrix, x, y));
  const xs = corners.map((one) => one[0]);
  const ys = corners.map((one) => one[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function inkBox(element: SVGGraphicsElement): Rect {
  const base = element.getBBox();
  const back = element.getScreenCTM()?.inverse();
  if (!back) return base;
  let [x0, y0, x1, y1] = [base.x, base.y, base.x + base.width, base.y + base.height];
  if (!base.width && !base.height) [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const shape of element.querySelectorAll<SVGGeometryElement>(
    "path, line, rect, ellipse, circle, polyline, polygon",
  )) {
    const style = getComputedStyle(shape);
    if (style.stroke === "none" || /transparent|, 0\)$/.test(style.stroke) || style.display === "none") continue;
    const half = Number.parseFloat(style.strokeWidth) / 2;
    const own = shape.getScreenCTM();
    if (!own || !(half > 0)) continue;
    const box = shape.getBBox();
    const matrix = back.multiply(own);
    const padded = { x: box.x - half, y: box.y - half, width: box.width + 2 * half, height: box.height + 2 * half };
    for (const [x, y] of cornersOf(padded)) {
      const at = mapPoint(matrix, x, y);
      x0 = Math.min(x0, at[0]);
      y0 = Math.min(y0, at[1]);
      x1 = Math.max(x1, at[0]);
      y1 = Math.max(y1, at[1]);
    }
  }
  if (x0 > x1) return base;
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

export interface Frame {
  matrix: DOMMatrix;
  box: Rect;
}

export function useFrame(svg: RefObject<SVGSVGElement | null>, id: string): Frame | null {
  const [frame, setFrame] = useState<Frame | null>(null);
  const was = useRef("");
  useLayoutEffect(() => {
    const element = elementOf(svg.current, id);
    const matrix = sheetMatrix(svg.current, element);
    if (!element || !matrix) {
      if (was.current) {
        was.current = "";
        setFrame(null);
      }
      return;
    }
    const box = inkBox(element);
    const numbers = [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f, box.x, box.y, box.width, box.height];
    const now = [...numbers.map((value) => value.toFixed(2)), id].join(",");
    if (now === was.current) return;
    was.current = now;
    setFrame({ matrix, box });
  });
  return frame;
}

type View = { zoom: number; x: number; y: number };

function bounded(view: View, w: number, h: number): View {
  const hw = w / view.zoom / 2;
  const hh = h / view.zoom / 2;
  return { ...view, x: clamp(view.x, hw, w - hw), y: clamp(view.y, hh, h - hh) };
}

function zoomed(was: View, zoom: number, about: XY, w: number, h: number): View {
  const next = clamp(zoom, 1, 8);
  const x = about[0] + ((was.x - about[0]) * was.zoom) / next;
  const y = about[1] + ((was.y - about[1]) * was.zoom) / next;
  return bounded({ zoom: next, x, y }, w, h);
}

export function useView(svg: RefObject<SVGSVGElement | null>, w: number, h: number) {
  const [view, setView] = useState<View>({ zoom: 1, x: w / 2, y: h / 2 });
  const [unit, setUnit] = useState(1);

  useEffect(() => {
    const drawn = svg.current;
    if (!drawn) return;
    const sheetAt = (event: { clientX: number; clientY: number }) => {
      const inverse = sheetOf(drawn)?.getScreenCTM()?.inverse();
      return inverse ? { inverse, at: toLocal(inverse, event) } : null;
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const sheet = sheetAt(event);
      if (!sheet) return;
      if (event.ctrlKey || event.metaKey)
        setView((was) => zoomed(was, was.zoom * Math.exp(-event.deltaY * 0.01), sheet.at, w, h));
      else
        setView((was) =>
          bounded(
            { ...was, x: was.x + event.deltaX * sheet.inverse.a, y: was.y + event.deltaY * sheet.inverse.d },
            w,
            h,
          ),
        );
    };
    let began = 1;
    const pinch = (event: Event) => {
      event.preventDefault();
      const gesture = event as Event & { scale: number; clientX: number; clientY: number };
      const sheet = sheetAt(gesture);
      if (event.type === "gesturestart" || !sheet) {
        began = gesture.scale || 1;
        return;
      }
      const by = gesture.scale / began;
      began = gesture.scale;
      setView((was) => zoomed(was, was.zoom * by, sheet.at, w, h));
    };
    drawn.addEventListener("wheel", wheel, { passive: false });
    drawn.addEventListener("gesturestart", pinch);
    drawn.addEventListener("gesturechange", pinch);
    return () => {
      drawn.removeEventListener("wheel", wheel);
      drawn.removeEventListener("gesturestart", pinch);
      drawn.removeEventListener("gesturechange", pinch);
    };
  }, [svg, w, h]);

  useEffect(() => {
    const drawn = svg.current;
    if (!drawn) return;
    const measure = () => setUnit(w / view.zoom / (drawn.clientWidth || w));
    measure();
    const watching = new ResizeObserver(measure);
    watching.observe(drawn);
    return () => watching.disconnect();
  }, [svg, w, view.zoom]);

  const seenW = w / view.zoom;
  const seenH = h / view.zoom;
  return {
    zoom: view.zoom,
    unit,
    viewBox: `${view.x - seenW / 2} ${view.y - seenH / 2} ${seenW} ${seenH}`,
    zoomTo: (zoom: number) => setView((was) => zoomed(was, zoom, [was.x, was.y], w, h)),
  };
}
