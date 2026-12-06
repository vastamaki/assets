import { Add01Icon, ArrowRight01Icon, PencilEdit02Icon, ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { boundsOf, type Doc, find, type Node, type Pose, rehomed, still } from "@vastamaki/assets";
import { type ReactNode, type PointerEvent as ReactPointerEvent, useRef, useState } from "react";
import { useEditing } from "./context";
import { NodeView } from "./node-view";

const INDENT = 16;

const restingPose = (node: Node): Pose => ({
  x: node.x,
  y: node.y,
  rotate: node.rotate,
  scale: node.scale,
  opacity: node.opacity,
});

function PartThumb({ node }: { node: Node }) {
  const [x0, y0, x1, y1] = boundsOf(node);
  const side = Math.max(x1 - x0, y1 - y0, 8) + 6;
  const alone = { ...node, ...still, keys: [], motion: undefined, hidden: false } as Node;
  return (
    <svg
      viewBox={`${(x0 + x1 - side) / 2} ${(y0 + y1 - side) / 2} ${side} ${side}`}
      className="a-scene block size-7 shrink-0 [&_*]:animate-none!"
      aria-hidden="true"
    >
      <NodeView node={alone} seen={restingPose} />
    </svg>
  );
}

const orderOf = (nodes: Node[]): string =>
  nodes.map((node) => (node.kind === "group" ? `${node.id}(${orderOf(node.children)})` : node.id)).join(",");

interface DropTarget {
  into: string | null;
  beside: string | null;
  front: boolean;
  line: { y: number; depth: number } | null;
}

function dropTargetAt(
  list: HTMLElement,
  doc: Doc,
  collapsed: ReadonlySet<string>,
  draggedId: string,
  x: number,
  y: number,
): DropTarget | null {
  const listBox = list.getBoundingClientRect();
  if (x < listBox.left - 48 || x > listBox.right + 48 || y < listBox.top - 48 || y > listBox.bottom + 48) return null;

  const parentOf = new Map<string, Node | null>();
  const depthOf = new Map<string, number>();
  const index = (nodes: Node[], parent: Node | null, depth: number) => {
    for (const node of nodes) {
      parentOf.set(node.id, parent);
      depthOf.set(node.id, depth);
      if (node.kind === "group") index(node.children, node, depth + 1);
    }
  };
  index(doc.nodes, null, 0);

  const rows = [...list.querySelectorAll<HTMLElement>("[data-part]")].filter(
    (row) => !row.closest(`[data-branch="${draggedId}"]`),
  );
  const row = rows.find((one) => y < one.getBoundingClientRect().bottom) ?? rows[rows.length - 1];
  const id = row?.dataset.part;
  const over = id ? find(doc.nodes, id) : undefined;
  if (!row || !id || !over) return null;

  const box = row.getBoundingClientRect();
  const within = Math.min(1, Math.max(0, (y - box.top) / box.height));
  const depth = depthOf.get(id) ?? 0;
  const line = (lineY: number, lineDepth: number) => ({ y: lineY - listBox.top, depth: lineDepth });
  const othersIn = (group: Node) =>
    group.kind === "group" ? group.children.filter((one) => one.id !== draggedId) : [];

  if (over.kind === "group") {
    const expanded = !collapsed.has(id) && othersIn(over).length > 0;
    if (within >= 0.28 && (within <= 0.72 || expanded)) {
      if (within > 0.72) return { into: id, beside: null, front: true, line: line(box.bottom, depth + 1) };
      return { into: id, beside: null, front: true, line: null };
    }
  }
  if (within < 0.5) return { into: parentOf.get(id)?.id ?? null, beside: id, front: true, line: line(box.top, depth) };

  let under: Node = over;
  let level = depth;
  const wanted = Math.floor((x - listBox.left - 4) / INDENT);
  for (;;) {
    const parent = parentOf.get(under.id);
    if (!parent || level <= wanted || othersIn(parent)[0]?.id !== under.id) break;
    under = parent;
    level -= 1;
  }
  return { into: parentOf.get(under.id)?.id ?? null, beside: under.id, front: false, line: line(box.bottom, level) };
}

export function Parts() {
  const editing = useEditing();
  const { doc, selection } = editing;

  const [renaming, setRenaming] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const [target, setTarget] = useState<DropTarget | null>(null);
  const dragged = useRef(false);
  const list = useRef<HTMLUListElement>(null);

  const latest = useRef({ doc, collapsed });
  latest.current = { doc, collapsed };

  const rename = (id: string, name: string) => {
    setRenaming(null);
    const trimmed = name.trim();
    if (trimmed) editing.edit(id, (was) => (was.name === trimmed ? was : { ...was, name: trimmed }));
  };

  const toggleCollapsed = (id: string) =>
    setCollapsed((was) => new Set(was.has(id) ? [...was].filter((one) => one !== id) : [...was, id]));

  const startDrag = (event: ReactPointerEvent, node: Node) => {
    if (event.button !== 0 || renaming) return;
    const from = [event.clientX, event.clientY] as const;
    let at = from;
    let dragging = false;
    let dropAt: DropTarget | null = null;
    let frame = 0;
    const scroller = list.current?.closest<HTMLElement>("[data-scroller]") ?? null;

    const update = () => {
      const { doc, collapsed } = latest.current;
      const next = dragging && list.current ? dropTargetAt(list.current, doc, collapsed, node.id, at[0], at[1]) : null;
      const changes =
        next && orderOf(rehomed(doc.nodes, node.id, next.into, next.beside, next.front)) !== orderOf(doc.nodes);
      dropAt = changes ? next : null;
      setTarget(dropAt);
      setDrag({ id: node.id, x: at[0], y: at[1] });
    };
    const autoScroll = () => {
      frame = requestAnimationFrame(autoScroll);
      if (!scroller || !dragging) return;
      const box = scroller.getBoundingClientRect();
      const edge = 36;
      const by =
        at[1] < box.top + edge ? at[1] - (box.top + edge) : at[1] > box.bottom - edge ? at[1] - (box.bottom - edge) : 0;
      if (!by) return;
      const before = scroller.scrollTop;
      scroller.scrollTop += Math.max(-14, Math.min(14, by / 3));
      if (scroller.scrollTop !== before) update();
    };
    const move = (now: PointerEvent) => {
      at = [now.clientX, now.clientY];
      if (!dragging && Math.hypot(at[0] - from[0], at[1] - from[1]) < 4) return;
      if (!dragging) {
        dragging = true;
        dragged.current = true;
        document.body.style.cursor = "grabbing";
        frame = requestAnimationFrame(autoScroll);
      }
      update();
    };
    const finish = (drop: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      cancelAnimationFrame(frame);
      document.body.style.cursor = "";
      setDrag(null);
      setTarget(null);
      if (dragging && drop && dropAt) {
        const { doc } = latest.current;
        const { into, beside, front } = dropAt;
        editing.set({ ...doc, nodes: rehomed(doc.nodes, node.id, into, beside, front) });
        if (into) setCollapsed((was) => (was.has(into) ? new Set([...was].filter((id) => id !== into)) : was));
        editing.setTool("select");
        editing.setShaping(null);
        editing.setScope(into);
        editing.select([node.id]);
      }
      setTimeout(() => {
        dragged.current = false;
      });
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    const key = (pressed: KeyboardEvent) => {
      if (pressed.key !== "Escape" || !dragging) return;
      pressed.preventDefault();
      pressed.stopPropagation();
      finish(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
  };

  const choose = (node: Node, parent: Node | null, adding: boolean) => {
    if (dragged.current) return;
    editing.setTool("select");
    editing.setShaping(null);
    editing.setScope(parent?.id ?? null);
    if (adding && !parent && selection.every((id) => doc.nodes.some((one) => one.id === id)))
      editing.select(selection.includes(node.id) ? selection.filter((id) => id !== node.id) : [...selection, node.id]);
    else editing.select([node.id]);
  };

  const rows = (nodes: Node[], parent: Node | null, depth: number): ReactNode =>
    [...nodes].reverse().map((node, index, shown) => {
      const selected = selection.includes(node.id);
      const expanded = (one: Node | undefined) =>
        one?.kind === "group" && !collapsed.has(one.id) && one.children.length > 0;
      const isSelected = (one: Node | undefined) => !!one && selection.includes(one.id);
      const above = isSelected(shown[index - 1]) && !expanded(shown[index - 1]);
      const below = isSelected(shown[index + 1]) && !expanded(node);
      const corners = `${above ? "rounded-t-none" : ""} ${below ? "rounded-b-none" : ""}`;
      const animated = !!node.motion || node.keys.length > 1;
      const folded = collapsed.has(node.id);
      return (
        <li key={node.id} data-branch={node.id} className={drag?.id === node.id ? "opacity-35" : ""}>
          <div
            data-part={node.id}
            onPointerDown={(event) => startDrag(event, node)}
            className={`group flex items-center rounded-lg transition-colors select-none ${selected ? `bg-surface ${corners}` : drag ? "" : "hover:bg-surface/60"} ${target?.into === node.id && !target.line ? "outline-2 -outline-offset-2 outline-accent" : ""}`}
            style={{ paddingLeft: depth * INDENT }}
          >
            {node.kind === "group" ? (
              <button
                type="button"
                aria-label={folded ? `Show what is in ${node.name}` : `Fold ${node.name} away`}
                aria-expanded={!folded}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => toggleCollapsed(node.id)}
                className="flex h-7 w-4 shrink-0 items-center justify-center text-muted hover:text-ink [&_svg]:size-3.5"
              >
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  className={`transition-transform ${folded ? "" : "rotate-90"}`}
                />
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}
            {renaming === node.id ? (
              <span className="flex min-w-0 flex-1 items-center gap-2 py-1 pr-1">
                <PartThumb node={node} />
                <input
                  // biome-ignore lint/a11y/noAutofocus: the field appears because the user asked to rename
                  autoFocus
                  aria-label="Name"
                  defaultValue={node.name}
                  maxLength={40}
                  onFocus={(event) => event.target.select()}
                  onPointerDown={(event) => event.stopPropagation()}
                  onBlur={(event) => rename(node.id, event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") rename(node.id, event.currentTarget.value);
                    else if (event.key === "Escape") setRenaming(null);
                  }}
                  className="h-6 min-w-0 flex-1 rounded-md border border-ink bg-sheet px-1.5 text-sm outline-none"
                />
              </span>
            ) : (
              <button
                type="button"
                aria-pressed={selected}
                title="Double-click to rename. Drag to put it anywhere else in the list."
                onClick={(event) => choose(node, parent, event.shiftKey)}
                onDoubleClick={() => setRenaming(node.id)}
                onKeyDown={(event) => event.key === "F2" && setRenaming(node.id)}
                className={`flex min-w-0 flex-1 items-center gap-2 py-1 pr-1 text-left text-sm ${drag ? "cursor-grabbing" : ""} ${node.hidden ? "opacity-40" : ""}`}
              >
                <PartThumb node={node} />
                <span className={`min-w-0 flex-1 truncate ${selected ? "font-medium" : ""}`}>{node.name}</span>
                {animated && <span className="size-1.5 shrink-0 rounded-full bg-accent" title="It moves" />}
              </button>
            )}
            <button
              type="button"
              aria-label={node.hidden ? `Show ${node.name}` : `Hide ${node.name}`}
              title={node.hidden ? "Show" : "Hide"}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => editing.edit(node.id, (was) => ({ ...was, hidden: !was.hidden }))}
              className={`flex size-7 shrink-0 items-center justify-center rounded-md text-muted hover:text-ink [&_svg]:size-3.5 ${node.hidden ? "" : drag ? "opacity-0" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"}`}
            >
              {node.hidden ? <HugeiconsIcon icon={ViewOffSlashIcon} /> : <HugeiconsIcon icon={ViewIcon} />}
            </button>
          </div>
          {node.kind === "group" && !folded && (
            <ul className="m-0 list-none p-0">{rows(node.children, node, depth + 1)}</ul>
          )}
        </li>
      );
    });

  const draggedNode = drag ? find(doc.nodes, drag.id) : undefined;
  return (
    <>
      <ul ref={list} className="relative m-0 list-none p-0">
        {rows(doc.nodes, null, 0)}
        {target?.line && (
          <li
            aria-hidden
            className="pointer-events-none absolute right-0 z-10 flex h-0 items-center"
            style={{ top: target.line.y, left: target.line.depth * INDENT + 12 }}
          >
            <span className="size-2 shrink-0 rounded-full border-2 border-accent bg-bg" />
            <span className="h-0.5 flex-1 rounded-full bg-accent" />
          </li>
        )}
      </ul>
      {drag && draggedNode && (
        <div
          aria-hidden
          className="pointer-events-none fixed top-0 left-0 z-50 flex h-8 max-w-48 items-center gap-2 rounded-lg border border-line bg-surface pr-3 pl-1.5 text-sm font-medium shadow-lg"
          style={{ transform: `translate(${drag.x + 14}px, ${drag.y + 6}px) rotate(-1.5deg)` }}
        >
          <PartThumb node={draggedNode} />
          <span className="truncate">{draggedNode.name}</span>
        </div>
      )}
    </>
  );
}

export function NoParts({ onAdd, onDraw }: { onAdd: () => void; onDraw: () => void }) {
  return (
    <div>
      <div
        aria-hidden="true"
        className="space-y-1 px-1"
        style={{ maskImage: "linear-gradient(#000 20%, transparent)" }}
      >
        {[52, 68, 40, 58].map((width) => (
          <div key={width} className="flex h-8 items-center gap-2.5 pl-4">
            <span className="size-5 shrink-0 rounded-md border border-dashed border-muted/50" />
            <span className="h-1.5 rounded-full bg-line" style={{ width: `${width}%` }} />
          </div>
        ))}
      </div>
      <div className="px-1">
        <h2 className="m-0 mt-1 font-display text-lg font-bold tracking-tight">No parts yet</h2>
        <p className="m-0 mt-2 text-sm leading-relaxed text-muted">
          Each thing you add or draw gets a row here. Drag the rows to put one in front of another.
        </p>
        <div className="mt-5 grid gap-2">
          <button
            type="button"
            onClick={onAdd}
            className="flex h-9 items-center justify-center gap-2 rounded-full bg-ink px-3 text-sm font-medium text-bg transition-opacity hover:opacity-85 [&_svg]:size-4"
          >
            <HugeiconsIcon icon={Add01Icon} />
            Add a shape
          </button>
          <button
            type="button"
            onClick={onDraw}
            className="flex h-9 items-center justify-center gap-2 rounded-full border border-line px-3 text-sm font-medium transition-colors hover:border-ink [&_svg]:size-4"
          >
            <HugeiconsIcon icon={PencilEdit02Icon} />
            Draw one
          </button>
        </div>
      </div>
    </div>
  );
}
