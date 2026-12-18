import {
  type Asset,
  blank,
  type Doc,
  docFromRig,
  groundOf,
  type KitNode,
  newId,
  parseDoc,
  type Rig,
  still,
} from "@vastamaki/assets";
import { remix } from "./remix";

export interface SavedDoc {
  id: string;
  doc: Doc;
  updated: number;
}

const DOCS = "drawings";
const OPEN = "drawing";

/**
 * Rigs kept by the rig editor that came before: each becomes a drawing that
 * moves as it did, once, and the old keys go.
 */
function bringOldRigs(): SavedDoc[] {
  try {
    const old = JSON.parse(localStorage.getItem("rigs") ?? "[]") as { rig?: Rig; updated?: number }[];
    const docs = old.flatMap((one): SavedDoc[] => {
      if (!one?.rig || !Array.isArray(one.rig.parts) || !one.rig.parts.length) return [];
      try {
        return [{ id: newId(), doc: docFromRig(one.rig), updated: one.updated ?? Date.now() }];
      } catch {
        return [];
      }
    });
    localStorage.removeItem("rigs");
    localStorage.removeItem("rig");
    return docs;
  } catch {
    return [];
  }
}

export function loadDocs(): SavedDoc[] {
  if (localStorage.getItem("rigs") !== null) {
    const brought = bringOldRigs();
    if (brought.length) {
      try {
        const was = JSON.parse(localStorage.getItem(DOCS) ?? "[]") as SavedDoc[];
        saveDocs([...brought, ...was]);
      } catch {}
    }
  }
  try {
    const list = JSON.parse(localStorage.getItem(DOCS) ?? "[]") as SavedDoc[];
    return list.flatMap((one) => {
      const doc = parseDoc(JSON.stringify(one.doc));
      return doc ? [{ ...one, doc }] : [];
    });
  } catch {
    return [];
  }
}

export function saveDocs(list: SavedDoc[]) {
  try {
    localStorage.setItem(DOCS, JSON.stringify(list));
  } catch {}
}

export const openId = () => localStorage.getItem(OPEN);
export const setOpenId = (id: string) => localStorage.setItem(OPEN, id);

export async function toLink(doc: Doc): Promise<string> {
  const squeezed = new Blob([JSON.stringify(doc)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const bytes = new Uint8Array(await new Response(squeezed).arrayBuffer());
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function fromLink(text: string): Promise<Doc | null> {
  try {
    const bytes = Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (letter) => letter.charCodeAt(0));
    const opened = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return parseDoc(await new Response(opened).text());
  } catch {
    return null;
  }
}

type Place = [KitNode["asset"], number, number, number];

export function example(): Doc {
  const places: Place[] = [
    ["birds", 330, 78, 1.1],
    ["cloud", 150, 120, 1.2],
    ["mountain", 668, 214, 0.8],
    ["mountain", 566, 222, 1.15],
    ["tree-spruce-a", 58, 262, 1.5],
    ["tree-pine-a", 96, 244, 1.5],
    ["tree-blossom-b", 136, 262, 1.3],
    ["tree-pine-b", 452, 300, 1.5],
    ["tree-spruce-a", 486, 312, 1.6],
    ["tree-spruce-b", 716, 316, 1.5],
    ["tree-pine-a", 748, 334, 1.6],
    ["lake", 236, 318, 1],
    ["smoke", 623, 262, 1.2],
    ["cabin", 606, 330, 1.7],
    ["woodpile", 664, 334, 1.3],
    ["lantern", 548, 344, 1.2],
    ["tree-blossom-a", 690, 372, 1.5],
    ["sprig-grass", 392, 372, 1.4],
    ["log", 524, 398, 1.3],
    ["campfire", 486, 400, 1.5],
    ["hiker", 420, 404, 1.3],
    ["sprig-rock", 96, 416, 1.5],
    ["sprig-flower", 330, 426, 1.6],
    ["sprig-mushroom", 610, 420, 1.6],
    ["sprig-grass", 742, 424, 1.4],
  ];
  const nodes: KitNode[] = places.map(([asset, x, y, scale]) => ({
    ...still,
    id: newId(),
    kind: "kit",
    name: asset,
    asset,
    x,
    y,
    scale,
    keys: [],
  }));
  for (const [name, dx, dy] of [
    ["cloud", 22, -4],
    ["birds", -16, 5],
  ] as const) {
    const node = nodes.find((one) => one.asset === name) as KitNode;
    const pose = { x: node.x, y: node.y, rotate: 0, scale: node.scale, opacity: 1 };
    node.keys = [
      { ...pose, t: 0, ease: "ease" },
      { ...pose, x: pose.x + dx, y: pose.y + dy, t: 3, ease: "ease" },
      { ...pose, t: 6, ease: "ease" },
    ];
  }
  return { ...blank("Cabin by the lake", 800, 460), duration: 6, shadow: false, nodes };
}

export function fromPiece(asset: Asset): Doc {
  const [x, y, w, h] = asset.viewBox;
  const wide = Math.max(140, Math.ceil((w + 56) / 20) * 20);
  const tall = Math.max(
    Math.ceil((wide * 0.72) / 10) * 10,
    Math.ceil((-y + 24) / 0.82 / 10) * 10,
    Math.ceil((y + h + 12) / 0.18 / 10) * 10,
  );
  const doc = { ...blank(`My ${asset.name.toLowerCase()}`, wide, tall), shadow: false };
  const dx = Math.round((wide / 2 - (x + w / 2)) / 5) * 5;
  const dy = groundOf(doc);
  const there = <P extends { x: number; y: number }>(pose: P): P => ({ ...pose, x: pose.x + dx, y: pose.y + dy });
  return { ...doc, nodes: remix(asset).map((node) => ({ ...there(node), keys: node.keys.map(there) })) };
}
