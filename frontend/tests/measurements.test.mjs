import test from "node:test";
import assert from "node:assert/strict";
import { productDetails } from "../lib/catalog.ts";
import { sizeRows, heelLabel } from "../lib/measurements.ts";

const variants = [36, 38, 40].map(size => ({ size }));
test("Siyah modelde çelişkili 38 ölçüsü ara değerle doldurulmaz", () => {
  const rows = sizeRows({ variants, ...productDetails("blok-siyah") });
  assert.deepEqual(rows.map(row => row.label), ["23,5 cm", "Ölçü belirtilmedi", "26,5 cm"]);
});

test("Renkler arasında ölçü aktarılmaz, geçersiz ölçü gösterilmez", () => {
  assert.ok(sizeRows({ variants, ...productDetails("blok-krem") }).every(row => !row.known));
  assert.ok(sizeRows({ variants, lengths: { 36: NaN, 38: -1, 40: 0 } }).every(row => !row.known));
});

test("Topuk ölçüsü yalnız katalogda varsa gösterilir, sıfır geçerlidir", () => {
  assert.equal(heelLabel(productDetails("kalp-krem")), "Topuk yüksekliği belirtilmedi");
  assert.equal(heelLabel(productDetails("kalp-krem", { topuk_cm: 7.5 })), "Topuk yüksekliği 7,5 cm");
  assert.equal(heelLabel({ heelCm: 0 }), "Topuk yüksekliği 0 cm");
});
