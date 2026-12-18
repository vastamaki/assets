import {
  type AnimationId,
  type Asset,
  animation,
  type Doc,
  docBody,
  docMotion,
  grounds,
  pose,
  rigById,
} from "@vastamaki/assets";
import { PoseView } from "@vastamaki/assets/react";
import { useEffect, useMemo, useState } from "react";

/** A rig in the library, moving: its still pose's box, the rig posed every frame. */
function MovingRig({ asset, rig, resting }: { asset: Asset; rig: string; resting: boolean }) {
  const [t, setT] = useState<number | null>(null);
  useEffect(() => {
    if (resting || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setT((now - start) / 1000);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [resting]);
  const found = rigById[rig as keyof typeof rigById];
  const posed = useMemo(() => (found && t !== null ? pose(found, (found.still ?? 0) + t) : null), [found, t]);
  // biome-ignore lint/security/noDangerouslySetInnerHtml: kit markup generated at build time
  if (!posed) return <g dangerouslySetInnerHTML={{ __html: asset.body }} />;
  return <PoseView pose={posed} />;
}

export function Art({
  asset,
  w,
  h,
  most = 2.4,
  motion,
  resting = false,
}: {
  asset: Asset;
  w: number;
  h: number;
  most?: number;
  motion?: AnimationId | null;
  resting?: boolean;
}) {
  const [x, y, width, height] = asset.viewBox;
  const fit = Math.min(w / width, h / height, most);
  const moves = motion === undefined ? asset.motion : motion;
  const html = useMemo(
    () => (moves ? `<g class="${animation(moves).className}">${asset.body}</g>` : asset.body),
    [asset, moves],
  );
  if (asset.rig) {
    return (
      <svg
        viewBox={`${x} ${y} ${width} ${height}`}
        width={width * fit}
        height={height * fit}
        aria-hidden="true"
        className="block overflow-visible"
      >
        <MovingRig asset={asset} rig={asset.rig} resting={resting} />
      </svg>
    );
  }
  return (
    <svg
      viewBox={`${x} ${y} ${width} ${height}`}
      width={width * fit}
      height={height * fit}
      aria-hidden="true"
      data-resting={resting ? "" : undefined}
      className="block overflow-visible"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: kit markup generated at build time
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function DocView({ doc, className, label }: { doc: Doc; className?: string; label: string }) {
  const html = useMemo(() => {
    const ground = grounds[doc.ground];
    const floor = ground === "none" ? "" : `<rect width="${doc.w}" height="${doc.h}" fill="${ground}"/>`;
    return `<style>${docMotion(doc)}</style>${floor}${docBody(doc)}`;
  }, [doc]);
  return (
    <svg
      viewBox={`0 0 ${doc.w} ${doc.h}`}
      role="img"
      aria-label={label}
      className={className}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: markup generated from the drawing's own data
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
