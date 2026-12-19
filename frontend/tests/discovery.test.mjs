import test from "node:test";
import assert from "node:assert/strict";
import { ILLER, validateDelivery } from "../lib/delivery.ts";
import { districtsFor } from "../lib/districts.ts";
import { all } from "../lib/shop.ts";
import { facetCounts, recentHandles, showcaseCampaign, showcaseCampaignPrice, showcaseSlides, showcaseSwipeStep, similar } from "../lib/discovery.ts";

test("81 ilde 973 ilçe var, geçersiz il ve yanlış eşleşme reddedilir", () => {
  assert.equal(ILLER.length, 81);
  assert.equal(ILLER.flatMap(districtsFor).length, 973);
  for (const city of ILLER) {
    const names = districtsFor(city);
    assert.ok(names.length > 0);
    assert.equal(new Set(names).size, names.length);
  }
  assert.deepEqual(districtsFor("constructor"), []);
  const input = { il: "İstanbul", ilce: "Kadıköy", ad: "", soyad: "", eposta: "", telefon: "", posta_kodu: "", acik_adres: "" };
  assert.equal(validateDelivery(input).errors.ilce, undefined);
  assert.ok(validateDelivery({ ...input, il: "Ankara" }).errors.ilce);
  assert.equal(validateDelivery({ ...input, il: "Trabzon", ilce: "Of" }).errors.ilce, undefined);
});

const model = { handle: "a", name: "Model", category: "Klasik", color: "Siyah", shape: "İnce", family: "a",
  heelCm: 5, occasions: ["Ofis"], variants: [{ size: 37, stock: 2 }, { size: 38, stock: 0 }] };
const other = { ...model, handle: "b", family: "b", color: "Bej", variants: [{ size: 38, stock: 1 }] };
const empty = { ...model, handle: "c", variants: [{ size: 38, stock: 0 }] };

const bannerPhoto = [{ src: "/urunler/ornek/1.webp", alt: "Model" }];
test("Banner yatay hareketi algılar, dikey kaydırma ve kısa dokunuşu atlar", () => {
  assert.equal(showcaseSwipeStep(-80, 12), 1);
  assert.equal(showcaseSwipeStep(80, -12), -1);
  assert.equal(showcaseSwipeStep(20, 2), 0);
  assert.equal(showcaseSwipeStep(-50, 90), 0);
});
const previousCover = { ...model, handle: "tasli-suet-siyah", photos: bannerPhoto };
const newCover = { ...model, handle: "simli-sivri-gumus-takim", photos: bannerPhoto };

test("Banner normal seçkide taşlı model yerine gümüş takımı açar", () => {
  const slides = showcaseSlides([previousCover, { ...other, photos: bannerPhoto }, newCover], 0);
  assert.deepEqual(slides.map(p => p.handle), ["simli-sivri-gumus-takim", "b"]);
  assert.deepEqual(showcaseSlides([previousCover, { ...empty, photos: bannerPhoto }], 0), []);
});

test("Banner yalnız stokta kampanyalı numarası bulunan ve süresi dolmamış ürüne öncelik verir", () => {
  const now = Date.parse("2026-12-19T18:00:00Z");
  const campaign = { endsAt: "2026-12-20T18:00:00Z" };
  const expired = { ...model, photos: bannerPhoto, campaign: { endsAt: new Date(now).toISOString() } };
  const soldOutSize = { ...model, handle: "d", photos: bannerPhoto, campaign: { ...campaign, sizes: [38] } };
  const active = { ...other, photos: bannerPhoto, campaign: { ...campaign, sizes: [38] } };
  assert.deepEqual(showcaseSlides([expired, soldOutSize, newCover, active], now), [active]);
  assert.equal(showcaseCampaign(active, now), active.campaign);
  assert.equal(showcaseCampaign(soldOutSize, now), null);
  assert.equal(showcaseSlides([expired, soldOutSize, newCover, active], Date.parse(campaign.endsAt))[0], newCover);
  assert.equal(showcaseCampaign(active, Date.parse(campaign.endsAt)), null);
});

test("Tek kampanyadaki tüm ürünler katalog sırasıyla banner'a alınır", () => {
  const campaign = { slug: "hafta", endsAt: "2026-12-20T18:00:00Z" };
  const products = Array.from({ length: 7 }, (_, i) => ({ ...model, handle: String(i), photos: bannerPhoto, campaign }));
  assert.deepEqual(showcaseSlides([newCover, ...products], 0), products);
});

test("Birden çok kampanyada sıradaki ürün her kampanyadan dönüşümlü alınır", () => {
  const offer = slug => ({ slug, endsAt: "2026-12-20T18:00:00Z" });
  const product = (slug, i) => ({ ...model, handle: slug + i, photos: bannerPhoto, campaign: offer(slug) });
  const a = [product("a", 1), product("a", 2), product("a", 3)];
  const b = [product("b", 1)];
  const c = [product("c", 1), product("c", 2)];
  assert.deepEqual(showcaseSlides([...a, ...b, ...c], 0), [a[0], b[0], c[0], a[1], c[1], a[2]]);
});

test("Kampanya bannerı indirimsiz veya tükenmiş numaranın fiyatını göstermez", () => {
  const campaign = { sizes: [37, 38, 39] };
  const product = { ...model, price: 70000, variants: [
    { size: 36, stock: 2, price: 65000, compareAt: 90000 },
    { size: 37, stock: 0, price: 70000, compareAt: 100000 },
    { size: 38, stock: 2, price: 85000, compareAt: 100000 },
    { size: 39, stock: 2, price: 75000 },
  ] };
  assert.deepEqual(showcaseCampaignPrice(product, campaign), { price: 85000, compareAt: 100000 });
  assert.equal(showcaseCampaignPrice(product, { sizes: [37, 39] }), null);
});

test("Sayım kendi filtresini kaldırır, diğer filtreler, stok ve favoriler korunur", () => {
  const products = [model, other, empty];
  const query = { ...all, size: 38, color: "Siyah" };
  const colors = facetCounts(products, query, [], "color");
  assert.equal(colors("Siyah"), 0);
  assert.equal(colors("Bej"), 1);
  assert.equal(facetCounts(products, query, [], "size")(37), 1);
  assert.equal(facetCounts(products, { ...all, favoritesOnly: true }, ["b"], "occasion")("Ofis"), 1);
  assert.equal(facetCounts(products, all, [], "heelCm")(5), 2);
  assert.equal(facetCounts(products, { ...all, search: "bej" }, [], "shape")("İnce"), 1);
});

test("Öneri sırası benzerliği ve seçilen numaranın stoğunu dikkate alır", () => {
  const close = { ...other, handle: "d", family: "a", color: "Siyah" };
  const products = [model, empty, other, close];
  assert.deepEqual(similar(products, model, 38), [close, other]);
  assert.deepEqual(similar(products, model, 37), []);
});

test("Son bakılanlarda tekrarlar ve bozuk kayıtlar ayıklanır, en yeni ilk sıradadır", () => {
  assert.deepEqual(recentHandles("broken", "b"), ["b"]);
  assert.deepEqual(recentHandles('["a",2,"b","a",null]', "b"), ["b", "a"]);
  assert.equal(recentHandles(JSON.stringify(Array.from({ length: 20 }, (_, i) => String(i)))).length, 12);
});

import { addressBody, deliveryFrom } from "../lib/addresses.ts";

test("Medusa adresinde province il, city ilçe olur, e-posta oturumdaki hesaptan gelir", () => {
  const delivery = { ad: "Ada", soyad: "Kaya", telefon: "05320000001", il: "İstanbul", ilce: "Kadıköy",
    acik_adres: "Örnek Mahallesi 10", posta_kodu: "", eposta: "test@example.test" };
  const body = addressBody(delivery, " Ev ", true);
  assert.equal(body.address_name, "Ev");
  assert.equal(body.is_default_shipping, true);
  assert.equal(body.country_code, "tr");
  assert.equal(body.province, "İstanbul");
  assert.equal(body.city, "Kadıköy");
  assert.ok(!("eposta" in body));
  assert.deepEqual(deliveryFrom({ ...body, id: "adres_1" }, delivery.eposta), delivery);
});
