import { randomBytes } from "node:crypto"
import { ContainerRegistrationKeys, MedusaError, Modules, ProductStatus } from "@medusajs/framework/utils"
import { createInventoryLevelsWorkflow, createProductsWorkflow, updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { KATEGORILER, NUMARALAR, VARSAYILAN_STOK, type Kategori } from "./katalog-verisi"
import { slug } from "./katalog-oku"

// Panelden yeni ürün ekleme, ürün bilgisi düzenleme ve fotoğraf yükleme (T-CL-014).
// Fotoğraflar Medusa'nın dosya modülüyle backend/static/ klasörüne yazılır ve /static adresinden sunulur;
// ürünün `images` (sıralı) ve `thumbnail` (kapak = ilk fotoğraf) alanlarına bağlanır.

const hata = (m: string) => new MedusaError(MedusaError.Types.INVALID_DATA, m)

export const SECKI_HANDLE = ["gunluk", "ofis", "davet"] as const
export const TOPUK_TIPLERI = ["blok", "ince", "geometrik"] as const
export const KALIPLAR = ["dar", "normal", "genis"] as const
const AYRILMIS = new Set(["genel"]) // "genel": mağaza geneli sorular için kullanılıyor

// ---- Fotoğraflar ----

export const EN_COK_FOTOGRAF = 12
const EN_BUYUK_BAYT = 8 * 1024 * 1024
const TURLER: Record<string, { uzanti: string; imza: (b: Buffer) => boolean }> = {
  "image/webp": { uzanti: "webp", imza: (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP" },
  "image/jpeg": { uzanti: "jpg", imza: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { uzanti: "png", imza: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
}

// dosyalar: panelin telefonda küçültüp gönderdiği "data:image/...;base64,..." metinleri.
export async function fotograflariKaydet(container: any, dosyalar: unknown): Promise<string[]> {
  if (!Array.isArray(dosyalar) || dosyalar.length === 0) throw hata("Fotoğraf seçilmedi")
  if (dosyalar.length > EN_COK_FOTOGRAF) throw hata(`Bir seferde en çok ${EN_COK_FOTOGRAF} fotoğraf yüklenebilir`)
  const hazir = dosyalar.map((d: any) => {
    const m = typeof d?.veri === "string" ? /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(d.veri) : null
    const tur = m && TURLER[m[1]]
    if (!m || !tur) throw hata("Yalnız JPG, PNG veya WEBP fotoğraf yüklenebilir")
    const bayt = Buffer.from(m[2], "base64")
    if (bayt.length > EN_BUYUK_BAYT) throw hata("Fotoğraf çok büyük (en çok 8 MB)")
    if (!tur.imza(bayt)) throw hata("Fotoğraf dosyası okunamadı")
    return { filename: `urun-${randomBytes(6).toString("hex")}.${tur.uzanti}`, mimeType: m[1], content: m[2], access: "public" as const }
  })
  const dosya = container.resolve(Modules.FILE)
  const sonuc = await dosya.createFiles(hazir)
  return (Array.isArray(sonuc) ? sonuc : [sonuc]).map((f: any) => f.url)
}

// Ürüne yalnız bu sunucunun /static altına yüklediği fotoğraflar bağlanabilir.
const gorselGecerli = (u: unknown): u is string =>
  typeof u === "string" && u.length < 500 && /^https?:\/\/[^/\s]+\/static\/[A-Za-z0-9._-]+$/.test(u)

// ---- Ürün bilgisi ----

export type UrunBilgisi = {
  ad?: string; aciklama?: string | null; kategori?: Kategori; seckiler?: string[]
  topuk_tipi?: string; topuk_cm?: number | string | null; kalip?: string | null; malzeme?: string | null
  model?: string | null; gorseller?: string[]
}
export type YeniUrun = UrunBilgisi & { renk: string; fiyat: number | string; numaralar?: string[]; yayinda?: boolean }

const metin = (v: unknown, ad: string, en: number, cok: number, bos = false) => {
  if ((v === null || v === undefined || v === "") && bos) return null
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : ""
  if (s.length < en || s.length > cok) throw hata(`${ad} ${en}-${cok} karakter olmalı`)
  return s
}
const sayi = (v: unknown) => typeof v === "number" ? v : Number(String(v ?? "").replace(/\./g, "").replace(",", "."))

// Gönderilen alanları denetler, ürün alanlarına çevirir. Gönderilmeyen alan dokunulmadan kalır.
export function bilgiDogrula(g: UrunBilgisi, eski: Record<string, any> = {}) {
  const md: Record<string, unknown> = { ...eski }
  const sonuc: { title?: string; description?: string | null; metadata: Record<string, unknown>; seckiler?: string[]; gorseller?: string[] } = { metadata: md }
  if (g.ad !== undefined) sonuc.title = metin(g.ad, "Ürün adı", 2, 80)!
  if (g.aciklama !== undefined) {
    const a = typeof g.aciklama === "string" ? g.aciklama.trim() : ""
    if (a.length > 2000) throw hata("Açıklama en çok 2000 karakter olabilir")
    sonuc.description = a || null
  }
  if (g.kategori !== undefined) {
    if (!(g.kategori in KATEGORILER)) throw hata("Kategori seçilmedi")
    md.kategori = g.kategori
    md.kategori_ad = KATEGORILER[g.kategori]
    md.icerik = g.kategori === "takim" ? "ayakkabi+canta" : "ayakkabi"
  }
  if (g.seckiler !== undefined) {
    if (!Array.isArray(g.seckiler) || g.seckiler.some((s) => !SECKI_HANDLE.includes(s as any))) throw hata("Geçersiz kullanım alanı")
    sonuc.seckiler = [...new Set(g.seckiler)]
  }
  if (g.topuk_tipi !== undefined) {
    if (!TOPUK_TIPLERI.includes(g.topuk_tipi as any)) throw hata("Topuk tipi seçilmedi")
    md.topuk_tipi = g.topuk_tipi
  }
  if (g.topuk_cm !== undefined) {
    if (g.topuk_cm === null || g.topuk_cm === "") md.topuk_cm = null
    else {
      const cm = sayi(g.topuk_cm)
      if (!Number.isFinite(cm) || cm < 0 || cm > 20) throw hata("Topuk boyu 0 ile 20 cm arasında olmalı")
      md.topuk_cm = Math.round(cm * 10) / 10
    }
  }
  if (g.kalip !== undefined) {
    if (g.kalip !== null && !KALIPLAR.includes(g.kalip as any)) throw hata("Geçersiz kalıp")
    md.kalip = g.kalip
  }
  if (g.malzeme !== undefined) md.malzeme = metin(g.malzeme, "Malzeme", 2, 60, true)
  if (g.gorseller !== undefined) {
    if (!Array.isArray(g.gorseller) || g.gorseller.length > EN_COK_FOTOGRAF || !g.gorseller.every(gorselGecerli)) {
      throw hata("Fotoğraflar yeniden yüklenmeli")
    }
    sonuc.gorseller = [...new Set(g.gorseller)]
  }
  return sonuc
}

async function kategoriIdleri(container: any, handlelar: string[]) {
  if (!handlelar.length) return []
  const kategoriler = await container.resolve(Modules.PRODUCT).listProductCategories({ handle: handlelar })
  return kategoriler.map((k: any) => k.id)
}

async function bosHandle(container: any, temel: string) {
  const urun = container.resolve(Modules.PRODUCT)
  const kok = (temel || "urun").slice(0, 60).replace(/-$/, "")
  for (let i = 1; i < 100; i++) {
    const aday = i === 1 ? kok : `${kok}-${i}`
    if (AYRILMIS.has(aday)) continue
    const [var_] = await urun.listProducts({ handle: aday }, { withDeleted: true, take: 1 })
    if (!var_) return aday
  }
  throw hata("Bu adla çok fazla ürün var, adı değiştir")
}

export async function urunOlustur(container: any, g: YeniUrun) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const renk = metin(g.renk, "Renk", 2, 30)!
  const fiyat = Math.round(sayi(g.fiyat) * 100) / 100
  if (!Number.isFinite(fiyat) || fiyat < 1 || fiyat > 100000) throw hata("Fiyat 1 ile 100.000 TL arasında olmalı")
  if (g.ad === undefined) throw hata("Ürün adı yazılmadı")
  if (g.kategori === undefined) throw hata("Kategori seçilmedi")
  if (g.topuk_tipi === undefined) throw hata("Topuk tipi seçilmedi")
  const acik = new Set(g.numaralar ?? NUMARALAR)
  if (![...acik].every((n) => NUMARALAR.includes(n))) throw hata(`Numaralar ${NUMARALAR[0]}-${NUMARALAR.at(-1)} arasında olmalı`)
  if (acik.size === 0) throw hata("En az bir numara açık olmalı")
  const b = bilgiDogrula({ seckiler: [], kalip: null, malzeme: null, topuk_cm: null, gorseller: [], ...g })

  // Aynı modelin başka rengi: seçildiyse o model, seçilmediyse aynı adlı mevcut ürünün modeli, yoksa yeni model.
  const { data: mevcut } = await query.graph({ entity: "product", fields: ["id", "title", "metadata"] })
  let model = typeof g.model === "string" && g.model ? g.model : null
  if (model && !(mevcut as any[]).some((p) => p.metadata?.model === model)) throw hata("Seçilen model bulunamadı")
  model ??= (mevcut as any[]).find((p) => p.title.toLocaleLowerCase("tr-TR") === b.title!.toLocaleLowerCase("tr-TR") && p.metadata?.model)?.metadata.model ?? null

  const handle = await bosHandle(container, slug(`${b.title} ${renk}`))
  const [store] = await container.resolve(Modules.STORE).listStores({}, { select: ["default_sales_channel_id", "default_location_id"] })
  const [profil] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
  if (!store?.default_sales_channel_id || !store?.default_location_id || !profil) throw hata("Mağaza kurulumu eksik (satış kanalı, depo veya kargo profili)")

  const kod = handle.toUpperCase()
  const { result: [urun] } = await createProductsWorkflow(container).run({ input: { products: [{
    title: b.title!, handle, description: b.description ?? null,
    status: g.yayinda === false ? ProductStatus.DRAFT : ProductStatus.PUBLISHED,
    shipping_profile_id: profil.id,
    thumbnail: b.gorseller![0] ?? null,
    images: b.gorseller!.map((url) => ({ url })),
    metadata: { ...b.metadata, model: model ?? handle, panelden: true },
    category_ids: await kategoriIdleri(container, b.seckiler!),
    options: [{ title: "Renk", values: [renk] }, { title: "Numara", values: NUMARALAR }],
    variants: NUMARALAR.map((n) => ({
      title: `${renk} / ${n}`, sku: `${kod}-${n}`, manage_inventory: true,
      options: { Renk: renk, Numara: n }, prices: [{ amount: fiyat, currency_code: "try" }],
      metadata: acik.has(n) ? {} : { kapali: true },
    })),
    sales_channels: [{ id: store.default_sales_channel_id }],
  }] } })

  const { data: kalemler } = await query.graph({ entity: "inventory_item", fields: ["id", "sku"], filters: { sku: NUMARALAR.map((n) => `${kod}-${n}`) } })
  await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: (kalemler as any[]).map((k) => ({
    location_id: store.default_location_id, inventory_item_id: k.id,
    stocked_quantity: acik.has(k.sku.slice(kod.length + 1)) ? VARSAYILAN_STOK : 0,
  })) } })
  return urun.id as string
}

// Mevcut ürünün bilgisi ve fotoğrafları. Renk ve ürün adresi (handle) değişmez: bağlantılar ve favoriler bozulmasın.
export async function bilgiGuncelle(container: any, id: string, g: UrunBilgisi, eskiMetadata: Record<string, any>) {
  const b = bilgiDogrula(g, eskiMetadata)
  if (g.model !== undefined) {
    if (typeof g.model !== "string" || !g.model) throw hata("Model seçilmedi")
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "product", fields: ["id", "metadata"] })
    if (!(data as any[]).some((p) => p.metadata?.model === g.model || p.id === id)) throw hata("Seçilen model bulunamadı")
    b.metadata.model = g.model
  }
  const guncel: Record<string, unknown> = { id, metadata: b.metadata }
  if (b.title !== undefined) guncel.title = b.title
  if (b.description !== undefined) guncel.description = b.description
  if (b.seckiler !== undefined) guncel.category_ids = await kategoriIdleri(container, b.seckiler)
  if (b.gorseller !== undefined) {
    guncel.images = b.gorseller.map((url) => ({ url }))
    guncel.thumbnail = b.gorseller[0] ?? null
  }
  await updateProductsWorkflow(container).run({ input: { products: [guncel as any] } })
}
