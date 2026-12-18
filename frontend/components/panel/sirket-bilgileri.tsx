"use client";

import { useEffect, useState } from "react";
import { yonetim } from "../../lib/panel-api";
import { OdemeAyarlari } from "./odeme-ayarlari";

// Şirket bilgileri (T-CL-019): yasal sayfalardaki (mesafeli satış sözleşmesi, ön bilgilendirme, KVKK…) satıcı bilgileri.
// Boş bırakılan alan sitede [Şirket unvanı] gibi köşeli parantezle görünür.

type Alan = { kod: string; ad: string; zorunlu: boolean };
type Yanit = { bilgiler: Record<string, string | null>; alanlar: Alan[]; eksik: string[] };

export function SirketBilgileriEkrani({ oturumBitti }: { oturumBitti: (e: unknown) => boolean }) {
  const [v, setV] = useState<Yanit | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [bilgi, setBilgi] = useState("");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);

  const yukle = (y: Yanit) => { setV(y); setForm(Object.fromEntries(y.alanlar.map(a => [a.kod, y.bilgiler[a.kod] ?? ""]))); };
  useEffect(() => {
    yonetim<Yanit>("/sirket-bilgileri").then(yukle).catch(e => { if (!oturumBitti(e)) setHata((e as Error).message); });
  }, [oturumBitti]);

  if (!v) return <section className="pn-bolum">{hata ? <p className="pn-uyari">{hata}</p> : <p className="pn-soluk">Yükleniyor…</p>}</section>;
  return <section className="pn-bolum">
    <div className="pn-baslik"><h1>Şirket bilgileri</h1></div>
    <OdemeAyarlari oturumBitti={oturumBitti} />
    <p className="pn-soluk">Bu bilgiler sitedeki yasal sayfalarda (mesafeli satış sözleşmesi, ön bilgilendirme formu, KVKK aydınlatma metni, iade koşulları) satıcı bilgisi olarak görünür. Şirket kurulunca doldur. Metinler taslaktır; yayından önce bir avukata kontrol ettir.</p>
    {v.eksik.length > 0 && <p className="pn-uyari">Eksik: {v.eksik.join(", ")}</p>}
    <form className="pn-form" onSubmit={e => {
      e.preventDefault(); setBilgi(""); setHata(""); setMesgul(true);
      yonetim<Yanit>("/sirket-bilgileri", form).then(y => { yukle(y); setBilgi("Kaydedildi"); })
        .catch(e => { if (!oturumBitti(e)) setHata((e as Error).message); }).finally(() => setMesgul(false));
    }}>
      {v.alanlar.map(a => <label key={a.kod}>{a.ad}{a.zorunlu ? "" : " (varsa)"}
        {a.kod === "adres"
          ? <textarea rows={3} value={form[a.kod] ?? ""} onChange={e => setForm({ ...form, [a.kod]: e.target.value })} />
          : <input value={form[a.kod] ?? ""} onChange={e => setForm({ ...form, [a.kod]: e.target.value })} />}
      </label>)}
      <button className="pn-ana" disabled={mesgul}>Kaydet</button>
      {bilgi && <p className="pn-iyi" role="status">{bilgi}</p>}
      {hata && <p className="pn-uyari" role="alert">{hata}</p>}
    </form>
  </section>;
}
