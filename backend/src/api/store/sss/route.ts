import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, ProductStatus, getVariantAvailability } from "@medusajs/framework/utils"
import { URUN_SORU } from "../../../modules/urun-soru"
import { katalogUrunleri } from "../../../lib/katalog-oku"
import { oner, oneriIstegiMi } from "../../../lib/oneri"
import { SSS, SssKaydi, enIyiEslesme, kavramlar, metin, olcuTahminiGerekir } from "../../../lib/sss"

// POST /store/sss { soru, handle?, ad? }
// Basit SSS yanıtlayıcı. Ürün sayfasından sorulursa yalnız o ürüne ait ve genel bilgiyle cevap verir.
//   Bulursa : { bulundu: true, cevaplar: [{ konu, cevap }] }  (soru panele düşmez; müşteri isterse /store/sorular ile sorar)
//   Bulamazsa: { bulundu: false, iletildi: true }             (soru mağazanın paneline "bekliyor" olarak düşer)
// Ürün önerisi istenirse ("38 numara davet için takım önerir misiniz?") güncel katalog ve stoktan:
//   { bulundu: true, tur: "oneri", oneriler: [{ handle, ad, renk, fiyat, topuk_cm, canta_dahil, gerekce, link }], cevaplar }
//   { bulundu: true, tur: "soru", cevaplar }       (topuk sınırı gibi belirsiz bir tercih için tek kısa soru)
//   { bulundu: true, tur: "oneri_yok", degistir, cevaplar } (kısıt gevşetilmez; hangi tercihin değişebileceği söylenir)
export async function POST(req: MedusaRequest<{ soru?: string; handle?: string; ad?: string }>, res: MedusaResponse) {
  const soru = String(req.body?.soru ?? "").replace(/\s+/g, " ").trim()
  if (soru.length < 5 || soru.length > 500) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Soru 5-500 karakter olmalı")
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const servis: any = req.scope.resolve(URUN_SORU)

  let urun: any = null
  const handle = String(req.body?.handle ?? "").trim()
  if (handle) {
    const { data: [p] } = await query.graph({
      entity: "product", fields: ["id", "title", "handle", "status", "variants.id", "variants.manage_inventory", "variants.options.value", "variants.options.option.title"],
      filters: { handle },
    })
    if (!p || (p as any).status !== ProductStatus.PUBLISHED) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Ürün bulunamadı")
    urun = p
  }

  let tercihsizOneri: any = null
  if (oneriIstegiMi(soru)) {
    const kanal = (req as any).publishable_key_context?.sales_channel_ids?.[0]
    try {
      const { urunler } = await katalogUrunleri(query, kanal)
      const o = oner(soru, urunler)
      const yanit = {
        bulundu: true, tur: o.tur, cevaplar: [{ konu: "oneri", cevap: o.metin }],
        ...(o.tur === "oneri" ? { oneriler: o.oneriler, numara: o.tercih.numara ?? null } : {}), ...(o.tur === "oneri_yok" ? { degistir: o.degistir } : {}),
      }
      // Hiç tercih yoksa ("ayağım geniş, hangi modeli önerirsiniz?") önce SSS listesine bakılır.
      if (o.tur === "soru" && o.tercihsiz) tercihsizOneri = yanit
      else return res.json(yanit)
    } catch {
      // Katalog okunamazsa öneri yapılmaz; soru normal akışla devam eder.
    }
  }

  // Mağazanın panelde onayladığı cevaplar: ürün sorusu yalnız kendi ürününde, genel soru her yerde kullanılır.
  const ogrenilen: SssKaydi[] = (await servis.listSorus(
    { urun_handle: urun ? ["genel", urun.handle] : ["genel"], durum: "cevaplandi", sss: true }, { take: 500 }))
    .map((s: any) => ({ konu: "magaza-" + s.id, sorular: [s.soru], cevap: s.cevap, urunler: s.urun_handle === "genel" ? undefined : [s.urun_handle] }))
  let eslesme = enIyiEslesme(soru, [...ogrenilen, ...SSS], { handle: urun?.handle })
  // Numara + cm sorusu yalnız o numaranın kesin kaydıyla cevaplanır; yoksa tahmin edilmez.
  if (olcuTahminiGerekir(soru) && !eslesme.some((e) => e.kayit.konu.startsWith("cm-") || e.kayit.konu.startsWith("magaza-"))) eslesme = []

  if (eslesme.length) {
    const cevaplar = await Promise.all(eslesme.map(async ({ kayit }) => ({
      konu: kayit.konu,
      cevap: kayit.dinamik === "stok" && urun ? await stokCevabi(req, query, urun, soru) : metin(kayit, { handle: urun?.handle }),
    })))
    return res.json({ bulundu: true, cevaplar })
  }
  if (tercihsizOneri) return res.json(tercihsizOneri)

  // Bulunamadı: soru panele düşer (aynı metin aynı üründe ikinci kez kayıt açmaz).
  const urunHandle = urun?.handle ?? "genel"
  const [ayni] = await servis.listSorus({ urun_handle: urunHandle, soru })
  if (!ayni) {
    const ad = String(req.body?.ad ?? "").trim().slice(0, 40) || null
    await servis.createSorus({ urun_handle: urunHandle, urun_adi: urun?.title ?? "Genel soru", soru, ad })
  }
  res.json({ bulundu: false, iletildi: true })
}

async function stokCevabi(req: MedusaRequest, query: any, urun: any, soru: string) {
  const salesChannelId = (req as any).publishable_key_context?.sales_channel_ids?.[0]
  const ids = urun.variants.map((v: any) => v.id)
  const durum = salesChannelId ? await getVariantAvailability(query, { variant_ids: ids, sales_channel_id: salesChannelId }) : {}
  const numaralar = urun.variants.map((v: any) => ({
    numara: v.options?.find((o: any) => o.option?.title === "Numara")?.value as string,
    stok: v.manage_inventory ? Number((durum as any)[v.id]?.availability ?? 0) : 1,
  })).filter((x: any) => x.numara).sort((a: any, b: any) => Number(a.numara) - Number(b.numara))
  const istenen = [...kavramlar(soru).sayilar].find((n) => numaralar.some((x: any) => x.numara === n))
  if (istenen) {
    const x = numaralar.find((y: any) => y.numara === istenen)
    return x.stok > 0 ? `Evet, bu modelin ${istenen} numarası stokta var.` : `Maalesef bu modelin ${istenen} numarası şu an tükendi.`
  }
  const sorulan = [...kavramlar(soru).sayilar][0]
  if (sorulan) return `Bu modelde ${sorulan} numara bulunmuyor. Mevcut numaralar: ${numaralar.map((x: any) => x.numara).join(", ")}.`
  const stokta = numaralar.filter((x: any) => x.stok > 0).map((x: any) => x.numara)
  return stokta.length ? `Bu modelde stokta olan numaralar: ${stokta.join(", ")}.` : "Maalesef bu modelin tüm numaraları şu an tükendi."
}
