import { model } from "@medusajs/framework/utils"

// Panelden açılan kampanya. Fiyatın kendisi Medusa'nın "sale" fiyat listesinde durur (price_list_id):
// başlangıçta Medusa indirimli fiyatı kendisi uygular, bitişte taban (normal) fiyata kendisi döner.
// Bu kayıt kampanya sayfasının bilgisini ve paneldeki seçimleri tutar.
export const Kampanya = model.define("kampanya", {
  id: model.id({ prefix: "kmp" }).primaryKey(),
  ad: model.text(),
  adres: model.text().unique(), // vitrin adresi: /kampanya/<adres>
  aciklama: model.text().nullable(),
  baslangic: model.dateTime(),
  bitis: model.dateTime(),
  indirim_turu: model.enum(["yuzde", "tl"]).default("yuzde"),
  indirim_degeri: model.float(),
  // [{ product_id, elle_fiyat }]: elle_fiyat null ise toplu indirim uygulanır.
  urunler: model.json(),
  serit: model.boolean().default(true),
  geri_sayim: model.boolean().default(true),
  rozet: model.boolean().default(true),
  price_list_id: model.text().nullable(),
})

// Ürünün normal (taban) fiyat geçmişi. Üstü çizili fiyat son 30 günün en düşük fiyatı olmalı;
// panel bu kayıtlarla uyarır.
export const NormalFiyat = model.define("kampanya_normal_fiyat", {
  id: model.id({ prefix: "nfy" }).primaryKey(),
  product_id: model.text().searchable(),
  fiyat: model.float(),
  tarih: model.dateTime(),
}).indexes([{ on: ["product_id"] }])
