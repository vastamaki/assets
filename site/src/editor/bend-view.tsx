import {
  bendable,
  bendMove,
  type Doc,
  type DocRig,
  find,
  hang,
  type Node,
  type Pose,
  pose,
  rigsOf,
  spineOf,
  transformOf,
  type Vec,
} from "@vastamaki/assets";
import { PoseView } from "@vastamaki/assets/react";
import { type RefObject, useEffect, useMemo, useState } from "react";
import { useEditing } from "./context";

/*
 * Bends on the sheet: the rigs moving while the drawing plays, the line a
 * chosen drawing bends along (with its two ends to drag), and the click that
 * hangs one drawing off another.
 */

/** The rigs in a drawing that pose. One that cannot (a bend from a file made by hand, say) is left still rather than breaking the sheet. */
export function workingRigs(doc: Doc): DocRig[] {
  return rigsOf(doc).filter((one) => {
    try {
      pose(one.rig, 0);
      return true;
    } catch {
      return false;
    }
  });
}

/** The rigs in the drawing, worked out again only when the drawing changes. */
export function useRigs(): DocRig[] {
  const { doc } = useEditing();
  return useMemo(() => workingRigs(doc), [doc]);
}

/** One rig, moving: placed where its root drawing is, with the root's own move around it. */
export function RigLayer({ rig, root, at, t }: { rig: DocRig; root: Node; at: Pose; t: number }) {
  const posed = useMemo(() => pose(rig.rig, t), [rig, t]);
  const shift = rig.offset[0] || rig.offset[1] ? `translate(${rig.offset[0]} ${rig.offset[1]})` : undefined;
  return (
    <g
      data-rig={rig.root}
      transform={transformOf(at) || undefined}
      opacity={at.opacity === 1 ? undefined : at.opacity}
      pointerEvents="none"
    >
      <g className={root.motion ? `m-${root.id}` : undefined}>
        <g transform={shift}>
          <PoseView pose={posed} />
        </g>
      </g>
    </g>
  );
}

type Matrix = [number, number, number, number, number, number];
const DEG = Math.PI / 180;
const matrixOf = (pose: Pose): Matrix => {
  const c = Math.cos(pose.rotate * DEG) * pose.scale;
  const s = Math.sin(pose.rotate * DEG) * pose.scale;
  return [c, s, -s, c, pose.x, pose.y];
};
const apply = (m: Matrix, [x, y]: Vec): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const inverse = (m: Matrix, [x, y]: Vec): [number, number] => {
  const det = m[0] * m[3] - m[1] * m[2];
  const dx = x - m[4];
  const dy = y - m[5];
  return [(m[3] * dx - m[2] * dy) / det, (m[0] * dy - m[1] * dx) / det];
};

function sheetPoint(svg: SVGSVGElement, x: number, y: number): [number, number] {
  const matrix = svg.getScreenCTM();
  if (!matrix) return [0, 0];
  const point = new DOMPoint(x, y).matrixTransform(matrix.inverse());
  return [point.x, point.y];
}

const tidy = (value: number) => Math.round(value * 10) / 10;

/**
 * The line the chosen drawing bends along, drawn over it at rest: a filled
 * dot at the end it is held at and a ring at the far end. Drag either to
 * change how it bends.
 */
export function BendHandles({ svg, node, unit }: { svg: RefObject<SVGSVGElement | null>; node: Node; unit: number }) {
  const editing = useEditing();
  const bend = node.bend;
  const move = bendMove(bend?.move);
  if (!bend || !(bend.spine || move?.bends || bend.motions?.some((m) => m.kind === "wave" || m.kind === "sway")))
    return null;
  const spine = spineOf(node, bend);
  const m = matrixOf(editing.seen(node));
  const from = apply(m, spine.from);
  const to = apply(m, spine.to);

  const grab = (end: "from" | "to") => (event: React.PointerEvent) => {
    event.stopPropagation();
    event.preventDefault();
    const element = svg.current;
    if (!element) return;
    editing.mark();
    const drag = (moved: PointerEvent) => {
      const [x, y] = inverse(m, sheetPoint(element, moved.clientX, moved.clientY));
      editing.edit(
        node.id,
        (was) => {
          if (!was.bend) return was;
          const now = spineOf(was, was.bend);
          return { ...was, bend: { ...was.bend, spine: { ...now, [end]: [tidy(x), tidy(y)] } } };
        },
        true,
      );
    };
    const stop = () => {
      window.removeEventListener("pointermove", drag);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", drag);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const r = 5 * unit;
  return (
    <g data-bend-handles="">
      <line
        x1={from[0]}
        y1={from[1]}
        x2={to[0]}
        y2={to[1]}
        stroke="var(--accent)"
        strokeWidth={1.5 * unit}
        strokeDasharray={`${5 * unit} ${4 * unit}`}
        strokeLinecap="round"
        pointerEvents="none"
      />
      {(
        [
          ["from", from, "Held here: drag to move where it bends from"],
          ["to", to, "Bends out to here: drag to change"],
        ] as const
      ).map(([end, at, label]) => (
        <g key={end} className="cursor-grab active:cursor-grabbing" onPointerDown={grab(end)}>
          <title>{label}</title>
          <circle cx={at[0]} cy={at[1]} r={r * 2.4} fill="transparent" />
          <circle
            data-end={end}
            cx={at[0]}
            cy={at[1]}
            r={r}
            fill={end === "from" ? "var(--accent)" : "var(--surface)"}
            stroke="var(--accent)"
            strokeWidth={1.75 * unit}
          />
        </g>
      ))}
    </g>
  );
}

/** Where each drawing hangs off another: a small dot at the join, to see the rig at a glance. */
export function Joins({ unit }: { unit: number }) {
  const editing = useEditing();
  const { doc, selection } = editing;
  const chosen = new Set(selection);
  return (
    <g pointerEvents="none">
      {doc.nodes.map((node) => {
        const hang = node.bend?.hang;
        if (!hang || node.hidden) return null;
        const [x, y] = apply(matrixOf(editing.seen(node)), hang.origin);
        const near = chosen.has(node.id) || chosen.has(hang.on);
        return (
          <circle
            key={node.id}
            data-join={node.id}
            cx={x}
            cy={y}
            r={(near ? 3.6 : 2.6) * unit}
            fill="var(--surface)"
            stroke="var(--accent)"
            strokeWidth={(near ? 1.6 : 1.2) * unit}
            opacity={near ? 1 : 0.55}
          />
        );
      })}
    </g>
  );
}

/**
 * While a drawing waits to be hung: every other drawing it can hang off is
 * outlined, and a click on one hangs it there. Esc or a click on nothing
 * stops waiting.
 */
export function HangPicker({ svg, unit }: { svg: RefObject<SVGSVGElement | null>; unit: number }) {
  const editing = useEditing();
  const { doc, hanging } = editing;
  const [over, setOver] = useState<string | null>(null);
  const child = hanging ? find(doc.nodes, hanging) : undefined;
  useEffect(() => {
    if (!hanging) return;
    const key = (event: KeyboardEvent) => event.key === "Escape" && editing.setHanging(null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [hanging, editing.setHanging]);
  if (!child) return null;

  const pickAt = (x: number, y: number): string | null => {
    for (const element of document.elementsFromPoint(x, y)) {
      if (element.closest("[data-hang-picker]")) continue;
      const id = element.closest("[data-sheet] > [data-id]")?.getAttribute("data-id");
      if (id && id !== child.id && doc.nodes.some((node) => node.id === id)) return id;
    }
    return null;
  };

  return (
    <g data-hang-picker="">
      <rect
        x={-1e5}
        y={-1e5}
        width={2e5}
        height={2e5}
        fill="transparent"
        className="cursor-crosshair"
        onPointerMove={(event) => setOver(pickAt(event.clientX, event.clientY))}
        onPointerDown={(event) => {
          event.stopPropagation();
          const id = pickAt(event.clientX, event.clientY);
          editing.setHanging(null);
          if (!id) return;
          try {
            editing.set(hang(doc, child.id, id));
          } catch {
            // a loop or lettering: nothing hangs
          }
        }}
      />
      {doc.nodes.map((node) => {
        if (node.id === child.id || !bendable(doc, node)) return null;
        const box = svg.current?.querySelector(`[data-sheet] > [data-id="${node.id}"]`) as SVGGraphicsElement | null;
        if (!box) return null;
        const b = box.getBBox();
        const placed = editing.seen(node);
        return (
          <rect
            key={node.id}
            x={b.x}
            y={b.y}
            width={b.width}
            height={b.height}
            transform={transformOf({ ...placed, opacity: 1 }) || undefined}
            fill={over === node.id ? "var(--accent)" : "none"}
            fillOpacity={0.08}
            stroke="var(--accent)"
            strokeWidth={over === node.id ? 2.5 : 1.25}
            strokeOpacity={over === node.id ? 1 : 0.6}
            vectorEffect="non-scaling-stroke"
            rx={4 * unit}
            pointerEvents="none"
          />
        );
      })}
    </g>
  );
}
