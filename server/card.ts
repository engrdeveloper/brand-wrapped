// SVG -> PNG for share cards with resvg-wasm and embedded fonts.
// Deploy note: the .wasm file is read from node_modules at runtime; if that path is
// not bundled, the PNG route falls back to SVG (see app.ts).
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { FONTS } from "./fonts.generated.ts";

let ready: Promise<typeof import("@resvg/resvg-wasm")> | null = null;

async function load() {
  const mod = await import("@resvg/resvg-wasm");
  const require = createRequire(import.meta.url);
  const wasm = await readFile(require.resolve("@resvg/resvg-wasm/index_bg.wasm"));
  await mod.initWasm(wasm);
  return mod;
}

const fontBuffers = () => Object.values(FONTS).map((b64) => new Uint8Array(Buffer.from(b64, "base64")));

export async function svgToPng(svg: string, width: number): Promise<Uint8Array> {
  ready ??= load().catch((e) => {
    ready = null;
    throw e;
  });
  const { Resvg } = await ready;
  const r = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { fontBuffers: fontBuffers(), loadSystemFonts: false, defaultFontFamily: "Inter", sansSerifFamily: "Inter", serifFamily: "Fraunces" },
  });
  return r.render().asPng();
}
