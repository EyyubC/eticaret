// Panel raporları (T-CL-020): günlük/aylık satış, en çok satan ürünler ve numaralar.
// Satış = iptal edilmemiş ve ödemesi alınmış siparişler. Tutarlar TL, KDV ve kargo dahil (ciro); ürün cirosu kargo hariç.
// Ciro iadeler düşülmüş (net) tutardır; brüt ve iade toplamı ayrıca verilir. Ürün cirosu satış anındaki (brüt) tutardır.
// Deneme siparişleri (deneme bankası, PayTR test modu) varsayılan olarak sayılmaz; denemeDahil ile eklenir (T-CL-026).
// Günler ve aylar Türkiye saatine (UTC+3) göre ayrılır.

type Ozet = ReturnType<typeof import("./panel").siparisOzeti>

const TR = 3 * 3600_000
const gunAnahtari = (t: Date | string) => new Date(+new Date(t) + TR).toISOString().slice(0, 10)
const ayAnahtari = (t: Date | string) => gunAnahtari(t).slice(0, 7)
const yuvarla = (n: number) => Math.round(n * 100) / 100

export const numaraBul = (u: { sku?: string | null; secenek?: string | null }) =>
  (u.sku ?? "").match(/(?:^|-)(\d{2})$/)?.[1] ?? (u.secenek ?? "").match(/\b(3\d|4\d)\b/)?.[1] ?? null

const net = (o: Ozet) => Math.max(0, yuvarla(o.toplam - (o.iade_tutari ?? 0)))

export function raporOlustur(ozetler: Ozet[], gun: number, simdi = new Date(), denemeDahil = false) {
  const tumSatis = ozetler.filter((o) => o.asama !== "iptal" && o.asama !== "odeme_bekliyor")
  const satis = denemeDahil ? tumSatis : tumSatis.filter((o) => !o.deneme)
  const bugun = gunAnahtari(simdi)
  const basGun = gunAnahtari(new Date(+simdi - (gun - 1) * 86400_000))
  const donemde = satis.filter((o) => gunAnahtari(o.tarih) >= basGun)

  // Dönemdeki her gün (satış olmasa da 0 ile) — grafik için.
  const gunler = new Map<string, { gun: string; siparis: number; adet: number; ciro: number }>()
  for (let i = gun - 1; i >= 0; i--) {
    const k = gunAnahtari(new Date(+simdi - i * 86400_000))
    gunler.set(k, { gun: k, siparis: 0, adet: 0, ciro: 0 })
  }
  // Son 12 ay.
  const aylar = new Map<string, { ay: string; siparis: number; adet: number; ciro: number }>()
  const tr = new Date(+simdi + TR)
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(tr.getUTCFullYear(), tr.getUTCMonth() - i, 1))
    const k = d.toISOString().slice(0, 7)
    aylar.set(k, { ay: k, siparis: 0, adet: 0, ciro: 0 })
  }
  for (const o of satis) {
    const adet = o.urunler.reduce((t, u) => t + u.adet, 0)
    for (const kova of [gunler.get(gunAnahtari(o.tarih)), aylar.get(ayAnahtari(o.tarih))]) {
      if (!kova) continue
      kova.siparis++; kova.adet += adet; kova.ciro = yuvarla(kova.ciro + net(o))
    }
  }

  const urunler = new Map<string, { ad: string; handle: string | null; gorsel: string | null; adet: number; ciro: number }>()
  const numaralar = new Map<string, { numara: string; adet: number }>()
  const urunNumara = new Map<string, Map<string, number>>()
  for (const o of donemde) {
    for (const u of o.urunler) {
      const k = u.handle ?? u.ad
      const x = urunler.get(k) ?? { ad: u.ad, handle: u.handle, gorsel: u.gorsel, adet: 0, ciro: 0 }
      x.adet += u.adet; x.ciro = yuvarla(x.ciro + u.birim_fiyat * u.adet)
      urunler.set(k, x)
      const n = numaraBul(u)
      if (n) {
        const y = numaralar.get(n) ?? { numara: n, adet: 0 }
        y.adet += u.adet; numaralar.set(n, y)
        const un = urunNumara.get(k) ?? new Map(); un.set(n, (un.get(n) ?? 0) + u.adet); urunNumara.set(k, un)
      }
    }
  }
  const ciro = yuvarla(donemde.reduce((t, o) => t + net(o), 0))
  const brut = yuvarla(donemde.reduce((t, o) => t + o.toplam, 0))
  const adet = donemde.reduce((t, o) => t + o.urunler.reduce((s, u) => s + u.adet, 0), 0)
  const toplamNumara = [...numaralar.values()].reduce((t, n) => t + n.adet, 0)

  return {
    donem: { gun, baslangic: basGun, bitis: bugun },
    toplam: { siparis: donemde.length, adet, ciro, brut_ciro: brut, iade: yuvarla(brut - ciro),
      ortalama_sepet: donemde.length ? yuvarla(ciro / donemde.length) : 0,
      iptal: ozetler.filter((o) => o.asama === "iptal" && (denemeDahil || !o.deneme) && gunAnahtari(o.tarih) >= basGun).length,
      // Sayılmayan deneme siparişleri (bu dönemde); denemeDahil iken 0.
      deneme_haric: denemeDahil ? 0 : tumSatis.filter((o) => o.deneme && gunAnahtari(o.tarih) >= basGun).length },
    deneme_dahil: denemeDahil,
    gunluk: [...gunler.values()],
    aylik: [...aylar.values()],
    en_cok_satan: [...urunler.entries()].map(([k, u]) => ({
      ...u,
      numaralar: [...(urunNumara.get(k) ?? new Map()).entries()].map(([numara, a]) => ({ numara, adet: a })).sort((a, b) => a.numara.localeCompare(b.numara)),
    })).sort((a, b) => b.adet - a.adet || b.ciro - a.ciro).slice(0, 10),
    numaralar: [...numaralar.values()].sort((a, b) => a.numara.localeCompare(b.numara))
      .map((n) => ({ ...n, oran: toplamNumara ? Math.round((n.adet / toplamNumara) * 100) : 0 })),
  }
}
