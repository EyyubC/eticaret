import test from "node:test";
import assert from "node:assert/strict";
import { currentMember, accountRequest, sepetHazirla } from "../lib/backend.ts";

test("Yalnız oturumsuz yanıt misafir sayılır", async t => {
  const mock = t.mock.method(globalThis, "fetch", async () => Response.json({}, { status: 401 }));
  assert.equal(await currentMember(), null);
  mock.mock.mockImplementation(async () => Response.json({}, { status: 503 }));
  await assert.rejects(currentMember(), e => e.durum === 503);
});

test("Şifre yenileme anahtarı URL'ye yazılmaz", async t => {
  const request = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  await accountRequest("yenile", { password: "test-only" }, "example");
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, "/api/hesap");
  assert.equal(JSON.parse(options.body).key, "example");
});

test("Üye bağlantısı başarısızsa teslimat bilgileri gönderilmez", async t => {
  const replies = [Response.json({ backend: "https://shop.test", region_id: "tr" }),
    Response.json({ cart: { id: "cart_1" } }), Response.json({}, { status: 401 })];
  const request = t.mock.method(globalThis, "fetch", async () => replies.shift());
  const delivery = { ad: "İpek", soyad: "Öztürk", telefon: "05320000001", eposta: "test@example.test",
    acik_adres: "Test Mahallesi Örnek Sokak No 1", posta_kodu: "06000", il: "Ankara", ilce: "Çankaya" };
  await assert.rejects(sepetHazirla([], delivery, true), e => e.durum === 401);
  assert.equal(request.mock.callCount(), 3);
  assert.deepEqual(JSON.parse(request.mock.calls[2].arguments[1].body), { op: "sepet", body: {}, id: "cart_1" });
});
