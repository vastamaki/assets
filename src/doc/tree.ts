import { type Node, newId, type Pose } from "./model";

export function each(nodes: Node[], visit: (node: Node) => void) {
  for (const node of nodes) {
    visit(node);
    if (node.kind === "group") each(node.children, visit);
  }
}

export function find(nodes: Node[], id: string): Node | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = node.kind === "group" ? find(node.children, id) : undefined;
    if (found) return found;
  }
}

export function chain(nodes: Node[], id: string): Node[] {
  for (const node of nodes) {
    if (node.id === id) return [node];
    if (node.kind !== "group") continue;
    const below = chain(node.children, id);
    if (below.length) return [node, ...below];
  }
  return [];
}

export function change(nodes: Node[], id: string, to: (node: Node) => Node): Node[] {
  return nodes.map((node) => {
    if (node.id === id) return to(node);
    return node.kind === "group" ? { ...node, children: change(node.children, id, to) } : node;
  });
}

export function without(nodes: Node[], ids: readonly string[]): Node[] {
  return nodes
    .filter((node) => !ids.includes(node.id))
    .map((node) => (node.kind === "group" ? { ...node, children: without(node.children, ids) } : node));
}

export function among(nodes: Node[], id: string, to: (siblings: Node[]) => Node[]): Node[] {
  if (nodes.some((node) => node.id === id)) return to(nodes);
  return nodes.map((node) => (node.kind === "group" ? { ...node, children: among(node.children, id, to) } : node));
}

export function copyOf<T extends Node>(node: T): T {
  const copy = { ...node, id: newId(), keys: node.keys.map((key) => ({ ...key })) };
  if (copy.kind === "group") copy.children = copy.children.map(copyOf);
  if (copy.kind === "path") copy.points = copy.points.map((point) => ({ ...point }));
  return copy;
}

export function outside<T extends Pose>(pose: T, group: Pose): T {
  const angle = (group.rotate * Math.PI) / 180;
  return {
    ...pose,
    x: group.x + group.scale * (pose.x * Math.cos(angle) - pose.y * Math.sin(angle)),
    y: group.y + group.scale * (pose.x * Math.sin(angle) + pose.y * Math.cos(angle)),
    rotate: pose.rotate + group.rotate,
    scale: pose.scale * group.scale,
    opacity: pose.opacity * group.opacity,
  };
}

export function inside<T extends Pose>(pose: T, group: Pose): T {
  const angle = (group.rotate * Math.PI) / 180;
  const scale = group.scale || 1;
  const dx = pose.x - group.x;
  const dy = pose.y - group.y;
  return {
    ...pose,
    x: (dx * Math.cos(angle) + dy * Math.sin(angle)) / scale,
    y: (-dx * Math.sin(angle) + dy * Math.cos(angle)) / scale,
    rotate: pose.rotate - group.rotate,
    scale: pose.scale / scale,
    opacity: group.opacity > 0 ? Math.min(1, pose.opacity / group.opacity) : pose.opacity,
  };
}

export function rehomed(nodes: Node[], id: string, into: string | null, beside: string | null, front = true): Node[] {
  const from = chain(nodes, id);
  const node = from.pop();
  const to = into ? chain(nodes, into) : [];
  const home = to.at(-1);
  if (!node || beside === id || (into && !home) || to.some((one) => one.id === id)) return nodes;
  if (home && home.kind !== "group") return nodes;

  const tidy = (value: number) => Math.round(value * 1000) / 1000;
  const carried = <P extends Pose>(pose: P): P => {
    let next = pose;
    for (const group of from.toReversed()) next = outside(next, group);
    for (const group of to) next = inside(next, group);
    return {
      ...next,
      x: tidy(next.x),
      y: tidy(next.y),
      rotate: tidy(next.rotate),
      scale: tidy(next.scale),
      opacity: tidy(next.opacity),
    };
  };
  const sameParent = from.length === to.length && from.every((one, index) => one === to[index]);
  const moving = sameParent ? node : { ...carried(node), keys: node.keys.map(carried) };

  const siblings = without(home ? home.children : nodes, [id]);
  let at = siblings.length;
  if (beside) {
    const index = siblings.findIndex((one) => one.id === beside);
    if (index < 0) return nodes;
    at = front ? index + 1 : index;
  }
  const placed = siblings.toSpliced(at, 0, moving);
  if (!home) return placed;
  return change(without(nodes, [id]), home.id, () => ({ ...home, children: placed }));
}
