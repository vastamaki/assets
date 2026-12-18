import { INK, Piece, type PieceProps } from "./parts";

/*
 * A pond's plants. The fish are rigs, drawn in fish.tsx, so they swim.
 */

export function LilyPad(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <path
        d="M0 0 14.5-3.9A15 15 0 1 0 14.5 3.9Z"
        fill="var(--a-lily)"
        stroke="var(--a-spruce-line)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M0 0-10-8.75M0 0-13.75 2.5M0 0-5 11.25M0 0 2.5-12.5M0 0 8.75 10"
        fill="none"
        stroke="var(--a-spruce-line)"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.45"
      />
    </Piece>
  );
}

export function WaterLily(piece: PieceProps) {
  const petals = [0, 60, 120, 180, 240, 300];
  return (
    <Piece {...piece}>
      <g fill="var(--a-blossom)" stroke="var(--a-blossom-line)" strokeWidth="1.2">
        {petals.map((angle) => (
          <ellipse key={angle} cx="5" rx="5" ry="2.5" transform={`rotate(${angle})`} />
        ))}
      </g>
      <circle r="2.5" fill="var(--a-glow)" stroke="var(--a-blossom-line)" strokeWidth="1" />
    </Piece>
  );
}
