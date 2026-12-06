import { ACCENT, BARK, INK, line, onGrid, PAPER, Piece, type PieceProps, Post, RED, Shadow, WOOD } from "./parts";

export interface HouseProps extends PieceProps {
  w?: number;
  h?: number;
  roof?: string;
  wall?: string;
  chimney?: boolean;
}

export function House({ w = 60, h = 35, roof = RED, wall = PAPER, chimney = false, ...piece }: HouseProps) {
  const top = -h - onGrid(w * 0.45, 5);
  return (
    <Piece {...line} {...piece}>
      <Shadow y={2.5} rx={onGrid(w * 0.62)} />
      {chimney && <path d={`M${onGrid(w * 0.16)} ${-h}V${top + 2.5}h${onGrid(w * 0.2)}V${-h}`} fill={BARK} />}
      <path d={`M${-w / 2} 0V${-h}H${w / 2}V0Z`} fill={wall} />
      <path d={`M${-w / 2 - 5} ${-h}L0 ${top}L${w / 2 + 5} ${-h}Z`} fill={roof} />
      <path d={`M${onGrid(-w * 0.34)} 0V${onGrid(-h * 0.62)}h${onGrid(w * 0.22)}V0`} fill={BARK} strokeWidth="1.6" />
      <rect
        x={onGrid(w * 0.1)}
        y={onGrid(-h * 0.74)}
        width={onGrid(w * 0.26)}
        height={onGrid(h * 0.38)}
        fill="var(--a-window)"
        strokeWidth="1.6"
      />
    </Piece>
  );
}

export function Cabin({ w = 40, h = 20, ...house }: HouseProps) {
  return <House w={w} h={h} roof="var(--a-wood-dark)" wall={WOOD} chimney {...house} />;
}

export function Flag(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <path d="M0 0V-50" {...line} stroke="var(--a-head)" strokeWidth="2.5" />
      <path d="M0-50h20l-5 5 5 5h-20Z" fill={RED} {...line} strokeWidth="1.6" />
    </Piece>
  );
}

export function SummitFlag(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <path d="M0 0V-30" stroke="var(--a-head)" strokeWidth="2.5" />
      <path d="M0-30h25l-5 7.5 5 7.5H0Z" fill={RED} strokeWidth="1.6" />
      <path d="M12.5-27.5l-5 5h5l-5 5" fill="none" stroke="var(--a-glow)" strokeWidth="1.8" />
    </Piece>
  );
}

export function Signpost(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <Shadow rx={10} ry={2.5} />
      <Post h={45} />
      <g {...line}>
        <path d="M2.5-45h27.5l7.5 6.25-7.5 6.25H2.5Z" fill="var(--a-pink)" />
        <path d="M-2.5-27.5h-20l-7.5 6.25 7.5 6.25h20Z" fill={PAPER} />
      </g>
    </Piece>
  );
}

export function Signboard({ label = "hello", ...piece }: PieceProps & { label?: string }) {
  return (
    <Piece {...piece}>
      <Post h={20} w={3} />
      <path d="M-20-35h40v15h-40Z" fill="var(--a-wood-cut)" {...line} strokeWidth="1.6" />
      <text y="-23" fontSize="13" textAnchor="middle" fill={INK} className="a-hand">
        {label}
      </text>
    </Piece>
  );
}

export function WarningSign(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <path d="M0 0V-17.5" stroke="var(--a-head)" strokeWidth="3" />
      <path d="M-15-15 0-40 15-15Z" fill="var(--a-glow)" />
      <path d="M0-32.5v7.5M0-20v.5" strokeWidth="2.6" />
    </Piece>
  );
}

export function LeanTo(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <Shadow y={7.5} rx={45} />
      <path d="M10-30 40 5H10Z" fill="var(--a-wood-dark)" {...line} />
      <path d="M-40 5 10-30V5Z" fill={WOOD} {...line} />
      <path d="M0 3C-6-3-2-7 0-3 2-7 6-3 0 3Z" transform="translate(-5 -2.5) scale(1.6)" fill={RED} />
    </Piece>
  );
}

export function Stage({ label = "GG", ...piece }: PieceProps & { label?: string }) {
  return (
    <Piece {...piece}>
      <Shadow y={5} rx={65} ry={7.5} />
      <path d="M-42.5-12.5V-57.5H42.5V-12.5Z" fill={INK} {...line} />
      <path d="M-30-20V-50H30V-20Z" fill="var(--a-screen)" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <text y="-28" fontSize="19" textAnchor="middle" fill={INK} className="a-hand">
        {label}
      </text>
      <path d="M-50 0h100l-10-12.5h-80Z" fill={WOOD} {...line} />
      {[-62.5, 62.5].map((x) => (
        <g key={x} transform={`translate(${x} 0)`} {...line} strokeWidth="1.6">
          <rect x="-10" y="-37.5" width="20" height="37.5" rx="2.5" fill={INK} />
          <circle cy="-27.5" r="3.75" fill="var(--a-pink)" stroke="none" />
          <circle cy="-12.5" r="6.25" fill="var(--a-pink)" stroke="none" />
        </g>
      ))}
      <g className="a-waves" fill="none" stroke={ACCENT} strokeWidth="2.5" strokeLinecap="round">
        <path d="M77.5-30q10 10 0 20M-77.5-30q-10 10 0 20" />
        <path d="M87.5-37.5q15 17.5 0 35M-87.5-37.5q-15 17.5 0 35" />
      </g>
    </Piece>
  );
}

const SCREENS = ["var(--a-screen)", "var(--a-glow)", "var(--a-pink)"] as const;

export function DeskRow({ row = 0, ...piece }: PieceProps & { row?: number }) {
  return (
    <Piece {...piece}>
      <Shadow y={10} rx={55} ry={3.75} />
      <path d="M-52.5 0V7.5H52.5V0Z" fill={WOOD} {...line} strokeWidth="1.6" />
      {[-40, -20, 0, 20, 40].map((x, seat) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M0 0V-2.5" stroke={INK} strokeWidth="2" />
          <path
            d="M-7.5-2.5V-12.5H7.5V-2.5Z"
            fill={SCREENS[(seat + row) % 3]}
            stroke={INK}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cy="15" r="3.75" fill="var(--a-head)" opacity={(seat + row) % 2 ? 0.9 : 0.65} />
        </g>
      ))}
    </Piece>
  );
}

export function Workbench(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <Shadow y={15} rx={70} />
      <Post x={-50} y={15} h={15} />
      <Post x={50} y={15} h={15} />
      <path d="M-62.5-7.5V0H62.5V-7.5Z" fill={WOOD} {...line} />
    </Piece>
  );
}

export function StringLights(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <path d="M-30 0q30 10 60 0" fill="none" stroke={INK} strokeWidth="1.3" />
      {(
        [
          [-20, 2.5, "var(--a-glow)"],
          [-7.5, 5, RED],
          [7.5, 5, "var(--a-glow)"],
          [20, 2.5, "var(--a-pink)"],
        ] as const
      ).map(([x, y, color]) => (
        <circle key={x} cx={x} cy={y} r="2.5" fill={color} stroke={INK} strokeWidth="1" />
      ))}
    </Piece>
  );
}

export function Lantern(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <ellipse cx="2.5" cy="0" rx="7.5" ry="2.5" fill={INK} opacity="0.13" />
      <path d="M0 0V-30q0-5 7.5-5" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" />
      <path d="M0 0V-30q0-5 7.5-5" fill="none" stroke={BARK} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M7.5-35v2.5" stroke={INK} strokeWidth="1.4" />
      <path
        d="M3.75-32.5h7.5l1.25 10H2.5Z"
        fill="var(--a-lamp)"
        stroke={INK}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M2.5-32.5h10" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    </Piece>
  );
}
