// SVG -> PNG for share cards with resvg-wasm and embedded fonts.
// Deploy note: Netlify Server's bundle does not include the .wasm file, so the
// wasm binary is embedded (zlib + base64) in resvg-wasm.generated.ts. The
// node_modules path is only a fallback; if both fail, the PNG route serves SVG.
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { inflateSync } from "node:zlib";
import { FONTS } from "./fonts.generated.ts";
import { RESVG_WASM_ZLIB_B64 } from "./resvg-wasm.generated.ts";

let ready: Promise<typeof import("@resvg/resvg-wasm")> | null = null;

async function load() {
  const mod = await import("@resvg/resvg-wasm");
  let wasm: Uint8Array;
  try {
    wasm = inflateSync(Buffer.from(RESVG_WASM_ZLIB_B64, "base64"));
  } catch {
    const require = createRequire(import.meta.url);
    wasm = await readFile(require.resolve("@resvg/resvg-wasm/index_bg.wasm"));
  }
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
