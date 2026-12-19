"use client";

import { useEffect, useState } from "react";
import { tl, yonetim } from "../../lib/panel-api";

// Raporlar (T-CL-020): günlük/aylık satış, en çok satan ürünler ve numara dağılımı.
// Satış = ödemesi alınmış, iptal edilmemiş siparişler (kargo ve KDV dahil), iadeler düşülmüş.
// Deneme siparişleri (deneme bankası, PayTR test modu) varsayılan olarak sayılmaz; kutuyla eklenir (T-CL-026).

type Kova = { siparis: number; adet: number; ciro: number };
type Rapor = {
  donem: { gun: number; baslangic: string; bitis: string };
  toplam: { siparis: number; adet: number; ciro: number; brut_ciro?: number; iade?: number; ortalama_sepet: number; iptal: number; deneme_haric?: number };
  gunluk: (Kova & { gun: string })[];
  aylik: (Kova & { ay: string })[];
  en_cok_satan: { ad: string; handle: string | null; adet: number; ciro: number; numaralar: { numara: string; adet: number }[] }[];
  numaralar: { numara: string; adet: number; oran: number }[];
};

const DONEMLER = [[7, "7 gün"], [30, "30 gün"], [90, "3 ay"], [365, "1 yıl"]] as const;
const AY = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

function Cubuklar({ satirlar }: { satirlar: { etiket: string; deger: number; yazi: string }[] }) {
  const enCok = Math.max(1, ...satirlar.map(s => s.deger));
  return <ul className="pn-cubuklar">{satirlar.map(s => <li key={s.etiket}>
    <span>{s.etiket}</span>
    <span className="pn-cubuk"><i style={{ width: `${(s.deger / enCok) * 100}%` }} /></span>
    <b>{s.yazi}</b>
  </li>)}</ul>;
}

export function RaporlarEkrani({ oturumBitti }: { oturumBitti: (e: unknown) => boolean }) {
  const [gun, setGun] = useState<number>(30);
  const [deneme, setDeneme] = useState(false);
  const [r, setR] = useState<Rapor | null>(null);
  const [hata, setHata] = useState("");
  useEffect(() => {
    setR(null); setHata("");
    yonetim<Rapor>("/raporlar?gun=" + gun + (deneme ? "&deneme=1" : "")).then(setR).catch(e => { if (!oturumBitti(e)) setHata((e as Error).message); });
  }, [gun, deneme, oturumBitti]);

  // Uzun dönemde günlük çizelge yerine son 30 gün gösterilir; aylık tablo ayrıca var.
  const gunluk = r ? r.gunluk.slice(-Math.min(gun, 30)).reverse() : [];
  return <section className="pn-bolum">
    <div className="pn-baslik"><h1>Raporlar</h1></div>
    <div className="pn-cipler" role="tablist">
      {DONEMLER.map(([g, ad]) => <button key={g} role="tab" aria-selected={g === gun} onClick={() => setGun(g)}>{ad}</button>)}
    </div>
    <label className="pn-sss-onay"><input type="checkbox" checked={deneme} onChange={e => setDeneme(e.target.checked)} />Deneme siparişlerini de say</label>
    {hata ? <p className="pn-uyari">{hata}</p> : !r ? <p className="pn-soluk">Yükleniyor…</p> : <>
      <div className="pn-kartlar">
        <div className="pn-satis">
          <div><span>Toplam satış</span><b>{tl(r.toplam.ciro)}</b><span className="pn-soluk">{r.toplam.siparis} sipariş · {r.toplam.adet} çift</span></div>
          <div className="pn-sag"><span>Sepet ortalaması {tl(r.toplam.ortalama_sepet)}</span><span>İptal {r.toplam.iptal}</span>
            {!!r.toplam.iade && <span>İade −{tl(r.toplam.iade)}</span>}</div>
        </div>
      </div>
      {!!r.toplam.iade && <p className="pn-soluk">Toplam satış iadeler düşülmüş tutardır (iade öncesi {tl(r.toplam.brut_ciro ?? 0)}).</p>}
      {!!r.toplam.deneme_haric && <p className="pn-soluk">Bu dönemdeki {r.toplam.deneme_haric} deneme siparişi sayılmadı. Görmek için &quot;Deneme siparişlerini de say&quot; kutusunu işaretle.</p>}

      <h2>En çok satan ürünler</h2>
      {r.en_cok_satan.length === 0 ? <p className="pn-soluk">Bu dönemde satış yok.</p>
        : <ol className="pn-liste pn-rapor-urunler">{r.en_cok_satan.map(u => <li key={u.handle ?? u.ad}>
          <div><b>{u.ad}</b><span className="pn-soluk">{u.adet} çift · {tl(u.ciro)}</span></div>
          {u.numaralar.length > 0 && <span className="pn-soluk">Numaralar: {u.numaralar.map(n => `${n.numara} (${n.adet})`).join(", ")}</span>}
        </li>)}</ol>}

      <h2>Numaralara göre satış</h2>
      {r.numaralar.length === 0 ? <p className="pn-soluk">Bu dönemde satış yok.</p>
        : <Cubuklar satirlar={r.numaralar.map(n => ({ etiket: n.numara, deger: n.adet, yazi: `${n.adet} çift · %${n.oran}` }))} />}

      <h2>Günlük satış{gun > 30 ? " (son 30 gün)" : ""}</h2>
      <Cubuklar satirlar={gunluk.map(g => ({
        etiket: new Date(g.gun + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "short" }),
        deger: g.ciro, yazi: g.siparis ? `${tl(g.ciro)} · ${g.siparis}` : "—",
      }))} />

      <h2>Aylık satış (son 12 ay)</h2>
      <Cubuklar satirlar={[...r.aylik].reverse().map(a => ({
        etiket: `${AY[Number(a.ay.slice(5)) - 1]} ${a.ay.slice(2, 4)}`,
        deger: a.ciro, yazi: a.siparis ? `${tl(a.ciro)} · ${a.siparis}` : "—",
      }))} />
    </>}
  </section>;
}
