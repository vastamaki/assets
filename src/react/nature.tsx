import { BARK, INK, line, onGrid, PAPER, Piece, type PieceProps, RED, Shadow, WOOD } from "./parts";

export function TreeBlossomA(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <ellipse cx="5" cy="0" rx="10" ry="2.5" fill={INK} opacity="0.11" />
      <path d="M0 0V-15" stroke={BARK} strokeWidth="3" strokeLinecap="round" />
      <path
        d="M-10-15C-15-15-15-22.5-10-25-12.5-32.5-5-37.5 0-32.5 5-37.5 12.5-35 12.5-27.5 17.5-25 15-15 10-15 5-12.5-5-12.5-10-15Z"
        fill="var(--a-blossom)"
        stroke="var(--a-blossom-line)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M12.5-27.5C17.5-25 15-15 10-15 5-12.5 0-12.5-5-13.5 2.5-15 10-20 12.5-27.5Z"
        fill="var(--a-blossom-line)"
        opacity="0.35"
      />
    </Piece>
  );
}

export function TreeBlossomB(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <ellipse cx="5" cy="0" rx="10" ry="2.5" fill={INK} opacity="0.11" />
      <path d="M0 0V-15" stroke={BARK} strokeWidth="3" strokeLinecap="round" />
      <path
        d="M-7.5-15C-15-15-15-25-7.5-25-7.5-32.5 5-35 7.5-27.5 15-27.5 15-15 7.5-15 2.5-12.5-2.5-12.5-7.5-15Z"
        fill="var(--a-blossom)"
        stroke="var(--a-blossom-line)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M7.5-27.5C15-27.5 15-15 7.5-15 5-12.5 0-12.5-2.5-13 2.5-15 7.5-20 7.5-27.5Z"
        fill="var(--a-blossom-line)"
        opacity="0.35"
      />
    </Piece>
  );
}

export function TreePineA(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <ellipse cx="5" cy="0" rx="10" ry="2.5" fill={INK} opacity="0.11" />
      <path d="M0 0V-5" stroke={BARK} strokeWidth="2.8" strokeLinecap="round" />
      <path
        d="M0-40 5-30 2.5-30 7.5-20 5-20 12.5-5Q0 0-12.5-5L-5-20-7.5-20-2.5-30-5-30Z"
        fill="var(--a-pine)"
        stroke="var(--a-pine-line)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M0-40 5-30 2.5-30 7.5-20 5-20 12.5-5Q7.5-2.5 0-2.5 5-20 0-40Z" fill="var(--a-pine-shade)" />
    </Piece>
  );
}

export function TreePineB(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <ellipse cx="5" cy="0" rx="10" ry="2.5" fill={INK} opacity="0.11" />
      <path d="M0 0V-5" stroke={BARK} strokeWidth="2.8" strokeLinecap="round" />
      <path
        d="M0-30 5-20 2.5-20 10-5Q0 0-10-5L-2.5-20-5-20Z"
        fill="var(--a-pine)"
        stroke="var(--a-pine-line)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M0-30 5-20 2.5-20 10-5Q5-2.5 0-2.5 5-15 0-30Z" fill="var(--a-pine-shade)" />
    </Piece>
  );
}

export function TreeSpruceA(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <ellipse cx="5" cy="0" rx="7.5" ry="2.5" fill={INK} opacity="0.11" />
      <path d="M0 0V-5" stroke={BARK} strokeWidth="2.8" strokeLinecap="round" />
      <path
        d="M0-45C5-42.5 2.5-35 5-32.5 5-27.5 10-22.5 7.5-15 10-10 5-5 0-5-5-5-10-10-7.5-15-10-22.5-5-27.5-5-32.5-2.5-35-5-42.5 0-45Z"
        fill="var(--a-spruce)"
        stroke="var(--a-spruce-line)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M0-45C5-42.5 2.5-35 5-32.5 5-27.5 10-22.5 7.5-15 10-10 5-5 0-5 2.5-12.5 2.5-30 0-45Z"
        fill="var(--a-spruce-shade)"
      />
    </Piece>
  );
}

export function TreeSpruceB(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <ellipse cx="5" cy="0" rx="7.5" ry="2.5" fill={INK} opacity="0.11" />
      <path d="M0 0V-5" stroke={BARK} strokeWidth="2.8" strokeLinecap="round" />
      <path
        d="M0-40C5-35 5-30 7.5-25 5-20 10-15 7.5-10 7.5-5 5-2.5 0-2.5-5-2.5-7.5-5-7.5-10-10-15-5-20-7.5-25-5-30-5-35 0-40Z"
        fill="var(--a-spruce)"
        stroke="var(--a-spruce-line)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M0-40C5-35 5-30 7.5-25 5-20 10-15 7.5-10 7.5-5 5-2.5 0-2.5 2.5-10 2.5-25 0-40Z"
        fill="var(--a-spruce-shade)"
      />
    </Piece>
  );
}

export function SprigGrass(piece: PieceProps) {
  return (
    <Piece fill="none" stroke="var(--a-reed)" strokeWidth="1.5" strokeLinecap="round" {...piece}>
      <path d="M-5 0q0-5-2.5-10M0 0v-10M5 0q0-5 2.5-7.5" />
    </Piece>
  );
}

export function SprigFlower(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <path d="M0 0v-7.5M0-2.5q-5 0-5-5" fill="none" stroke="var(--a-reed)" strokeWidth="1.4" strokeLinecap="round" />
      <circle cy="-10" r="3.75" fill="var(--a-blossom)" stroke="var(--a-blossom-line)" strokeWidth="1" />
      <circle cy="-10" r="1.25" fill="var(--a-glow)" />
    </Piece>
  );
}

export function SprigMushroom(piece: PieceProps) {
  return (
    <Piece stroke={INK} strokeLinejoin="round" {...piece}>
      <rect x="-2.5" y="-5" width="5" height="5" rx="1" fill={PAPER} strokeWidth="1" />
      <path d="M-7.5-5q7.5-10 15 0Z" fill={RED} strokeWidth="1.2" />
      <circle cx="-2.5" cy="-7.5" r="1" fill={PAPER} stroke="none" />
      <circle cx="2.5" cy="-7.5" r="0.8" fill={PAPER} stroke="none" />
    </Piece>
  );
}

export function SprigRock(piece: PieceProps) {
  return (
    <Piece stroke={INK} strokeWidth="1.2" {...piece}>
      <ellipse cy="-3.75" rx="7.5" ry="3.75" fill="var(--a-stone)" />
    </Piece>
  );
}

export function Reed(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <path d="M0 0V-20M5 0V-12.5" fill="none" stroke="var(--a-reed)" strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cy="-22.5" rx="2.5" ry="5" fill={BARK} />
      <ellipse cx="5" cy="-15" rx="2.5" ry="5" fill={BARK} />
    </Piece>
  );
}

export function Stump(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <Shadow y={5} rx={20} />
      <g {...line} strokeWidth="1.6">
        <path d="M-12.5-7.5V5q12.5 5 25 0V-7.5Z" fill={WOOD} />
        <ellipse cy="-7.5" rx="12.5" ry="5" fill="var(--a-wood-cut)" />
        <ellipse cy="-7.5" rx="5" ry="2.5" fill="none" strokeWidth="1" />
        <path d="M5-10q0-7.5 5-10" fill="none" stroke="var(--a-pine-line)" />
        <path d="M10-20q5-5 10 0-5 5-10 0Z" fill="var(--a-pine)" stroke="var(--a-pine-line)" strokeWidth="1.2" />
      </g>
    </Piece>
  );
}

export function Log({ w = 30, ...piece }: PieceProps & { w?: number }) {
  return (
    <Piece {...line} strokeWidth="1.6" {...piece}>
      <rect y="-5" width={w} height="10" rx="5" fill={WOOD} />
      <ellipse cx={w - 2.5} rx="2.5" ry="5" fill="var(--a-wood-cut)" />
    </Piece>
  );
}

export function Woodpile(piece: PieceProps) {
  return (
    <Piece fill="var(--a-wood-cut)" {...line} strokeWidth="1.6" {...piece}>
      <circle cx="-5" r="5" />
      <circle cx="5" r="5" />
      <circle cy="-7.5" r="5" />
    </Piece>
  );
}

export function Mountain({ w = 130, h = 120, ...piece }: PieceProps & { w?: number; h?: number }) {
  const rock = `M${-w / 2} 0L0 ${-h}L${w / 2} 0Z`;
  return (
    <Piece {...line} {...piece}>
      <Shadow y={2.5} rx={onGrid(w * 0.54, 5)} />
      <path d={rock} fill="var(--a-rock)" />
      <path
        d={`M${-w * 0.17} ${-h * 0.66}L0 ${-h}L${w * 0.17} ${-h * 0.66}L${w * 0.08} ${-h * 0.74}L${w * 0.01} ${-h * 0.62}L${-w * 0.07} ${-h * 0.73}Z`}
        fill="var(--a-snow)"
        strokeWidth="1.6"
      />
      <path
        d={`M${w * 0.1} ${-h * 0.5}l${w * 0.07} ${h * 0.2}M${w * 0.19} ${-h * 0.38}l${w * 0.08} ${h * 0.2}M${w * 0.07} ${-h * 0.26}l${w * 0.05} ${h * 0.16}M${w * 0.27} ${-h * 0.2}l${w * 0.05} ${h * 0.12}`}
        fill="none"
        strokeWidth="1.3"
        opacity="0.5"
      />
      <path d={rock} fill="none" />
    </Piece>
  );
}

export function Cairn(piece: PieceProps) {
  return (
    <Piece fill="var(--a-stone)" {...line} strokeWidth="1.6" {...piece}>
      <ellipse rx="10" ry="5" />
      <ellipse cy="-7.5" rx="7.5" ry="3.75" />
      <ellipse cy="-13.75" rx="5" ry="2.5" />
    </Piece>
  );
}

export function Hill(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={60} rx={105} ry={7.5} />
      <path d="M30 45C45 5 60-15 80-15s30 20 40 60Z" fill="var(--a-hill-2)" />
      <path d="M-90 60C-70 10-35-10 0-10S70 10 90 60Q0 70-90 60Z" fill="var(--a-hill-4)" />
      <g fill="none" strokeWidth="1.4" opacity="0.5">
        <path d="M45 15l7.5 12.5M57.5 27.5l7.5 12.5M70 45l5 10M35 30l5 12.5M47.5 45l5 12.5" />
      </g>
      <g fill="none" stroke="var(--a-pine-line)" strokeWidth="1.6">
        <path d="M-55 40l2.5-7.5 2.5 7.5M-30 17.5l2.5-7.5 2.5 7.5M-40 55l2.5-7.5 2.5 7.5M-10 45l2.5-7.5 2.5 7.5M15 57.5l2.5-7.5 2.5 7.5" />
      </g>
    </Piece>
  );
}

export function Cave(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <Shadow y={22.5} rx={65} ry={7.5} />
      <path d="M-60 22.5C-57.5-20-30-45 0-45c35 0 57.5 30 60 67.5Z" fill="var(--a-stone)" {...line} />
      <path d="M35-22.5l7.5 15M45-5l5 12.5" fill="none" {...line} strokeWidth="1.3" opacity="0.5" />
      <path d="M-25 22.5C-25-7.5-7.5-20 2.5-20c15 0 25 15 25 42.5Z" fill={INK} {...line} />
      <g fill="var(--a-glow)" className="a-waves">
        <path d="M-10 2.5q5-5 10 0-5 2.5-10 0ZM5 2.5q5-5 10 0-5 2.5-10 0Z" />
      </g>
    </Piece>
  );
}

export function Birds(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <path
        d="M0 0q5-7.5 10 0 5-7.5 10 0M35-20q5-7.5 10 0 5-7.5 10 0M70 5q3.75-5 7.5 0 3.75-5 7.5 0"
        fill="none"
        stroke="var(--a-pen)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </Piece>
  );
}

export function Cloud(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <g className="a-rain" fill="none" stroke="var(--a-shore)" strokeWidth="2" strokeLinecap="round">
        <path d="M-15-17.5l-2.5 5" />
        <path d="M0-17.5l-2.5 5" />
        <path d="M15-17.5l-2.5 5" />
        <path d="M-7.5-7.5l-2.5 5" />
        <path d="M7.5-7.5l-2.5 5" />
      </g>
      <path
        d="M-30-25a13 13 0 0 1 2.5-25 20 20 0 0 1 37.5-10 17.5 17.5 0 0 1 25 20 10 10 0 0 1-5 15Z"
        fill={PAPER}
        {...line}
      />
      <path d="M-15-35q7.5-7.5 15 0" fill="none" {...line} strokeWidth="1.6" opacity="0.4" />
    </Piece>
  );
}
