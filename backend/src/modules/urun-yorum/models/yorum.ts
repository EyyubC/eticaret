import { model } from "@medusajs/framework/utils"

// Müşteri değerlendirmesi (yıldız + isteğe bağlı yorum). Yalnız o ürünü içeren, teslim edilmiş bir siparişi
// olan üye yazabilir. Her üye her ürün için tek değerlendirme yazar; düzenlerse yeniden onaya düşer.
// Mağaza panelden yayınlar ya da gizler; yalnız "yayinda" olanlar vitrinde ve ortalamada sayılır.
export const Yorum = model.define("urun_yorum", {
  id: model.id({ prefix: "yrm" }).primaryKey(),
  urun_handle: model.text().searchable(),
  urun_adi: model.text(),
  musteri_id: model.text(),
  siparis_id: model.text(), // değerlendirmeyi hak ettiren teslim edilmiş sipariş
  numara: model.text().nullable(), // müşterinin aldığı numara (ör. "38")
  ad: model.text(), // vitrinde görünen ad (ör. "Ayşe D." ya da "A*** D***")
  puan: model.number(), // 1-5
  metin: model.text().nullable(),
  kalip: model.enum(["dar", "tam", "genis"]).nullable(), // ayakkabı kalıbı hakkında görüş
  durum: model.enum(["bekliyor", "yayinda", "gizli"]).default("bekliyor"),
  yayin_tarihi: model.dateTime().nullable(),
  satici_yaniti: model.text().nullable(),
  yanit_tarihi: model.dateTime().nullable(),
}).indexes([
  { on: ["urun_handle", "durum"] },
  { on: ["musteri_id", "urun_handle"], unique: true, where: "deleted_at IS NULL" },
])
