import {
  Copy01Icon,
  Delete02Icon,
  FlipHorizontalIcon,
  GroupItemsIcon,
  LayerBringToFrontIcon,
  LayerSendToBackIcon,
  Link01Icon,
  PenTool03Icon,
  ScissorIcon,
  UngroupItemsIcon,
  Unlink01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { bendable, find, type Node, shaded, shadowsOf, unhang } from "@vastamaki/assets";
import type { ReactNode } from "react";
import { changeAll } from "./actions";
import { useEditing } from "./context";
import { Among, Slider, stopName } from "./controls";
import { ROUND, rounded, turns } from "./geometry";
import { colourOf, isLine, isShape, outlined, swatches, tinted, visibilityOf, withAttr, withVisibility } from "./style";

function ActionButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm transition-colors hover:bg-sunk [&_svg]:size-4 [&_svg]:text-muted"
    >
      {children}
      {label}
    </button>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="mt-3 flex cursor-pointer items-center justify-between text-sm">
      {label}
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-[var(--accent)]"
      />
    </label>
  );
}

const Heading = ({ children }: { children: ReactNode }) => (
  <h2 className="m-0 mb-2.5 text-sm font-normal text-muted">{children}</h2>
);

const shortcutHints: [string, string][] = [
  ["V", "Select"],
  ["D", "Draw"],
  ["P", "Pen"],
  ["Space", "Play"],
  ["⌘A", "Select all"],
  ["⌘C ⌘V", "Copy, paste"],
  ["⌘Z", "Undo"],
  ["[ ]", "Back, forward"],
  ["⌫", "Delete"],
];

function NothingSelected() {
  return (
    <div>
      <h2 className="m-0 font-display text-lg font-bold tracking-tight">Nothing chosen</h2>
      <p className="m-0 mt-2 text-sm leading-relaxed text-muted">
        Click a part on the sheet to colour it, turn it, or make it move. Its settings show here.
      </p>
      <dl className="m-0 mt-6 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-sm">
        {shortcutHints.map(([key, does]) => (
          <div key={key} className="contents">
            <dt>
              <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-line bg-surface px-1.5 font-sans text-xs text-muted">
                {key}
              </kbd>
            </dt>
            <dd className="m-0 text-muted">{does}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Side() {
  const editing = useEditing();
  const { doc, selection, actions } = editing;
  const nodes = selection.flatMap((id) => find(doc.nodes, id) ?? []);
  const node = nodes[0];

  if (!node) return <NothingSelected />;

  const one = nodes.length === 1;
  const each = (to: (node: Node) => Node, moving = false) =>
    editing.set({ ...doc, nodes: changeAll(doc.nodes, selection, to) }, moving);
  const colour = colourOf(node);
  const paintable = nodes.some((each) => each.kind !== "kit" && each.kind !== "raw");
  const path = one && node.kind === "path" ? node : null;
  const reshaped = path && editing.shaping === path.id && editing.point !== null ? editing.point : null;
  const corners = path
    ? path.points.flatMap((_, index) =>
        turns(path.points, index, path.closed) && (reshaped === null || reshaped === index) ? [index] : [],
      )
    : [];
  const most = path
    ? Math.max(
        ROUND,
        ...corners.map((index) => {
          const count = path.points.length;
          const at = path.points[index];
          const sides = [path.points[(index - 1 + count) % count], path.points[(index + 1) % count]];
          return Math.min(...sides.map((side) => (at && side ? Math.hypot(side.x - at.x, side.y - at.y) : 0))) / 2;
        }),
      )
    : 0;
  const lined = one && isShape(node) && node.stroke !== "none" && node.width > 0 ? node : null;
  const opacity = editing.seen(node).opacity;
  return (
    <div className="space-y-7">
      {one && node.kind === "text" && (
        <section>
          <Heading>Lettering</Heading>
          <input
            aria-label="What it says"
            value={node.text}
            maxLength={60}
            onFocus={editing.mark}
            onChange={(event) =>
              editing.edit(node.id, (was) => (was.kind === "text" ? { ...was, text: event.target.value } : was), true)
            }
            className="a-hand h-9 w-full rounded-lg border border-line bg-sheet px-2.5 text-lg outline-none focus:border-ink"
          />
          <div className="mt-3">
            <Slider
              label="Size"
              min={8}
              max={48}
              value={node.size}
              shown={`${Math.round(node.size)}`}
              onChange={(size) =>
                editing.edit(node.id, (was) => (was.kind === "text" ? { ...was, size: Math.round(size) } : was), true)
              }
            />
          </div>
        </section>
      )}
      {paintable && (
        <section className="a-scene">
          <Heading>Colour</Heading>
          <div className="grid grid-cols-7 gap-2">
            <button
              type="button"
              aria-label="No colour"
              title="No colour"
              aria-pressed={colour === "none"}
              onClick={() => {
                editing.setColour("none");
                each((was) => tinted(was, "none"));
              }}
              className="checker aspect-square rounded-full border border-line aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-ink"
              style={{ backgroundSize: "8px 8px" }}
            />
            {swatches.map((name) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                title={name}
                aria-pressed={colour === name}
                onClick={() => {
                  editing.setColour(name);
                  each((was) => tinted(was, name));
                }}
                className="aspect-square rounded-full border border-line transition-transform hover:scale-110 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-ink"
                style={{ background: `var(--a-${name})` }}
              />
            ))}
          </div>
          {one && node.kind === "rect" && (
            <div className="mt-3">
              <Slider
                label="Roundness"
                min={0}
                max={Math.max(1, Math.min(node.w, node.h) / 2)}
                value={Math.min(node.r, Math.min(node.w, node.h) / 2)}
                onChange={(r) => each((was) => (was.kind === "rect" ? { ...was, r: Math.round(r) } : was), true)}
              />
            </div>
          )}
          {path && corners.length > 0 && (
            <div className="mt-3">
              <Slider
                label={reshaped === null ? "Round corners" : "Round this corner"}
                min={0}
                max={Math.round(most)}
                value={Math.min(most, Math.max(0, ...corners.map((index) => path.points[index]?.r ?? 0)))}
                onChange={(r) =>
                  editing.edit(
                    path.id,
                    (was) =>
                      was.kind === "path"
                        ? {
                            ...was,
                            points: was.points.map((point, index) =>
                              corners.includes(index) ? rounded(point, Math.round(r)) : point,
                            ),
                          }
                        : was,
                    true,
                  )
                }
              />
            </div>
          )}
          {one && isShape(node) && !isLine(node) && colour !== "none" && (
            <Toggle
              label="Outline"
              checked={node.stroke !== "none"}
              onChange={(on) => each((was) => outlined(was, on))}
            />
          )}
          {lined && (
            <>
              <div className="mt-3">
                <Slider
                  label="Line"
                  min={0.5}
                  max={6}
                  value={lined.width}
                  shown={`${lined.width}`}
                  onChange={(width) =>
                    each((was) => ("width" in was ? { ...was, width: Math.round(width * 2) / 2 } : was), true)
                  }
                />
              </div>
              <Toggle
                label="Dashed"
                checked={!!lined.attrs?.["stroke-dasharray"]}
                onChange={(on) =>
                  each((was) =>
                    withAttr(
                      was,
                      "stroke-dasharray",
                      on ? `${lined.width * 3} ${Math.round(lined.width * 26) / 10}` : undefined,
                    ),
                  )
                }
              />
            </>
          )}
        </section>
      )}

      {one && (
        <section>
          <Heading>Look</Heading>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="shrink-0 whitespace-nowrap">Visible in</span>
            <Among
              quiet
              label="When it shows"
              value={visibilityOf(node)}
              options={[
                { value: "always", label: "Both" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              onChange={(visibility) => each((was) => withVisibility(was, visibility))}
            />
          </div>
          {doc.nodes.includes(node) && !shaded(node) && (
            <Toggle
              label="Shadow on the ground"
              checked={shadowsOf(doc).some((cast) => cast.id === node.id)}
              onChange={(shadow) => editing.edit(node.id, (was) => ({ ...was, shadow }))}
            />
          )}
          <div className="mt-3">
            <Slider
              label={editing.step === null ? "Fade" : `Fade at ${stopName(editing.step).toLowerCase()}`}
              min={0}
              max={1}
              value={1 - opacity}
              shown={`${Math.round((1 - opacity) * 100)}%`}
              onChange={(through) => editing.pose(node.id, { opacity: Math.round((1 - through) * 100) / 100 }, true)}
            />
          </div>
        </section>
      )}

      <section>
        <Heading>{one ? "Arrange" : `Arrange these ${nodes.length} parts`}</Heading>
        <div className="-mx-2">
          {one && node.kind === "path" && (
            <ActionButton
              label="Reshape"
              onClick={() => {
                editing.setTool("select");
                editing.setShaping(node.id);
              }}
            >
              <HugeiconsIcon icon={PenTool03Icon} />
            </ActionButton>
          )}
          {one &&
            bendable(doc, node) &&
            (() => {
              const on = node.bend?.hang ? doc.nodes.find((each) => each.id === node.bend?.hang?.on) : undefined;
              return on ? (
                <ActionButton label={`Let go of ${on.name}`} onClick={() => editing.set(unhang(doc, node.id))}>
                  <HugeiconsIcon icon={Unlink01Icon} />
                </ActionButton>
              ) : (
                <ActionButton
                  label={editing.hanging === node.id ? "Now click what it hangs on…" : "Hang on another drawing"}
                  onClick={() => editing.setHanging(editing.hanging === node.id ? null : node.id)}
                >
                  <HugeiconsIcon icon={Link01Icon} />
                </ActionButton>
              );
            })()}
          {one && node.kind === "kit" && (
            <ActionButton label="Break into parts to edit" onClick={actions.remix}>
              <HugeiconsIcon icon={ScissorIcon} />
            </ActionButton>
          )}
          {one && node.kind === "group" && (
            <ActionButton label="Ungroup" onClick={actions.ungroup}>
              <HugeiconsIcon icon={UngroupItemsIcon} />
            </ActionButton>
          )}
          {!one && (
            <ActionButton label="Group" onClick={actions.group}>
              <HugeiconsIcon icon={GroupItemsIcon} />
            </ActionButton>
          )}
          {one && (
            <>
              <ActionButton label="Bring forward" onClick={() => actions.layer("up")}>
                <HugeiconsIcon icon={LayerBringToFrontIcon} />
              </ActionButton>
              <ActionButton label="Send back" onClick={() => actions.layer("down")}>
                <HugeiconsIcon icon={LayerSendToBackIcon} />
              </ActionButton>
            </>
          )}
          <ActionButton label="Add a mirrored copy" onClick={actions.mirror}>
            <HugeiconsIcon icon={FlipHorizontalIcon} />
          </ActionButton>
          <ActionButton label="Duplicate" onClick={actions.duplicate}>
            <HugeiconsIcon icon={Copy01Icon} />
          </ActionButton>
          <ActionButton label="Delete" onClick={actions.remove}>
            <HugeiconsIcon icon={Delete02Icon} />
          </ActionButton>
        </div>
      </section>
    </div>
  );
}
