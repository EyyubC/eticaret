import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { products, store } from "../lib/catalog.ts";
import {
  all, changeCartSize, checkoutItems, filterProducts, money, priceOf, resolveCart, restore, setQuantity, sizes, totals,
} from "../lib/shop.ts";

const search = (filters, favorites = []) => filterProducts(products, { ...all, ...filters }, favorites);
const cream = products.find(p => p.handle === "kalp-krem");
const variant = (product, size) => product.variants.find(v => v.size === size);
const first = variant(cream, 36);
const last = variant(cream, 37);
const set = variant(products.find(p => p.handle === "gumus-takim"), 38);
const item = (v, quantity = 1) => ({ variantId: v.id, quantity });

test("ten cards cover 47 photos and exclude the retired shoe", () => {
  assert.equal(new Set(products.map(p => p.handle)).size, 10);
  assert.ok(!products.some(p => p.handle === "tas-tokali-siyah"));
  assert.equal(products.filter(p => p.family === "takim").length, 3);
  const photos = new Set();
  for (const p of products) {
    assert.equal(p.photos.length, p.family === "takim" ? 7 : p.family === "stiletto-takim" ? 3 : 4);
    for (const photo of p.photos) {
      assert.ok(photo.alt.includes(p.color));
      assert.ok(photo.src.startsWith("/urunler/" + p.handle + "/"));
      const buffer = readFileSync(new URL("../public" + photo.src, import.meta.url));
      assert.equal(buffer.toString("ascii", 8, 12), "WEBP");
      photos.add(createHash("sha256").update(buffer).digest("hex"));
    }
  }
  assert.equal(photos.size, 47);
});

test("unique variants and stocked sizes across every selection", () => {
  const ids = products.flatMap(p => p.variants.map(v => v.id));
  assert.equal(new Set(ids).size, products.length * sizes.length);
  for (const size of sizes) {
    const eligible = search({ size, occasion: "Ofis" });
    assert.ok(eligible.length);
    assert.ok(eligible.every(p => p.occasions.includes("Ofis") && variant(p, size).stock > 0));
  }
  assert.ok(!search({ size: 39 }).includes(cream));
});

test("Turkish search, availability, color, category and favorites combine", () => {
  const query = { search: "gumus 38", category: "Çantalı takımlar", shape: "Blok topuk" };
  assert.deepEqual(search(query).map(p => p.handle), ["gumus-takim"]);
  assert.equal(search({ search: "GÜMÜŞ 41" }).length, 0);
  assert.equal(search({ search: "SİYAH", color: "Krem" }).length, 0);
  assert.deepEqual(search({ favoritesOnly: true }, [cream.handle]), [cream]);
});

test("price ordering keeps the default list unchanged", () => {
  const copy = products.slice();
  const prices = search({ sort: "low" }).map(p => p.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  assert.deepEqual(search({ sort: "high" }).map(p => p.price), prices.reverse());
  assert.deepEqual(products, copy);
});

test("one line per variant, capped at inventory, with explicit removal", () => {
  const cart = setQuantity([item(first)], first, 2);
  assert.deepEqual(cart, [item(first, 2)]);
  const two = setQuantity(cart, last, 1);
  assert.deepEqual(two, [item(first, 2), item(last)]);
  for (const n of [-1, 2, 0.5, NaN]) assert.equal(setQuantity(two, last, n), two);
  assert.deepEqual(setQuantity(two, last, 0), cart);
  assert.deepEqual(setQuantity([], variant(cream, 39), 1), []);
});

test("a set is a single item and shipping is charged once per basket", () => {
  const rows = resolveCart(products, [item(first, 2), item(last), item(set)]);
  const result = totals(rows, store.shipping);
  assert.equal(result.count, 4);
  assert.equal(result.total, 3 * cream.price + rows[2].product.price + store.shipping);
  assert.equal(result.canCheckout, true);
  assert.equal(totals([], store.shipping).total, 0);
  assert.equal(totals([], store.shipping).canCheckout, false);
  assert.equal(money(145055), "1.450,55 TL");
});

test("numaraya özel kampanya: sepet satırı numaranın fiyatını kullanır", () => {
  const p = { ...cream, price: 85000, compareAt: 100000,
    variants: cream.variants.map(v => v.size === 37 ? v : { ...v, price: 100000 }) };
  const rows = resolveCart([p], [item(first), item(last, 2)]);
  assert.deepEqual(rows.map(r => r.price), [100000, 85000]);
  assert.equal(totals(rows, 0).subtotal, 100000 + 2 * 85000);
  assert.deepEqual(priceOf(p, variant(p, 36)), { price: 100000, compareAt: undefined });
  assert.deepEqual(priceOf(p, variant(p, 37)), { price: 85000, compareAt: 100000 });
  assert.deepEqual(sizes, [36, 37, 38, 39, 40]);
});

test("buy now isolates a pair from the original basket", () => {
  const cart = [item(first, 2), item(set)];
  assert.deepEqual(checkoutItems(cart, last.id), [item(last)]);
  assert.deepEqual(checkoutItems(cart), [item(first, 2), item(set)]);
});

test("corrupt and stale storage cannot supply prices or authorize unavailable stock", () => {
  const invalid = restore(products, "{");
  assert.deepEqual(invalid, { cart: [], favorites: [] });
  const saved = restore(products, JSON.stringify({
    cart: [{ ...item(last, 2), price: 0 }, item(last), item(first, -1), { variantId: "abc", quantity: 1 }],
    favorites: ["abc", cream.handle, cream.handle],
  }));
  assert.deepEqual(saved, { cart: [item(last, 2)], favorites: [cream.handle] });
  const result = totals(resolveCart(products, saved.cart), store.shipping);
  assert.equal(result.canCheckout, false);
  assert.equal(result.subtotal, cream.price * 2);
});

test("topuk boyu diğer filtrelerle birleşir ve ölçüsüz ürünleri dışlar", () => {
  assert.equal(search({ heelCm: 5 }).length, 5);
  assert.deepEqual(search({ heelCm: 5, color: "Siyah" }).map(p => p.handle), ["blok-siyah"]);
  assert.equal(search({ heelCm: 5, shape: "İnce topuk" }).length, 0);
  assert.deepEqual(search({ search: "taraklı" }).map(p => p.family), ["blok", "blok"]);
  assert.equal(search({ heelCm: null }).length, products.length);
});

const pair = { ...products[0], price: 120000, variants: [
  { id: "small", size: 36, stock: 0, price: 150000 },
  { id: "medium", size: 37, stock: 3 },
  { id: "large", size: 38, stock: 4, price: 150000 },
] };
const row = (variantId, quantity) => ({ variantId, quantity });

test("Numara değişince adet ve sıra korunur, kampanya fiyatı ve toplam yeniden hesaplanır", () => {
  const before = [row("small", 2), row("large", 1)];
  const after = changeCartSize(before, pair, "small", "medium");
  assert.deepEqual(after, [row("medium", 2), row("large", 1)]);
  assert.deepEqual(before[0], row("small", 2));
  const lines = resolveCart([pair], after);
  assert.equal(totals(lines, 5000).total, 395000);
  assert.equal(totals(lines, 5000).canCheckout, true);
  assert.deepEqual(restore([pair], JSON.stringify({ cart: after })).cart, after);
});

test("Sepetteki numaraya geçince aynı ürünün satırları stok sınırında birleşir", () => {
  const before = [row("medium", 3), row("large", 1)];
  const after = changeCartSize(before, pair, "medium", "large");
  assert.deepEqual(after, [row("large", 4)]);
  assert.equal(totals(resolveCart([pair], after), 0).subtotal, 600000);
});

test("Stok yetersizse, numara aynıysa veya başka ürüne aitse sepet değişmez", () => {
  const cart = [row("medium", 3), row("large", 2), row("other", 1)];
  for (const target of ["small", "medium", "large", "other", "unknown"]) {
    assert.equal(changeCartSize(cart, pair, "medium", target), cart);
  }
  assert.equal(changeCartSize(cart, pair, "other", "large"), cart);
});
