import {
  type Asset,
  boundsOf,
  change,
  type Doc,
  find,
  type GroupNode,
  groundOf,
  moved,
  type Node,
  newId,
  type Paint,
  type Pose,
  poseAt,
  poseOn,
  stepPosed,
  still,
} from "@vastamaki/assets";
import { useCallback, useEffect, useState } from "react";
import { useDone, useEvent } from "@/lib/hooks";
import { addNodes, selectionActions } from "./actions";
import { AssetMenu } from "./asset-menu";
import { Canvas } from "./canvas";
import { type Editing, EditingContext, type Tool } from "./context";
import { useHistory } from "./history";
import { Motion } from "./motion";
import { remix } from "./remix";
import { useShortcuts } from "./shortcuts";
import { Side } from "./side";
import type { SavedDoc } from "./store";
import { type Block, fromBlock } from "./style";
import { SaveMenu, saveSvg, Tools, UndoRedo } from "./toolbar";
import { Tray } from "./tray";

function useClock(playing: boolean): number {
  const [time, setTime] = useState(0);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let before = performance.now();
    const tick = (at: number) => {
      const passed = Math.min(0.1, (at - before) / 1000);
      before = at;
      setTime((was) => (was + passed) % 3600);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setTime(0);
    };
  }, [playing]);
  return time;
}

export function Workspace({
  saved,
  list,
  onSave,
  onOpen,
  onNew,
  onAdopt,
  onRemove,
}: {
  saved: SavedDoc;
  list: SavedDoc[];
  onSave: (id: string, doc: Doc) => void;
  onOpen: (id: string) => void;
  onNew: () => void;
  onAdopt: (doc: Doc) => void;
  onRemove: (id: string) => void;
}) {
  const history = useHistory(saved.doc);
  const { doc, set } = history;
  const [selection, setSelection] = useState<string[]>([]);
  const [scope, setScope] = useState<string | null>(null);
  const [shaping, setShapingId] = useState<string | null>(null);
  const [point, setPoint] = useState<number | null>(null);
  const [tool, setTool] = useState<Tool>(doc.nodes.length ? "select" : "pencil");
  const [playing, setPlaying] = useState(false);
  const [posing, setPosing] = useState<{ id: string; index: number } | null>(null);
  const [colour, setColour] = useState<Paint>("paper");
  const [done, setDone] = useDone();
  const time = useClock(playing);

  useEffect(() => {
    if (doc === saved.doc) return;
    const timer = setTimeout(() => onSave(saved.id, doc), 300);
    return () => clearTimeout(timer);
  }, [doc, saved.id, saved.doc, onSave]);

  const setShaping = useCallback((id: string | null) => {
    setShapingId(id);
    setPoint(null);
  }, []);

  const select = useCallback((ids: string[]) => {
    setSelection(ids);
    setPosing((was) => (was && ids.length === 1 && ids[0] === was.id ? was : null));
  }, []);

  const only = selection.length === 1 && selection[0] ? find(doc.nodes, selection[0]) : undefined;
  const step = !playing && posing && only?.id === posing.id && only.keys[posing.index] ? posing.index : null;

  const seen = useEvent((node: Node): Pose => {
    if (playing) return poseOn(node, time);
    const key = step !== null && node.id === posing?.id ? node.keys[step] : undefined;
    return key ?? poseAt(node, 0);
  });
  const reposed = useEvent(
    (node: Node, patch: Partial<Pose>): Node =>
      step !== null && node.id === posing?.id ? stepPosed(node, step, patch) : moved(node, seen(node), patch),
  );
  const edit: Editing["edit"] = useEvent((id, to, moving) => set({ ...doc, nodes: change(doc.nodes, id, to) }, moving));
  const pose: Editing["pose"] = useEvent((id, patch, moving) => edit(id, (node) => reposed(node, patch), moving));

  const state: Omit<Editing, "actions"> = {
    ...history,
    edit,
    pose,
    seen,
    reposed,
    selection,
    select,
    scope,
    setScope,
    shaping,
    setShaping,
    point,
    setPoint,
    tool,
    setTool,
    clock: time,
    playing,
    setPlaying,
    step,
    setStep: (index) => {
      const id = selection.length === 1 ? selection[0] : undefined;
      setPosing(index === null || !id ? null : { id, index });
      if (index !== null) setPlaying(false);
    },
    openStep: (id, index) => {
      setSelection([id]);
      setPosing({ id, index });
      setPlaying(false);
    },
    colour,
    setColour,
  };
  const editing: Editing = { ...state, actions: selectionActions(state) };

  useShortcuts(editing, () => {
    saveSvg(doc);
    setDone("Saved");
  });

  const addShape = useEvent((block: Block) => {
    const shape = fromBlock(block, doc.w / 2, 0, colour);
    addNodes(editing, [{ ...shape, y: groundOf(doc) - boundsOf(shape)[3] }]);
  });
  const addPiece = useEvent((asset: Asset) => {
    const group: GroupNode = {
      ...still,
      id: newId(),
      kind: "group",
      name: asset.name,
      keys: [],
      x: Math.round(doc.w / 10) * 5,
      y: groundOf(doc),
      children: remix(asset),
    };
    addNodes(editing, [group]);
  });

  return (
    <EditingContext.Provider value={editing}>
      <main className="flex min-h-0 flex-1 flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-none">
        <div className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-line px-2 py-1.5">
          <div className="min-w-0 lg:w-[248px] lg:shrink-0">
            <AssetMenu
              list={list}
              current={saved.id}
              onOpen={onOpen}
              onNew={onNew}
              onDuplicate={() => onAdopt({ ...doc, name: `${doc.name} copy` })}
              onRemove={() => window.confirm(`Delete "${doc.name}"? This cannot be undone.`) && onRemove(saved.id)}
            />
          </div>
          <Tools />
          <UndoRedo />
          <div className="ml-auto flex items-center gap-2">
            <SaveMenu done={done} onDone={setDone} onOpenFile={onAdopt} />
          </div>
        </div>

        <div className="grid min-h-0 flex-1 lg:grid-cols-[264px_minmax(0,1fr)_288px] lg:grid-rows-[minmax(0,1fr)]">
          <aside
            className="flex max-h-[28rem] min-h-0 flex-col border-t border-line lg:max-h-none lg:border-t-0 lg:border-r"
            aria-label="What to add, and the parts of this asset"
          >
            <Tray onShape={addShape} onBorrow={addPiece} />
          </aside>

          <section className="order-first flex min-w-0 flex-col pt-4 lg:order-none" aria-label="Drawing">
            <Canvas />
            <Motion />
          </section>

          <aside
            className="min-h-0 overflow-y-auto border-t border-line p-5 lg:border-t-0 lg:border-l"
            aria-label="What is chosen"
          >
            <Side />
          </aside>
        </div>
      </main>
    </EditingContext.Provider>
  );
}
