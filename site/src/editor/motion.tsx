import { Add01Icon, ArrowDown01Icon, Delete02Icon, PauseIcon, PlayIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  bendable,
  find,
  type MoveId,
  moveSeconds,
  moveStyle,
  moves,
  moving,
  type Node,
  roundOf,
  spanOf,
  stepAdded,
  stepAt,
  stepPosed,
  stepRemoved,
  stepsCleared,
  stepsSpanned,
} from "@vastamaki/assets";
import { useState } from "react";
import { changeAll } from "./actions";
import { BendMoves } from "./bend-panel";
import { useEditing } from "./context";
import { Among, Slider, seconds, stopName } from "./controls";

const previewStyles = [
  ...moves.flatMap(
    (move) => moveStyle(`pv-${move.id}`, { id: move.id, amount: move.id === "sway" ? 2.2 : 1, speed: 1 }) ?? [],
  ),
  ".pv:not(:hover):not([aria-pressed='true']) [class^='pv-'], .pv:not(:hover):not([aria-pressed='true']) [class^='pv-'] * { animation: none; }",
  "@media (prefers-reduced-motion: reduce) { .pv [class^='pv-'], .pv [class^='pv-'] * { animation: none; } }",
].join("\n");

function MovePreview({ id }: { id: string | null }) {
  if (id === "flow")
    return (
      <svg viewBox="0 0 44 40" className="a-scene block h-9 w-auto" aria-hidden="true">
        <g className="pv-flow">
          <path
            d="M5 26C13 14 19 30 25 20S35 12 40 18"
            fill="none"
            stroke="var(--a-shore)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      </svg>
    );
  if (id === "fall")
    return (
      <svg viewBox="0 0 44 40" className="a-scene block h-9 w-auto" aria-hidden="true">
        <g className="pv-fall">
          <path d="M25 12 19 26" fill="none" stroke="var(--a-shore)" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    );
  if (id === "rise")
    return (
      <svg viewBox="0 0 44 40" className="a-scene block h-9 w-auto" aria-hidden="true">
        <g className="pv-rise">
          <circle cx="20" cy="30" r="6" fill="var(--a-rock)" stroke="var(--a-ink)" strokeWidth="1.5" />
        </g>
      </svg>
    );
  return (
    <svg viewBox="0 0 44 40" className="a-scene block h-9 w-auto" aria-hidden="true">
      <ellipse cx="23.5" cy="34" rx="9" ry="2.4" fill="var(--a-ink)" opacity="0.13" />
      <g className={id ? `pv-${id}` : undefined}>
        <path d="M22 28v6" stroke="var(--a-bark)" strokeWidth="2.6" strokeLinecap="round" />
        <path
          d="M22 6 30 28Q22 31 14 28Z"
          fill="var(--a-pine)"
          stroke="var(--a-pine-line)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

function MoveTile({
  id,
  label,
  title,
  pressed,
  onClick,
}: {
  id: string | null;
  label: string;
  title?: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={pressed}
      onClick={onClick}
      className="pv flex w-[4.25rem] shrink-0 flex-col items-center rounded-xl border border-transparent bg-sheet px-0.5 pt-1.5 pb-1 text-xs transition-colors hover:border-line aria-pressed:border-ink"
    >
      <MovePreview id={id} />
      <span className={`max-w-full truncate ${pressed ? "font-medium" : "text-muted"}`}>{label}</span>
    </button>
  );
}

function ReadyMoves({ nodes, still }: { nodes: Node[]; still: boolean }) {
  const editing = useEditing();
  const { doc, selection } = editing;
  const motion = nodes[0]?.motion;
  const each = (to: (node: Node) => Node, moving = false) =>
    editing.set({ ...doc, nodes: changeAll(doc.nodes, selection, to) }, moving);
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap gap-1">
        {still && (
          <MoveTile
            id={null}
            label="Still"
            pressed={!motion}
            onClick={() => each(({ motion: _, ...rest }) => rest as Node)}
          />
        )}
        {moves.map((move) => (
          <MoveTile
            key={move.id}
            id={move.id}
            label={move.name}
            title={move.about}
            pressed={motion?.id === move.id}
            onClick={() => {
              each((was) => ({
                ...stepsCleared(was),
                motion: { amount: 1, speed: 1, ...was.motion, id: move.id as MoveId },
              }));
              editing.setPlaying(true);
            }}
          />
        ))}
      </div>
      {motion ? (
        <div className="mt-2.5 flex max-w-xl gap-6">
          {motion.id !== "spin" && (
            <Slider
              label={motion.id === "flow" ? "Dashes" : "How much"}
              min={0.2}
              max={3}
              value={motion.amount}
              className="min-w-0 flex-1"
              onChange={(amount) =>
                each((was) => (was.motion ? { ...was, motion: { ...was.motion, amount } } : was), true)
              }
            />
          )}
          <Slider
            label="How fast"
            min={0.25}
            max={3}
            value={motion.speed}
            className="min-w-0 flex-1"
            onChange={(speed) => each((was) => (was.motion ? { ...was, motion: { ...was.motion, speed } } : was), true)}
          />
        </div>
      ) : (
        !still && <p className="m-0 mt-2.5 text-sm text-muted">Pick one. Point at any of them to see what it does.</p>
      )}
    </div>
  );
}

function CustomPath({ node }: { node: Node }) {
  const editing = useEditing();
  const stops = node.keys;
  const at = editing.step;
  const span = spanOf(node);

  const add = () => {
    const from = at !== null ? stops[at] : undefined;
    const to = at !== null ? stops[at + 1] : undefined;
    if (from && to) {
      const [next, index] = stepAt(node, (from.t + to.t) / 2);
      if (index >= 0) {
        editing.edit(node.id, () => next);
        editing.openStep(node.id, index);
        return;
      }
    }
    const [next, index] = stepAdded(node);
    const last = next.keys[index - 1];
    editing.edit(node.id, () => (last ? stepPosed(next, index, { x: last.x + 20 }) : next));
    editing.openStep(node.id, index);
  };

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-7 gap-y-3 text-sm">
        <div className="flex items-center gap-1.5">
          <span className="mr-1 text-muted">Stops</span>
          {stops.map((_, index) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: stops have no identity other than their order
              key={index}
              type="button"
              aria-pressed={index === at}
              aria-label={stopName(index)}
              title={`${stopName(index)}: arrange the part as it is here`}
              onClick={() => editing.setStep(index === at ? null : index)}
              className="size-7 rounded-full border border-[var(--accent)] text-xs font-semibold text-[var(--accent)] tabular-nums transition-colors hover:bg-sheet aria-pressed:bg-[var(--accent)] aria-pressed:text-surface"
            >
              {index + 1}
            </button>
          ))}
          <button
            type="button"
            aria-label="Add a stop"
            title={at !== null && stops[at + 1] ? "Add a stop after this one" : "Add a stop at the end"}
            onClick={add}
            className="flex size-7 items-center justify-center rounded-full border border-dashed border-line text-muted transition-colors hover:border-ink hover:text-ink [&_svg]:size-3.5"
          >
            <HugeiconsIcon icon={Add01Icon} />
          </button>
          {at !== null && stops.length > 2 && (
            <button
              type="button"
              aria-label={`Remove ${stopName(at).toLowerCase()}`}
              title={`Remove ${stopName(at).toLowerCase()}`}
              onClick={() => {
                const next = stepRemoved(node, at);
                editing.edit(node.id, () => next);
                editing.setStep(null);
              }}
              className="flex size-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-sunk hover:text-ink [&_svg]:size-3.5"
            >
              <HugeiconsIcon icon={Delete02Icon} />
            </button>
          )}
        </div>
        <Slider
          label="Takes"
          min={0.3}
          max={8}
          value={Math.min(8, span)}
          shown={seconds(span)}
          className="w-64 max-w-full"
          onChange={(value) => editing.edit(node.id, (was) => stepsSpanned(was, value), true)}
        />
        <div className="flex items-center gap-2.5">
          <span className="text-muted">Then it</span>
          <Among
            quiet
            label="After the last stop"
            value={node.loop === "back" ? "back" : "over"}
            options={[
              { value: "back", label: "Goes back" },
              { value: "over", label: "Starts over" },
            ]}
            onChange={(loop) => editing.edit(node.id, (was) => ({ ...was, loop }))}
          />
        </div>
      </div>
      <p className="m-0 mt-3 text-sm leading-relaxed text-muted">
        {at === null
          ? "The numbers on the sheet are where the part stops. Click one, then move, turn, resize or fade the part there."
          : `Arranging ${stopName(at).toLowerCase()}: move, turn, resize or fade the part on the sheet. Only this stop changes.`}
      </p>
    </div>
  );
}

function Stagger({ nodes }: { nodes: Node[] }) {
  const editing = useEditing();
  const { doc, selection } = editing;
  const first = nodes[0] as Node;
  const allAnimated = nodes.every((each) => each.motion || each.keys.length > 1);
  const staggered = nodes.some((each) => each.delay);
  const stagger = (on: boolean) => {
    const cycle = first.motion ? moveSeconds(first.motion) : roundOf(first);
    let nth = 0;
    const nodes = changeAll(doc.nodes, selection, ({ delay: _, ...rest }) => {
      const delay = on ? Math.round(((nth++ * cycle) / selection.length) * 100) / 100 : 0;
      return (delay ? { ...rest, delay } : rest) as Node;
    });
    editing.set({ ...doc, nodes });
    if (on) editing.setPlaying(true);
  };
  return (
    <label
      title="Each starts a little after the one before, like puffs of smoke or a row of lights"
      className={`flex h-8 shrink-0 items-center gap-2.5 text-sm whitespace-nowrap ${allAnimated ? "cursor-pointer" : "opacity-50"}`}
    >
      <input
        type="checkbox"
        checked={staggered}
        disabled={!allAnimated}
        onChange={(event) => stagger(event.target.checked)}
        className="size-4 accent-[var(--accent)]"
      />
      One after another
    </label>
  );
}

type Mode = "still" | "ready" | "bend" | "custom";

export function Motion() {
  const editing = useEditing();
  const { doc, selection, playing } = editing;
  const [open, setOpen] = useState(() => localStorage.getItem("motion") !== "0");
  const [browsing, setBrowsing] = useState<string | null>(null);
  const nodes = selection.flatMap((id) => find(doc.nodes, id) ?? []);
  const node = nodes[0];
  const one = nodes.length === 1 ? node : undefined;
  const about = !node ? "" : nodes.length > 1 ? `${nodes.length} parts` : node.name;
  const mode: Mode = !one
    ? "ready"
    : one.keys.length > 1
      ? "custom"
      : moving(one.bend) || browsing === `bend:${one.id}`
        ? "bend"
        : one.motion || browsing === one.id
          ? "ready"
          : "still";

  const switchMode = (to: Mode) => {
    if (!one || to === mode) return;
    editing.setStep(null);
    setBrowsing(to === "ready" ? one.id : to === "bend" ? `bend:${one.id}` : null);
    // a bend and the other kinds of moving take turns: choosing one ends the other
    const unbent = (node: Node): Node => {
      if (!node.bend) return node;
      const { move: _, motions: __, amount: ___, speed: ____, from: _____, spine: ______, ...kept } = node.bend;
      const { bend: _______, ...rest } = node;
      return (Object.keys(kept).length ? { ...rest, bend: kept } : rest) as Node;
    };
    if (to === "bend") {
      editing.edit(one.id, ({ motion: _, ...rest }) => stepsCleared(rest as Node));
      return;
    }
    // one change, so it is one step to undo
    const plain = (node: Node): Node => {
      const { motion: _, ...rest } = mode === "bend" ? unbent(node) : node;
      return rest as Node;
    };
    if (to === "custom") {
      const [next, index] = stepAdded(plain(one));
      editing.edit(one.id, () => next);
      editing.openStep(one.id, index);
    } else editing.edit(one.id, (node) => stepsCleared(plain(node)));
  };

  return (
    <section
      className="-order-1 shrink-0 border-t border-line short:col-start-2 short:border-t-0 lg:order-none"
      aria-label="Motion"
    >
      <style>{previewStyles}</style>
      <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 sm:px-5 xl:flex-nowrap xl:py-0">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            localStorage.setItem("motion", open ? "0" : "1");
            setOpen(!open);
          }}
          className="-ml-2 flex h-8 min-w-0 items-center gap-2 rounded-full px-2 text-sm transition-colors hover:bg-sunk [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted"
        >
          <HugeiconsIcon icon={ArrowDown01Icon} className={`transition-transform ${open ? "" : "-rotate-90"}`} />
          <span className="font-display font-bold tracking-tight">Motion</span>
          <span className="truncate text-muted">{about}</span>
        </button>
        <span className="flex-1" />
        {open && one && (
          <Among
            quiet
            label="How it moves"
            value={mode}
            options={[
              { value: "still", label: "Still" },
              { value: "ready", label: "Ready-made" },
              { value: "bend", label: "Bend" },
              { value: "custom", label: "Custom" },
            ]}
            className="order-last w-full shrink-0 xl:order-none xl:w-auto"
            onChange={switchMode}
          />
        )}
        {open && nodes.length > 1 && <Stagger nodes={nodes} />}
        <button
          type="button"
          onClick={() => editing.setPlaying(!playing)}
          className="inline-flex h-8 w-[5.25rem] shrink-0 items-center justify-center gap-1.5 rounded-full border border-line text-sm font-medium transition-colors hover:border-ink [&_svg]:size-3.5"
        >
          {playing ? <HugeiconsIcon icon={PauseIcon} /> : <HugeiconsIcon icon={PlayIcon} />}
          {playing ? "Pause" : "Play"}
        </button>
      </div>
      {open && (
        <div className="max-h-[40vh] overflow-y-auto px-3 pb-4 sm:px-5 lg:h-[7.75rem] lg:max-h-none">
          {!node ? (
            <p className="m-0 flex h-full items-center justify-center text-center text-sm leading-relaxed text-muted">
              Choose a part on the sheet to make it move.
            </p>
          ) : !one ? (
            <ReadyMoves nodes={nodes} still />
          ) : mode === "custom" ? (
            <CustomPath node={one} />
          ) : mode === "bend" ? (
            <BendMoves node={one} />
          ) : mode === "ready" ? (
            <ReadyMoves nodes={nodes} still={false} />
          ) : bendable(doc, one) ? (
            // a still drawing offers its bends at once: choose it, click Swim
            <BendMoves node={one} />
          ) : (
            <p className="m-0 flex h-full items-center justify-center text-center text-sm leading-relaxed text-muted">
              It stays still. Choose Ready-made for a sway, a bob or a spin, Bend to make the whole drawing swim or
              sway, or Custom to show it where to go.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
