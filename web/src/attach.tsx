import { type ChangeEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useApp } from "./app.tsx";
import { api, messageOf, sendFile } from "./api.ts";
import { keepTyping } from "./keyboard.ts";
import { appSendsPhotos, appSendsVideos } from "./phone.ts";
import { type Talk, makeId } from "./talk.ts";
import { ICONS, Icon } from "./ui.tsx";
import { type Gif, MOST_PHOTO, MOST_VIDEO, PHOTO_SIDE, tooLongVideo } from "../../shared/pics.ts";
import { Arriving } from "./arriving.tsx";
import { Waiting } from "./waiting.tsx";

// Sending a GIF, a photo or a video: the two buttons beside what you type, and what opens above it.

/** A picture made smaller, as a JPEG. Drawing it again also leaves out where it was taken. */
function shrink(picture: CanvasImageSource, w: number, h: number): string {
  const scale = Math.min(1, PHOTO_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const on = canvas.getContext("2d")!;
  // A JPEG has no see-through, which would come out black.
  on.fillStyle = "white";
  on.fillRect(0, 0, canvas.width, canvas.height);
  on.drawImage(picture, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.82, 0.6, 0.4]) {
    const out = canvas.toDataURL("image/jpeg", quality);
    if (out.length * 0.75 <= MOST_PHOTO) return out;
  }
  throw new Error("too big");
}
async function readPhoto(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  try {
    return shrink(picture, picture.width, picture.height);
  } finally {
    picture.close();
  }
}

interface Video { file: File; url: string; frame: string; seconds: number }
/** Why this one can't be sent. It's written for whoever picked it. */
class Wont extends Error {}
/** How long it is, and a frame from near its start to show until it's played. */
async function readVideo(file: File): Promise<Video> {
  const url = URL.createObjectURL(file), v = document.createElement("video");
  // An iPhone gives a frame of one only when it could play right there, without a sound.
  v.muted = v.playsInline = true;
  v.preload = "auto";
  const once = (what: string) =>
    new Promise<void>((done, fail) => {
      const late = setTimeout(() => fail(new Error("too slow")), 15_000);
      const end = (then: () => void) => () => (clearTimeout(late), then());
      v.addEventListener(what, end(done), { once: true });
      v.addEventListener("error", end(() => fail(new Error("can't be played"))), { once: true });
    });
  try {
    const known = once("loadedmetadata");
    v.src = url;
    v.load();
    await known;
    const why = tooLongVideo(v.duration);
    if (why) throw new Wont(why);
    if (file.size > MOST_VIDEO) throw new Wont("That video is too big to send. Pick a shorter one.");
    const there = once("seeked");
    v.currentTime = Math.min(0.1, v.duration / 2);
    await there;
    return { file, url, frame: shrink(v, v.videoWidth, v.videoHeight), seconds: Math.round(v.duration) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  } finally {
    v.removeAttribute("src");
    v.load();
  }
}
const inBase64 = (jpeg: string) => jpeg.slice(jpeg.indexOf(",") + 1);

export function useAttach(talk: Talk): { buttons: ReactNode; panel: ReactNode } {
  const { s, say } = useApp();
  const [open, setOpen] = useState<"gif" | { photo: string } | { video: Video } | null>(null);
  const [busy, setBusy] = useState(false);
  /** How much of a video has gone, from 0 to 1. */
  const [far, setFar] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  /** Kept until it's sent, so trying again after a lost answer only sends it once. */
  const id = useRef("");
  const stop = useRef<AbortController | null>(null);
  const now = useRef(talk);
  now.current = talk;
  const video = open && typeof open === "object" && "video" in open ? open.video : null;
  useEffect(() => () => void (video && URL.revokeObjectURL(video.url)), [video]);

  const videos = s.videos && appSendsVideos;
  const picked = async (e: ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0];
    // So the same one can be picked again.
    e.target.value = "";
    if (!chosen) return;
    const isVideo = chosen.type.startsWith("video/");
    if (isVideo && !videos) return say("Videos can't be sent here. Pick a photo.");
    try {
      id.current = makeId();
      setOpen(isVideo ? { video: await readVideo(chosen) } : { photo: await readPhoto(chosen) });
    } catch (e) {
      say(e instanceof Wont ? e.message : `Couldn't open that ${isVideo ? "video" : "photo"}. Try another one.`);
    }
  };
  const send = async (path: "gif" | "photo" | "video", body: Record<string, unknown>, first?: () => Promise<boolean>) => {
    // Sending a video takes a while, and something else can be said meanwhile.
    const re = talk.about?.line.id;
    setBusy(true);
    const went = (!first || (await first())) && (await talk.send(path, { ...body, re }));
    if (went) {
      setOpen(null);
      if (now.current.about?.line.id === re) now.current.setAbout(null);
    }
    setBusy(false);
    return went;
  };
  /** The same one again is the same message, so the server has it once however often it's tried. */
  const tried = useRef({ url: "", id: "" });
  const pickGif = (gif: Gif) => {
    if (tried.current.url !== gif.url) tried.current = { url: gif.url, id: makeId() };
    const { id } = tried.current;
    void send("gif", { gif, id }).then((went) => went && (tried.current = { url: "", id: "" }));
  };
  const sendVideo = (v: Video) => {
    const mine = (stop.current = new AbortController()), as = id.current;
    setFar(0);
    return send("video", { id: as, frame: inBase64(v.frame), seconds: v.seconds }, () =>
      sendFile(`/video/${as}?size=${v.file.size}`, v.file, "video/mp4", setFar, mine.signal).then(() => true, (e) => (say(messageOf(e)), false)),
    );
  };
  const cancel = () => (stop.current?.abort(), (stop.current = null), setBusy(false), setOpen(null));

  const photos = appSendsPhotos;
  const buttons = (photos || s.gifs) && (
    <>
      {photos && (
        <>
          <button type="button" className="attach" aria-label={videos ? "Send a photo or a video" : "Send a photo"} disabled={busy} onClick={() => file.current!.click()}><Icon d={ICONS.photo} size={24} /></button>
          <input ref={file} type="file" accept={videos ? "image/*,video/*" : "image/*"} hidden onChange={picked} />
        </>
      )}
      {s.gifs && <button type="button" className="attach" aria-label="Send a GIF" aria-expanded={open === "gif"} disabled={busy} onClick={() => setOpen(open === "gif" ? null : "gif")}><b>GIF</b></button>}
    </>
  );
  const panel = open === "gif" ? (
    <Gifs busy={busy} pick={pickGif} close={() => setOpen(null)} />
  ) : open && (
    <div className="attached">
      {"video" in open ? <video className="chosen" src={open.video.url} poster={open.video.frame} controls playsInline aria-label="The video you picked" /> : <img className="chosen" src={open.photo} alt="The photo you picked" />}
      <div className="row">
        {/* A photo is gone before there's time to change your mind. */}
        <button type="button" className="btn small" disabled={busy && !video} onClick={cancel}>Cancel</button>
        {"video" in open ? (
          <button type="button" className="btn small main" disabled={busy} onClick={() => void sendVideo(open.video)}>{!busy ? "Send video" : far < 1 ? `Sending ${Math.floor(far * 100)}%` : "Sending…"}</button>
        ) : (
          <button type="button" className="btn small main" disabled={busy} onClick={() => void send("photo", { data: inBase64(open.photo), id: id.current })}>{busy ? "Sending…" : "Send photo"}</button>
        )}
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
      {wrong ? <p role="alert">{wrong}</p> : !found ? <Waiting>Loading GIFs</Waiting> : !found.length ? <p>{query.trim() ? "No GIFs for that." : "No GIFs right now."}</p> : (
        <div className="gifs" onMouseDown={keepTyping}>
          {found.map((g) => (
            <button key={g.url} type="button" disabled={busy} onClick={() => pick(g)}><Arriving src={g.preview} alt={g.title || "GIF"} width={g.w} height={g.h} loading="lazy" /></button>
          ))}
        </div>
      )}
    </div>
  );
}
