import { renderToStaticMarkup } from "react-dom/server";
import { type RigDraft, rigDrafts } from "../src/react/rigged";
import type { RigAsset } from "../src/rig";

/** Renders a draft's drawings to kit markup: the rig as data. */
export function buildRig(draft: RigDraft): RigAsset {
  const { parts, ...rest } = draft;
  return {
    ...rest,
    parts: parts.map(({ element, ...part }) => ({
      ...part,
      svg: renderToStaticMarkup(element).replace(/><\/(path|circle|ellipse|rect|line|polygon|polyline)>/g, "/>"),
    })),
  };
}

/** How the still poses are written to svg/ and the catalog: points that add under 0.05 units are left out. */
export const STILL = { tolerance: 0.05 } as const;

export const builtRigs = () => rigDrafts.map(buildRig);
