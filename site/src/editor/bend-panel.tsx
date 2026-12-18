import {
  type BendId,
  bendable,
  bendChanged,
  bendMove,
  bendMoves,
  bendWith,
  type Node,
  pose,
  type Rig,
} from "@vastamaki/assets";
import { PoseView } from "@vastamaki/assets/react";
import { useEffect, useMemo, useState } from "react";
import { useEditing } from "./context";
import { Slider } from "./controls";

/*
 * Bend: the moves a whole drawing can make by bending, as tiles that show
 * themselves, then how much, how fast and which end it is held at. Nothing
 * here asks for a number a person would have to look up.
 */

/** A small drawing for each move to show itself on: a fish, a reed, a flag, a snake, a fin and a tail. */
const SAMPLES: Record<
  BendId,
  { svg: string; spine?: [number, number, number, number]; pivot?: number; hinge?: [number, number] }
> = {
  swim: {
    svg: '<path d="M14 0C14-5 6-8-2-7-8-6-12-3-16 0-12 3-8 6-2 7 6 8 14 5 14 0Z" fill="var(--a-blossom)" stroke="var(--a-ink)" stroke-width="1.4"/><path d="M-15 0-21-5-20 0-21 5Z" fill="var(--a-blossom)" stroke="var(--a-ink)" stroke-width="1.2" stroke-linejoin="round"/><circle cx="8" cy="-2" r="1.1" fill="var(--a-ink)"/>',
    spine: [14, 0, -21, 0],
    pivot: 0.3,
  },
  sway: {
    svg: '<path d="M0 16C-1 6-1-6 0-17 1-6 2 6 2 16Z" fill="var(--a-reed)" stroke="var(--a-ink)" stroke-width="1.2"/><path d="M-2 16C-6 8-8 2-10-5-5 2-2 8 0 16Z" fill="var(--a-pine)" stroke="var(--a-ink)" stroke-width="1.1"/>',
    spine: [1, 16, 1, -17],
  },
  ripple: {
    svg: '<path d="M-16-14V18" stroke="var(--a-bark)" stroke-width="2" stroke-linecap="round"/><path d="M-15-13H16V3H-15Z" fill="var(--a-red)" stroke="var(--a-ink)" stroke-width="1.3" stroke-linejoin="round"/>',
    spine: [-15, -5, 16, -5],
  },
  wiggle: {
    svg: '<path d="M-20 0H18" stroke="var(--a-swamp)" stroke-width="6" stroke-linecap="round"/><path d="M-20 0H18" stroke="var(--a-ink)" stroke-width="1" stroke-dasharray="2 3" opacity="0.4"/><circle cx="16" cy="-1" r="0.9" fill="var(--a-ink)"/>',
    spine: [18, 0, -20, 0],
    pivot: 0.5,
  },
  flap: {
    svg: '<path d="M0 0C-4-6-12-12-20-12-18-6-10-1 0 2Z" fill="var(--a-water)" stroke="var(--a-ink)" stroke-width="1.3" stroke-linejoin="round"/>',
    hinge: [0, 0],
  },
  trail: {
    svg: '<path d="M10 0C4-2-6-8-14-12-16-6-12-2-8 0-12 2-16 6-14 12-6 8 4 2 10 0Z" fill="var(--a-blossom)" stroke="var(--a-ink)" stroke-width="1.3" stroke-linejoin="round"/>',
    spine: [10, 0, -15, 0],
  },
};

/** A clock that runs only while `running`, from 0. */
function useRunning(running: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!running || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setT((now - start) / 1000);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);
  return t;
}

function BendPreview({ id, running }: { id: BendId; running: boolean }) {
  const t = useRunning(running);
  const rig = useMemo((): Rig => {
    const sample = SAMPLES[id];
    const move = bendMove(id);
    const motions = (move?.motions(1.4) ?? []).filter((one) => one.kind !== "follow");
    if (id === "trail") motions.unshift({ kind: "flap", amplitude: 14, period: 1.1 });
    const [fx, fy, tx, ty] = sample.spine ?? [0, 0, 1, 0];
    return {
      id: `preview-${id}`,
      name: id,
      parts: [
        {
          id,
          svg: sample.svg,
          ...(sample.spine ? { spine: { from: [fx, fy], to: [tx, ty], pivot: sample.pivot ?? 0 } } : {}),
          motions,
        },
      ],
    };
  }, [id]);
  const posed = useMemo(() => pose(rig, running ? t : 0.35), [rig, t, running]);
  return (
    <svg viewBox="-24 -20 48 40" className="a-scene block h-9 w-auto" aria-hidden="true">
      <PoseView pose={posed} noShadow />
    </svg>
  );
}

function BendTile({
  id,
  label,
  title,
  pressed,
  disabled,
  onClick,
}: {
  id: BendId;
  label: string;
  title: string;
  pressed: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      title={title}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      className="flex w-[4.25rem] shrink-0 flex-col items-center rounded-xl border border-transparent bg-sheet px-0.5 pt-1.5 pb-1 text-xs transition-colors hover:border-line disabled:opacity-40 disabled:hover:border-transparent aria-pressed:border-ink"
    >
      <BendPreview id={id} running={hover || pressed} />
      <span className={`max-w-full truncate ${pressed ? "font-medium" : "text-muted"}`}>{label}</span>
    </button>
  );
}

/** The bend of one chosen drawing. */
export function BendMoves({ node }: { node: Node }) {
  const editing = useEditing();
  const { doc } = editing;
  const bend = node.bend;
  const parent = bend?.hang ? doc.nodes.find((one) => one.id === bend.hang?.on) : undefined;

  if (!bendable(doc, node))
    return (
      <p className="m-0 flex h-full items-center justify-center text-center text-sm leading-relaxed text-muted">
        {node.kind === "text"
          ? "Lettering does not bend. Choose a drawing."
          : "Only a whole drawing bends. Choose the group it is in."}
      </p>
    );

  const kit = !!bend?.motions?.length && !bend.move;
  // one loose part of a drawing made of many: tell how to bend the whole thing
  const loose =
    node.kind !== "group" &&
    node.kind !== "kit" &&
    !bend?.hang &&
    !doc.nodes.some((other) => other.bend?.hang?.on === node.id) &&
    doc.nodes.length > 3;
  const current = bend?.move ?? null;
  const set = (move: BendId) => {
    editing.set(bendWith(doc, node.id, move));
    editing.setPlaying(true);
  };
  const change = (patch: Parameters<typeof bendChanged>[2], moving = false) =>
    editing.set(bendChanged(doc, node.id, patch), moving);

  return (
    <div className="min-w-0">
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
        {bendMoves.map((move) => (
          <BendTile
            key={move.id}
            id={move.id}
            label={move.name}
            title={move.hangs && !parent ? `${move.about} Hang it on another drawing first.` : move.about}
            pressed={current === move.id}
            disabled={move.hangs && !parent}
            onClick={() => set(move.id)}
          />
        ))}
      </div>
      {kit && (
        <p className="m-0 mt-2 text-sm text-muted">
          It moves its own way, saved by an older version of the editor. Pick a move to replace it.
        </p>
      )}
      {bend && (kit || current) ? (
        <div className={`${kit ? "mt-1.5" : "mt-2.5"} flex max-w-2xl flex-wrap items-center gap-x-6 gap-y-2`}>
          <Slider
            label="How much"
            min={0.2}
            max={2.5}
            value={bend.amount ?? 1}
            className="min-w-40 flex-1"
            onChange={(amount) => change({ amount }, true)}
          />
          <Slider
            label="How fast"
            min={0.25}
            max={3}
            value={bend.speed ?? 1}
            className="min-w-40 flex-1"
            onChange={(speed) => change({ speed }, true)}
          />
        </div>
      ) : (
        <p className="m-0 mt-2.5 text-sm text-muted">
          {loose && "Only this part will bend. To bend a whole drawing, choose all its parts and press Group first. "}
          {parent
            ? `Hangs off ${parent.name}, and goes where it goes. Pick a move to make it bend too.`
            : "Pick one and the whole drawing bends as it plays. Trail is for a drawing hung on another."}
        </p>
      )}
    </div>
  );
}
