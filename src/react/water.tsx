import { Reed } from "./nature";
import { BARK, line, PAPER, Piece, type PieceProps, RED, WOOD } from "./parts";

export function Rowboat(piece: PieceProps) {
  return (
    <Piece {...line} strokeWidth="1.5" {...piece}>
      <path d="M-3.75-5V-8.75a3.75 3.75 0 0 1 7.5 0V-5Z" fill={RED} />
      <circle cy="-16.25" r="3.75" fill="var(--a-head)" stroke="none" />
      <path d="M-20-5H20Q17.5 5 10 5H-10Q-17.5 5-20-5Z" fill={WOOD} />
      <path d="M-17.5 0h35" fill="none" strokeWidth="1.2" opacity="0.45" />
      <path d="M2.5-8.75 16.25 5" fill="none" />
      <path d="M12.5 1.25 17.5 6.25" fill="none" strokeWidth="5" />
      <path d="M12.5 1.25 17.5 6.25" fill="none" stroke="var(--a-wood-cut)" strokeWidth="2.5" />
    </Piece>
  );
}

export function Lake(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <g transform="translate(-170 -150)">
        <path
          d="M50 150C50 110 110 85 170 90c60 0 120 25 120 65 0 35-55 60-120 60-65 0-120-25-120-65Z"
          fill="var(--a-water)"
          stroke="var(--a-sand)"
          strokeWidth="9"
        />
        <path
          d="M50 150C50 110 110 85 170 90c60 0 120 25 120 65 0 35-55 60-120 60-65 0-120-25-120-65Z"
          fill="none"
          stroke="var(--a-shore)"
          strokeWidth="1.8"
        />
        <ellipse cx="170" cy="152.5" rx="90" ry="40" fill="var(--a-water-2)" />
        <ellipse cx="175" cy="152.5" rx="60" ry="25" fill="var(--a-water-3)" />
        <path
          d="M85 130q7.5-5 15 0t15 0M215 175q7.5-5 15 0t15 0M120 190q7.5-5 15 0"
          fill="none"
          stroke={PAPER}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <g fill="var(--a-lily)" stroke="var(--a-spruce)" strokeWidth="1.2">
          <circle cx="100" cy="167.5" r="5" />
          <circle cx="110" cy="175" r="3.75" />
          <circle cx="250" cy="125" r="5" />
        </g>
        <g transform="translate(230 150)">
          <g className="a-bob">
            <Rowboat />
          </g>
        </g>
        <Reed x={65} y={185} />
        <Reed x={270} y={190} />
        <g className="a-dark">
          <path d="M130 152.5a15 15 0 1 0 10 22.5 12.5 12.5 0 0 1-10-22.5Z" fill="#f6f0d8" />
          <path
            d="M110 187.5h10M125 187.5h15M117.5 195h12.5M135 195h7.5M125 202.5h10"
            stroke="#f6f0d8"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.45"
          />
        </g>
      </g>
    </Piece>
  );
}

export function River({ d = "M-120 20C-60-30-20 40 40 0S110-20 130 10", ...piece }: PieceProps & { d?: string }) {
  return (
    <Piece fill="none" strokeLinecap="round" {...piece}>
      <path d={d} stroke="var(--a-sand)" strokeWidth="45" />
      <path d={d} stroke="var(--a-water)" strokeWidth="35" />
      <path d={d} stroke="var(--a-water-2)" strokeWidth="20" />
      <path d={d} stroke={PAPER} strokeWidth="2.2" strokeDasharray="12 32" className="a-flow" />
    </Piece>
  );
}

export function Rapids(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <g fill="var(--a-stone)" {...line} strokeWidth="1.5">
        <ellipse cx="-22.5" cy="35" rx="10" ry="5" />
        <ellipse cx="-2.5" cy="26.25" rx="5" ry="3.75" />
        <ellipse cx="-37.5" cy="50" rx="7.5" ry="5" />
        <ellipse cx="5" cy="43.75" rx="5" ry="3.75" />
      </g>
      <path
        d="M-25 32.5q2.5-2.5 5 0M-5 25q2.5-1.25 5 0M-40 47.5q2.5-1.25 5 0"
        fill="none"
        stroke={PAPER}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M-32.5 25q5-5 10 0M-12.5 40q5-5 10 0M-50 42.5q5-5 10 0M12.5 32.5q5-5 10 0M-30 57.5q5-5 10 0"
        fill="none"
        stroke={PAPER}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </Piece>
  );
}

export function Swamp(piece: PieceProps) {
  return (
    <Piece {...piece}>
      <path
        d="M-60 5C-60-7.5-45-15-30-15-25-27.5 0-32.5 25-30 45-30 60-22.5 60-10 60 0 50 5 50 10 50 22.5 25 30 0 27.5-10 32.5-35 32.5-45 25-55 22.5-60 15-60 5Z"
        fill="var(--a-swamp)"
        stroke="var(--a-swamp-line)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <ellipse cx="-5" cy="5" rx="35" ry="12.5" fill="var(--a-swamp-deep)" />
      <ellipse cx="27.5" cy="-17.5" rx="20" ry="6.25" fill="var(--a-swamp-deep)" />
      <g fill="none" stroke="var(--a-swamp-line)" strokeWidth="1.2">
        <circle cx="10" cy="2.5" r="2.5" />
        <circle cx="16.25" cy="7.5" r="1.25" />
        <circle cx="35" cy="-17.5" r="1.25" />
      </g>
      <g fill="var(--a-lily)" stroke="var(--a-spruce)" strokeWidth="1.2">
        <circle cx="-20" cy="2.5" r="5" />
        <circle cx="-10" cy="10" r="3.75" />
        <circle cx="20" cy="-17.5" r="3.75" />
      </g>
      <path
        d="M32.5 17.5 30 10M35 17.5V7.5M37.5 17.5 40 10M-10-12.5-12.5-20M-7.5-12.5V-22.5M-5-12.5-2.5-20"
        fill="none"
        stroke="var(--a-reed)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <Reed x={-45} y={17.5} />
      <Reed x={45} y={-5} />
    </Piece>
  );
}

export function Canoe(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <path d="M-27.5 0q27.5-15 55 0-27.5 10-55 0Z" fill={RED} />
      <path d="M-15-2.5q15-5 30 0" fill="none" strokeWidth="1.3" opacity="0.5" />
    </Piece>
  );
}

export function Paddle(piece: PieceProps) {
  return (
    <Piece {...line} {...piece}>
      <path d="M0 0h20" stroke={BARK} strokeWidth="3" />
      <ellipse cx="27.5" rx="7.5" ry="3.75" fill={WOOD} strokeWidth="1.6" />
    </Piece>
  );
}
