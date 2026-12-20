import { Modules } from "@medusajs/framework/utils"
import type { SozlesmeKopyasi } from "./sozlesme"

// Mağazanın gönderdiği bütün e-postalar burada üretilir (konu, düz metin ve HTML).
// Gönderimi Medusa'nın bildirim (notification) modülü yapar; yerelde "eposta-dosya" sağlayıcısı
// e-postayı klasöre yazar ve panelde gösterir. Gerçek sağlayıcı takılınca bu dosya değişmez.

export const MAGAZA_ADI = process.env.MAGAZA_ADI || "Walk Women"
// E-postalardaki bağlantıların açılacağı vitrin adresi. Alan adı alınınca .env'de VITRIN_URL değişir.
export const vitrinUrl = () => (process.env.VITRIN_URL || "http://127.0.0.1:3000").replace(/\/+$/, "")

export type Sablon = "uyelik-dogrula" | "sifre-sifirla" | "siparis-alindi" | "kargoya-verildi" | "teslim-edildi"
  | "iade-alindi" | "iade-onaylandi" | "iade-reddedildi" | "iade-ulasti" | "iade-tamamlandi"

type Urun = { ad: string; secenek?: string | null; adet: number }
export type SablonVerisi = {
  "uyelik-dogrula": { ad?: string | null; link: string }
  "sifre-sifirla": { link: string }
  "siparis-alindi": {
    ad?: string | null; no: number; urunler: Urun[]; toplam: number; tahmini_kargo_tarihi: string; link: string
    belgeler?: { surum: string; alici: string[]; kopyalar: SozlesmeKopyasi[] }
  }
  "kargoya-verildi": { ad?: string | null; no: number; takip_no: string; takip_link: string; link: string }
  "teslim-edildi": { ad?: string | null; no: number; uye: boolean; link: string }
  "iade-alindi": IadeVerisi
  "iade-onaylandi": IadeVerisi
  "iade-reddedildi": IadeVerisi
  "iade-ulasti": IadeVerisi
  "iade-tamamlandi": IadeVerisi
}

// İade / değişim e-postaları (T-CL-016, src/lib/iade.ts).
export type IadeVerisi = {
  ad?: string | null; talep_no: string; siparis_no: number; tur: "iade" | "degisim"; urunler: Urun[]; link: string
  gonderim?: { adres: string | null; not: string | null; kod: string; kargo_ucreti: "magaza" | "musteri" } | null
  red?: { asama: "talep" | "urun"; sebep: string } | null
  iade_tutari?: number | null; kismi_sebep?: string | null
  kargo?: { takip_no: string; link: string } | null
}

export type Eposta = { konu: string; metin: string; html: string }

const kacir = (s: unknown) => String(s ?? "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c]!)
const tl = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " TL"
const gun = (t: string) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "Europe/Istanbul" })
const selam = (ad?: string | null) => (ad ? `Merhaba ${ad},` : "Merhaba,")

// Her e-posta: selam + paragraflar + (isteğe bağlı) düğme + kapanış. Metin ve HTML aynı içerikten üretilir.
function kur(konu: string, ad: string | null | undefined, paragraflar: string[], dugme?: { yazi: string; link: string }, liste?: string[],
  belgeler?: SablonVerisi["siparis-alindi"]["belgeler"]): Eposta {
  const belgeMetni = belgeler ? [
    `Sipariş belgeleri · Sürüm ${belgeler.surum}`, "", ...belgeler.alici, "",
    ...belgeler.kopyalar.flatMap((belge) => [belge.baslik, ...belge.bolumler.flatMap((b) => [b.baslik, ...b.metin, ""])]),
  ] : []
  const metin = [selam(ad), "", ...paragraflar.flatMap((p) => [p, ""]),
    ...(liste?.length ? [...liste.map((s) => `- ${s}`), ""] : []),
    ...(dugme ? [`${dugme.yazi}: ${dugme.link}`, ""] : []),
    ...belgeMetni, MAGAZA_ADI].join("\n")
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${kacir(konu)}</title></head>
<body style="margin:0;background:#f6f3f0;font-family:Arial,Helvetica,sans-serif;color:#222">
<div style="max-width:520px;margin:0 auto;padding:24px">
<div style="background:#fff;border-radius:12px;padding:24px">
<p style="font-size:18px;font-weight:bold;margin:0 0 16px">${kacir(MAGAZA_ADI)}</p>
<p>${kacir(selam(ad))}</p>
${paragraflar.map((p) => `<p style="line-height:1.5">${kacir(p)}</p>`).join("\n")}
${liste?.length ? `<ul>${liste.map((s) => `<li>${kacir(s)}</li>`).join("")}</ul>` : ""}
${dugme ? `<p style="margin:24px 0"><a href="${kacir(dugme.link)}" style="background:#222;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">${kacir(dugme.yazi)}</a></p>
<p style="font-size:12px;color:#777;word-break:break-all">Düğme çalışmazsa bu adresi tarayıcına yapıştır: ${kacir(dugme.link)}</p>` : ""}
${belgeMetni.length ? `<div style="white-space:pre-wrap;line-height:1.5">${kacir(belgeMetni.join("\n"))}</div>` : ""}
</div>
<p style="font-size:12px;color:#999;text-align:center">${kacir(MAGAZA_ADI)} · Bu e-postayı mağazadaki işlemin nedeniyle aldın.</p>
</div></body></html>`
  return { konu, metin, html }
}

export function epostaOlustur<S extends Sablon>(sablon: S, v: SablonVerisi[S]): Eposta {
  switch (sablon) {
    case "uyelik-dogrula": {
      const d = v as SablonVerisi["uyelik-dogrula"]
      return kur(`${MAGAZA_ADI} üyeliğini onayla`, d.ad, [
        "Üyeliğin açıldı. E-posta adresinin sana ait olduğunu onaylamak için aşağıdaki düğmeye bas.",
        "Onaydan sonra bu e-postayla daha önce verdiğin siparişler de Hesabım sayfanda görünür.",
        "Bu üyeliği sen açmadıysan e-postayı dikkate alma; hiçbir işlem yapılmaz.",
      ], { yazi: "E-postamı onayla", link: d.link })
    }
    case "sifre-sifirla": {
      const d = v as SablonVerisi["sifre-sifirla"]
      return kur(`${MAGAZA_ADI} şifre yenileme`, null, [
        "Şifreni yenilemek için bir istek aldık. Yeni şifreni belirlemek için aşağıdaki düğmeye bas. Bağlantı 15 dakika geçerli.",
        "Bu isteği sen yapmadıysan e-postayı dikkate alma; şifren değişmez.",
      ], { yazi: "Yeni şifre belirle", link: d.link })
    }
    case "siparis-alindi": {
      const d = v as SablonVerisi["siparis-alindi"]
      return kur(`Siparişin alındı (no ${d.no})`, d.ad, [
        `${d.no} numaralı siparişin alındı, teşekkür ederiz. Ödemen onaylandı.`,
        `Tahmini kargoya veriliş: ${gun(d.tahmini_kargo_tarihi)}. Kargoya verildiğinde DHL takip numarasıyla ayrıca e-posta göndereceğiz.`,
        `Toplam: ${tl(d.toplam)}`,
      ], { yazi: "Siparişimi gör", link: d.link },
      d.urunler.map((u) => `${u.adet} × ${u.ad}${u.secenek ? ` (${u.secenek})` : ""}`), d.belgeler)
    }
    case "kargoya-verildi": {
      const d = v as SablonVerisi["kargoya-verildi"]
      return kur(`Siparişin kargoda (no ${d.no})`, d.ad, [
        `${d.no} numaralı siparişin DHL ile kargoya verildi.`,
        `DHL takip numarası: ${d.takip_no}`,
        `Kargonu DHL sitesinden izleyebilirsin: ${d.takip_link}`,
      ], { yazi: "Siparişimi gör", link: d.link })
    }
    case "teslim-edildi": {
      const d = v as SablonVerisi["teslim-edildi"]
      return kur(`Siparişin teslim edildi (no ${d.no})`, d.ad, [
        `${d.no} numaralı siparişin sana teslim edildi. Bizi tercih ettiğin için teşekkür ederiz.`,
        d.uye
          ? "Ürünü beğendiysen Hesabım sayfandan değerlendirme yazabilirsin; yorumun diğer müşterilere yol gösterir."
          : "Bir sorun varsa ya da değişim istersen bu e-postayı yanıtlayabilir veya sitedeki iletişim sayfasından bize yazabilirsin.",
      ], { yazi: d.uye ? "Değerlendirme yaz" : "Siparişimi gör", link: d.link })
    }
    case "iade-alindi":
    case "iade-onaylandi":
    case "iade-reddedildi":
    case "iade-ulasti":
    case "iade-tamamlandi":
      return iadeEpostasi(sablon, v as IadeVerisi)
  }
  throw new Error(`Bilinmeyen e-posta şablonu: ${sablon}`)
}

function iadeEpostasi(sablon: Sablon, d: IadeVerisi): Eposta {
  const ne = d.tur === "iade" ? "iade" : "numara değişimi"
  const liste = d.urunler.map((u) => `${u.adet} × ${u.ad}${u.secenek ? ` (${u.secenek})` : ""}`)
  const dugme = { yazi: "Talebimi gör", link: d.link }
  const bas = `${d.siparis_no} numaralı siparişin için açtığın ${d.talep_no} numaralı ${ne} talebi`
  switch (sablon) {
    case "iade-alindi":
      return kur(`${d.talep_no} ${ne} talebin alındı`, d.ad, [
        d.tur === "iade" ? `Cayma bildirimin bize ulaştı. Bildirim numaran ${d.talep_no}.`
          : `${bas} bize ulaştı. Talebini inceleyip en kısa sürede sonucu e-postayla bildireceğiz.`,
        d.tur === "iade" ? "Gönderim bilgisi veya ücretsiz adres alımı için mağazayla iletişime geçebilirsin."
          : "Gönderim bilgisini onay e-postasında paylaşacağız.",
      ], dugme, liste)
    case "iade-onaylandi": {
      const g = d.gonderim
      return kur(`${d.talep_no} ${ne} talebin onaylandı`, d.ad, [
        `${bas} onaylandı.`,
        `Ürünü kutusuyla birlikte paketle ve DHL şubesine "${g?.kod ?? d.talep_no}" koduyla teslim et.`,
        ...(g?.adres ? [`Gönderim adresi: ${g.adres}`] : []),
        ...(g?.not ? [g.not] : []),
        g?.kargo_ucreti === "musteri" ? "Geri gönderim kargo ücreti sana aittir." : "Geri gönderim kargo ücretini biz ödüyoruz.",
      ], dugme, liste)
    }
    case "iade-reddedildi":
      return kur(`${d.talep_no} ${ne} talebin hakkında`, d.ad, [
        `${bas} kabul edilemedi.`,
        `Sebep: ${d.red?.sebep ?? "-"}`,
        ...(d.red?.asama === "urun" && d.kargo ? [`Ürünü sana geri gönderdik. DHL takip numarası: ${d.kargo.takip_no}`, `Kargonu izle: ${d.kargo.link}`] : []),
        "Bir sorun olduğunu düşünüyorsan bu e-postayı yanıtlayabilir ya da sitedeki iletişim sayfasından bize yazabilirsin.",
      ], dugme, liste)
    case "iade-ulasti":
      return kur(`${d.talep_no} ürünün bize ulaştı`, d.ad, [
        `${bas} için gönderdiğin ürün bize ulaştı. Kontrol ettikten sonra ${d.tur === "iade" ? "para iadeni yapacağız" : "yeni numarayı kargoya vereceğiz"}.`,
      ], dugme, liste)
    case "iade-tamamlandi":
      return kur(`${d.talep_no} ${ne} talebin tamamlandı`, d.ad, d.tur === "iade" ? [
        Number(d.iade_tutari) > 0 ? `${bas} tamamlandı. ${tl(Number(d.iade_tutari))} ödediğin karta iade edildi.`
          : `${bas} tamamlandı. Bu sipariş için karttan tahsil edilen bir tutar bulunmuyor.`,
        ...(d.kismi_sebep ? [`Ödediğin tutarın bir kısmı iade edildi. Sebep: ${d.kismi_sebep}`] : []),
        "İadenin hesabına yansıması bankana göre birkaç iş günü sürebilir.",
      ] : [
        `${bas} tamamlandı. Yeni numaran DHL ile kargoya verildi.`,
        ...(d.kargo ? [`DHL takip numarası: ${d.kargo.takip_no}`, `Kargonu izle: ${d.kargo.link}`] : []),
      ], dugme, liste)
  }
  throw new Error(`Bilinmeyen iade e-postası: ${sablon}`)
}

// E-postayı gönderir. idempotency_key aynı olan ikinci istek tekrar gönderilmez (ör. aynı sipariş için iki "alındı").
// Gönderim hatası asıl işlemi (sipariş, kargo) bozmaz; hata kaydedilir ve false döner.
export async function epostaGonder<S extends Sablon>(
  container: any, alici: string, sablon: S, veri: SablonVerisi[S], tekrarAnahtari?: string,
): Promise<boolean> {
  const e = epostaOlustur(sablon, veri)
  try {
    const bildirim: any = container.resolve(Modules.NOTIFICATION)
    await bildirim.createNotifications({
      to: alici, channel: "email", template: sablon, data: veri as any,
      content: { subject: e.konu, text: e.metin, html: e.html },
      ...(tekrarAnahtari ? { idempotency_key: tekrarAnahtari } : {}),
    })
    return true
  } catch (hata: any) {
    container.resolve("logger")?.warn?.(`E-posta gönderilemedi (${sablon} → ${alici}): ${hata?.message ?? hata}`)
    return false
  }
}
