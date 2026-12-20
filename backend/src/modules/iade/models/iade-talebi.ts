import { model } from "@medusajs/framework/utils"

// İade ve numara değişimi talebi (T-CL-016). Müşteri teslim edilmiş siparişi için açar, mağaza panelden yürütür.
// Akış: bekliyor → onaylandi (müşteri ürünü DHL ile yollar) → ulasti → tamamlandi (para iadesi / yeni numara kargoda)
//       ya da reddedildi (talep aşamasında ya da ürün geldikten sonra; ürün müşteriye geri gönderilir).
export const IadeTalebi = model.define("iade_talebi", {
  id: model.id({ prefix: "iade" }).primaryKey(),
  no: model.autoincrement(), // müşteriye gösterilen talep numarası: İ-0007
  siparis_id: model.text().searchable(),
  siparis_no: model.number(),
  musteri_id: model.text().nullable(), // üye siparişi ise
  eposta: model.text(),
  ad: model.text().nullable(),
  tur: model.enum(["iade", "degisim"]),
  durum: model.enum(["bekliyor", "onaylandi", "ulasti", "tamamlandi", "reddedildi"]).default("bekliyor"),
  // [{ item_id, product_id, handle, ad, numara, adet, birim_tutar, variant_id, yeni_numara?, yeni_variant_id? }]
  kalemler: model.json(),
  sebep: model.enum(["kucuk", "buyuk", "begenmedim", "kusurlu", "yanlis", "diger"]).nullable(),
  aciklama: model.text().nullable(),
  musteri_fotograflari: model.json().nullable(), // string[] (/static adresleri)
  magaza_fotograflari: model.json().nullable(), // string[] ürün gelince mağazanın çektikleri
  urun_durumu: model.enum(["sorunsuz", "kullanilmis"]).nullable(),
  iade_tutari: model.bigNumber().nullable(),
  kismi_sebep: model.text().nullable(),
  odeme_iadesi: model.json().nullable(), // [{ payment_id, tutar }]
  red_asamasi: model.enum(["talep", "urun"]).nullable(),
  red_sebebi: model.text().nullable(),
  takip_no: model.text().nullable(), // değişimde yeni ürünün, ürün reddinde geri gönderimin DHL takip numarası
  onay_tarihi: model.dateTime().nullable(),
  ulasti_tarihi: model.dateTime().nullable(),
  sonuc_tarihi: model.dateTime().nullable(),
}).indexes([{ on: ["durum"] }, { on: ["musteri_id"] }])
