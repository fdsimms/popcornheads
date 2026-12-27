import { type CSSProperties, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { addressOf } from "./api.ts";
import { type Pic, picName } from "../../shared/pics.ts";

// A GIF or a photo in the chat. Its size is known before it has loaded, so nothing jumps. Tapping it shows it on the whole screen.

export function Picture({ pic, id, by }: { pic: Pic; id: string; by: string }) {
  const [big, setBig] = useState(false);
  const src = pic.kind === "gif" ? pic.url : addressOf(`/photo/${id}`);
  const label = (pic.kind === "gif" && pic.title) || `A ${picName(pic)} from ${by}`;
  useEffect(() => {
    if (!big) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setBig(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [big]);
  return (
    <>
      <img
        className="pic" src={src} alt={label} width={pic.w} height={pic.h} style={{ "--across": pic.w / pic.h } as CSSProperties} role="button" tabIndex={0} draggable={false}
        onClick={() => setBig(true)} onKeyDown={(e) => e.key === "Enter" && setBig(true)}
      />
      {big && createPortal(
        <button type="button" className="big-pic" aria-label="Close the picture" autoFocus onClick={(e) => (e.stopPropagation(), setBig(false))}>
          <img src={src} alt={label} />
        </button>,
        document.body,
      )}
    </>
  );
}
