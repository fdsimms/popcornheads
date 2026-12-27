import { type ChangeEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { api, messageOf } from "./api.ts";
import { keepTyping } from "./keyboard.ts";
import { appSendsPhotos } from "./phone.ts";
import { type Talk, makeId } from "./talk.ts";
import { ICONS, Icon } from "./ui.tsx";
import { type Gif, MOST_PHOTO, PHOTO_SIDE } from "../../shared/pics.ts";

// Sending a GIF or a photo: the two buttons beside what you type, and what opens above it.

/** The photo made smaller, as a JPEG. Drawing it again also leaves out where it was taken. */
async function shrink(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const on = canvas.getContext("2d")!;
  // A JPEG has no see-through, which would come out black.
  on.fillStyle = "white";
  on.fillRect(0, 0, canvas.width, canvas.height);
  on.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  for (const quality of [0.82, 0.6, 0.4]) {
    const out = canvas.toDataURL("image/jpeg", quality);
    if (out.length * 0.75 <= MOST_PHOTO) return out;
  }
  throw new Error("too big");
}

export function useAttach(talk: Talk): { buttons: ReactNode; panel: ReactNode } {
  const { s, say } = useApp();
  const [open, setOpen] = useState<"gif" | { photo: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  /** Kept until it's sent, so trying again after a lost answer only sends it once. */
  const id = useRef("");

  const picked = async (e: ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0];
    // So the same one can be picked again.
    e.target.value = "";
    if (!chosen) return;
    try {
      id.current = makeId();
      setOpen({ photo: await shrink(chosen) });
    } catch {
      say("Couldn't open that photo. Try another one.");
    }
  };
  const send = async (path: "gif" | "photo", body: Record<string, unknown>) => {
    setBusy(true);
    if (await talk.send(path, { ...body, re: talk.about?.line.id })) (setOpen(null), talk.setAbout(null));
    setBusy(false);
  };

  const photos = appSendsPhotos;
  const buttons = (photos || s.gifs) && (
    <>
      {photos && (
        <>
          <button type="button" className="attach" aria-label="Send a photo" onClick={() => file.current!.click()}><Icon d={ICONS.photo} size={24} /></button>
          <input ref={file} type="file" accept="image/*" hidden onChange={picked} />
        </>
      )}
      {s.gifs && <button type="button" className="attach" aria-label="Send a GIF" aria-expanded={open === "gif"} onClick={() => setOpen(open === "gif" ? null : "gif")}><b>GIF</b></button>}
    </>
  );
  const panel = open === "gif" ? (
    <Gifs busy={busy} pick={(gif) => void send("gif", { gif, id: makeId() })} close={() => setOpen(null)} />
  ) : open && (
    <div className="attached">
      <img className="chosen" src={open.photo} alt="The photo you picked" />
      <div className="row">
        <button type="button" className="btn small" disabled={busy} onClick={() => setOpen(null)}>Cancel</button>
        <button type="button" className="btn small main" disabled={busy} onClick={() => void send("photo", { data: open.photo.slice(open.photo.indexOf(",") + 1), id: id.current })}>{busy ? "Sending…" : "Send photo"}</button>
      </div>
    </div>
  );
  return { buttons, panel };
}

/** What's popular, until something is typed. */
function Gifs({ pick, busy, close }: { pick: (gif: Gif) => void; busy: boolean; close: () => void }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Gif[] | null>(null);
  const [wrong, setWrong] = useState("");
  useEffect(() => {
    let over = false;
    // Once they've stopped typing.
    const wait = setTimeout(() => {
      api<{ gifs: Gif[] }>("GET", `/gifs?q=${encodeURIComponent(query.trim())}`).then(
        ({ gifs }) => !over && (setFound(gifs), setWrong("")),
        (e) => !over && setWrong(messageOf(e)),
      );
    }, query ? 350 : 0);
    return () => ((over = true), clearTimeout(wait));
  }, [query]);
  return (
    <div className="attached">
      <div className="row">
        {/* KLIPY asks for its name in this box. */}
        <input type="search" aria-label="Search GIFs" placeholder="Search KLIPY" autoComplete="off" enterKeyHint="search" maxLength={50} value={query} onMouseDown={(e) => e.stopPropagation()} onChange={(e) => setQuery(e.target.value)} />
        <button type="button" className="link" onClick={close}>Close</button>
      </div>
      {wrong ? <p role="alert">{wrong}</p> : !found ? <p role="status">Looking…</p> : !found.length ? <p>No GIFs for that.</p> : (
        <div className="gifs" onMouseDown={keepTyping}>
          {found.map((g) => (
            <button key={g.url} type="button" disabled={busy} onClick={() => pick(g)}><img src={g.preview} alt={g.title || "GIF"} width={g.w} height={g.h} loading="lazy" /></button>
          ))}
        </div>
      )}
    </div>
  );
}
