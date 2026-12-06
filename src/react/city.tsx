import { BARK, INK, line, onGrid, PAPER, Piece, type PieceProps, RED, Shadow, WOOD } from "./parts";

const PLASTER = "var(--a-plaster)";
const BRICK = "var(--a-brick)";
const COPPER = "var(--a-copper)";
const TRAM = "var(--a-tram)";
const STEEL = "var(--a-steel)";
const METRO = "var(--a-metro)";
const ASPHALT = "var(--a-asphalt)";
const STONE = "var(--a-stone)";
const GLASS = "var(--a-water-2)";
const LIT = "var(--a-window)";

export interface TownhouseProps extends PieceProps {
  w?: number;
  floors?: number;
  wall?: string;
  roof?: string;
  shop?: boolean;
  turret?: boolean;
  lit?: number;
}

export function Townhouse({
  w = 50,
  floors = 3,
  wall = PLASTER,
  roof = BRICK,
  shop = false,
  turret = false,
  lit = 0,
  ...piece
}: TownhouseProps) {
  const street = 17.5;
  const h = street + floors * 15;
  const columns = Math.max(2, Math.round(w / 15));
  const gap = w / columns;
  const windows = Array.from({ length: floors * columns }, (_, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    return {
      x: -w / 2 + gap * (column + 0.5),
      y: -street - 15 * row - 11.25,
      on: (column * 3 + row * 5 + lit) % 4 < 2,
    };
  });
  return (
    <Piece {...line} {...piece}>
      <Shadow y={2.5} rx={onGrid(w * 0.62)} />
      {turret && (
        <g>
          <path d={`M${w / 2 - 12.5} ${-h - 7.5}l6.25-20 6.25 20Z`} fill={COPPER} />
          <path d={`M${w / 2 - 6.25} ${-h - 27.5}v-5`} strokeWidth="1.4" />
        </g>
      )}
      <path d={`M${-w / 2} 0V${-h}H${w / 2}V0Z`} fill={wall} />
      <path d={`M${-w / 2 - 2.5} ${-h}h${w + 5}l-5-10H${-w / 2 + 2.5}Z`} fill={roof} />
      <path d={`M${-w / 2} ${-street}H${w / 2}`} strokeWidth="1.4" />
      {windows.map(({ x, y, on }) => (
        <rect key={`${x} ${y}`} x={x - 2.5} y={y} width="5" height="7.5" fill={on ? LIT : GLASS} strokeWidth="1.4" />
      ))}
      {shop ? (
        <g strokeWidth="1.4">
          <rect x={-w / 2 + 5} y="-11.25" width={w - 10} height="11.25" fill={GLASS} />
          <path d={`M${-w / 2 + 2.5} -12.5h${w - 5}l2.5 5H${-w / 2}Z`} fill={RED} />
        </g>
      ) : (
        <g strokeWidth="1.4">
          <path d="M-3.75 0V-10a3.75 3.75 0 0 1 7.5 0V0" fill={BARK} />
          {w >= 40 &&
            [-1, 1].map((side) => (
              <rect
                key={side}
                x={side * (w / 2 - 10) - 3.75}
                y="-11.25"
                width="7.5"
                height="6.25"
                fill={side * (lit % 2 ? 1 : -1) > 0 ? LIT : GLASS}
              />
            ))}
        </g>
      )}
    </Piece>
  );
}

export function Tower({
  w = 40,
  floors = 7,
  lit = 0,
  ...piece
}: PieceProps & { w?: number; floors?: number; lit?: number }) {
  const lobby = 10;
  const h = lobby + floors * 10;
  const columns = Math.max(2, Math.round(w / 10));
  const gap = w / columns;
  const panes = Array.from({ length: floors * columns }, (_, index) => ({
    row: Math.floor(index / columns),
    column: index % columns,
  })).filter(({ row, column }) => (column * 5 + row * 3 + lit * 7) % 6 < 2);
  return (
    <Piece {...line} {...piece}>
      <Shadow y={2.5} rx={onGrid(w * 0.62)} />
      <path
        d={`M${w / 2 - 10} ${-h}v-7.5h-7.5v7.5M${w / 2 - 13.75} ${-h - 7.5}v-12.5`}
        fill={STEEL}
        strokeWidth="1.4"
      />
      <circle cx={w / 2 - 13.75} cy={-h - 20} r="1.6" fill={RED} stroke="none" />
      <path d={`M${-w / 2} 0V${-h}H${w / 2}V0Z`} fill={GLASS} />
      {panes.map(({ row, column }) => (
        <rect
          key={`${row} ${column}`}
          x={-w / 2 + gap * column}
          y={-lobby - 10 * (row + 1)}
          width={gap}
          height="10"
          fill={LIT}
          stroke="none"
        />
      ))}
      <path
        d={`M${-w / 2} ${-h}l${w * 0.45} 0L${-w / 2} ${-h + w * 0.9}Z`}
        fill="var(--a-snow)"
        opacity="0.2"
        stroke="none"
      />
      <path
        d={[
          ...Array.from({ length: floors }, (_, row) => `M${-w / 2} ${-lobby - 10 * row}H${w / 2}`),
          ...Array.from({ length: columns - 1 }, (_, column) => `M${-w / 2 + gap * (column + 1)} ${-lobby}V${-h}`),
        ].join("")}
        fill="none"
        strokeWidth="1"
      />
      <path d={`M${-w / 2} 0V${-lobby}H${w / 2}V0Z`} fill={STONE} />
      <path d="M-5 0V-7.5H5V0M0-7.5V0" fill={GLASS} strokeWidth="1.4" />
      <path d={`M${-w / 2} ${-h}H${w / 2}`} strokeWidth="3" />
    </Piece>
  );
}

export function Fountain(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={3.75} rx={27.5} />
      <path d="M-20-5v5a20 5 0 0 0 40 0v-5Z" fill={STONE} />
      <ellipse cy="-5" rx="20" ry="5" fill={GLASS} />
      <path d="M-2.5-5v-10h5v10Z" fill={STONE} strokeWidth="1.4" />
      <path d="M-8.75-17.5q8.75 6.25 17.5 0Z" fill={STONE} strokeWidth="1.4" />
      <g fill="none" stroke="var(--a-shore)" strokeWidth="1.8" strokeDasharray="3 2.5" className="a-flow">
        <path d="M0-17.5v-10" />
        <path d="M0-27.5q-10 0-11.25 21.25" />
        <path d="M0-27.5q10 0 11.25 21.25" />
      </g>
    </Piece>
  );
}

export function Crane(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={2.5} rx={25} ry={3.75} />
      <path d="M-15 0-7.5-42.5M15 0 7.5-42.5M-11.25-20h22.5" stroke={INK} strokeWidth="4.2" fill="none" />
      <path d="M-15 0-7.5-42.5M15 0 7.5-42.5M-11.25-20h22.5" stroke={STEEL} strokeWidth="1.8" fill="none" />
      <path d="M0-55V-77.5M0-77.5 42.5-60M0-77.5-20-60" fill="none" strokeWidth="1.4" />
      <path d="M-22.5-60H50v5H-22.5Z" fill="var(--a-glow)" />
      <path d="M-10-42.5V-55H10v12.5Z" fill={RED} />
      <rect x="-6.25" y="-51.25" width="7.5" height="5" fill={GLASS} strokeWidth="1.4" />
      <path d="M40-55v22.5" fill="none" strokeWidth="1.4" />
      <path d="M30-32.5h20v10H30Z" fill={TRAM} strokeWidth="1.4" />
      <path d="M35-32.5v10M40-32.5v10M45-32.5v10" fill="none" strokeWidth="1" />
    </Piece>
  );
}

export function Container({ color = RED, ...piece }: PieceProps & { color?: string }) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={1.25} rx={15} ry={2.5} />
      <path d="M-12.5 0V-10h25V0Z" fill={color} strokeWidth="1.4" />
      <path d="M-7.5-10V0M-2.5-10V0M2.5-10V0M7.5-10V0" fill="none" strokeWidth="1" />
    </Piece>
  );
}

export function Cathedral(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={2.5} rx={55} ry={6.25} />
      <path d="M-12.5-45V-70H12.5V-45Z" fill="var(--a-snow)" />
      <path d="M-7.5-50v-15M0-50v-15M7.5-50v-15" strokeWidth="1.4" />
      <path d="M-15-70C-15-95 15-95 15-70Z" fill={COPPER} />
      <path d="M0-88.75v-12.5M-3.75-97.5h7.5" strokeWidth="1.6" />
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path d="M20-40V-55H32.5V-40Z" fill="var(--a-snow)" />
          <path d="M18.75-55c0-10 15-10 15 0Z" fill={COPPER} />
          <path d="M26.25-62.5v-5" strokeWidth="1.4" />
        </g>
      ))}
      <path d="M-35-7.5V-40H35V-7.5Z" fill="var(--a-snow)" />
      <path d="M-25-40 0-52.5 25-40Z" fill="var(--a-snow)" />
      <path d="M-17.5-7.5V-40M-10-7.5V-40M-2.5-7.5V-40M5-7.5V-40M12.5-7.5V-40M20-7.5V-40" strokeWidth="1.4" />
      <path d="M-30-17.5v-10M30-17.5v-10" stroke={INK} strokeWidth="3.4" />
      <path d="M-30-17.5v-10M30-17.5v-10" stroke={LIT} strokeWidth="1.6" />
      <path d="M-50 0h100l-7.5-7.5h-85Z" fill={STONE} />
      <path d="M-46.25-3.75h92.5" strokeWidth="1.4" />
    </Piece>
  );
}

export function Station(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={2.5} rx={57.5} ry={6.25} />
      <path d="M-50 0V-32.5H20V0Z" fill={STONE} />
      <path d="M-52.5-32.5h75l-5-7.5h-65Z" fill={COPPER} />
      <path d="M-30 0V-12.5a15 15 0 0 1 30 0V0Z" fill={LIT} />
      <path d="M-15 0V-27.5M-22.5 0V-25.5M-7.5 0V-25.5M-29-13.75h28" strokeWidth="1.4" />
      <path d="M-43.75-7.5v-12.5M13.75-7.5v-12.5" stroke={INK} strokeWidth="6.4" />
      <path d="M-43.75-7.5v-12.5M13.75-7.5v-12.5" stroke={PAPER} strokeWidth="3.6" />
      <circle cx="-43.75" cy="-23.75" r="3.75" fill={LIT} strokeWidth="1.4" />
      <circle cx="13.75" cy="-23.75" r="3.75" fill={LIT} strokeWidth="1.4" />
      <path d="M25 0V-70H50V0Z" fill={STONE} />
      <path d="M22.5-70h30l-2.5-7.5h-25Z" fill={COPPER} />
      <path d="M28.75-77.5C28.75-92.5 46.25-92.5 46.25-77.5Z" fill={COPPER} />
      <path d="M37.5-88.75v-10" strokeWidth="1.6" />
      <circle cx="37.5" cy="-52.5" r="7.5" fill={PAPER} />
      <path d="M37.5-52.5v-5M37.5-52.5l3.75 2.5" strokeWidth="1.6" />
      <path d="M31.25-10v-22.5M37.5-10v-22.5M43.75-10v-22.5" strokeWidth="1.4" />
    </Piece>
  );
}

export function Tram(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={1.25} rx={40} ry={3.75} />
      <path d="M-5-27.5l5-7.5 5 7.5M-7.5-35h15" fill="none" strokeWidth="1.4" />
      <rect x="-37.5" y="-27.5" width="75" height="25" rx="5" fill={PLASTER} />
      <path d="M-37.5-13.75h75v6.25a5 5 0 0 1-5 5h-65a5 5 0 0 1-5-5Z" fill={TRAM} />
      {[-31.25, -18.75, 6.25, 18.75].map((x, index) => (
        <rect
          key={x}
          x={x}
          y="-23.75"
          width="10"
          height="7.5"
          rx="1.25"
          fill={index % 3 ? LIT : GLASS}
          strokeWidth="1.4"
        />
      ))}
      <path d="M-6.25-25V-2.5h10V-25Z" fill={GLASS} strokeWidth="1.4" />
      <path d="M-1.25-25v22.5" strokeWidth="1.4" />
      <circle cx="34.375" cy="-8.75" r="1.6" fill="var(--a-glow)" stroke="none" />
      <circle cx="-22.5" cy="-1.25" r="3" fill={INK} stroke="none" />
      <circle cx="22.5" cy="-1.25" r="3" fill={INK} stroke="none" />
    </Piece>
  );
}

function MetroMark({ x = 0, y = 0 }: { x?: number; y?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-6.25" y="-6.25" width="12.5" height="12.5" rx="1.25" fill={METRO} strokeWidth="1.4" />
      <path d="M-3.125 3.125V-3.125L0 1.25 3.125-3.125V3.125" fill="none" stroke="var(--a-snow)" strokeWidth="1.6" />
    </g>
  );
}

export function Metro(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={1.25} rx={45} ry={3.75} />
      <path d="M-42.5-2.5V-20a7.5 7.5 0 0 1 7.5-7.5H30C37.5-27.5 42.5-17.5 42.5-10v2.5a5 5 0 0 1-5 5Z" fill={METRO} />
      <path d="M-42.5-8.75h85" strokeWidth="1.4" />
      <path d="M-37.5-13.75v-8.75h67.5c3.75 0 6.25 5 7.5 8.75Z" fill={INK} stroke="none" />
      {[-35, -22.5, 2.5, 15].map((x, index) => (
        <rect key={x} x={x} y="-21.25" width="8.75" height="6.25" fill={index === 1 ? GLASS : LIT} stroke="none" />
      ))}
      <path d="M-11.25-23.75V-2.5h11.25V-23.75Z" fill={METRO} strokeWidth="1.4" />
      <path d="M-5.625-23.75v21.25" strokeWidth="1.4" />
      <rect x="-9.375" y="-21.25" width="2.5" height="7.5" fill={LIT} stroke="none" />
      <rect x="-4.375" y="-21.25" width="2.5" height="7.5" fill={LIT} stroke="none" />
      <path d="M28.75-21.25h2.5c2.5 0 4.25 3.5 5 6.25h-7.5Z" fill={GLASS} stroke="none" />
      <circle cx="39.375" cy="-6.25" r="1.6" fill="var(--a-glow)" stroke="none" />
      <circle cx="-27.5" cy="-1.25" r="3" fill={INK} stroke="none" />
      <circle cx="-17.5" cy="-1.25" r="3" fill={INK} stroke="none" />
      <circle cx="17.5" cy="-1.25" r="3" fill={INK} stroke="none" />
      <circle cx="27.5" cy="-1.25" r="3" fill={INK} stroke="none" />
    </Piece>
  );
}

export function MetroEntrance(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={2.5} rx={30} ry={3.75} />
      <path d="M-20 0V-17.5H20V0Z" fill={INK} />
      <path d="M-15-2.5h30M-12.5-6.25h25M-10-10h20M-7.5-13.75h15" stroke={STONE} strokeWidth="1.4" />
      <path d="M-20 0V-17.5M20 0V-17.5" stroke={INK} strokeWidth="4.2" />
      <path d="M-20 0V-17.5M20 0V-17.5" stroke={STEEL} strokeWidth="1.8" />
      <path d="M-25-17.5h50l-5-7.5h-40Z" fill={GLASS} />
      <path d="M-10-25l-2.5 7.5M0-25v7.5M10-25l2.5 7.5" strokeWidth="1.4" />
      <path d="M30 0V-27.5" stroke={INK} strokeWidth="4.2" />
      <path d="M30 0V-27.5" stroke={STEEL} strokeWidth="1.8" />
      <MetroMark x={30} y={-33.75} />
    </Piece>
  );
}

export function MetroSign(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <ellipse cx="2.5" cy="0" rx="6.25" ry="2" fill={INK} opacity="0.13" stroke="none" />
      <path d="M0 0V-30" stroke={INK} strokeWidth="4.2" />
      <path d="M0 0V-30" stroke={STEEL} strokeWidth="1.8" />
      <MetroMark y={-36.25} />
    </Piece>
  );
}

export function RailCar({
  front = false,
  body = PAPER,
  band = TRAM,
  ...piece
}: PieceProps & { front?: boolean; body?: string; band?: string }) {
  return (
    <Piece {...line} {...piece}>
      <path
        d={front ? "M-22.5-7.5H10C20-7.5 25-3.75 25 0S20 7.5 10 7.5H-22.5Z" : "M-22.5-7.5H22.5V7.5H-22.5Z"}
        fill={body}
      />
      <path d={front ? "M-22.5-2.5H12.5V2.5H-22.5Z" : "M-22.5-2.5H22.5V2.5H-22.5Z"} fill={band} stroke="none" />
      <path d="M-15-5h7.5M-15 5h7.5M2.5-5h7.5M2.5 5h7.5" stroke={STEEL} strokeWidth="1.4" />
      {front && (
        <>
          <path d="M13.75-5C18.75-4 21.25-2 21.25 0S18.75 4 13.75 5Z" fill={INK} stroke="none" />
          <g className="a-dark" fill="var(--a-glow)" stroke="none">
            <circle cx="24" cy="-3" r="1.6" />
            <circle cx="24" cy="3" r="1.6" />
          </g>
        </>
      )}
    </Piece>
  );
}

export function Handcar(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={1.25} rx={25} ry={3.75} />
      <path d="M12.5-10V-25" stroke={INK} strokeWidth="4.2" />
      <path d="M12.5-10V-25" stroke={STEEL} strokeWidth="1.8" />
      <g className="a-lever">
        <path d="M0-25h25" strokeWidth="3.4" />
        <path d="M0-27.5v5M25-27.5v5" strokeWidth="1.4" />
      </g>
      <path d="M-20-10h40v3.75h-40Z" fill={WOOD} strokeWidth="1.4" />
      <circle cx="-12.5" cy="-3.75" r="3.75" fill={INK} stroke="none" />
      <circle cx="12.5" cy="-3.75" r="3.75" fill={INK} stroke="none" />
    </Piece>
  );
}

export function StreetLamp(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <ellipse cx="2.5" cy="0" rx="7.5" ry="2.5" fill={INK} opacity="0.13" />
      <path d="M0 0V-40q0-5 10-5" fill="none" stroke={INK} strokeWidth="4.2" strokeLinecap="round" />
      <path d="M0 0V-40q0-5 10-5" fill="none" stroke={STEEL} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M5-45h10l-1.25 5h-7.5Z" fill="var(--a-lamp)" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M-2.5 0h5" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </Piece>
  );
}

export function WirePole(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <ellipse cx="2.5" cy="0" rx="6.25" ry="2" fill={INK} opacity="0.13" stroke="none" />
      <path d="M0 0V-30" stroke={INK} strokeWidth="4.2" />
      <path d="M0 0V-30" stroke={STEEL} strokeWidth="1.8" />
      <path d="M0-27.5h10v7.5M0-22.5l10-5" fill="none" strokeWidth="1.4" />
      <circle cx="10" cy="-20" r="1.6" fill={PAPER} strokeWidth="1.2" />
    </Piece>
  );
}

export function TrafficLight(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <ellipse cx="2.5" cy="0" rx="6.25" ry="2" fill={INK} opacity="0.13" stroke="none" />
      <path d="M0 0V-25" stroke={INK} strokeWidth="4.2" />
      <path d="M0 0V-25" stroke={STEEL} strokeWidth="1.8" />
      <rect x="-5" y="-47.5" width="10" height="23.75" rx="2.5" fill={INK} />
      <circle cy="-42.5" r="2.5" fill={RED} stroke="none" />
      <circle cy="-35.625" r="2.5" fill="var(--a-glow)" stroke="none" />
      <circle cy="-28.75" r="2.5" fill="var(--a-screen)" stroke="none" />
    </Piece>
  );
}

export function BigWheel(piece: PieceProps) {
  const radius = 32.5;
  const round = (value: number) => Math.round(value * 100) / 100;
  const cars = Array.from({ length: 8 }, (_, index) => {
    const angle = (index * Math.PI) / 4;
    return { x: round(Math.cos(angle) * radius), y: round(Math.sin(angle) * radius) };
  });
  return (
    <Piece {...line} {...piece}>
      <Shadow y={1.25} rx={30} />
      <path d="M-17.5 0 0-42.5 17.5 0" fill="none" strokeWidth="5.4" />
      <path d="M-17.5 0 0-42.5 17.5 0" fill="none" stroke={STEEL} strokeWidth="2.4" />
      <g transform="translate(0 -42.5)">
        <g className="a-turn">
          <circle r={radius} fill="none" strokeWidth="4.6" />
          <circle r={radius} fill="none" stroke={STEEL} strokeWidth="1.8" />
          <circle r={radius - 7.5} fill="none" stroke={STEEL} strokeWidth="1.4" />
          <path d={cars.map(({ x, y }) => `M0 0L${x} ${y}`).join("")} stroke={STEEL} strokeWidth="1.4" />
          {cars.map(({ x, y }, index) => (
            <circle
              key={`${x} ${y}`}
              cx={x}
              cy={y}
              r="4.375"
              fill={index % 2 ? "var(--a-water-3)" : PAPER}
              strokeWidth="1.4"
            />
          ))}
        </g>
        <circle r="4.375" fill={RED} />
      </g>
      <path d="M-25 0h50" strokeWidth="3" />
    </Piece>
  );
}

export function Ferry(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <path d="M2.5-22.5v-10h7.5v10Z" fill={RED} />
      <path d="M2.5-28.75h7.5" strokeWidth="1.4" />
      <path d="M-22.5-10v-12.5h40V-10Z" fill={PAPER} />
      {[-17.5, -8.75, 0, 8.75].map((x, index) => (
        <rect key={x} x={x} y="-18.75" width="5" height="5" fill={index % 2 ? GLASS : LIT} strokeWidth="1.4" />
      ))}
      <path d="M-40-10H40L32.5 2.5h-65Z" fill={PAPER} />
      <path d="M-37.5-5h75" stroke="var(--a-shore)" strokeWidth="2.2" />
      <path d="M-27.5-10v-5h-7.5" fill="none" strokeWidth="1.4" />
      <path
        d="M-47.5 5q5-3.75 10 0t10 0 10 0 10 0 10 0 10 0 10 0 10 0 10 0"
        fill="none"
        stroke="var(--a-shore)"
        strokeWidth="1.8"
      />
    </Piece>
  );
}

export function MarketStall(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={1.25} rx={22.5} ry={3.75} />
      <path d="M-17.5 0V-22.5M17.5 0V-22.5" strokeWidth="1.4" />
      <path d="M-15-12.5h30v5h-30Z" fill={WOOD} strokeWidth="1.4" />
      <circle cx="-7.5" cy="-15" r="2.5" fill={RED} stroke="none" />
      <circle cx="-1.25" cy="-15" r="2.5" fill="var(--a-glow)" stroke="none" />
      <circle cx="5" cy="-15" r="2.5" fill="var(--a-pine)" stroke="none" />
      <path d="M-22.5-22.5 0-37.5 22.5-22.5Z" fill="var(--a-flame)" />
      <path d="M-22.5-22.5v2.5q5.625 5 11.25 0 5.625 5 11.25 0 5.625 5 11.25 0 5.625 5 11.25 0v-2.5Z" fill={PAPER} />
    </Piece>
  );
}

export function Platform({ label = "Asema", ...piece }: PieceProps & { label?: string }) {
  return (
    <Piece {...line} {...piece}>
      <Shadow y={2.5} rx={45} ry={3.75} />
      <path d="M-22.5-5V-20M22.5-5V-20" stroke={INK} strokeWidth="4.2" />
      <path d="M-22.5-5V-20M22.5-5V-20" stroke={STEEL} strokeWidth="1.8" />
      <rect x="-30" y="-35" width="60" height="15" rx="2.5" fill={PAPER} />
      <text y="-23.5" fontSize="12" textAnchor="middle" fill={INK} stroke="none" className="a-hand">
        {label}
      </text>
      <path d="M-42.5 0V-5H42.5V0Z" fill={STONE} />
      <path d="M-40-5h80" stroke="var(--a-glow)" strokeWidth="1.6" />
    </Piece>
  );
}

export function Rails({ d = "M-120 15C-60-25-20 30 40 0S110-15 130 10", ...piece }: PieceProps & { d?: string }) {
  const sleepers = { stroke: "var(--a-wood-dark)", strokeDasharray: "2.5 6.5", strokeLinecap: "butt" } as const;
  return (
    <Piece fill="none" strokeLinecap="round" strokeLinejoin="round" {...piece}>
      <path d={d} stroke={STONE} strokeWidth="15" />
      <path d={d} strokeWidth="11.5" {...sleepers} />
      <path d={d} stroke={INK} strokeWidth="7.5" strokeLinecap="butt" />
      <path d={d} stroke={STONE} strokeWidth="4.5" strokeLinecap="butt" />
      <path d={d} strokeWidth="4.5" {...sleepers} />
    </Piece>
  );
}

export function Street({
  d = "M-120 15C-60-25-20 30 40 0S110-15 130 10",
  w = 25,
  tracks = false,
  ...piece
}: PieceProps & { d?: string; w?: number; tracks?: boolean }) {
  return (
    <Piece fill="none" strokeLinecap="round" strokeLinejoin="round" {...piece}>
      <path d={d} stroke={INK} strokeWidth={w + 3.5} />
      <path d={d} stroke={ASPHALT} strokeWidth={w} />
      {tracks ? (
        <>
          <path d={d} stroke={STEEL} strokeWidth="8.5" strokeLinecap="butt" />
          <path d={d} stroke={ASPHALT} strokeWidth="5.5" strokeLinecap="butt" />
        </>
      ) : (
        <path d={d} stroke={PAPER} strokeWidth="1.6" strokeDasharray="6.25 8.75" strokeLinecap="butt" />
      )}
    </Piece>
  );
}
