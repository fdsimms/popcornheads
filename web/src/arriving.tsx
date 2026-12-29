import { type ImgHTMLAttributes, useState } from "react";

/** A picture that stays unseen until all of it is here, then fades in (styles.css). A slow one would otherwise show as a slice across the top. `onShape` hears how many times wider than tall it is. */
export function Arriving({ src, className = "", onLoad, onShape, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { src: string; onShape?: (shape: number) => void }) {
  const [here, setHere] = useState<string | null>(null);
  const arrived = (img: HTMLImageElement) => { setHere(src); onShape?.(img.naturalWidth / img.naturalHeight || 1); };
  return (
    // A new picture gets an element of its own, so the one before can't count for it. The ref is for one that's here before React is listening.
    <img
      {...rest} key={src} src={src} className={`${className} fades${here === src ? " in" : ""}`}
      ref={(img) => { if (img?.complete && img.naturalWidth) arrived(img); }}
      onLoad={(e) => { arrived(e.currentTarget); onLoad?.(e); }}
    />
  );
}
