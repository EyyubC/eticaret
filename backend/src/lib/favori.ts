import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"

// Hesaba bağlı favoriler. Müşteri kaydının metadata alanında tutulur:
//   metadata.favoriler = [{ handle, tarih }]  (yeniden eskiye)
// Her yazma müşteri başına kilitle yapılır; iki sekmeden aynı anda ekleme birbirini silmez.
// Sözleşme: collaboration/INBOX_CHATGPT.md CL-027.

export const FAVORI_SINIRI = 200
type Kayit = { handle: string; tarih: string }
export type FavoriOgesi = { handle: string; eklenme_tarihi: string }

const temizHandle = (h: unknown) => String(h ?? "").trim().toLowerCase()
const kayitlar = (m: any): Kayit[] =>
  Array.isArray(m?.metadata?.favoriler) ? m.metadata.favoriler.filter((k: any) => k && typeof k.handle === "string") : []

export function favoriHatasi(alan: "gecersiz" | "sinir") {
  const e: any = new MedusaError(MedusaError.Types.INVALID_DATA,
    alan === "sinir" ? `En çok ${FAVORI_SINIRI} favori eklenebilir` : "Bu ürün bulunamadı")
  e.favori = alan
  return e
}

// Yayındaki ürünlerin handle'ları (verilen listeden).
async function yayindakiler(container: any, handles: string[]) {
  if (!handles.length) return new Set<string>()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product", fields: ["handle"], filters: { handle: handles, status: "published" } })
  return new Set((data as any[]).map((p) => p.handle as string))
}

async function musteriGetir(container: any, id: string) {
  if (!id) throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Giriş yapmalısın")
  const [m] = await (container.resolve(Modules.CUSTOMER) as any).listCustomers({ id, has_account: true }, { take: 1 })
  if (!m) throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Hesap bulunamadı, yeniden giriş yap")
  return m
}

async function gorunur(container: any, liste: Kayit[]): Promise<FavoriOgesi[]> {
  const var_ = await yayindakiler(container, liste.map((k) => k.handle))
  return liste.filter((k) => var_.has(k.handle)).map((k) => ({ handle: k.handle, eklenme_tarihi: k.tarih }))
}

export async function favorileriGetir(container: any, musteriId: string) {
  return gorunur(container, kayitlar(await musteriGetir(container, musteriId)))
}

// Listeyi kilit altında okuyup değiştirir ve kaydeder; değişiklik fonksiyonu yeni listeyi döner.
async function degistir<T>(container: any, musteriId: string, fn: (liste: Kayit[]) => Promise<{ liste: Kayit[]; ek: T }>) {
  const locking: any = container.resolve(Modules.LOCKING)
  return locking.execute(`favori:${musteriId}`, async () => {
    const m = await musteriGetir(container, musteriId)
    const once = kayitlar(m)
    const { liste, ek } = await fn(once)
    if (liste !== once) {
      await (container.resolve(Modules.CUSTOMER) as any).updateCustomers(m.id, { metadata: { ...(m.metadata ?? {}), favoriler: liste } })
    }
    return { favoriler: await gorunur(container, liste), ek }
  }, { timeout: 15 }) as Promise<{ favoriler: FavoriOgesi[]; ek: T }>
}

export async function favoriEkle(container: any, musteriId: string, handleGirdi: unknown) {
  const handle = temizHandle(handleGirdi)
  if (!handle || handle.length > 200 || !(await yayindakiler(container, [handle])).has(handle)) throw favoriHatasi("gecersiz")
  return (await degistir(container, musteriId, async (liste) => {
    if (liste.some((k) => k.handle === handle)) return { liste, ek: null }
    if (liste.length >= FAVORI_SINIRI) throw favoriHatasi("sinir")
    return { liste: [{ handle, tarih: new Date().toISOString() }, ...liste], ek: null }
  })).favoriler
}

export async function favoriSil(container: any, musteriId: string, handleGirdi: unknown) {
  const handle = temizHandle(handleGirdi)
  return (await degistir(container, musteriId, async (liste) =>
    liste.some((k) => k.handle === handle) ? { liste: liste.filter((k) => k.handle !== handle), ek: null } : { liste, ek: null },
  )).favoriler
}

// Girişte misafir favorilerini hesaba ekler: tekrar edenler eklenmez, bilinmeyenler ve sınırı aşanlar yok sayılır.
export async function favorileriBirlestir(container: any, musteriId: string, girdi: unknown) {
  if (!Array.isArray(girdi) || girdi.length > FAVORI_SINIRI) {
    const e: any = new MedusaError(MedusaError.Types.INVALID_DATA, `handles en çok ${FAVORI_SINIRI} ürünlük bir liste olmalı`)
    e.favori = "gecersiz"
    throw e
  }
  const gelen = [...new Set(girdi.map(temizHandle).filter(Boolean))]
  const yayinda = await yayindakiler(container, gelen)
  const { favoriler, ek } = await degistir(container, musteriId, async (liste) => {
    const mevcut = new Set(liste.map((k) => k.handle))
    const yok_sayilan = gelen.filter((h) => !yayinda.has(h))
    const yeni = gelen.filter((h) => yayinda.has(h) && !mevcut.has(h))
    const sigan = yeni.slice(0, Math.max(0, FAVORI_SINIRI - liste.length))
    yok_sayilan.push(...yeni.slice(sigan.length))
    if (!sigan.length) return { liste, ek: { eklenen: 0, yok_sayilan } }
    const t = Date.now()
    // Misafir listesinin sırası korunur; hepsi mevcut favorilerin önüne gelir.
    const eklenecek = sigan.map((handle, i) => ({ handle, tarih: new Date(t - i).toISOString() }))
    return { liste: [...eklenecek, ...liste], ek: { eklenen: sigan.length, yok_sayilan } }
  })
  return { favoriler, ...ek }
}
