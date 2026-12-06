import { type AnimationId, type Asset, animation, type Doc, docBody, docMotion, grounds } from "@vastamaki/assets";
import { useMemo } from "react";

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
