import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { studioViews, photosFor, products } from "../lib/catalog.ts";
import { all, filterProducts } from "../lib/shop.ts";

test("Her yeni stüdyo kartında tam galeri ve benzersiz WebP dosyaları var", () => {
  const hashes = new Set();
  for (const [handle, count] of Object.entries(studioViews)) {
    assert.ok(!products.some(p => p.handle === handle));
    const photos = photosFor(handle, "test", "Model", "Renk");
    assert.equal(photos.length, count);
    for (const photo of photos) {
      const data = readFileSync(new URL("../public" + photo.src, import.meta.url));
      assert.equal(data.toString("ascii", 8, 12), "WEBP");
      assert.equal(photo.fit, "contain");
      const digest = createHash("sha256").update(data).digest("hex");
      assert.ok(!hashes.has(digest), photo.src);
      hashes.add(digest);
    }
  }
  assert.equal(Object.keys(studioViews).length, 21);
  assert.equal(hashes.size, 83);
});

test("Aynı renk farklı malzemede ayrı filtrelenir, numara ve favoriler korunur", () => {
  const base = { ...products[0], color: "Siyah", variants: [{ size: 38, stock: 1 }] };
  const styles = ["Süet", "Cilt", "Rugan"].map(material => ({ ...base, material, handle: material }));
  const query = { ...all, material: "Süet", color: "Siyah", size: 38 };
  assert.deepEqual(filterProducts(styles, query, []), [styles[0]]);
  assert.equal(filterProducts(styles, { ...query, size: 39 }, []).length, 0);
  assert.equal(filterProducts(styles, { ...query, favoritesOnly: true }, ["Cilt"]).length, 0);
});
