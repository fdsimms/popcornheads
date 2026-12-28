import { type CSSProperties, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { addressOf } from "./api.ts";
import { ICONS, Icon } from "./ui.tsx";
import { type Pic, picName } from "../../shared/pics.ts";
import { clockText } from "../../shared/together.ts";
import { Arriving } from "./arriving.tsx";

// A GIF, a photo or a video in the chat. Its size is known before it has loaded, so nothing jumps. Tapping it shows it on the whole screen, and
// that's the only way a video plays, because eyes are on the TV.

export function Picture({ pic, id, by }: { pic: Pic; id: string; by: string }) {
  const [big, setBig] = useState(false);
  const src = pic.kind === "gif" ? pic.url : addressOf(`/photo/${id}`);
  const video = pic.kind === "video" ? pic : null;
  const label = (pic.kind === "gif" && pic.title) || `A ${picName(pic)} from ${by}`;
  useEffect(() => {
    if (!big) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setBig(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [big]);
  const picture = (
    <Arriving
      className="pic" src={src} alt={label} width={pic.w} height={pic.h} style={{ "--across": pic.w / pic.h } as CSSProperties} role="button" tabIndex={0} draggable={false}
      onClick={() => setBig(true)} onKeyDown={(e) => e.key === "Enter" && setBig(true)}
    />
  );
  return (
    <>
      {video ? <span className="clip">{picture}<i aria-hidden="true"><Icon d={ICONS.play} size={30} /></i><b>{clockText(Math.max(1, video.seconds) * 1000)}</b></span> : picture}
      {big && createPortal(
        video ? (
          <div className="big-pic" role="dialog" aria-label={label} onClick={(e) => (e.stopPropagation(), e.target === e.currentTarget && setBig(false))}>
            <video src={addressOf(`/video/${id}`)} poster={src} width={video.w} height={video.h} controls autoPlay playsInline />
            <button type="button" aria-label="Close the video" autoFocus onClick={() => setBig(false)}><Icon d={ICONS.no} size={24} /></button>
          </div>
        ) : (
          <button type="button" className="big-pic" aria-label="Close the picture" autoFocus onClick={(e) => (e.stopPropagation(), setBig(false))}>
            <img src={src} alt={label} />
          </button>
        ),
        document.body,
      )}
    </>
  );
}
