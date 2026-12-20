// Быстрые проверочные кадры: один бандл, много кадров.
// node stills.mjs <props.json> <outDir> <scale> <frame1,frame2,...> [Composition]
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";

const [propsPath, outDir, scale, frames, compId = "Montage"] = process.argv.slice(2);
const inputProps = JSON.parse(fs.readFileSync(propsPath, "utf8"));
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const browserExecutable = "/opt/pw-browsers/chromium";
const composition = await selectComposition({ serveUrl, id: compId, inputProps, browserExecutable });
for (const f of frames.split(",").map(Number)) {
  const output = path.join(outDir, `f${String(f).padStart(5, "0")}.jpg`);
  await renderStill({ composition, serveUrl, output, frame: f, inputProps, scale: Number(scale), imageFormat: "jpeg", jpegQuality: 85, browserExecutable });
  console.log("still", f);
}
