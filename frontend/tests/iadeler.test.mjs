import test from "node:test";
import assert from "node:assert/strict";
import { createReturn, findReturnOrder, returnError } from "../lib/iadeler.ts";

const details = {
  tur: "degisim", sebep: "kucuk", aciklama: "",
  kalemler: [{ item_id: "line_1", adet: 1, yeni_numara: "38" }],
  fotograflar: [],
};

test("Üyenin iade talebi, e-posta olmadan Hesabım oturumuyla gönderilir", async t => {
  const request = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "/api/hesap");
    const { op, body } = JSON.parse(options.body);
    assert.equal(body.no, 1045);
    assert.ok(!Object.hasOwn(body, "eposta"));
    if (op === "iadeSiparis") return Response.json({ siparis: { no: 1045 } });
    assert.equal(op, "iadeAc");
    assert.deepEqual(body.kalemler, details.kalemler);
    return Response.json({ talep: { no: "İ-0007" } }, { status: 201 });
  });
  assert.equal((await findReturnOrder({ no: 1045 })).siparis.no, 1045);
  assert.equal((await createReturn({ no: 1045 }, details)).no, "İ-0007");
  assert.equal(request.mock.callCount(), 2);
});

test("Misafir doğrulaması istek gövdesinde kalır ve stok hatası ürün adıyla gösterilir", async t => {
  const guest = { no: 1045, eposta: "ornek@example.test" };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === "/api/ayar") return Response.json({ backend: "https://store.test", publishable_key: "test" });
    const { no, eposta } = JSON.parse(options.body);
    assert.deepEqual({ no, eposta }, guest);
    if (url === "https://store.test/store/iadeler/siparis") return Response.json({ siparis: { no } });
    assert.equal(url, "https://store.test/store/iadeler");
    return Response.json({ kod: "iade", alanlar: { "kalemler.0.yeni_numara": "stok_yok" } }, { status: 400 });
  });
  assert.equal((await findReturnOrder(guest)).siparis.no, 1045);
  await assert.rejects(createReturn(guest, details), error => {
    assert.match(returnError(error, details.kalemler, [{ item_id: "line_1", ad: "Süet Stiletto" }]),
      /^Süet Stiletto için seçtiğin numarada yeterli stok kalmadı/);
    return true;
  });
});
