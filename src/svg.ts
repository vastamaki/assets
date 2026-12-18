import { type AnimationId, animation, baseFor, css, styleTag, used } from "./animations";
import { declarations, type Palette, type PaletteName, palettes, resolve } from "./palette";

export interface Asset {
  id: string;
  name: string;
  category: string;
  about: string;
  component: string;
  viewBox: readonly [number, number, number, number];
  body: string;
  animations: readonly AnimationId[];
  motion?: AnimationId;
  /** Set when the piece is a rig: its id in `rigById`. The body is its still pose. */
  rig?: string;
}

export interface SvgOptions {
  palette?: PaletteName | Palette;
  live?: boolean;
  motion?: AnimationId | null;
  animate?: boolean;
  scale?: number;
  background?: string;
}

export function toSvg(asset: Asset, options: SvgOptions = {}): string {
  const { live = false, animate = true, scale = 1, background } = options;
  const palette = typeof options.palette === "object" ? options.palette : palettes[options.palette ?? "light"];
  const motion = !animate || options.motion === null ? undefined : (options.motion ?? asset.motion);
  const inner = motion ? `<g class="${animation(motion).className}">${asset.body}</g>` : asset.body;
  const [x, y, w, h] = asset.viewBox;
  const style = styleTag(live && `svg {\n${declarations(palette)}\n}`, baseFor(inner), animate && css(used(inner)));
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w * scale}" height="${h * scale}" role="img" aria-label="${asset.name}">`,
    style,
    background && `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${background}"/>`,
    inner,
    "</svg>",
  ]
    .filter(Boolean)
    .join("\n");
  return live ? svg : resolve(svg, palette);
}
