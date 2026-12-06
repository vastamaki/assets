import {
  ArrowDown01Icon,
  Cursor01Icon,
  Download04Icon,
  PencilEdit02Icon,
  PenTool03Icon,
  Redo02Icon,
  Undo02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type Doc, docToSvg, docToTsx, groundOf, parseDoc, shadowsOf } from "@vastamaki/assets";
import type { ReactNode } from "react";
import { IconButton } from "@/components/ui";
import { copy, download } from "@/lib/files";
import { pickTool } from "./actions";
import { useEditing } from "./context";
import { Menu, MenuItem, Submenu } from "./menu";
import { toLink } from "./store";

function ToolButton({
  label,
  hint,
  pressed,
  onClick,
  children,
}: {
  label: string;
  hint: string;
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={`${label} (${hint})`}
      aria-pressed={pressed}
      onClick={onClick}
      className="inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium text-muted transition-colors hover:text-ink aria-pressed:bg-ink aria-pressed:text-bg [&_svg]:size-4"
    >
      {children}
    </button>
  );
}

export function Tools() {
  const editing = useEditing();
  const { tool } = editing;
  return (
    <div
      className="flex items-center gap-0.5 rounded-full border border-line bg-surface p-1"
      role="toolbar"
      aria-label="Tools"
    >
      <ToolButton label="Select" hint="V" pressed={tool === "select"} onClick={() => pickTool(editing, "select")}>
        <HugeiconsIcon icon={Cursor01Icon} />
        Select
      </ToolButton>
      <ToolButton label="Draw" hint="D" pressed={tool === "pencil"} onClick={() => pickTool(editing, "pencil")}>
        <HugeiconsIcon icon={PencilEdit02Icon} />
        Draw
      </ToolButton>
      <ToolButton
        label="Pen: click where each corner goes"
        hint="P"
        pressed={tool === "pen"}
        onClick={() => pickTool(editing, "pen")}
      >
        <HugeiconsIcon icon={PenTool03Icon} />
        Pen
      </ToolButton>
    </div>
  );
}

export function UndoRedo() {
  const { undo, redo, canUndo, canRedo } = useEditing();
  return (
    <div className="flex items-center">
      <IconButton label="Undo" disabled={!canUndo} onClick={undo}>
        <HugeiconsIcon icon={Undo02Icon} />
      </IconButton>
      <IconButton label="Redo" disabled={!canRedo} onClick={redo}>
        <HugeiconsIcon icon={Redo02Icon} />
      </IconButton>
    </div>
  );
}

function exportBox(doc: Doc): [number, number, number, number] {
  const box = document.querySelector<SVGGElement>("[data-sheet]")?.getBBox();
  if (!box?.width || !box.height) return [0, 0, doc.w, doc.h];
  const shadows = shadowsOf(doc);
  const x0 = Math.min(box.x, ...shadows.map((one) => one.cx - one.rx));
  const x1 = Math.max(box.x + box.width, ...shadows.map((one) => one.cx + one.rx));
  const y1 = Math.max(box.y + box.height, ...shadows.map((one) => one.cy + one.ry));
  const pad = 8;
  return [Math.floor(x0 - pad), Math.floor(box.y - pad), Math.ceil(x1 - x0 + pad * 2), Math.ceil(y1 - box.y + pad * 2)];
}

const fileName = (doc: Doc) =>
  doc.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "asset";

const toSvg = (doc: Doc) => docToSvg(doc, { trim: exportBox(doc) });

export const saveSvg = (doc: Doc) => download(`${fileName(doc)}.svg`, toSvg(doc));

export function SaveMenu({
  done,
  onDone,
  onOpenFile,
}: {
  done: string | null;
  onDone: (what: string) => void;
  onOpenFile: (doc: Doc) => void;
}) {
  const { doc } = useEditing();
  const file = fileName(doc);
  return (
    <div className="flex items-center rounded-full bg-ink text-bg">
      <button
        type="button"
        onClick={() => {
          saveSvg(doc);
          onDone("Saved");
        }}
        className="inline-flex h-10 items-center gap-2 rounded-l-full pr-3 pl-4 text-sm font-medium whitespace-nowrap hover:opacity-85 [&_svg]:size-4"
      >
        <HugeiconsIcon icon={Download04Icon} />
        {done ?? "Save SVG"}
      </button>
      <Menu
        label="Other ways to save"
        align="right"
        plain
        button={
          <span className="inline-flex h-10 items-center rounded-r-full border-l border-bg/25 pr-3 pl-2 hover:opacity-85 [&_svg]:size-4">
            <HugeiconsIcon icon={ArrowDown01Icon} />
          </span>
        }
      >
        {(close) => {
          const act = (what: string, run: () => unknown) => async () => {
            await run();
            onDone(what);
            close();
          };
          return (
            <div className="text-ink">
              <Submenu label="Copy">
                <MenuItem onClick={act("Copied", () => copy(toSvg(doc)))}>SVG</MenuItem>
                <MenuItem
                  onClick={act("Copied", () => copy(docToTsx(doc, [doc.w / 2, groundOf(doc)])))}
                  hint="To add it to the kit"
                >
                  React component
                </MenuItem>
                <MenuItem
                  onClick={act("Link copied", async () =>
                    copy(`${location.origin}${location.pathname}#/edit/${await toLink(doc)}`),
                  )}
                  hint="Opens as a copy for whoever has it"
                >
                  Link
                </MenuItem>
              </Submenu>
              <Submenu label="Save">
                <MenuItem onClick={act("Saved", () => saveSvg(doc))}>SVG</MenuItem>
                <MenuItem
                  onClick={act("Saved", () => download(`${file}-dark.svg`, toSvg({ ...doc, dark: true })))}
                  hint="The same asset in the dark colours"
                >
                  Dark SVG
                </MenuItem>
                <MenuItem
                  onClick={act("Saved", () => download(`${file}.json`, JSON.stringify(doc), "application/json"))}
                  hint="To open here again, or on another computer"
                >
                  Drawing file
                </MenuItem>
              </Submenu>
              <div className="mt-1 border-t border-line pt-1">
                <label className="flex min-h-9 cursor-pointer items-center rounded-md px-2 text-sm hover:bg-sunk">
                  Open a drawing file
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="sr-only"
                    onChange={async (event) => {
                      const opened = parseDoc((await event.target.files?.[0]?.text()) ?? "");
                      if (opened) onOpenFile(opened);
                      else window.alert("That file is not a drawing from this editor.");
                      close();
                    }}
                  />
                </label>
              </div>
            </div>
          );
        }}
      </Menu>
    </div>
  );
}
