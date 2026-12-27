import { boxColor } from "../../shared/boxes.ts";
import { useApp } from "./app.tsx";
import { inkOf } from "./draw.ts";
import { Outlined } from "./outline.tsx";
import { Box } from "./popcorn.tsx";

/**
 * Your own box's face in a circle, which opens Settings (the owner's choice, 27 December 2026, over a gear, the face with a small gear on it,
 * and a circle with the popcorn and the hat in it too). It never shows how full the box is, because that's an answer, and the one in front of
 * the picture may say another. What it's holding is left off, or it would cover the face.
 */
export function MyFace() {
  const { me } = useApp();
  return (
    <span className="face" style={{ borderColor: inkOf(boxColor(me.box)) }}>
      <Outlined on={false}>
        <Box of={{ box: me.box, outfit: { ...me.outfit, hand: "none" } }} size="100%" view="28 69 64 64" />
      </Outlined>
    </span>
  );
}
