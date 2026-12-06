import { Add01Icon, Copy01Icon, Delete02Icon, MoreHorizontalIcon, UnfoldMoreIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type Doc, docToSvg, drawnBox } from "@vastamaki/assets";
import { useMemo, useState } from "react";
import { useEditing } from "./context";
import { Menu, MenuItem } from "./menu";
import type { SavedDoc } from "./store";

function Thumb({ doc }: { doc: Doc }) {
  const html = useMemo(() => {
    const [x0, y0, x1, y1] = drawnBox(doc);
    const trim = x1 > x0 && y1 > y0 ? ([x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 18] as const) : undefined;
    return docToSvg({ ...doc, ground: "none" }, { animate: false, live: true, trim });
  }, [doc]);
  return (
    <span
      className="a-scene block h-full w-full [&_svg]:block [&_svg]:h-full [&_svg]:w-full"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: markup generated from the drawing's own data
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

interface AssetMenuProps {
  list: SavedDoc[];
  current: string;
  onOpen: (id: string) => void;
  onNew: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function AssetList({
  list,
  current,
  onOpen,
  onNew,
  onDuplicate,
  onRemove,
  close,
}: AssetMenuProps & { close: () => void }) {
  const editing = useEditing();
  const { doc } = editing;
  const [more, setMore] = useState<string | null>(null);
  return (
    <>
      <p className="m-0 px-2 pt-1 pb-1.5 text-xs text-muted">Your assets</p>
      <div className="max-h-96 overflow-y-auto">
        {list.map((saved) => {
          const open = saved.id === current;
          const shown = open ? doc : saved.doc;
          return (
            <div key={saved.id}>
              <div
                className={`flex items-center rounded-lg transition-colors hover:bg-sunk ${open ? "bg-sunk/60" : ""}`}
              >
                <button
                  type="button"
                  aria-current={open ? "true" : undefined}
                  onClick={() => {
                    if (!open) onOpen(saved.id);
                    close();
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 text-left text-sm"
                >
                  <span className="block h-9 w-12 shrink-0 rounded-md bg-sheet p-0.5">
                    <Thumb doc={shown} />
                  </span>
                  <span className={`min-w-0 flex-1 truncate ${open ? "font-medium" : ""}`}>{shown.name}</span>
                </button>
                <button
                  type="button"
                  aria-label={`More for ${shown.name}`}
                  title="Rename, duplicate, delete"
                  aria-expanded={more === saved.id}
                  onClick={() => {
                    if (!open) onOpen(saved.id);
                    setMore(more === saved.id ? null : saved.id);
                  }}
                  className="mr-1 flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-line/60 hover:text-ink"
                >
                  <HugeiconsIcon icon={MoreHorizontalIcon} className="size-4" />
                </button>
              </div>
              {more === saved.id && open && (
                <div className="mt-1 mb-1.5 ml-3 border-l border-line pl-2">
                  <label className="block px-2 pt-1 pb-1.5">
                    <span className="mb-1 block text-xs text-muted">Name</span>
                    <input
                      value={doc.name}
                      maxLength={60}
                      onChange={(event) => editing.set({ ...doc, name: event.target.value })}
                      onKeyDown={(event) => event.key === "Enter" && setMore(null)}
                      className="h-9 w-full rounded-lg border border-line bg-bg px-2.5 text-sm"
                    />
                  </label>
                  <MenuItem
                    onClick={() => {
                      onDuplicate();
                      close();
                    }}
                  >
                    <HugeiconsIcon icon={Copy01Icon} />
                    Duplicate
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      close();
                      onRemove();
                    }}
                  >
                    <HugeiconsIcon icon={Delete02Icon} />
                    Delete
                  </MenuItem>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-1 border-t border-line pt-1">
        <MenuItem
          onClick={() => {
            onNew();
            close();
          }}
        >
          <HugeiconsIcon icon={Add01Icon} />
          New asset
        </MenuItem>
      </div>
    </>
  );
}

export function AssetMenu(props: AssetMenuProps) {
  const { doc } = useEditing();
  return (
    <Menu
      plain
      label="Your assets"
      className="min-w-0"
      button={
        <span className="flex h-10 items-center gap-2.5 rounded-xl pr-2 pl-1.5 transition-colors hover:bg-sunk">
          <span className="block size-8 shrink-0 rounded-lg bg-sheet p-0.5">
            <Thumb doc={doc} />
          </span>
          <span className="min-w-0 flex-1 truncate font-display font-bold tracking-tight">{doc.name}</span>
          <HugeiconsIcon icon={UnfoldMoreIcon} className="size-4 shrink-0 text-muted" />
        </span>
      }
    >
      {(close) => <AssetList {...props} close={close} />}
    </Menu>
  );
}
