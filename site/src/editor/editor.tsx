import {
  type Asset,
  blank,
  byId,
  type Doc,
  docFromRig,
  newId,
  type Rig,
  renamedAssets,
  rigById,
} from "@vastamaki/assets";
import { useCallback, useEffect, useRef, useState } from "react";
import { fromLink, fromPiece, loadDocs, openId, type SavedDoc, saveDocs, setOpenId } from "./store";
import { Workspace } from "./workspace";

function parseStart(start: string): { piece: string } | { rig: string } | { link: string } | null {
  const rig = /^\?rig=(.+)$/.exec(start)?.[1];
  if (rig) return { rig: renamedAssets[rig] ?? rig };
  const piece = /^\?(?:remix|add)=(.+)$/.exec(start)?.[1];
  if (piece) return { piece };
  return start && !start.startsWith("?") ? { link: start } : null;
}

let handled = "";

export function Editor({ start }: { start: string }) {
  const [list, setList] = useState<SavedDoc[]>(loadDocs);
  const [id, setId] = useState(() => {
    const last = openId();
    return list.find((one) => one.id === last)?.id ?? list[0]?.id ?? null;
  });
  const open = useCallback((next: string) => {
    setOpenId(next);
    setId(next);
  }, []);

  const adopt = useCallback(
    (doc: Doc) => {
      const id = newId();
      setList((was) => {
        const taken = new Set(was.map((one) => one.doc.name));
        let name = doc.name;
        for (let nth = 2; taken.has(name); nth++) name = `${doc.name} ${nth}`;
        const now = [{ id, doc: { ...doc, name }, updated: Date.now() }, ...was];
        saveDocs(now);
        return now;
      });
      open(id);
    },
    [open],
  );

  const pending = handled !== start && parseStart(start) !== null;

  useEffect(() => {
    if (!start) handled = "";
    if (!start || handled === start) return;
    handled = start;
    const request = parseStart(start);
    if (!request) return;
    const clean = () => {
      history.replaceState(null, "", `${location.pathname}${location.search}#/edit`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    };
    if ("rig" in request) {
      const rig = (rigById as Record<string, Rig | undefined>)[request.rig];
      // a rig that is not in the kit (an old or mistyped link) opens nothing new
      if (rig) adopt(docFromRig(rig));
      clean();
    } else if ("piece" in request) {
      const asset = (byId as Record<string, Asset | undefined>)[request.piece];
      adopt(asset ? fromPiece(asset) : blank());
      clean();
    } else
      fromLink(request.link).then((doc) => {
        adopt(doc ?? blank());
        clean();
      });
  }, [start, adopt]);

  const save = useCallback((which: string, doc: Doc) => {
    setList((was) => {
      const now = was.map((one) => (one.id === which ? { ...one, doc, updated: Date.now() } : one));
      saveDocs(now);
      return now;
    });
  }, []);

  const remove = (which: string) => {
    const now = list.filter((one) => one.id !== which);
    saveDocs(now);
    setList(now);
    if (which === id) setId(now[0]?.id ?? null);
  };

  const current = list.find((one) => one.id === id);

  const creating = useRef(false);
  useEffect(() => {
    if (current) creating.current = false;
    else if (!pending && !creating.current) {
      creating.current = true;
      adopt(blank());
    }
  }, [current, pending, adopt]);
  if (!current) return null;

  return (
    <Workspace
      key={current.id}
      saved={current}
      list={list}
      onSave={save}
      onOpen={open}
      onNew={() => adopt(blank())}
      onAdopt={adopt}
      onRemove={remove}
    />
  );
}
