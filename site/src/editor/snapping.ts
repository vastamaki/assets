import { snap } from "./geometry";

export const HALF = 5;

type Keys = { altKey: boolean; ctrlKey: boolean; metaKey: boolean };

export const free = (event: Keys) => event.ctrlKey || event.metaKey || event.altKey;

export function stepped(by: number, grid: boolean, event: Keys): number {
  if (free(event)) return Math.round(by * 4) / 4;
  return grid ? snap(by, HALF) : Math.round(by);
}

export function settle(
  lo: number,
  hi: number,
  by: number,
  lines: number[],
  first: "lo" | "hi",
  reach: number,
  grid: boolean,
): [by: number, line?: number] {
  const middle = (lo + hi) / 2;
  let best: [off: number, line: number] | null = null;
  for (const edge of [lo, middle, hi])
    for (const line of lines) {
      const off = line - (edge + by);
      if (Math.abs(off) < reach && (!best || Math.abs(off) < Math.abs(best[0]))) best = [off, line];
    }
  if (best) return [by + best[0], best[1]];
  if (!grid) return [Math.round(by)];
  const sides = first === "lo" ? [lo, middle, hi] : [hi, middle, lo];
  const edge = sides.find((side) => Math.abs(side / HALF - Math.round(side / HALF)) < 0.02) ?? (sides[0] as number);
  return [by + snap(edge + by, HALF) - (edge + by)];
}
