import { creativeSvg, svgDataUrl } from "@shared/art";
import type { CreativeArt } from "@shared/types";
import { useMemo } from "react";

export function Thumb({ art, url, alt, size = 96, className }: { art?: CreativeArt; url?: string; alt: string; size?: number; className?: string }) {
  const src = useMemo(() => (art ? svgDataUrl(creativeSvg(art, { size: 400 })) : url), [art, url]);
  if (!src)
    return (
      <div className={`thumb thumb-empty ${className ?? ""}`} style={{ width: size, height: size }} aria-label={alt}>
        ?
      </div>
    );
  return <img className={`thumb ${className ?? ""}`} src={src} alt={alt} width={size} height={size} loading="lazy" referrerPolicy="no-referrer" />;
}
