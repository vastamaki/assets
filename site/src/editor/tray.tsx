import { type Asset, assets, type Shape, shapeAttrs } from "@vastamaki/assets";
import { createElement, memo, useState } from "react";
import { Art } from "@/components/art";
import { useEditing } from "./context";
import { Among } from "./controls";
import { NoParts, Parts } from "./parts";
import { type Block, blocks } from "./style";

const kitPieces = assets.filter((asset) => asset.category !== "marks");

const KitPieces = memo(function KitPieces({ onPick }: { onPick: (asset: Asset) => void }) {
  return (
    <div className="grid gap-1 grid-cols-[repeat(auto-fill,minmax(56px,1fr))]">
      {kitPieces.map((asset) => (
        <button
          key={asset.id}
          type="button"
          title={asset.name}
          aria-label={asset.name}
          onClick={() => onPick(asset)}
          className="flex aspect-square items-center justify-center rounded-xl transition-colors hover:bg-surface"
        >
          <Art asset={asset} w={42} h={38} most={1.5} motion={null} resting />
        </button>
      ))}
    </div>
  );
});

const camelCase = (name: string) => name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

const Shapes = memo(function Shapes({ onPick }: { onPick: (block: Block) => void }) {
  return (
    <div className="a-scene grid grid-cols-6 gap-1">
      {blocks.map((block) => (
        <button
          key={block.name}
          type="button"
          title={block.name}
          aria-label={`Add ${/^[aeiou]/i.test(block.name) ? "an" : "a"} ${block.name.toLowerCase()}`}
          onClick={() => onPick(block)}
          className="flex aspect-square items-center justify-center rounded-xl transition-colors hover:bg-surface"
        >
          <svg viewBox="-40 -30 80 60" className="block w-9" aria-hidden="true">
            {block.kind === "text" ? (
              <text y="9" fontSize="30" textAnchor="middle" className="a-hand" fill="var(--a-ink)">
                Aa
              </text>
            ) : (
              <ShapeIcon block={block} />
            )}
          </svg>
        </button>
      ))}
    </div>
  );
});

function ShapeIcon({ block }: { block: Exclude<Block, { kind: "text" }> }) {
  const { name, attrs } = shapeAttrs(block as unknown as Shape);
  const props = Object.fromEntries(
    Object.entries(attrs)
      .filter(([, value]) => value !== undefined && value !== false)
      .map(([key, value]) => [camelCase(key), value]),
  );
  return createElement(name, props);
}

function AddPanel({ onShape, onBorrow }: { onShape: (block: Block) => void; onBorrow: (asset: Asset) => void }) {
  return (
    <div>
      <p className="m-0 text-sm leading-relaxed text-muted">
        Most things are a few shapes, coloured in. Or draw on the sheet, rough as you like.
      </p>
      <h3 className="m-0 mt-5 mb-2 text-sm font-normal text-muted">Shapes</h3>
      <Shapes onPick={onShape} />
      <h3 className="m-0 mt-6 mb-1 text-sm font-normal text-muted">Borrow from the kit</h3>
      <p className="m-0 mb-2 text-xs leading-relaxed text-muted">It comes in parts, so you can change any of it.</p>
      <KitPieces onPick={onBorrow} />
    </div>
  );
}

export function Tray({ onShape, onBorrow }: { onShape: (block: Block) => void; onBorrow: (asset: Asset) => void }) {
  const { doc, setTool } = useEditing();
  const [tab, setTab] = useState<"parts" | "add">(() => (doc.nodes.length ? "parts" : "add"));
  return (
    <>
      <div className="shrink-0 px-3 pt-3 pb-2">
        <Among
          quiet
          label="Beside the sheet"
          value={tab}
          options={[
            { value: "add", label: "Add" },
            { value: "parts", label: doc.nodes.length ? `Parts ${doc.nodes.length}` : "Parts" },
          ]}
          onChange={setTab}
        />
      </div>
      <div data-scroller className="min-h-0 flex-1 overflow-y-auto px-3 pt-2 pb-6">
        {tab === "parts" ? (
          doc.nodes.length ? (
            <Parts />
          ) : (
            <NoParts onAdd={() => setTab("add")} onDraw={() => setTool("pencil")} />
          )
        ) : (
          <AddPanel onShape={onShape} onBorrow={onBorrow} />
        )}
      </div>
    </>
  );
}
