import {
  among,
  byId,
  chain,
  change,
  copyOf,
  find,
  type GroupNode,
  type Node,
  newId,
  outside,
  type Pose,
  still,
  without,
} from "@vastamaki/assets";
import type { Actions, Editing, Tool } from "./context";
import { remix } from "./remix";

export const shifted = <T extends Node>(node: T, dx: number, dy: number): T => ({
  ...node,
  x: node.x + dx,
  y: node.y + dy,
  keys: node.keys.map((key) => ({ ...key, x: key.x + dx, y: key.y + dy })),
});

function flipped<T extends Node>(node: T, across: number): T {
  const pose = <P extends Pose>(one: P): P => ({ ...one, x: across - one.x, rotate: -one.rotate });
  const twin = { ...node, ...pose(node), keys: node.keys.map(pose) };
  if (twin.kind === "path") twin.points = twin.points.map((one) => ({ ...one, x: -one.x, ax: -one.ax, bx: -one.bx }));
  if (twin.kind === "group") twin.children = twin.children.map((child) => flipped(child, 0));
  return twin;
}

export const changeAll = (nodes: Node[], ids: readonly string[], to: (node: Node) => Node): Node[] =>
  ids.reduce((all, id) => change(all, id, to), nodes);

export function addNodes(
  editing: Pick<Editing, "doc" | "set" | "select" | "setScope" | "setShaping" | "setTool">,
  nodes: Node[],
) {
  editing.set({ ...editing.doc, nodes: [...editing.doc.nodes, ...nodes] });
  editing.select(nodes.map((node) => node.id));
  editing.setScope(null);
  editing.setShaping(null);
  editing.setTool("select");
}

export function selectionActions({
  doc,
  selection,
  seen,
  set,
  select,
  setScope,
  setShaping,
}: Omit<Editing, "actions">): Actions {
  const addCopies = (alter: (copy: Node, topLevel: boolean) => Node) => {
    const copies: string[] = [];
    let nodes = doc.nodes;
    for (const id of selection) {
      const node = find(nodes, id);
      if (!node) continue;
      const copy = alter(
        copyOf(node),
        nodes.some((one) => one.id === id),
      );
      copies.push(copy.id);
      nodes = among(nodes, id, (siblings) => siblings.flatMap((one) => (one.id === id ? [one, copy] : [one])));
    }
    set({ ...doc, nodes });
    select(copies);
  };

  return {
    duplicate: () => addCopies((copy) => shifted(copy, 12, 12)),
    mirror: () => addCopies((copy, topLevel) => flipped(copy, topLevel ? doc.w : 0)),
    remove: () => {
      set({ ...doc, nodes: without(doc.nodes, selection) });
      select([]);
      setShaping(null);
    },
    group: () => {
      const firstId = selection[0];
      if (!firstId || selection.length < 2) return;
      const parent = chain(doc.nodes, firstId).at(-2);
      const siblings = parent?.kind === "group" ? parent.children : doc.nodes;
      const members = siblings.filter((one) => selection.includes(one.id));
      if (members.length !== selection.length) return;
      const poses = members.map(seen);
      const x = Math.round(poses.reduce((sum, pose) => sum + pose.x, 0) / poses.length);
      const y = Math.round(poses.reduce((sum, pose) => sum + pose.y, 0) / poses.length);
      const group: GroupNode = {
        ...still,
        id: newId(),
        kind: "group",
        name: "Group",
        keys: [],
        x,
        y,
        children: members.map((one) => shifted(one, -x, -y)),
      };
      const last = siblings.findLastIndex((one) => selection.includes(one.id));
      const grouped = siblings.flatMap((one, index) =>
        index === last ? [group] : selection.includes(one.id) ? [] : [one],
      );
      set({ ...doc, nodes: among(doc.nodes, firstId, () => grouped) });
      select([group.id]);
      setScope(null);
    },
    ungroup: () => {
      const group = selection[0] ? find(doc.nodes, selection[0]) : undefined;
      if (group?.kind !== "group") return;
      const pose = seen(group);
      const freed = group.children.map(
        (child): Node => ({ ...outside(child, pose), keys: child.keys.map((key) => outside(key, pose)) }),
      );
      set({
        ...doc,
        nodes: among(doc.nodes, group.id, (siblings) =>
          siblings.flatMap((one) => (one.id === group.id ? freed : [one])),
        ),
      });
      select(freed.map((one) => one.id));
      setScope(null);
    },
    layer: (to) => {
      const id = selection[0];
      if (!id) return;
      set({
        ...doc,
        nodes: among(doc.nodes, id, (siblings) => {
          const from = siblings.findIndex((one) => one.id === id);
          const at = Math.min(siblings.length - 1, Math.max(0, from + (to === "up" ? 1 : -1)));
          const rest = siblings.filter((one) => one.id !== id);
          rest.splice(at, 0, siblings[from] as Node);
          return rest;
        }),
      });
    },
    remix: () => {
      const node = selection[0] ? find(doc.nodes, selection[0]) : undefined;
      if (node?.kind !== "kit") return;
      const { asset, ...rest } = node;
      const group: GroupNode = { ...rest, kind: "group", children: remix(byId[asset]) };
      set({ ...doc, nodes: change(doc.nodes, node.id, () => group) });
      setScope(group.id);
      select([]);
    },
  };
}

export function pickTool(editing: Pick<Editing, "setTool" | "setShaping" | "select">, tool: Tool) {
  editing.setTool(tool);
  if (tool !== "select") editing.setShaping(null);
  if (tool === "pen") editing.select([]);
}
