import test from "node:test";
import assert from "node:assert/strict";
import { sepetHazirla } from "../lib/backend.ts";
import { validateDelivery } from "../lib/delivery.ts";

const input = {
  ad: "  İpek  ", soyad: "Öztürk", eposta: "test+siparis@example.test ",
  telefon: "+90 (532) 000 00 01", il: "Ankara", ilce: "Çankaya",
  acik_adres: "Test Mahallesi  Örnek Sokak No 1", posta_kodu: "06000",
};

test("Türkiye telefon biçimleri aynı kayda dönüşür, posta kodu sıfırını korur", () => {
  for (const telefon of [input.telefon, "05320000001", "5320000001"]) {
    const { values, errors } = validateDelivery({ ...input, telefon });
    assert.deepEqual(errors, {});
    assert.equal(values.telefon, "05320000001");
    assert.equal(values.posta_kodu, "06000");
  }
});

test("eksik veya geçersiz teslimatta sepet isteği gönderilmez", async t => {
  const request = t.mock.method(globalThis, "fetch", () => { throw Error("unexpected"); });
  for (const [key, value] of Object.entries({
    ad: " ", soyad: "123", eposta: "a@b", telefon: "123", il: "",
    ilce: " ", posta_kodu: "34a00", acik_adres: "kısa",
  })) {
    const bad = { ...input, [key]: value };
    assert.ok(validateDelivery(bad).errors[key]);
    await assert.rejects(sepetHazirla([], bad), /Teslimat/);
  }
  assert.equal(request.mock.callCount(), 0);
});

test("Medusa sepetine müşterinin e-postası ve adresi gider, kargo toplamı sunucudan gelir", async t => {
  const cart = { id: "c1", item_total: 100, shipping_total: 20, total: 120,
    items: [{ variant_id: "v1", quantity: 1, unit_price: 100 }] };
  const replies = [
    { backend: "https://shop.test", region_id: "tr", publishable_key: "test" },
    { cart }, {}, {}, { shipping_options: [{ id: "s1" }] }, { cart }, { uygun: true, satirlar: [] },
  ];
  const request = t.mock.method(globalThis, "fetch", async () => Response.json(replies.shift()));
  const result = await sepetHazirla([{ variantId: "v1", quantity: 1 }], input);
  const [url, options] = request.mock.calls[1].arguments;
  assert.equal(url, "https://shop.test/store/carts");
  assert.deepEqual(JSON.parse(options.body), { region_id: "tr" });
  const [endpoint, customer] = request.mock.calls[2].arguments;
  assert.equal(endpoint, "https://shop.test/store/carts/c1/musteri");
  assert.equal(customer.method, "POST");
  assert.deepEqual(JSON.parse(customer.body), {
    ad: "İpek", soyad: "Öztürk", telefon: "05320000001", eposta: "test+siparis@example.test",
    acik_adres: "Test Mahallesi Örnek Sokak No 1", posta_kodu: "06000", il: "Ankara", ilce: "Çankaya",
  });
  assert.equal(result.toplam, 12000);
  assert.equal(result.uygun, true);
});

test("posta kodu isteğe bağlı, il ve telefon doğrulanır", () => {
  assert.deepEqual(validateDelivery({ ...input, posta_kodu: "" }).errors, {});
  assert.ok(validateDelivery({ ...input, il: "Test" }).errors.il);
  assert.ok(validateDelivery({ ...input, telefon: "05320000000" }).errors.telefon);
});

test("sunucu alan hatasında satır veya ödeme isteği yapılmaz", async t => {
  const { sepetHazirla } = await import("../lib/backend.ts?invalid");
  const replies = [Response.json({ backend: "https://shop.test", region_id: "tr" }),
    Response.json({ cart: { id: "c1" } }),
    Response.json({ kod: "musteri_bilgisi", alanlar: { eposta: "ornek" } }, { status: 400 })];
  const request = t.mock.method(globalThis, "fetch", async () => replies.shift());
  await assert.rejects(sepetHazirla([], input), e => !!e.errors.eposta);
  assert.equal(request.mock.callCount(), 3);
});
