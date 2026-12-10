// Placeholder creatives for demo mode, drawn as SVG strings so the browser,
// the share page and the share card PNG all render the same artwork.
import type { CreativeArt } from "./types.ts";

export function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function wrap(text: string, max: number, lines = 3): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > max) {
      if (line) out.push(line);
      line = w;
      if (out.length === lines) break;
    } else line = (line + " " + w).trim();
  }
  if (out.length < lines && line) out.push(line);
  if (out.length === lines && words.join(" ").length > out.join(" ").length) {
    out[lines - 1] = out[lines - 1]!.replace(/\s*\S*$/, "") + "…";
  }
  return out.slice(0, lines);
}

export function motif(kind: CreativeArt["motif"], fill: string, accent: string): string {
  switch (kind) {
    case "cup":
      return `<path d="M22 38h50v26a22 22 0 0 1-22 22h-6a22 22 0 0 1-22-22z" fill="${fill}"/><path d="M72 44h6a10 10 0 0 1 0 20h-6" fill="none" stroke="${fill}" stroke-width="6"/><path d="M36 14c-4 6 4 10 0 18M48 10c-4 6 4 10 0 18M60 14c-4 6 4 10 0 18" stroke="${accent}" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="47" cy="40" rx="25" ry="5" fill="${accent}" opacity=".5"/>`;
    case "croissant":
      return `<path d="M10 62c6-26 30-40 40-40s34 14 40 40c-10-6-18-4-22 2-6-10-30-10-36 0-4-6-12-8-22-2z" fill="${fill}"/><path d="M34 34l6 24M50 28v28M66 34l-6 24" stroke="${accent}" stroke-width="3.5" stroke-linecap="round"/>`;
    case "bottle":
      return `<rect x="40" y="6" width="20" height="14" rx="3" fill="${accent}"/><rect x="44" y="18" width="12" height="8" fill="${fill}"/><rect x="26" y="26" width="48" height="66" rx="14" fill="${fill}"/><rect x="32" y="48" width="36" height="24" rx="4" fill="${accent}" opacity=".85"/>`;
    case "drop":
      return `<path d="M50 4C50 4 16 46 16 64a34 34 0 0 0 68 0C84 46 50 4 50 4z" fill="${fill}"/><path d="M34 64a16 16 0 0 0 14 16" stroke="${accent}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    case "dumbbell":
      return `<rect x="8" y="30" width="14" height="40" rx="4" fill="${fill}"/><rect x="22" y="22" width="12" height="56" rx="4" fill="${fill}"/><rect x="66" y="22" width="12" height="56" rx="4" fill="${fill}"/><rect x="78" y="30" width="14" height="40" rx="4" fill="${fill}"/><rect x="34" y="45" width="32" height="10" rx="3" fill="${accent}"/>`;
    case "flame":
      return `<path d="M52 4c4 18 26 28 26 54a28 28 0 0 1-56 0c0-14 8-22 14-30 0 10 4 16 10 18-4-16 0-30 6-42z" fill="${fill}"/><path d="M50 56c2 8 12 12 12 22a12 12 0 0 1-24 0c0-8 8-12 12-22z" fill="${accent}"/>`;
    case "leaf":
      return `<path d="M14 86C14 40 44 12 90 10c0 46-28 76-76 76z" fill="${fill}"/><path d="M18 82C40 60 58 42 80 20" stroke="${accent}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    case "star":
    default:
      return `<path d="M50 6l12 28 30 3-23 20 7 30-26-16-26 16 7-30L8 37l30-3z" fill="${fill}"/><circle cx="50" cy="50" r="8" fill="${accent}"/>`;
  }
}

export function creativeSvg(art: CreativeArt, opts: { title?: string; size?: number; font?: string } = {}): string {
  const s = opts.size ?? 400;
  const [bg, main, ink] = art.palette;
  const font = opts.font ?? "Inter, Helvetica, Arial, sans-serif";
  const title = opts.title ?? art.label;
  const m = (x: number, y: number, scale: number, fill = main, accent = ink) =>
    `<g transform="translate(${x} ${y}) scale(${scale})">${motif(art.motif, fill, accent)}</g>`;
  let body = "";
  if (art.layout === "center") {
    body = `<rect width="400" height="400" fill="${bg}"/><circle cx="200" cy="170" r="120" fill="${main}" opacity=".16"/>${m(110, 80, 1.8)}
<text x="200" y="345" text-anchor="middle" font-family="${font}" font-size="30" font-weight="700" fill="${ink}">${esc(wrap(title, 22, 1)[0] ?? "")}</text>`;
  } else if (art.layout === "split") {
    body = `<rect width="200" height="400" fill="${bg}"/><rect x="200" width="200" height="400" fill="${main}"/>${m(40, 110, 1.2, main, ink)}${m(240, 110, 1.2, bg, ink)}
<rect x="0" y="300" width="400" height="100" fill="${ink}"/><text x="200" y="360" text-anchor="middle" font-family="${font}" font-size="28" font-weight="700" fill="${bg}">${esc(wrap(title, 24, 1)[0] ?? "")}</text>
<text x="100" y="60" text-anchor="middle" font-family="${font}" font-size="18" font-weight="600" fill="${ink}" opacity=".7">BEFORE</text><text x="300" y="60" text-anchor="middle" font-family="${font}" font-size="18" font-weight="600" fill="${bg}" opacity=".9">AFTER</text>`;
  } else if (art.layout === "ugc") {
    const lines = wrap(title, 18, 2);
    body = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${main}"/><stop offset="1" stop-color="${ink}"/></linearGradient></defs>
<rect width="400" height="400" fill="url(#g)"/><circle cx="200" cy="150" r="62" fill="${bg}" opacity=".9"/><path d="M90 400c10-90 60-130 110-130s100 40 110 130z" fill="${bg}" opacity=".9"/>${m(230, 230, 0.9)}
<rect x="40" y="26" width="${lines[0] ? Math.min(320, lines.reduce((a, l) => Math.max(a, l.length), 0) * 15 + 30) : 0}" height="${lines.length * 34 + 14}" rx="10" fill="#ffffff"/>
${lines.map((l, i) => `<text x="55" y="${58 + i * 34}" font-family="${font}" font-size="24" font-weight="700" fill="#111">${esc(l)}</text>`).join("")}
<circle cx="360" cy="372" r="8" fill="#ff3b5c"/><rect x="40" y="368" width="300" height="6" rx="3" fill="#ffffff" opacity=".5"/><rect x="40" y="368" width="110" height="6" rx="3" fill="#ffffff"/>`;
  } else {
    const lines = wrap(title.toUpperCase(), 14, 3);
    body = `<rect width="400" height="400" fill="${main}"/>${lines
      .map((l, i) => `<text x="200" y="${200 - (lines.length - 1) * 26 + i * 52}" text-anchor="middle" font-family="${font}" font-size="44" font-weight="800" fill="${bg}">${esc(l)}</text>`)
      .join("")}${m(300, 300, 0.7, bg, ink)}`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="${s}" height="${s}">${body}</svg>`;
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
