import { type Doc, find, pathD } from "@vastamaki/assets";
import type { PointerEvent, RefObject } from "react";
import { useEditing } from "./context";
import type { Line, XY } from "./geometry";
import { edgeMiddle, splitEdge } from "./paths";
import { cornersOf, mapPoint, useFrame } from "./sheet";

export function Outline({
  svg,
  id,
  doc,
  unit,
  handles,
  onGrab,
}: {
  svg: RefObject<SVGSVGElement | null>;
  id: string;
  doc: Doc;
  unit: number;
  handles: boolean;
  onGrab: (event: PointerEvent, kind: "scale" | "rotate" | "size", id: string) => void;
}) {
  const frame = useFrame(svg, id);
  const node = find(doc.nodes, id);
  if (!frame || !node) return null;
  const { matrix, box: bare } = frame;
  const out =
    ("width" in node && "stroke" in node && node.stroke !== "none" ? node.width / 2 : 0) +
    (2.5 * unit) / (Math.hypot(matrix.a, matrix.b) || 1);
  const box = { x: bare.x - out, y: bare.y - out, width: bare.width + 2 * out, height: bare.height + 2 * out };
  const corners = cornersOf(box).map(([x, y]) => mapPoint(matrix, x, y));
  const bottomRight = corners[2] as XY;
  const top = mapPoint(matrix, box.x + box.width / 2, box.y);
  const middle = mapPoint(matrix, box.x + box.width / 2, box.y + box.height / 2);
  const reach = Math.hypot(top[0] - middle[0], top[1] - middle[1]) || 1;
  const knob: XY = [
    top[0] + ((top[0] - middle[0]) / reach) * 22 * unit,
    top[1] + ((top[1] - middle[1]) / reach) * 22 * unit,
  ];
  const sized = node.kind === "rect" || node.kind === "ellipse" || node.kind === "path";
  return (
    <g>
      <polygon
        points={corners.map((one) => one.join(",")).join(" ")}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={1.25 * unit}
        strokeDasharray={`${4 * unit} ${3 * unit}`}
        pointerEvents="none"
      />
      {handles && (
        <>
          <line
            x1={top[0]}
            y1={top[1]}
            x2={knob[0]}
            y2={knob[1]}
            stroke="var(--accent)"
            strokeWidth={1.25 * unit}
            pointerEvents="none"
          />
          <circle
            cx={knob[0]}
            cy={knob[1]}
            r={5.5 * unit}
            fill="var(--surface)"
            stroke="var(--accent)"
            strokeWidth={1.5 * unit}
            className="cursor-crosshair"
            onPointerDown={(event) => onGrab(event, "rotate", id)}
          >
            <title>Turn</title>
          </circle>
          <rect
            x={bottomRight[0] - 5.5 * unit}
            y={bottomRight[1] - 5.5 * unit}
            width={11 * unit}
            height={11 * unit}
            rx={2.5 * unit}
            fill="var(--surface)"
            stroke="var(--accent)"
            strokeWidth={1.5 * unit}
            className="cursor-nwse-resize"
            onPointerDown={(event) => onGrab(event, sized ? "size" : "scale", id)}
          >
            <title>Resize</title>
          </rect>
        </>
      )}
    </g>
  );
}

export function Shaper({
  svg,
  id,
  doc,
  unit,
  chosen,
  rules,
  onGrab,
}: {
  svg: RefObject<SVGSVGElement | null>;
  id: string;
  doc: Doc;
  unit: number;
  chosen: number | null;
  rules: Line[];
  onGrab: (event: PointerEvent, id: string, index: number, which?: "mid") => void;
}) {
  const editing = useEditing();
  const frame = useFrame(svg, id);
  const node = find(doc.nodes, id);
  if (!frame || node?.kind !== "path") return null;
  const { matrix } = frame;
  const count = node.points.length;
  return (
    <g>
      <path
        d={pathD(node.points, node.closed)}
        transform={`matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e} ${matrix.f})`}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={1.25}
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
      {rules.map(([x1, y1, x2, y2]) => {
        const from = mapPoint(matrix, x1, y1);
        const to = mapPoint(matrix, x2, y2);
        return (
          <line
            key={`${x1} ${y1} ${x2} ${y2}`}
            x1={from[0]}
            y1={from[1]}
            x2={to[0]}
            y2={to[1]}
            stroke="var(--accent)"
            strokeWidth={unit}
            strokeDasharray={`${3 * unit} ${3 * unit}`}
            pointerEvents="none"
          />
        );
      })}
      {node.points.map((one, index) => {
        const at = mapPoint(matrix, one.x, one.y);
        const after = node.points[(index + 1) % count];
        const hasSide = node.closed ? count > 1 : index < count - 1;
        const middle = after && hasSide ? mapPoint(matrix, ...edgeMiddle(one, after)) : null;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: points are identified by their order
          <g key={index}>
            {middle && (
              // biome-ignore lint/a11y/noStaticElementInteractions: a drag handle
              <circle
                cx={middle[0]}
                cy={middle[1]}
                r={3.5 * unit}
                fill="var(--surface)"
                stroke="var(--accent)"
                strokeWidth={1.5 * unit}
                className="cursor-move"
                onPointerDown={(event) => onGrab(event, id, index, "mid")}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  editing.edit(id, (was) => (was.kind === "path" ? splitEdge(was, index) : was));
                }}
              >
                <title>Drag to bend this side. Double-click to add a corner here.</title>
              </circle>
            )}
            <rect
              x={at[0] - 4.5 * unit}
              y={at[1] - 4.5 * unit}
              width={9 * unit}
              height={9 * unit}
              rx={(one.r ? 4.5 : 1.5) * unit}
              fill={index === chosen ? "var(--accent)" : "var(--surface)"}
              stroke="var(--accent)"
              strokeWidth={1.5 * unit}
              className="cursor-move"
              onPointerDown={(event) => onGrab(event, id, index)}
            />
          </g>
        );
      })}
    </g>
  );
}
