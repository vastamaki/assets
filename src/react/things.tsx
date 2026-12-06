import { ACCENT, BARK, INK, line, PAPER, Piece, type PieceProps, RED, Shadow } from "./parts";

export function Campfire(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <path d="M-10 2.5 10-2.5M-10-2.5 10 2.5" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M-10 2.5 10-2.5M-10-2.5 10 2.5" stroke={BARK} strokeWidth="3.5" strokeLinecap="round" />
      <g className="a-flicker">
        <path
          d="M0 0C-10-5-5-15 0-25 5-15 10-7.5 0 0Z"
          fill="var(--a-flame)"
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M0-2.5C-5-5-2.5-10 0-15 2.5-10 5-5 0-2.5Z" fill="var(--a-glow)" />
      </g>
    </Piece>
  );
}

export function Smoke({ r = 5, ...piece }: PieceProps & { r?: number }) {
  return (
    <Piece className="a-smoke" fill="var(--a-stone)" {...piece}>
      <circle r={r} />
      <circle r={r} />
      <circle r={r} />
    </Piece>
  );
}

export function Zzz(piece: PieceProps) {
  return (
    <Piece className="a-zzz a-hand" fill="var(--a-accent-text)" {...piece}>
      <text x="0" y="0" fontSize="15">
        z
      </text>
      <text x="10" y="-10" fontSize="20">
        z
      </text>
      <text x="22.5" y="-22.5" fontSize="25">
        z
      </text>
    </Piece>
  );
}

export function Ping({ r = 15, ...piece }: PieceProps & { r?: number }) {
  return (
    <Piece {...piece}>
      <circle r={r} fill="none" stroke={ACCENT} strokeWidth="2.5" className="a-pulse" />
    </Piece>
  );
}

export function Phone(piece: PieceProps) {
  return (
    <Piece {...line} strokeWidth="1.6" {...piece}>
      <ellipse cy="7.5" rx="25" ry="7.5" fill="var(--a-water)" stroke="var(--a-shore)" strokeWidth="1.5" />
      <g transform="rotate(12.5 0 7.5)">
        <rect x="-7.5" y="-22.5" width="15" height="30" rx="3.75" fill={INK} />
        <rect x="-5" y="-20" width="10" height="22.5" rx="1.25" fill="var(--a-screen)" stroke="none" />
        <path d="M-5-12.5 0-10-2.5-5 2.5-2.5M0-10 5-12.5M-2.5-5-5-2.5" fill="none" stroke={INK} strokeWidth="1.1" />
      </g>
      <ellipse cy="8.75" rx="12.5" ry="3.75" fill="var(--a-water-2)" stroke={PAPER} strokeWidth="1.5" />
      <path d="M-20 7.5q2.5-1.25 5 0M15 10q2.5-1.25 5 0" fill="none" stroke={PAPER} strokeWidth="1.5" />
      <g fill="var(--a-water-3)" stroke="none">
        <circle cx="-15" cy="-5" r="1.25" />
        <circle cx="-20" cy="0" r="1.25" />
        <circle cx="17.5" cy="-2.5" r="1.25" />
      </g>
    </Piece>
  );
}

export function Car(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={7.5} rx={35} />
      <path d="M-15-12.5l7.5-12.5h17.5l10 12.5Z" fill="var(--a-water)" />
      <path d="M0-25v12.5" strokeWidth="1.6" />
      <rect x="-30" y="-12.5" width="60" height="15" rx="6.25" fill="var(--a-pink)" />
      <circle cx="-15" cy="2.5" r="6.25" fill={INK} />
      <circle cx="15" cy="2.5" r="6.25" fill={INK} />
    </Piece>
  );
}

export function Charger(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={2.5} rx={15} ry={3.75} />
      <rect x="-10" y="-45" width="20" height="45" rx="5" fill={PAPER} />
      <rect x="-5" y="-40" width="10" height="10" rx="1.25" fill="var(--a-screen)" strokeWidth="1.6" />
      <path d="M2.5-25l-5 7.5h5l-2.5 7.5" fill="none" stroke={ACCENT} strokeWidth="2.2" />
    </Piece>
  );
}

export function SolderSpool(piece: PieceProps) {
  return (
    <Piece {...line} strokeWidth="1.5" {...piece}>
      <path d="M7.5-2.5q7.5-5 10 2.5" fill="none" strokeWidth="1.3" />
      <path d="M-5-5v5q5 2.5 10 0v-5Z" fill="var(--a-stone)" />
      <ellipse cy="-5" rx="5" ry="2.5" fill={PAPER} />
    </Piece>
  );
}

export function SolderingIron(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <path d="M-10 0h20l-2.5-5h-15Z" fill="var(--a-stone)" strokeWidth="1.6" />
      <path d="M0-5 7.5-12.5" stroke={INK} strokeWidth="4.5" />
      <path d="M0-5 7.5-12.5" stroke="var(--a-rock)" strokeWidth="1.8" />
      <path d="M8.75-13.75 20-27.5" stroke={INK} strokeWidth="9.5" />
      <path d="M8.75-13.75 20-27.5" stroke={RED} strokeWidth="6" />
    </Piece>
  );
}

export function Badge(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <path d="M0-50C-2.5-70-25-70-32.5-50S-42.5-7.5-45 15" fill="none" strokeWidth="6.5" />
      <path d="M0-50C-2.5-70-25-70-32.5-50S-42.5-7.5-45 15" fill="none" stroke={RED} strokeWidth="3.4" />
      <path d="M-12.5-52.5H12.5L20-45V-5Q20 0 15 0H-15Q-20 0-20-5V-45Z" fill="var(--a-board)" />
      <circle cy="-47.5" r="2.5" fill={PAPER} strokeWidth="1.3" />
      <rect x="-12.5" y="-40" width="25" height="15" rx="2" fill="var(--a-screen)" strokeWidth="1.5" />
      <path d="M-8.75-36.25l3.75 3.75-3.75 3.75M-2.5-28.75h7.5" fill="none" strokeWidth="1.6" />
      <path d="M-10-15v-5h-5M10-15v-5h5M0-15v-5" fill="none" stroke="var(--a-glow)" strokeWidth="1.1" opacity="0.75" />
      <circle cx="-10" cy="-12.5" r="2.5" fill="var(--a-glow)" strokeWidth="1" />
      <circle cy="-12.5" r="2.5" fill={ACCENT} strokeWidth="1" />
      <circle cx="10" cy="-12.5" r="2.5" fill="var(--a-pink)" strokeWidth="1" />
      <path
        d="M-12.5-5h25"
        fill="none"
        stroke="var(--a-glow)"
        strokeWidth="2.2"
        strokeDasharray="2.5 2.5"
        strokeLinecap="butt"
      />
    </Piece>
  );
}
