# assets

Hand-drawn SVG pieces, the palette they are drawn in, and the animations that move them. A kit
anyone can build scenes from, with an editor to draw and animate pieces of your own.

79 pieces, 13 animations, a light and a dark palette. No runtime: a piece is plain SVG, and what
moves it is plain CSS.

## Use it

Every piece is a file in [`svg/`](svg) (and [`svg/dark/`](svg/dark)) that carries its own
colours and animations. Download one and use it anywhere an image goes.

In a project, install it from GitHub:

```bash
bun add github:vastamaki/assets
```

As React components, drawn inline so they follow the palette of the page:

```tsx
import "@vastamaki/assets/assets.css";
import { Campfire, House, TreePineA } from "@vastamaki/assets/react";

<svg viewBox="0 0 300 160" className="a-scene">
  <TreePineA x={60} y={130} scale={1.4} />
  <House x={160} y={130} />
  <Campfire x={240} y={132} />
</svg>;
```

Or as data, with no React:

```ts
import { byId, toSvg } from "@vastamaki/assets";

const file = toSvg(byId.campfire, { palette: "dark", scale: 4 });
```

## How it is put together

| Where                                  | What                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/react/`                           | The pieces, as React components. This is where a drawing is changed.                              |
| `src/react/catalog.tsx`                | The list of pieces: name, category, and how each is shown.                                        |
| `src/palette.ts`                       | Every colour by name, in the light theme and the dark one. Pieces only ever ask for `var(--a-…)`. |
| `src/animations.ts`                    | Every animation as a class and its CSS.                                                           |
| `src/doc/`                             | The drawing format the editor saves: nodes, keyframes, motions, and rendering to SVG or TSX.      |
| `src/generated/`, `svg/`, `assets.css` | Written by the generator from the above. Committed, never edited.                                 |

After changing a piece, a colour or an animation:

```bash
bun run generate
```

It also draws everything on one sheet, in `.sheet/`, to look the change over, and keeps the
counts at the top of this file right.

## Add a piece you drew

Draw it in the editor, then open the menu beside Save and choose Copy, React component. With
that on the clipboard:

```bash
pbpaste | bun run add --category camp --about "Two planks on legs."
```

That writes the component to `src/react/drawn/`, exports it, lists it in the catalog and runs
the generator, so its SVG files are drawn too. The name comes from the drawing: "My park bench"
becomes `ParkBench` with the id `park-bench`. Pass `--name "Bench"` for another. The categories
are the ones in `src/react/catalog.tsx`. A file works in place of the clipboard:
`bun run add bench.tsx --category camp`.

Two things make a drawing fit the kit: use the palette's colours and not your own, so that it
follows light and dark, and stand it on the sheet's ground line, which becomes its anchor.

To use it in another project, commit, tag and push, then point that project at the new tag:

```bash
git tag v0.2.0 && git push --tags
```

```bash
bun add github:vastamaki/assets#v0.2.0
```

## The site

[`site/`](site) is the library and the editor: every piece to look at and take, and a sheet to
draw a new asset on. A rough stroke is tidied into the kit's line and colours, a kit piece can be
opened in parts and changed, and a part is set moving by picking a motion (or pose by pose on a
timeline). Assets are kept in the browser and save as one SVG, as a React component for this kit,
or as a link. It is a static site and draws from this folder's source directly.

```bash
bun install --cwd site
```

```bash
bun run --cwd site dev
```

## Conventions

- A piece is drawn around its anchor at (0, 0): usually the middle of the ground it stands on.
- One outline: the ink, 2 units wide, round joins.
- No colour is written into a piece. It asks for a token, so a palette changes everything at once.
- An animation that moves a whole piece goes on a group around it, never on the piece itself.
- Motion only runs where `prefers-reduced-motion` allows it.

## Licence

Code: MIT. Drawings: CC BY 4.0, so use them for anything, with credit.
