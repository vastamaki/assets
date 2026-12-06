import {
  boundsOf,
  byId,
  type Node,
  type Pose,
  type Shape,
  shapeAttrs,
  type TextNode,
  textAttrs,
  transformOf,
} from "@vastamaki/assets";
import { createElement, memo } from "react";

const camel = (name: string) => name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

const reactProps = (attrs: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(attrs).map(([key, value]) => [key === "class" ? "className" : camel(key), value]));

function ShapeView({ node }: { node: Shape }) {
  const { name, attrs } = shapeAttrs(node);
  const props = reactProps(
    Object.fromEntries(
      Object.entries({ ...attrs, ...node.attrs }).filter(([, value]) => value !== undefined && value !== false),
    ),
  );
  const open = node.kind === "path" && !node.closed;
  return (
    <>
      {createElement(name, { ...props, pointerEvents: "none" })}
      {createElement(name, {
        ...props,
        fill: open ? "none" : "transparent",
        stroke: "transparent",
        className: undefined,
        strokeDasharray: undefined,
        strokeWidth: undefined,
        style: { strokeWidth: `max(${node.width}px, var(--hit, 12px))` },
        pointerEvents: open ? "stroke" : "all",
      })}
    </>
  );
}

const KitBody = memo(function KitBody({ asset }: { asset: keyof typeof byId }) {
  const [x, y, w, h] = byId[asset].viewBox;
  return (
    <>
      <rect x={x} y={y} width={w} height={h} fill="transparent" />
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: the kit's own markup, generated at build time */}
      <g dangerouslySetInnerHTML={{ __html: byId[asset].body }} />
    </>
  );
});

function TextBody({ node }: { node: TextNode }) {
  const [x0, y0, x1, y1] = boundsOf(node);
  const { class: hand, ...attrs } = textAttrs(node);
  return (
    <>
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="transparent" />
      <text {...reactProps(attrs)} className={String(hand)} style={{ userSelect: "none" }}>
        {node.text}
      </text>
    </>
  );
}

const RawBody = memo(function RawBody({ markup, box }: { markup: string; box: [number, number, number, number] }) {
  return (
    <>
      <rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} fill="transparent" />
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: markup imported from the kit, kept verbatim */}
      <g dangerouslySetInnerHTML={{ __html: markup }} />
    </>
  );
});

export function NodeView({ node, seen }: { node: Node; seen: (node: Node) => Pose }) {
  if (node.hidden) return null;
  const pose = seen(node);
  const inside =
    node.kind === "group" ? (
      node.children.map((child) => <NodeView key={child.id} node={child} seen={seen} />)
    ) : node.kind === "text" ? (
      <TextBody node={node} />
    ) : node.kind === "kit" ? (
      <KitBody asset={node.asset} />
    ) : node.kind === "raw" ? (
      <RawBody markup={node.markup} box={node.box} />
    ) : (
      <ShapeView node={node} />
    );
  const isShape = node.kind === "rect" || node.kind === "ellipse" || node.kind === "path";
  const extra = !isShape && node.attrs ? reactProps(node.attrs) : undefined;
  return (
    <g
      data-id={node.id}
      transform={transformOf(pose) || undefined}
      opacity={pose.opacity === 1 ? undefined : pose.opacity}
    >
      {node.motion || extra ? (
        <g className={node.motion ? `m-${node.id}` : undefined} {...extra}>
          {inside}
        </g>
      ) : (
        inside
      )}
    </g>
  );
}
