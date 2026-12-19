import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { products as ornek } from "../lib/catalog.ts";
import { kurus, urunlereCevir } from "../lib/backend.ts";

// Backend'in gerçek katalog yanıtı örneği (backend/ornekler/katalog-tam.json).
const yanit = JSON.parse(readFileSync(new URL("../../backend/ornekler/katalog-tam.json", import.meta.url)));
const urunler = urunlereCevir(yanit.urunler);

test("panel fotoğrafları yeni ve mevcut ürünlerde kapak sırasıyla kullanılır", () => {
  const source = yanit.urunler.find(p => p.handle === "blok-siyah");
  const gorseller = [
    "https://api.example.test/static/kapak.webp",
    "https://api.example.test/static/yan.webp",
  ];
  const expected = [
    { src: gorseller[0], alt: `${source.renk.ad} · ${source.ad} · 1. fotoğraf`, fit: "cover" },
    { src: gorseller[1], alt: `${source.renk.ad} · ${source.ad} · 2. fotoğraf`, fit: "cover" },
  ];

  const [existing, added] = urunlereCevir([
    { ...source, gorseller },
    { ...source, handle: "panelden-eklenen-urun", gorseller },
  ]);
  assert.deepEqual(existing.photos, expected);
  assert.deepEqual(added.photos, expected);

  const [fallback] = urunlereCevir([{ ...source, gorseller: [] }]);
  assert.deepEqual(fallback.photos, urunler.find(p => p.handle === source.handle).photos);
});

test("TL tutarlar tek noktada kuruşa çevrilir", () => {
  assert.equal(kurus(1799), 179900);
  assert.equal(kurus(1499.9), 149990);
  assert.equal(kurus(0.1 + 0.2), 30);
});

test("backend kataloğu vitrinin on kartına ve sırasına eşlenir", () => {
  assert.deepEqual(urunler.map(p => p.handle), ornek.map(p => p.handle));
  for (const p of urunler) {
    const o = ornek.find(x => x.handle === p.handle);
    assert.equal(p.name, o.name, p.handle);
    assert.equal(p.color, o.color);
    assert.equal(p.category, o.category);
    assert.equal(p.family, o.family);
    assert.equal(p.shape, o.shape);
    assert.deepEqual([...p.occasions].sort(), [...o.occasions].sort());
    assert.deepEqual(p.photos, o.photos);
    assert.deepEqual(p.variants.map(v => v.size), [35, 36, 37, 38, 39, 40, 41]);
    assert.ok(p.variants.every(v => v.id.startsWith("variant_")));
    assert.ok(Number.isSafeInteger(p.price) && p.price > 0);
  }
});

test("tükenmiş ve son çift numaralar backend stoğundan gelir", () => {
  const stok = (h, n) => urunler.find(p => p.handle === h).variants.find(v => v.size === n).stock;
  assert.equal(stok("blok-krem", 35), 0);
  assert.equal(stok("kalp-siyah", 38), 1);
});

test("fiyatı olmayan varyant satılamaz, fiyatı olmayan kart listelenmez", () => {
  const u = structuredClone(yanit.urunler.find(x => x.handle === "kalp-krem"));
  u.varyantlar[0].fiyat = null;
  assert.equal(urunlereCevir([u])[0].variants[0].stock, 0);
  u.fiyat.en_az = null;
  assert.equal(urunlereCevir([u]).length, 0);
});

test("satıcı bilgileri ilgili üründe kalır ve katalog güncellemeleri önceliklidir", () => {
  const black = urunler.find(p => p.handle === "blok-siyah");
  assert.equal(black.heelCm, 5);
  assert.match(black.description, /Taraklı/);
  assert.deepEqual(black.lengths, { 36: 23.5, 40: 26.5 });
  assert.match(urunler.find(p => p.handle === "gumus-takim").bagNote, /24,5/);
  assert.equal(urunler.find(p => p.handle === "sivri-kahve").heelCm, undefined);
  const source = yanit.urunler.find(p => p.handle === black.handle);
  const [updated] = urunlereCevir([{ ...source, topuk_cm: 5.5, aciklama: "Güncel", kalip: "Dar" }]);
  assert.equal(updated.heelCm, 5.5);
  assert.equal(updated.description, "Güncel");
  assert.equal(updated.fitNote, "Dar");
});
