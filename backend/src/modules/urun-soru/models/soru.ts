import { model } from "@medusajs/framework/utils"

// Müşterinin ürün sayfasından sorduğu soru. Mağaza panelden cevaplar; yalnız cevaplanan ve
// gizlenmeyen sorular vitrinde görünür.
export const Soru = model.define("urun_soru", {
  id: model.id({ prefix: "soru" }).primaryKey(),
  urun_handle: model.text().searchable(),
  urun_adi: model.text(),
  ad: model.text().nullable(), // müşterinin gösterilecek adı (isteğe bağlı)
  soru: model.text(),
  cevap: model.text().nullable(),
  durum: model.enum(["bekliyor", "cevaplandi", "gizli"]).default("bekliyor"),
  cevap_tarihi: model.dateTime().nullable(),
  // Mağaza "otomatik yanıtlara ekle" dediyse bu soru-cevap, yalnız bu ürünün sayfasında SSS yanıtlayıcısına girer.
  sss: model.boolean().default(false),
}).indexes([{ on: ["urun_handle"] }])
