import { copyOf, find, type Node } from "@vastamaki/assets";
import { useEffect } from "react";
import { useEvent } from "@/lib/hooks";
import { addNodes, changeAll, pickTool, shifted } from "./actions";
import type { Editing, Tool } from "./context";
import { writing } from "./geometry";

const toolKeys: Record<string, Tool> = {
  v: "select",
  d: "pencil",
  b: "pencil",
  p: "pen",
};

const arrows: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

let clipboard: Node[] = [];

export function useShortcuts(editing: Editing, saveSvg: () => void) {
  const onKeyDown = useEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    const { doc, selection, scope, shaping, tool, step, actions } = editing;
    const target = event.target;
    if (writing(target)) {
      if (event.key === "Escape") (target as HTMLElement).blur();
      return;
    }
    const control = target instanceof HTMLInputElement || target instanceof HTMLButtonElement;
    if (control && (event.key === " " || event.key === "Enter")) return;
    if (target instanceof HTMLInputElement && event.key.startsWith("Arrow")) return;

    const command = event.metaKey || event.ctrlKey;
    const letter = event.altKey ? "" : event.key.toLowerCase();
    const hasSelection = selection.length > 0;
    const toolKey = toolKeys[letter];
    const arrow = arrows[event.key];

    if (command && letter === "z") event.shiftKey ? editing.redo() : editing.undo();
    else if (command && letter === "y") editing.redo();
    else if (command && letter === "a") {
      const group = scope ? find(doc.nodes, scope) : undefined;
      const all = group?.kind === "group" ? group.children : doc.nodes;
      editing.select(all.filter((node) => !node.hidden).map((node) => node.id));
      editing.setShaping(null);
      editing.setTool("select");
    } else if (command && (letter === "c" || letter === "x")) {
      if (!hasSelection) return;
      clipboard = selection.flatMap((id) => find(doc.nodes, id) ?? []);
      if (letter === "x") actions.remove();
    } else if (command && letter === "v") {
      if (!clipboard.length) return;
      clipboard = clipboard.map((node) => shifted(copyOf(node), 12, 12));
      addNodes(editing, clipboard);
    } else if (command && letter === "s") saveSvg();
    else if (command && letter === "d" && hasSelection) actions.duplicate();
    else if (command && letter === "g") event.shiftKey ? actions.ungroup() : actions.group();
    else if (command) return;
    else if (event.key === " ") editing.setPlaying(!editing.playing);
    else if (toolKey) pickTool(editing, toolKey);
    else if (event.key === "Escape" && tool !== "select") editing.setTool("select");
    else if (event.key === "Escape" && step !== null) editing.setStep(null);
    else if (shaping || tool === "pen") return;
    else if ((event.key === "Delete" || event.key === "Backspace") && hasSelection) actions.remove();
    else if (event.key === "]" && hasSelection) actions.layer("up");
    else if (event.key === "[" && hasSelection) actions.layer("down");
    else if (event.key === "Escape") {
      editing.select([]);
      editing.setScope(null);
    } else if (arrow && hasSelection) {
      const by = event.shiftKey ? 10 : 1;
      const nodes = changeAll(doc.nodes, selection, (node) => {
        const pose = editing.seen(node);
        return editing.reposed(node, { x: pose.x + arrow[0] * by, y: pose.y + arrow[1] * by });
      });
      editing.set({ ...doc, nodes });
    } else return;
    event.preventDefault();
  });

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onKeyDown]);
}
