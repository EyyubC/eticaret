import { ContainerRegistrationKeys, MedusaError, Modules, ProductStatus } from "@medusajs/framework/utils"
import { updateInventoryLevelsWorkflow, updateProductsWorkflow, updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"
import { VARSAYILAN_STOK } from "./katalog-verisi"
import { normalFiyatDegisti } from "./kampanya"
import { bilgiGuncelle, type UrunBilgisi } from "./urun-ekle"

// Numara kapatma: satılabilir stok sıfırlanır (stok = ayrılmış adet) ve varyanta metadata.kapali yazılır.
// Böylece sepet ve ödeme Medusa'nın kendi stok kontrolüyle durur; veri-guncelle kapalı numarayı açmaz.

const numara = (v: any) => v.options?.find((o: any) => o.option?.title === "Numara")?.value ?? v.title

export async function urunleriGetir(container: any, filtre: Record<string, unknown> = {}) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: urunler } = await query.graph({
    entity: "product", filters: filtre,
    fields: ["id", "title", "handle", "status", "metadata", "description", "thumbnail", "images.url", "images.rank", "categories.handle", "variants.id", "variants.sku", "variants.title", "variants.metadata",
      "variants.options.value", "variants.options.option.title", "variants.prices.amount", "variants.prices.currency_code"],
  })
  const skular = (urunler as any[]).flatMap((u) => u.variants.map((v: any) => v.sku)).filter(Boolean)
  const { data: kalemler } = await query.graph({
    entity: "inventory_item", fields: ["sku", "location_levels.stocked_quantity", "location_levels.reserved_quantity"],
    filters: { sku: skular },
  })
  const stok = new Map((kalemler as any[]).map((k) => {
    const l = k.location_levels?.[0] ?? {}
    return [k.sku, Math.max(0, Number(l.stocked_quantity ?? 0) - Number(l.reserved_quantity ?? 0))]
  }))
  return (urunler as any[]).map((u) => {
    const numaralar = u.variants.map((v: any) => ({
      variant_id: v.id, numara: numara(v), sku: v.sku,
      stok: stok.get(v.sku) ?? 0,
      acik: !v.metadata?.kapali && (stok.get(v.sku) ?? 0) > 0,
      fiyat: Number(v.prices?.find((p: any) => p.currency_code === "try")?.amount ?? NaN),
    })).sort((a: any, b: any) => Number(a.numara) - Number(b.numara))
    const fiyatlar = numaralar.map((n: any) => n.fiyat).filter((f: number) => Number.isFinite(f))
    const renk = u.variants[0]?.options?.find((o: any) => o.option?.title === "Renk")?.value
    const md = u.metadata ?? {}
    const yayinda = u.status === ProductStatus.PUBLISHED
    return {
      id: u.id, ad: renk && !u.title.includes(renk) ? `${u.title} · ${renk}` : u.title, handle: u.handle, yayinda,
      // satista: sitede satılıyor · taslak: yayında değil (geri açılabilir) · arsiv: artık satılmıyor, listede ayrı sekmede
      durum: md.arsiv ? "arsiv" : yayinda ? "satista" : "taslak",
      fiyat: fiyatlar.length ? Math.min(...fiyatlar) : null,
      numaralar,
      // Düzenleme formu için
      baslik: u.title, renk: renk ?? null, aciklama: u.description ?? null,
      // Panelden yüklenen fotoğraflar (sıralı). Boşsa fotoğraflar vitrinde: /urunler/<handle>/1.webp …
      gorsel: u.thumbnail ?? null,
      gorseller: [...(u.images ?? [])].sort((a: any, b: any) => (a.rank ?? 0) - (b.rank ?? 0)).map((i: any) => i.url),
      kategori: md.kategori ?? null, seckiler: (u.categories ?? []).map((c: any) => c.handle),
      topuk_tipi: md.topuk_tipi ?? null, topuk_cm: md.topuk_cm ?? null, kalip: md.kalip ?? null, malzeme: md.malzeme ?? null,
      model: md.model ?? null,
    }
  }).sort((a: any, b: any) => Number(b.yayinda) - Number(a.yayinda) || a.ad.localeCompare(b.ad, "tr"))
}

export type UrunGuncelle = { fiyat?: number; yayinda?: boolean; arsiv?: boolean; numaralar?: Record<string, boolean>; bilgi?: UrunBilgisi }

export async function urunGuncelle(container: any, id: string, g: UrunGuncelle) {
  const [u] = await urunleriGetir(container, { id })
  if (!u) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Ürün bulunamadı")

  if (g.fiyat !== undefined) {
    const f = Number(g.fiyat)
    if (!Number.isFinite(f) || f < 1 || f > 100000) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Fiyat 1 ile 100.000 TL arasında olmalı")
    await updateProductVariantsWorkflow(container).run({ input: {
      product_variants: u.numaralar.map((n: any) => ({ id: n.variant_id, prices: [{ amount: Math.round(f * 100) / 100, currency_code: "try" }] })),
    } })
    const yeniFiyat = Math.round(f * 100) / 100
    if (yeniFiyat !== u.fiyat) await normalFiyatDegisti(container, id, yeniFiyat, u.fiyat)
  }
  if (g.bilgi) await bilgiGuncelle(container, id, g.bilgi, await metadata(container, id))
  // Arşiv: kalıcı silme yerine. Ürün sitede görünmez ve satılmaz; eski siparişler ürün adı ve fotoğrafıyla kalır.
  // Arşivden çıkan ürün "yayında değil" olarak döner; satışa ayrıca açılır.
  if (g.arsiv !== undefined && g.arsiv !== (u.durum === "arsiv")) {
    await updateProductsWorkflow(container).run({ input: { products: [{
      id, status: ProductStatus.DRAFT, metadata: { ...(await metadata(container, id)), arsiv: g.arsiv },
    }] } })
  } else if (g.yayinda !== undefined && g.yayinda !== u.yayinda) {
    if (g.yayinda && u.durum === "arsiv") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Arşivdeki ürün önce arşivden çıkarılmalı")
    await updateProductsWorkflow(container).run({ input: { products: [{ id, status: g.yayinda ? ProductStatus.PUBLISHED : ProductStatus.DRAFT }] } })
  }
  if (g.numaralar) {
    const inventory = container.resolve(Modules.INVENTORY)
    for (const [variantId, acik] of Object.entries(g.numaralar)) {
      const n = u.numaralar.find((x: any) => x.variant_id === variantId)
      if (!n || n.acik === acik) continue
      const [kalem] = await inventory.listInventoryItems({ sku: n.sku })
      const [l] = kalem ? await inventory.listInventoryLevels({ inventory_item_id: kalem.id }) : []
      if (!l) continue
      const ayrilan = Number(l.reserved_quantity)
      await updateInventoryLevelsWorkflow(container).run({ input: { updates: [{
        id: l.id, location_id: l.location_id, inventory_item_id: kalem.id,
        stocked_quantity: acik ? ayrilan + VARSAYILAN_STOK : ayrilan,
      }] } })
      await updateProductVariantsWorkflow(container).run({ input: { product_variants: [{ id: variantId, metadata: { kapali: !acik } }] } })
    }
  }
  const [yeni] = await urunleriGetir(container, { id })
  return yeni
}

async function metadata(container: any, id: string) {
  const [p] = await container.resolve(Modules.PRODUCT).listProducts({ id }, { select: ["id", "metadata"] })
  return (p?.metadata ?? {}) as Record<string, any>
}
