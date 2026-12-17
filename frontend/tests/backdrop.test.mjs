import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { backdrop, renderStudio } from "../scripts/backdrop.mjs";
import { studioSources } from "../lib/catalog.ts";

test("Fon maskesi kapalı alandaki açık detayları ve renkli ürünü korur", async () => {
  const input = await sharp({ create: { width: 80, height: 80, channels: 3, background: "#dadada" } })
    .composite([
      { input: { create: { width: 50, height: 50, channels: 3, background: "#cca588" } } },
      { input: { create: { width: 20, height: 20, channels: 3, background: "#dadada" } } },
    ]).png().toBuffer();
  const { mask } = await backdrop(input);
  assert.equal(mask[0], 255);
  assert.equal(mask[40 * 80 + 20], 0);
  assert.equal(mask[40 * 80 + 40], 0);
});

test("Gri ve beyaz fonlar aynı tona gelir, boyutlar korunur", async () => {
  for (const background of ["#d6d4d0", "#ffffff"]) {
    const input = await sharp({ create: { width: 100, height: 140, channels: 3, background } }).png().toBuffer();
    const { data, info } = await sharp(await renderStudio(input)).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [100, 140]);
    [248, 246, 244].forEach((v, i) => assert.ok(Math.abs(data[i] - v) <= 2));
  }
});

test("Stüdyo yalnız yerel katalog yollarını kullanır", () => {
  assert.ok(studioSources.has("/urunler/kalp-krem/1.webp"));
  assert.ok(studioSources.has("/urunler/ince-bant-suet-siyah/1.webp"));
  for (const path of studioSources) assert.match(path, /^\/urunler\/[a-z0-9-]+\/\d+\.webp$/);
});

test("Gümüş çantanın açık renkli yüzeyi fon sayılmaz", async () => {
  const input = new URL("../public/urunler/simli-sivri-gumus-takim/2.webp", import.meta.url);
  const { readFile } = await import("node:fs/promises");
  const { mask, width, height } = await backdrop(await readFile(input));
  assert.equal(mask[Math.floor(height * 0.65) * width + Math.floor(width * 0.72)], 0);
});
