import { model } from "@medusajs/framework/utils"

// Mutabakat işinin insan kararı gerektiren veya yaptığı para işlemlerini kaydettiği liste.
// (tur, anahtar) benzersizdir: aynı olay iki kez kaydedilmez, aynı tahsilat iki kez iade edilmez.
export const IzlemeKaydi = model.define("izleme_kaydi", {
  id: model.id({ prefix: "izl" }).primaryKey(),
  // kaybeden_tahsilat_iade | kayip_bildirim_kurtarildi | havale_suresi_doldu | gec_havale | fazla_havale | yanlis_tutar | eslesmeyen_havale | trendyol_stok
  tur: model.text(),
  anahtar: model.text(), // ör. sağlayıcı ödeme no veya transfer no
  durum: model.enum(["acik", "tamamlandi"]).default("acik"),
  saglayici: model.text().nullable(),
  sepet_id: model.text().nullable(),
  siparis_id: model.text().nullable(),
  tutar: model.float().nullable(), // TL
  aciklama: model.text().nullable(),
  veri: model.json().nullable(),
}).indexes([{ on: ["tur", "anahtar"], unique: true }])
