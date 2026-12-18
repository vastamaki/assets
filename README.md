# assets

Hand-drawn SVG pieces, the palette they are drawn in, and the animations that move them. A kit
anyone can build scenes from, with an editor to draw and animate pieces of your own.

94 pieces, 13 rigs, 13 animations, a light and a dark palette. A piece is plain SVG, and what moves it is
plain CSS. Rigs, pieces that bend, add a small runtime with no dependencies.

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

| Where                                                  | What                                                                                              |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `src/react/`                                           | The pieces, as React components. This is where a drawing is changed.                              |
| `src/react/catalog.tsx`                                | The list of pieces: name, category, and how each is shown.                                        |
| `src/palette.ts`                                       | Every colour by name, in the light theme and the dark one. Pieces only ever ask for `var(--a-…)`. |
| `src/animations.ts`                                    | Every animation as a class and its CSS.                                                           |
| `src/rig/`                                             | Pieces that bend: reading kit markup, bending it on a spine, joints, motions, and output.         |
| `src/react/rigged.tsx`                                 | The parts the rigs are drawn from, and the rigs themselves as data.                               |
| `src/doc/`                                             | The drawing format the editor saves: nodes, keyframes, motions, and rendering to SVG or TSX.      |
| `src/generated/`, `svg/`, `assets.css`, `palette.json` | Written by the generator from the above. Committed, never edited.                                 |

After changing a piece, a colour or an animation:

```bash
bun run generate
```

It also draws everything on one sheet, in `.sheet/`, to look the change over, and keeps the
counts at the top of this file right.

## Pieces that bend

A rig makes a piece move the way a drawing in code would: a fish swims with its whole body, seaweed
sways, a gull flaps. It is a few kit pieces, drawn straight in their rest pose, joined at joints
and moved by motions, all of it data:

```ts
import { pose, poseMarkup, type Rig } from "@vastamaki/assets";

const fish: Rig = {
  id: "fish",
  name: "Fish",
  parts: [
    {
      id: "tail",
      svg: '<path d="M0 0L-12 -7L-9 0L-12 7Z" fill="var(--a-red)"/>',
      joint: { parent: "body", at: [-17, 0] },
      motions: [{ kind: "follow", delay: 0.15, gain: 1.25 }],
    },
    {
      id: "fin",
      svg: '<ellipse cx="-3" cy="-2" rx="4" ry="1.6" fill="var(--a-red)"/>',
      joint: { parent: "body", at: [8, -4], angle: -30, mirror: true },
      motions: [{ kind: "flap", amplitude: 24, period: 1.8 }],
    },
    {
      id: "body",
      svg: '<ellipse cx="4" cy="0" rx="22" ry="6.5" fill="var(--a-snow)" stroke="var(--a-ink)"/>',
      spine: { from: [26, 0], to: [-18, 0], pivot: 0.28 },
      motions: [{ kind: "wave", amplitude: 0.19, period: 1.05, waves: 0.42, power: 1.6 }],
    },
  ],
};

// the fish half a second in, as SVG markup for a <g> in your own <svg>
const markup = poseMarkup(pose(fish, 0.5));
```

- A part with a **spine** bends along it: every point of its drawing is read as a distance along
  the spine and an offset from it, and put back on the bent spine. The spine keeps its length.
- A part with a **joint** hangs off its parent at a point of the parent's drawing, and turns with
  the parent's spine there, keeping its own shape. `mirror` draws one fin for both sides.
- **wave**: a sine travelling from the spine's root to its tip, growing towards the tip.
  **sway**: the whole spine bending one way and the other. **follow**: turning as the parent
  turned at the joint a moment ago. **flap**: rotating about the joint. Amplitudes of bends are a
  fraction of the spine's length, angles are degrees, times are seconds, phases are turns.

Parts are drawn in order, so the body comes last to lie over the tail and fins. `pose(rig, t)` is
the rig at `t` seconds: a pure function, so the same rig at the same time is
always the same pose. Every output takes that pose, never the rig itself: path data, SVG markup or a canvas drawing:

```ts
import { drawPose, light, pathData, pose, poseMarkup, rigById } from "@vastamaki/assets";

const posed = pose(rigById.koi, performance.now() / 1000, { curl: 20 });
drawPose(ctx, posed, { palette: light }); // a canvas: colours from the palette, not tokens
new Path2D(pathData(posed.shapes[0].lines)); // or one shape at a time
poseMarkup(posed); // or SVG markup, colours kept as tokens
```

```tsx
import { rigById } from "@vastamaki/assets";
import { Rig } from "@vastamaki/assets/react";

<svg viewBox="-40 -30 80 60" className="a-scene">
  <Rig rig={rigById.koi} />
</svg>;
```

A part's `svg` is any kit markup: plain SVG elements in the part's own units, with no `<svg>`
around them needed. To make one from a kit component, render it:

```tsx
import { renderToStaticMarkup } from "react-dom/server";
import { FishTail } from "@vastamaki/assets/react";

const tail = {
  id: "tail",
  svg: renderToStaticMarkup(<FishTail kind="koi-ogon" />),
  joint: { parent: "body", at: [-17, 0] },
};
```

What a rig reads: `path` (every command), `circle`, `ellipse`, `rect`, `line`, `polygon`,
`polyline` and `g`, with `transform`, fill, stroke and opacity handed down from groups and
`style`. What it leaves out: text, images, gradients, patterns, clip paths, masks, filters, dashes,
`use` and CSS classes, so a CSS animation inside a piece does not play in a rig. A group's opacity
is multiplied into each shape inside it rather than applied to the group as a whole. Rig data that
makes no sense (a period of 0, a motion that does not exist, a joint on a part that is not there, a
drawing too large to bend) throws an error naming the part; a time that is not a number gives the
rest pose.

In the site's editor any drawing can bend: choose it, open Bend under Motion and pick Swim, Sway,
Ripple, Wiggle, Flap or Trail, with how much and how fast. A drawing can hang on another (Arrange,
Hang on another drawing) and then moves and turns with it, so fins hang on a body and a tail
trails after it. Each drawing that bends, with what hangs on it, is a rig: `rigsOf(doc)` reads
them out as data `pose()` takes, and Copy rig data in the menu beside Save puts it on the
clipboard. `docFromRig(rig)` turns a kit rig into drawings that move exactly as it does, which is
how a rig in the library opens in the editor.

Save SVG on a drawing that bends writes a file that moves on its own, with no script: each
outline steps through the bend with SVG's own `<animate>`, so it plays opened in a browser, in an
`<img>` or as a CSS background. `docToMovingSvg(doc)` makes it. Parts that move at different
speeds share one loop, each speed nudged by at most 12 percent to fit (the koi's fins flap a
little faster in its file). A moving file is larger: the koi is about 230 KB, 70 KB gzipped.
Save, Still SVG gives one picture. The kit's own files in `svg/` stay stills.

The fish are drawn from above as plain shapes in a thin ink line: a body, two front fins, a
tail, markings and two eyes, with their shadow on the pond floor. There are nine: koi in four
coats, goldfish, perch, pike, catfish and minnow, each a rig that swims, drawn in
`src/react/fish.tsx` from its outline's widths along its length. A drawing saved with the old
fish opens with the new ones in their place, and the old separate tails are left out.

The kit's rigs are drawn in `src/react/rigged.tsx` and rendered into data in
`src/generated/rigs.ts` by `bun run generate`, which also puts a still of each in `svg/` and the
catalog. A canvas can't read `var(--a-…)`, so the palette is also plain values: `light` and
`dark` from the package, `@vastamaki/assets/palette`, or `palette.json` beside `assets.css`.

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
git tag v0.3.0 && git push --tags
```

```bash
bun add github:vastamaki/assets#v0.3.0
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
