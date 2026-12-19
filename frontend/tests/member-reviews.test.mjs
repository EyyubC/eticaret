import assert from "node:assert/strict";
import test from "node:test";
import { deleteReview, memberReviews, reviewError, saveReview } from "../lib/reviews.ts";

test("Hesabım değerlendirmeleri aynı kökenli oturum vekilini kullanır", async t => {
  const review = { handle: "model-gumus", puan: 5, metin: "", kalip: "tam", isim_gizle: true };
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "/api/hesap");
    assert.equal(options.headers["x-ww"], "1");
    const { op, body, id } = JSON.parse(options.body);
    if (op === "yorumlar") return Response.json({ yorumlarim: [], yorumlanabilir: [] });
    if (op === "yorumKaydet") {
      assert.deepEqual(body, review);
      return Response.json({ yorum: { handle: review.handle, durum: "bekliyor" } });
    }
    assert.equal(op, "yorumSil");
    assert.equal(id, review.handle);
    return Response.json({ silinen: 1 });
  });
  assert.deepEqual((await memberReviews()).yorumlanabilir, []);
  assert.equal((await saveReview(review)).yorum.durum, "bekliyor");
  assert.equal((await deleteReview(review.handle)).silinen, 1);
  assert.equal(mock.mock.callCount(), 3);
});

test("Teslim şartı değiştiğinde yorum formu ürün uygunluğu mesajı verir", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ alanlar: { handle: "teslim_yok" } }, { status: 400 }));
  await assert.rejects(saveReview({ handle: "model-gumus", puan: 5, metin: "", kalip: "", isim_gizle: false }), error => {
    assert.match(reviewError(error), /ürün artık değerlendirmeye uygun değil/);
    return true;
  });
});
