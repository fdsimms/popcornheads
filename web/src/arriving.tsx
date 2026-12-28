import { type ImgHTMLAttributes, useState } from "react";

/** A picture that stays unseen until all of it is here, then fades in (styles.css). A slow one would otherwise show as a slice across the top. */
export function Arriving({ src, className = "", onLoad, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const [here, setHere] = useState<string | null>(null);
  const arrived = () => setHere(src);
  return (
    // A new picture gets an element of its own, so the one before can't count for it. The ref is for one that's here before React is listening.
    <img
      {...rest} key={src} src={src} className={`${className} arrives${here === src ? " in" : ""}`}
      ref={(img) => { if (img?.complete && img.naturalWidth) arrived(); }}
      onLoad={(e) => { arrived(); onLoad?.(e); }}
    />
  );
}
