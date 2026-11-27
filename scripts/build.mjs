import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
await build();
const html = await readFile("dist/index.html", "utf8");
const assets = [
  ...new Set(
    [...html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)"/g)].map((m) => m[1]),
  ),
];
if (
  !assets.some((p) => p.endsWith(".js")) ||
  !assets.some((p) => p.endsWith(".css"))
)
  throw new Error("Missing app shell assets");
const sw = await readFile("dist/sw.js", "utf8");
const marker = "/* build-assets */ []";
if (!sw.includes(marker))
  throw new Error("Missing service worker build marker");
await writeFile("dist/sw.js", sw.replace(marker, JSON.stringify(assets)));
console.log(`Service worker precaches ${assets.length} application assets.`);
