import { MedusaError } from "@medusajs/framework/utils"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"

// Gerçek e-posta gönderimi (T-CL-023) için ayarlar: Resend API anahtarı ve gönderen adresi.
// Anahtar gizli bilgidir: Git'e, veritabanına ya da ortam dosyasına değil, sunucudaki
// private/eposta-ayarlari.json dosyasına (yalnız sunucu kullanıcısı okuyabilir) yazılır.
// Mağaza sahibi anahtarı panelden (E-postalar ekranı) girer; sunucu konsoluna bir şey yazmak gerekmez.
// Anahtar yoksa e-postalar eskisi gibi yalnız klasöre yazılır ve panelde görünür.

export type EpostaAyarlari = {
  resend_anahtar: string | null
  gonderen_adres: string | null // ör. siparis@walkwomen.com (Resend'de doğrulanmış alan adından)
  gonderen_ad: string | null // ör. Walk Women
  yanit_adresi: string | null // müşteri "Yanıtla"ya basınca gidecek adres (mağaza sahibinin e-postası)
}

const BOS: EpostaAyarlari = { resend_anahtar: null, gonderen_adres: null, gonderen_ad: null, yanit_adresi: null }
const dosya = () => path.resolve(process.env.EPOSTA_AYAR_DOSYASI || "private/eposta-ayarlari.json")
export const resendAdresi = () => (process.env.RESEND_API_URL || "https://api.resend.com").replace(/\/+$/, "")

export async function epostaAyarOku(): Promise<EpostaAyarlari> {
  try {
    const j = JSON.parse(await readFile(dosya(), "utf8"))
    return { ...BOS, ...Object.fromEntries(Object.keys(BOS).map((k) => [k, typeof j?.[k] === "string" && j[k] ? j[k] : null])) }
  } catch {
    return { ...BOS }
  }
}

// Gerçek gönderim için anahtar ve gönderen adresi birlikte gerekir.
export const gercekGonderim = (a: EpostaAyarlari) => Boolean(a.resend_anahtar && a.gonderen_adres)

const EPOSTA_BICIMI = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/

// g: { resend_anahtar?, gonderen_adres?, gonderen_ad?, yanit_adresi?, anahtari_sil? }
// resend_anahtar boş/verilmemişse eskisi korunur (panel anahtarı geri göstermez); anahtari_sil: true kaldırır.
export async function epostaAyarYaz(g: Record<string, unknown>): Promise<EpostaAyarlari> {
  const yeni = await epostaAyarOku()
  const metin = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim())

  if (g.anahtari_sil === true) yeni.resend_anahtar = null
  const anahtar = metin(g.resend_anahtar).replace(/\s+/g, "")
  if (anahtar) {
    if (!/^re_[A-Za-z0-9_]{10,200}$/.test(anahtar)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "API anahtarı \"re_\" ile başlamalı. Resend'de API Keys sayfasından kopyala.")
    }
    yeni.resend_anahtar = anahtar
  }
  for (const k of ["gonderen_adres", "yanit_adresi"] as const) {
    if (g[k] === undefined) continue
    const s = metin(g[k]).toLowerCase()
    if (s && !EPOSTA_BICIMI.test(s)) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Geçersiz e-posta adresi: ${s}`)
    yeni[k] = s || null
  }
  if (g.gonderen_ad !== undefined) {
    const s = metin(g.gonderen_ad).replace(/[<>"\r\n]/g, "")
    if (s.length > 60) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Gönderen adı en çok 60 karakter olabilir")
    yeni.gonderen_ad = s || null
  }

  const d = dosya()
  await mkdir(path.dirname(d), { recursive: true })
  const gecici = `${d}.${process.pid}.tmp`
  await writeFile(gecici, JSON.stringify(yeni, null, 2), { encoding: "utf8", mode: 0o600 })
  await rename(gecici, d)
  return yeni
}

// Panelde gösterilen hâli: anahtarın kendisi asla geri gönderilmez, yalnız son 4 karakteri.
export const ayarOzeti = (a: EpostaAyarlari) => ({
  bagli: gercekGonderim(a),
  anahtar_var: Boolean(a.resend_anahtar),
  anahtar_sonu: a.resend_anahtar ? a.resend_anahtar.slice(-4) : null,
  gonderen_adres: a.gonderen_adres,
  gonderen_ad: a.gonderen_ad,
  yanit_adresi: a.yanit_adresi,
})

// Resend ile tek e-posta gönderir. Hata olursa Resend'in mesajını Türkçe açıklamayla birlikte fırlatır.
export async function resendGonder(
  a: EpostaAyarlari, e: { kime: string; konu: string; html: string; metin?: string; tekrarAnahtari?: string },
): Promise<string> {
  if (!gercekGonderim(a)) throw new Error("E-posta hizmeti bağlı değil")
  const ad = a.gonderen_ad || process.env.MAGAZA_ADI || "Walk Women"
  const r = await fetch(`${resendAdresi()}/emails`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${a.resend_anahtar}`,
      "content-type": "application/json",
      ...(e.tekrarAnahtari ? { "idempotency-key": e.tekrarAnahtari.slice(0, 256) } : {}),
    },
    body: JSON.stringify({
      from: `${ad} <${a.gonderen_adres}>`,
      to: [e.kime],
      subject: e.konu,
      html: e.html,
      ...(e.metin ? { text: e.metin } : {}),
      ...(a.yanit_adresi ? { reply_to: a.yanit_adresi } : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  })
  const j: any = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(resendHatasi(r.status, j?.message))
  return String(j?.id ?? "")
}

function resendHatasi(durum: number, mesaj?: string) {
  const m = String(mesaj ?? "")
  if (durum === 401 || (durum === 403 && /api key/i.test(m))) return `API anahtarı geçersiz (${m || durum})`
  if (durum === 403 && /domain|verify/i.test(m)) return `Alan adı Resend'de henüz doğrulanmadı ya da gönderen adresi bu alan adından değil (${m})`
  if (durum === 429) return `Gönderim sınırı aşıldı, biraz sonra tekrar dene (${m || durum})`
  return `E-posta hizmeti hata verdi (${durum}${m ? `: ${m}` : ""})`
}
