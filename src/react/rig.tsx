import { useEffect, useMemo, useState } from "react";
import { type RigPose as Pose, type PoseOptions, pose, type Rig } from "../rig";
import { pathData } from "../rig/output";
import { INK, Piece, type PieceProps } from "./parts";

export interface RigProps extends PieceProps {
  rig: Rig;
  /** Hold the pose at this time, in seconds. Without it the rig moves on its own. */
  t?: number;
  /** How fast it moves: 2 is twice as fast. */
  speed?: number;
  /** Seconds added to its clock, so two of the same rig do not move as one. */
  offset?: number;
  /** How much of each motion: 0 is the rest pose. */
  amount?: PoseOptions["amount"];
  curl?: PoseOptions["curl"];
  /** Leave out the shadow. */
  noShadow?: boolean;
}

const still = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Seconds since the page opened, a frame at a time while it is shown. */
function useClock(running: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!running || still()) return;
    let frame = 0;
    const tick = (ms: number) => {
      setNow(ms / 1000);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);
  return now;
}

/** The shapes of a pose as SVG elements, in palette tokens: inside an `a-scene` they take the page's palette. */
export function PoseView({ pose: posed, noShadow }: { pose: Pose; noShadow?: boolean }) {
  return (
    <>
      {posed.shadow && !noShadow && (
        <path
          d={pathData(
            posed.shapes.filter((shape) => shape.shadow && shape.paint.fill !== "none").flatMap((shape) => shape.lines),
          )}
          fill={INK}
          opacity={posed.shadow.opacity}
          transform={`translate(${posed.shadow.x} ${posed.shadow.y})`}
        />
      )}
      {posed.shapes.map((shape, index) => {
        const { paint } = shape;
        return (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: shapes keep their order from pose to pose
            key={index}
            d={pathData(shape.lines)}
            fill={paint.fill}
            fillRule={paint.fillRule}
            fillOpacity={paint.fillOpacity === 1 ? undefined : paint.fillOpacity}
            stroke={paint.stroke === "none" ? undefined : paint.stroke}
            strokeWidth={paint.stroke === "none" ? undefined : paint.strokeWidth}
            strokeLinecap={paint.lineCap}
            strokeLinejoin={paint.lineJoin}
            strokeOpacity={paint.strokeOpacity === 1 ? undefined : paint.strokeOpacity}
            opacity={paint.opacity === 1 ? undefined : paint.opacity}
          />
        );
      })}
    </>
  );
}

/**
 * A rig, drawn and moving: put it in an `<svg className="a-scene">` like any
 * piece. It moves on its own unless `t` holds it, and holds still for anyone
 * who asks the system for less motion.
 */
export function RigView({ rig, t, speed = 1, offset = 0, amount, curl, noShadow, ...piece }: RigProps) {
  const now = useClock(t === undefined);
  const time = t ?? now * speed + offset;
  const posed = useMemo(() => pose(rig, time, { amount, curl }), [rig, time, amount, curl]);
  return (
    <Piece {...piece}>
      <PoseView pose={posed} noShadow={noShadow} />
    </Piece>
  );
}

export { RigView as Rig };
