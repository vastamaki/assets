import {
  Add01Icon,
  Cancel01Icon,
  Copy01Icon,
  Download04Icon,
  Search01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type Asset, animations, assets, byId, type PaletteName, toSvg } from "@vastamaki/assets";
import { useEffect, useMemo, useRef, useState } from "react";
import { example } from "@/editor/store";
import { copy, download } from "@/lib/files";
import { useDone } from "@/lib/hooks";
import { Art, DocView } from "./art";
import { Button, Choice, IconButton } from "./ui";

const groups = [
  ["all", "All"],
  ["trees", "Trees"],
  ["ground", "Ground"],
  ["land", "Land and sky"],
  ["water", "Water"],
  ["buildings", "Buildings"],
  ["city", "City"],
  ["signs", "Signs and lights"],
  ["camp", "Camp"],
  ["tech", "Tech"],
  ["life", "Life"],
  ["marks", "Marks"],
] as const;

type Group = (typeof groups)[number][0];

export function Library({ route, dark }: { route: string; dark: boolean }) {
  const [group, setGroup] = useState<Group>("all");
  const [query, setQuery] = useState("");
  const hero = useMemo(() => example(), []);
  const open = route.startsWith("/piece/") ? (byId as Record<string, Asset | undefined>)[route.slice(7)] : undefined;

  const shown = useMemo(() => {
    const asked = query.trim().toLowerCase();
    return assets.filter(
      (asset) =>
        (group === "all" || asset.category === group) &&
        (!asked || `${asset.name} ${asset.id} ${asset.about}`.toLowerCase().includes(asked)),
    );
  }, [group, query]);

  return (
    <main className="mx-auto w-full max-w-[1280px] px-5 pb-24 sm:px-8">
      <section className="grid items-center gap-10 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-20">
        <div>
          <h1 className="max-w-[16ch] font-display text-[clamp(2.4rem,5.2vw,4.25rem)] leading-[0.98] font-extrabold tracking-[-0.03em] text-balance">
            Hand-drawn pieces, and an editor to draw your own
          </h1>
          <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-muted">
            {assets.length} SVG drawings in a light and a dark palette, and {animations.length} ways to move them. Take
            one as a file, or open the editor to draw a new one, set it moving and save it as a single SVG. Free to use,
            with credit.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#/edit"
              className="inline-flex h-11 items-center rounded-full bg-brand px-6 font-medium text-on-brand transition-opacity hover:opacity-85"
            >
              Open the editor
            </a>
            <a
              href="#pieces"
              className="inline-flex h-11 items-center rounded-full border border-line bg-surface px-6 font-medium transition-colors hover:border-ink"
            >
              Browse the pieces
            </a>
          </div>
        </div>
        <figure className="m-0">
          <a
            href="#/edit"
            className="block overflow-hidden rounded-2xl border border-line bg-sheet"
            aria-label="Open this drawing in the editor"
          >
            <DocView doc={hero} label="A cabin by a lake, with a hiker at a campfire" className="block h-auto w-full" />
          </a>
          <figcaption className="a-hand mt-3 ml-2 -rotate-1 text-xl text-accent">
            Drawn and set moving in the editor. Select it to change it.
          </figcaption>
        </figure>
      </section>

      <section id="pieces" className="scroll-mt-20">
        <div className="sticky top-14 z-20 -mx-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-bg/85 px-5 py-3 backdrop-blur-md sm:-mx-8 sm:px-8">
          <Choice
            label="Kind of piece"
            className="max-sm:-mx-5 max-sm:overflow-x-auto max-sm:px-5 sm:flex-wrap [scrollbar-width:none]"
            value={group}
            options={groups.map(([value, label]) => ({ value, label }))}
            onChange={setGroup}
          />
          <label className="relative ml-auto flex w-full items-center sm:w-56">
            <HugeiconsIcon
              icon={Search01Icon}
              className="pointer-events-none absolute left-3 size-4 text-muted"
              aria-hidden="true"
            />
            <span className="sr-only">Search the pieces</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search"
              className="h-9 w-full rounded-full border border-line bg-surface pr-3 pl-9 text-sm placeholder:text-muted"
            />
          </label>
        </div>

        {shown.length ? (
          <ul className="mt-6 grid list-none grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-1 p-0">
            {shown.map((asset) => (
              <li key={asset.id}>
                <Tile asset={asset} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-20 text-center text-muted">
            No piece is called that.{" "}
            <button
              type="button"
              className="text-ink underline underline-offset-4"
              onClick={() => {
                setQuery("");
                setGroup("all");
              }}
            >
              Show all of them
            </button>
          </p>
        )}
      </section>

      <footer className="mt-24 flex flex-wrap justify-between gap-4 border-t border-line pt-6 text-sm text-muted">
        <p className="m-0">
          Drawn by{" "}
          <a href="https://vastamaki.dev" className="text-ink underline decoration-accent underline-offset-4">
            Viljami Vastamäki
          </a>{" "}
          in Helsinki.
        </p>
        <p className="m-0">Code under MIT, drawings under CC BY 4.0.</p>
      </footer>

      {open && <Detail key={open.id} asset={open} dark={dark} />}
    </main>
  );
}

function Tile({ asset }: { asset: Asset }) {
  return (
    <a
      href={`#/piece/${asset.id}`}
      className="group flex flex-col items-center rounded-xl px-2 pt-4 pb-3 transition-colors hover:bg-surface focus-visible:bg-surface"
    >
      <span className="flex h-[104px] items-center justify-center">
        <Art asset={asset} w={116} h={96} />
      </span>
      <span className="mt-3 text-center text-sm text-muted transition-colors group-hover:text-ink">{asset.name}</span>
    </a>
  );
}

const close = () => {
  history.replaceState(null, "", `${location.pathname}${location.search}#/`);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
};

function Detail({ asset, dark }: { asset: Asset; dark: boolean }) {
  const [palette, setPalette] = useState<PaletteName>(dark ? "dark" : "light");
  const whole = animations.filter((one) => one.kind === "whole" && one.id !== "drift");
  const [motion, setMotion] = useState<string>(asset.motion ?? "none");
  const [done, setDone] = useDone();
  const panel = useRef<HTMLDivElement>(null);
  const moves = motion === "none" ? null : (motion as (typeof whole)[number]["id"]);
  const file = () => toSvg(asset, { palette, motion: moves });
  const usage = asset.rig
    ? `import { rigById } from "@vastamaki/assets";\nimport { Rig } from "@vastamaki/assets/react";\n\n<Rig rig={rigById["${asset.rig}"]} x={0} y={0} />`
    : `import { ${asset.component} } from "@vastamaki/assets/react";\n\n<${asset.component} x={0} y={0} />`;

  useEffect(() => {
    panel.current?.focus();
    const key = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 cursor-default bg-ink/20 dark:bg-black/50"
        onClick={close}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={asset.name}
        tabIndex={-1}
        className="drawer relative flex h-full w-full max-w-[440px] flex-col overflow-y-auto border-l border-line bg-bg outline-none"
      >
        <div className="flex items-center justify-between px-6 pt-5">
          <h2 className="m-0 font-display text-2xl font-bold tracking-tight">{asset.name}</h2>
          <IconButton label="Close" onClick={close}>
            <HugeiconsIcon icon={Cancel01Icon} />
          </IconButton>
        </div>
        <p className="m-0 px-6 pt-1 text-muted">{asset.about}</p>

        <div
          className="a-scene mx-6 mt-5 flex h-64 shrink-0 items-center justify-center rounded-2xl border border-line bg-sheet"
          data-dark={palette === "dark" ? "" : undefined}
          data-light={palette === "light" ? "" : undefined}
        >
          <Art asset={asset} w={300} h={200} most={4} motion={moves} />
        </div>

        <div className="space-y-5 px-6 py-6">
          <div>
            <h3 className="m-0 mb-1.5 text-sm font-normal text-muted">Theme</h3>
            <Choice
              label="Theme"
              value={palette}
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              onChange={setPalette}
            />
          </div>
          {!asset.rig && (
            <div>
              <h3 className="m-0 mb-1.5 text-sm font-normal text-muted">Motion</h3>
              <Choice
                label="Motion"
                value={motion}
                options={[
                  { value: "none", label: "None" },
                  ...whole.map((one) => ({ value: one.id as string, label: one.name })),
                ]}
                onChange={setMotion}
              />
              {asset.animations.length > 0 && (
                <p className="mt-2 mb-0 text-sm text-muted">
                  Already moves by itself:{" "}
                  {asset.animations.map((id) => animations.find((one) => one.id === id)?.name.toLowerCase()).join(", ")}
                  .
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Button
              tone="solid"
              onClick={() => {
                download(`${asset.id}.svg`, file());
                setDone("download");
              }}
            >
              {done === "download" ? <HugeiconsIcon icon={Tick02Icon} /> : <HugeiconsIcon icon={Download04Icon} />}
              {done === "download" ? "Downloaded" : "Download SVG"}
            </Button>
            <Button onClick={async () => (await copy(file())) && setDone("svg")}>
              {done === "svg" ? <HugeiconsIcon icon={Tick02Icon} /> : <HugeiconsIcon icon={Copy01Icon} />}
              {done === "svg" ? "Copied" : "Copy SVG"}
            </Button>
            {asset.rig ? (
              <a
                href={`#/edit?rig=${asset.rig}`}
                className="col-span-2 inline-flex h-9 items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-ink [&_svg]:size-4"
              >
                <HugeiconsIcon icon={Add01Icon} />
                Change it in the editor
              </a>
            ) : (
              <a
                href={`#/edit?remix=${asset.id}`}
                className="col-span-2 inline-flex h-9 items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-ink [&_svg]:size-4"
              >
                <HugeiconsIcon icon={Add01Icon} />
                Change it in the editor
              </a>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <h3 className="m-0 text-sm font-normal text-muted">In React</h3>
              <button
                type="button"
                className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
                onClick={async () => (await copy(usage)) && setDone("react")}
              >
                {done === "react" ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="m-0 overflow-x-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-surface p-4 font-mono text-[12.5px] leading-relaxed">
              {usage}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
