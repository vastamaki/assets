import type { ReactNode, SVGProps } from "react";

export const INK = "var(--a-ink)";
export const RED = "var(--a-red)";
export const PAPER = "var(--a-paper)";
export const WOOD = "var(--a-wood)";
export const BARK = "var(--a-bark)";
export const ACCENT = "var(--a-accent)";

export const line = { stroke: INK, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export const onGrid = (value: number, step = 2.5) => Math.round(value / step) * step;

export interface PieceProps extends Omit<SVGProps<SVGGElement>, "x" | "y" | "scale" | "rotate" | "transform"> {
  x?: number;
  y?: number;
  rotate?: number;
  scale?: number;
  flip?: boolean;
}

export function Piece({
  x = 0,
  y = 0,
  rotate = 0,
  scale = 1,
  flip = false,
  children,
  ...rest
}: PieceProps & { children: ReactNode }) {
  const transform = [
    (x || y) && `translate(${x} ${y})`,
    rotate && `rotate(${rotate})`,
    (scale !== 1 || flip) && `scale(${flip ? -scale : scale} ${scale})`,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <g transform={transform || undefined} {...rest}>
      {children}
    </g>
  );
}

export function Shadow({ x = 0, y = 0, rx, ry = 5 }: { x?: number; y?: number; rx: number; ry?: number }) {
  return <ellipse cx={x + onGrid(rx * 0.1)} cy={y} rx={rx} ry={ry} fill={INK} opacity="0.13" stroke="none" />;
}

export function Post({ x = 0, y = 0, h, w = 4 }: { x?: number; y?: number; h: number; w?: number }) {
  return (
    <g strokeLinecap="round">
      <path d={`M${x} ${y}V${y - h}`} stroke={INK} strokeWidth={w + 3.5} />
      <path d={`M${x} ${y}V${y - h}`} stroke={BARK} strokeWidth={w} />
    </g>
  );
}
