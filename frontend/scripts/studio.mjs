import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { studioSources } from "../lib/catalog.ts";
import { renderStudio } from "./backdrop.mjs";

const version = await readFile(new URL("./backdrop.mjs", import.meta.url));
const cache = ".next/cache/studio.json";
const previous = existsSync(cache) ? JSON.parse(await readFile(cache, "utf8")) : {};
const current = {};
let count = 0;
for (const src of studioSources) {
  const input = await readFile("public" + src);
  const output = "public/studio" + src;
  current[src] = createHash("sha256").update(version).update(input).digest("hex");
  if (previous[src] === current[src] && existsSync(output)) continue;
  await mkdir(output.slice(0, output.lastIndexOf("/")), { recursive: true });
  await writeFile(output, await renderStudio(input));
  count++;
}
await mkdir(".next/cache", { recursive: true });
await writeFile(cache, JSON.stringify(current));
console.log(`Studio: ${count} rendered, ${studioSources.size - count} cached`);
