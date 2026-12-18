import { Add01Icon, Grid3x3Icon, MinusSignIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  boundsOf,
  chain,
  docMoves,
  find,
  groundOf,
  type Key,
  type Node,
  type Pose,
  plain,
  poseAt,
  poseOn,
  SHADOW,
  shadowNodes,
  transformOf,
} from "@vastamaki/assets";
import { type CSSProperties, Fragment, useMemo, useRef, useState } from "react";
import { BendHandles, HangPicker, Joins, RigLayer, useRigs } from "./bend-view";
import { useEditing } from "./context";
import { stopName } from "./controls";
import { useGestures } from "./gestures";
import { Outline, Shaper } from "./handles";
import { NodeView } from "./node-view";
import { useView } from "./sheet";

const FAINT = 0.3;

const ghost = (node: Node, key: Key, index: number): Node => ({
  ...node,
  ...key,
  id: `${node.id}-step-${index}`,
  keys: [],
  motion: undefined,
});

const resting = (node: Node): Pose => ({
  x: node.x,
  y: node.y,
  rotate: node.rotate,
  scale: node.scale,
  opacity: node.opacity,
});

function stopMarks(node: Node, unit: number) {
  const [left, top] = boundsOf(node);
  const marks: { index: number; x: number; y: number; from: number }[] = [];
  node.keys.forEach((key, index) => {
    const x = key.x + left * key.scale;
    const y = key.y + top * key.scale - 14 * unit;
    const beside = marks.filter((mark) => Math.hypot(mark.y - y, mark.from - x) < 12 * unit).length;
    marks.push({ index, x: x + beside * 22 * unit, y, from: x });
  });
  return marks;
}

export function Canvas() {
  const editing = useEditing();
  const { doc, tool, selection, shaping } = editing;
  const svg = useRef<SVGSVGElement>(null);
  const [grid, setGrid] = useState(() => localStorage.getItem("grid") !== "0");
  const { zoom, unit, viewBox, zoomTo } = useView(svg, doc.w, doc.h);
  const gestures = useGestures(svg, unit, grid);
  const { cursor, stroke, guides, rough } = gestures;
  const gridStep = zoom >= 2 ? 5 : 10;
  const stickers = useMemo(() => docMoves(doc), [doc]);
  const shadows = shadowNodes(doc);
  const ground = groundOf(doc);
  const rigs = useRigs();
  // while it plays, a drawing in a rig is drawn by its rig: bent, and moving with what it hangs off
  const inRig = new Map<string, (typeof rigs)[number]>();
  if (editing.playing) for (const rig of rigs) for (const id of rig.members) inRig.set(id, rig);

  const drawing = gestures.penId ? find(doc.nodes, gestures.penId) : undefined;
  const tip = drawing?.kind === "path" ? drawing.points[drawing.points.length - 1] : undefined;
  const single = tool === "select" && !shaping && selection.length === 1 ? selection[0] : undefined;

  const parents = single && !editing.playing ? chain(doc.nodes, single) : [];
  const stepped = parents.pop();
  const trail =
    stepped && stepped.keys.length >= 2
      ? {
          node: stepped,
          marks: stopMarks(stepped, unit),
          within:
            parents
              .map((parent) => transformOf(editing.seen(parent)))
              .filter(Boolean)
              .join(" ") || undefined,
        }
      : null;

  const posed = trail && editing.step !== null ? trail.node.keys[editing.step] : undefined;
  const faded = !!posed && posed.opacity < FAINT;
  const shown = (node: Node): Pose => {
    const pose = editing.seen(node);
    return faded && node.id === trail?.node.id ? { ...pose, opacity: FAINT } : pose;
  };

  return (
    <div
      className="relative -order-2 h-[min(52dvh,var(--fit))] min-h-0 shrink-0 bg-bg pt-3 max-lg:sticky max-lg:top-0 max-lg:z-20 max-lg:border-b max-lg:border-line short:col-start-1 short:row-span-3 short:row-start-1 short:h-[calc(100dvh-7.25rem)] short:self-start short:border-r short:border-b-0 lg:order-none lg:h-auto lg:flex-1 lg:shrink lg:bg-transparent lg:pt-0"
      style={{ "--fit": `calc((100vw - 1.5rem) * ${doc.h / doc.w} + 0.75rem)` } as CSSProperties}
    >
      <div className="absolute inset-x-3 top-0 bottom-12 flex items-center justify-center [container-type:size] sm:inset-x-5">
        <div
          className="a-scene relative overflow-hidden rounded-2xl border border-line bg-sheet"
          style={{ width: `min(100cqw, calc(100cqh * ${doc.w / doc.h}))`, aspectRatio: `${doc.w} / ${doc.h}` }}
        >
          <svg
            ref={svg}
            viewBox={viewBox}
            role="application"
            aria-label="The sheet. Draw on it with a tool, or drag what is on it."
            data-resting={editing.playing ? undefined : ""}
            style={{ "--hit": `${10 * unit}px` } as CSSProperties}
            className={`block h-full w-full touch-none outline-none ${tool === "select" ? "" : "cursor-crosshair"}`}
            {...gestures.handlers}
            onContextMenu={(event) => event.ctrlKey && event.preventDefault()}
          >
            <style>
              {editing.playing ? stickers : "[data-sheet] *, [data-steps] * { animation: none !important; }"}
              {
                "[data-sheet] .a-dark { opacity: max(var(--a-dark), 0.3); pointer-events: auto; } [data-sheet] .a-light { opacity: max(1 - var(--a-dark), 0.3); }"
              }
            </style>
            {grid && (
              <g pointerEvents="none">
                <defs>
                  <pattern id="grid" width={gridStep} height={gridStep} patternUnits="userSpaceOnUse">
                    <path
                      d={`M${gridStep} 0H0V${gridStep}`}
                      fill="none"
                      stroke="var(--line)"
                      strokeWidth={unit}
                      opacity={0.55}
                    />
                  </pattern>
                </defs>
                <rect width={doc.w} height={doc.h} fill="url(#grid)" />
                <line
                  x1={doc.w / 2}
                  x2={doc.w / 2}
                  y1={0}
                  y2={doc.h}
                  stroke="var(--muted)"
                  strokeWidth={unit}
                  opacity={0.45}
                />
              </g>
            )}
            <line
              x1={0}
              x2={doc.w}
              y1={ground}
              y2={ground}
              stroke="var(--muted)"
              strokeWidth={unit}
              opacity={0.45}
              pointerEvents="none"
            />
            {shadows.length > 0 && (
              <g opacity={SHADOW} pointerEvents="none">
                {shadows.map((one) => (
                  <NodeView
                    key={one.id}
                    node={one}
                    seen={(shadow) =>
                      editing.playing
                        ? poseOn(shadow, editing.clock)
                        : ((editing.step !== null && one.of === single ? shadow.keys[editing.step] : undefined) ??
                          poseAt(shadow, 0))
                    }
                  />
                ))}
              </g>
            )}
            {trail && (
              <g data-steps="" transform={trail.within} opacity={0.3} pointerEvents="none">
                {trail.node.keys.map((key, index) =>
                  index === (editing.step ?? 0) ? null : (
                    // biome-ignore lint/suspicious/noArrayIndexKey: steps are identified by their order
                    <NodeView key={index} node={ghost(trail.node, key, index)} seen={resting} />
                  ),
                )}
              </g>
            )}
            <g data-sheet="">
              {doc.nodes.map((node) => {
                const rig = inRig.get(node.id);
                if (!rig) return <NodeView key={node.id} node={node} seen={shown} />;
                return (
                  <Fragment key={node.id}>
                    <g opacity={0}>
                      <NodeView node={node} seen={shown} />
                    </g>
                    {rig.root === node.id && (
                      <RigLayer rig={rig} root={node} at={editing.seen(node)} t={editing.clock} />
                    )}
                  </Fragment>
                );
              })}
            </g>
            {!editing.playing && <Joins unit={unit} />}
            {trail && (
              <g transform={trail.within} pointerEvents="none">
                <path
                  d={trail.node.keys.map((key, index) => `${index ? "L" : "M"}${key.x} ${key.y}`).join("")}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth={1.25}
                  strokeDasharray="1 4"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  opacity={0.9}
                />
                {trail.marks.map(({ index, x, y }) => {
                  const on = index === editing.step || gestures.magnet === index;
                  return (
                    <g
                      key={index}
                      data-stop={index + 1}
                      transform={`translate(${x} ${y})`}
                      pointerEvents="auto"
                      className="cursor-pointer"
                      onPointerDown={(event) => {
                        event.stopPropagation();
                        editing.openStep(trail.node.id, index);
                      }}
                    >
                      <title>{`Stop ${index + 1}: click to arrange the part as it is here`}</title>
                      <circle
                        r={10 * unit}
                        fill={on ? "var(--accent)" : "var(--surface)"}
                        stroke="var(--accent)"
                        strokeWidth={1.25 * unit}
                      />
                      <text
                        fontSize={11 * unit}
                        fontWeight={600}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={on ? "var(--surface)" : "var(--accent)"}
                        style={{ userSelect: "none" }}
                      >
                        {index + 1}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}
            {tool === "select" &&
              !shaping &&
              // while it plays, a drawing that bends is not boxed where it stood still
              selection
                .filter((id) => !inRig.has(id))
                .map((id) => (
                  <Outline
                    key={id}
                    svg={svg}
                    id={id}
                    doc={doc}
                    unit={unit}
                    handles={id === single}
                    onGrab={gestures.grab}
                  />
                ))}
            {single &&
              !editing.playing &&
              !editing.hanging &&
              (() => {
                const node = doc.nodes.find((one) => one.id === single);
                return node?.bend ? <BendHandles svg={svg} node={node} unit={unit} /> : null;
              })()}
            {editing.hanging && <HangPicker svg={svg} unit={unit} />}
            {shaping && (
              <Shaper
                svg={svg}
                id={shaping}
                doc={doc}
                unit={unit}
                chosen={editing.point}
                rules={gestures.rules}
                onGrab={gestures.grabPoint}
              />
            )}
            {tip && cursor && (
              <path
                d={`M${tip.x} ${tip.y}C${tip.x + tip.bx} ${tip.y + tip.by} ${cursor[0]} ${cursor[1]} ${cursor[0]} ${cursor[1]}`}
                fill="none"
                stroke="var(--accent)"
                strokeWidth={1.25 * unit}
                strokeDasharray={`${4 * unit} ${3 * unit}`}
                pointerEvents="none"
              />
            )}
            {drawing?.kind === "path" &&
              drawing.points.map((one, index) => (
                <circle
                  // biome-ignore lint/suspicious/noArrayIndexKey: points are identified by their order
                  key={index}
                  cx={one.x}
                  cy={one.y}
                  r={(index === 0 ? 4.5 : 3) * unit}
                  fill="var(--surface)"
                  stroke="var(--accent)"
                  strokeWidth={1.5 * unit}
                  pointerEvents="none"
                />
              ))}
            {guides.x !== undefined && (
              <line
                x1={guides.x}
                x2={guides.x}
                y1={0}
                y2={doc.h}
                stroke="var(--accent)"
                strokeWidth={unit}
                pointerEvents="none"
              />
            )}
            {guides.y !== undefined && (
              <line
                x1={0}
                x2={doc.w}
                y1={guides.y}
                y2={guides.y}
                stroke="var(--accent)"
                strokeWidth={unit}
                pointerEvents="none"
              />
            )}
            {tool === "pen" && cursor && (
              <circle cx={cursor[0]} cy={cursor[1]} r={3 * unit} fill="var(--accent)" pointerEvents="none" />
            )}
            {stroke && (
              <polyline
                points={stroke.map((one) => one.join(",")).join(" ")}
                fill="none"
                stroke="var(--a-ink)"
                strokeWidth={plain.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                pointerEvents="none"
              />
            )}
          </svg>
          {!doc.nodes.length && !stroke && (
            <p className="pointer-events-none absolute inset-0 m-0 flex items-center justify-center px-6 text-center text-muted">
              Draw something. Rough is fine: it is tidied up as you go.
            </p>
          )}
        </div>
        <div className="absolute top-full right-0 z-10 mt-1.5 flex items-center gap-px rounded-full p-0.5 text-xs text-muted shadow-[0_0_0_1px_var(--line)]">
          <button
            type="button"
            aria-label="Grid"
            title="Grid and centre line. Parts come to rest on it: hold Ctrl or ⌘ to place them freely."
            aria-pressed={grid}
            onClick={() => {
              localStorage.setItem("grid", grid ? "0" : "1");
              setGrid(!grid);
            }}
            className="inline-flex size-7 items-center justify-center rounded-full transition-colors hover:bg-sunk hover:text-ink aria-pressed:text-accent [&_svg]:size-3.5"
          >
            <HugeiconsIcon icon={Grid3x3Icon} />
          </button>
          <span className="mx-1 h-3.5 w-px bg-line" />
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            disabled={zoom <= 1}
            onClick={() => zoomTo(zoom / 1.5)}
            className="inline-flex size-7 items-center justify-center rounded-full transition-colors hover:bg-sunk hover:text-ink disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-3.5"
          >
            <HugeiconsIcon icon={MinusSignIcon} />
          </button>
          <button
            type="button"
            title="Show the whole sheet"
            onClick={() => zoomTo(1)}
            className="h-7 w-11 rounded-full text-center font-medium text-ink tabular-nums transition-colors hover:bg-sunk"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            disabled={zoom >= 8}
            onClick={() => zoomTo(zoom * 1.5)}
            className="inline-flex size-7 items-center justify-center rounded-full transition-colors hover:bg-sunk hover:text-ink disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-3.5"
          >
            <HugeiconsIcon icon={Add01Icon} />
          </button>
        </div>
        {shaping && (
          <div
            data-reshaping=""
            className="absolute top-2.5 left-0 z-10 flex max-w-full items-center gap-2.5 rounded-full bg-surface/90 py-1 pr-1 pl-3 text-xs shadow-[0_0_0_1px_var(--line),0_2px_8px_-2px_rgb(0_0_0/0.12)] backdrop-blur-sm"
          >
            <span className="size-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
            <span className="font-medium whitespace-nowrap">Reshaping</span>
            <span className="truncate text-muted">
              Drag a square to move a corner or a dot to bend a side. Double-click a dot for a new corner
              {(find(doc.nodes, shaping)?.keys.length ?? 0) > 1 ? ". The shape is the same at every stop" : ""}
            </span>
            <button
              type="button"
              onClick={gestures.stopShaping}
              className="h-6 shrink-0 rounded-full px-2.5 font-medium transition-colors hover:bg-sunk"
            >
              Done
            </button>
          </div>
        )}
        {posed && editing.step !== null && trail && (
          <div
            data-posing=""
            className="absolute top-2.5 left-0 z-10 flex max-w-full items-center gap-2.5 rounded-full bg-surface/90 py-1 pr-1 pl-3 text-xs shadow-[0_0_0_1px_var(--line),0_2px_8px_-2px_rgb(0_0_0/0.12)] backdrop-blur-sm"
          >
            <span className="size-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
            <span className="font-medium whitespace-nowrap">
              {stopName(editing.step)} of {trail.node.keys.length}
            </span>
            <span className="truncate text-muted">
              {faded
                ? "It has faded away here, and is shown faintly to get hold of"
                : "Move, turn, resize or fade it: only this moment changes"}
            </span>
            <button
              type="button"
              onClick={() => editing.setStep(null)}
              className="h-6 shrink-0 rounded-full px-2.5 font-medium transition-colors hover:bg-sunk"
            >
              Done
            </button>
          </div>
        )}
        {editing.hanging && (
          <div
            data-hanging=""
            className="absolute top-2.5 left-0 z-10 flex max-w-full items-center gap-2.5 rounded-full bg-surface/90 py-1 pr-1 pl-3 text-xs shadow-[0_0_0_1px_var(--line),0_2px_8px_-2px_rgb(0_0_0/0.12)] backdrop-blur-sm"
          >
            <span className="size-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
            <span className="font-medium whitespace-nowrap">
              Hang {find(doc.nodes, editing.hanging)?.name ?? "it"} on…
            </span>
            <span className="hidden truncate text-muted sm:inline">Click the drawing it should move with</span>
            <button
              type="button"
              onClick={() => editing.setHanging(null)}
              className="h-6 shrink-0 rounded-full px-2.5 font-medium transition-colors hover:bg-sunk"
            >
              Cancel
            </button>
          </div>
        )}
        {tool === "pen" && (
          <p className="pointer-events-none absolute bottom-4 left-1/2 z-10 m-0 -translate-x-1/2 rounded-full border border-line bg-surface px-4 py-1.5 text-sm whitespace-nowrap text-muted">
            {gestures.penId
              ? "Click the first corner again to close the shape, or press Enter to leave it open"
              : "Click where each corner goes"}
          </p>
        )}
        {rough && selection[0] === rough.id && (
          <p className="absolute bottom-4 left-1/2 z-20 m-0 flex -translate-x-1/2 items-center gap-3 rounded-full border border-line bg-surface py-1.5 pr-1.5 pl-4 text-sm whitespace-nowrap shadow-[0_10px_28px_-12px_rgb(0_0_0/0.35)]">
            Tidied into {rough.into}
            <button
              type="button"
              className="h-7 rounded-full bg-sunk px-3 font-medium hover:bg-line"
              onClick={gestures.keepStroke}
            >
              Keep my stroke
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
