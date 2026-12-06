import type { Ref } from "react";
import { INK, Piece, type PieceProps, RED } from "./parts";

export function Ladybug(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <path
        d="M-5-7.5l-5-5M0-7.5l1.25-7.5M5-5l5-5M-5 7.5l-5 5M0 7.5l1.25 7.5M5 5l5 5"
        fill="none"
        stroke={INK}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <ellipse rx="10" ry="7.5" fill={RED} stroke={INK} strokeWidth="2" />
      <circle cx="10" r="5" fill={INK} />
      <path d="M-10 0H7.5" stroke={INK} strokeWidth="1.5" />
      <circle cx="-2.5" cy="-3.75" r="1.875" fill={INK} />
      <circle cx="-5" cy="3.75" r="1.875" fill={INK} />
      <circle cx="2.5" cy="3.75" r="1.5" fill={INK} />
    </Piece>
  );
}

export function Firefly({ r = 2.5, ...piece }: PieceProps & { r?: number }) {
  return (
    <Piece {...piece}>
      <circle r={r} fill="#ffe58a" className="a-firefly" />
    </Piece>
  );
}

const outline = { stroke: "#2a2628", strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export function HikerBody({ ref }: { ref?: Ref<SVGGElement> }) {
  return (
    <g ref={ref}>
      <g className="a-hiker-body">
        <path d="M0-17.5-5-2.5" className="a-leg-back" {...outline} strokeWidth="4" />
        <path d="M0-17.5 5-2.5" className="a-leg-front" {...outline} strokeWidth="4" />
        <rect x="-12.5" y="-35" width="10" height="15" rx="2.5" fill="#b98a62" {...outline} />
        <rect x="-12.5" y="-40" width="7.5" height="5" rx="2" fill="#e8c9a0" {...outline} strokeWidth="1.5" />
        <rect x="-7.5" y="-37.5" width="15" height="22.5" rx="5" fill="#d8384d" {...outline} />
        <path d="M12.5-30 15 0" stroke="#8a6244" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M2.5-30 12.5-22.5" {...outline} strokeWidth="3.5" />
        <circle cx="0" cy="-45" r="7.5" fill="#f6d2b8" {...outline} />
        <path d="M-7.5-47.5a7.5 7.5 0 0 1 15 0Z" fill="#fffaf7" {...outline} />
        <circle cx="0" cy="-55" r="2.5" fill="#d8384d" {...outline} strokeWidth="1.5" />
        <circle cx="3.75" cy="-45" r="1.25" fill="#2a2628" />
      </g>
    </g>
  );
}

export function Hiker({ walking = false, ...piece }: PieceProps & { walking?: boolean }) {
  return (
    <Piece className="a-hiker" data-walking={walking ? "" : undefined} {...piece}>
      <ellipse rx="10" ry="5" fill="#2a2628" opacity="0.22" />
      <HikerBody />
    </Piece>
  );
}
