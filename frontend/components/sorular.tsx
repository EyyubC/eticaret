"use client";

import { useEffect, useState } from "react";
import { soruSor, sorulariGetir, sssSor, type CevapliSoru } from "../lib/musteri";

// Ürün sayfasındaki soru-cevap. Yeni soru önce otomatik yanıtlayıcıya gider (yalnız bu ürünün ve genel bilgilerle);
// cevap yoksa mağazanın paneline düşer. Müşteri otomatik cevabı yetersiz bulursa soruyu yine de mağazaya iletebilir.
export function UrunSorulari({ handle }: { handle: string }) {
  const [sorular, setSorular] = useState<CevapliSoru[] | null>(null);
  const [soru, setSoru] = useState("");
  const [ad, setAd] = useState("");
  const [durum, setDurum] = useState<"bos" | "gonderiliyor" | "cevaplandi" | "iletildi">("bos");
  const [cevaplar, setCevaplar] = useState<string[]>([]);
  const [hata, setHata] = useState("");
  useEffect(() => { sorulariGetir(handle).then(setSorular).catch(() => setSorular([])); }, [handle]);

  async function gonder(e: React.FormEvent) {
    e.preventDefault(); setHata(""); setDurum("gonderiliyor");
    try {
      const y = await sssSor(handle, soru.trim(), ad.trim());
      if (y.bulundu) { setCevaplar(y.cevaplar.map(c => c.cevap)); setDurum("cevaplandi"); }
      else { setSoru(""); setDurum("iletildi"); }
    } catch (x) { setHata((x as Error).message); setDurum("bos"); }
  }
  async function magazayaSor() {
    setHata(""); setDurum("gonderiliyor");
    try { await soruSor(handle, soru.trim(), ad.trim()); setSoru(""); setDurum("iletildi"); }
    catch (x) { setHata((x as Error).message); setDurum("cevaplandi"); }
  }
  const yeniSoru = () => { setSoru(""); setCevaplar([]); setDurum("bos"); };

  return <section className="sorular" aria-labelledby="sorular-baslik">
    <h2 id="sorular-baslik">Soru ve cevaplar</h2>
    {sorular?.length ? <ul>{sorular.map(s => <li key={s.id}>
      <p className="soru"><strong>{s.ad ?? "Müşteri"}:</strong> {s.soru}</p>
      <p className="cevap"><strong>Mağaza:</strong> {s.cevap}</p>
    </li>)}</ul> : sorular && <p className="hint">Bu ürün için henüz cevaplanmış soru yok.</p>}
    {durum === "iletildi" ? <div role="status" className="sss-sonuc">
        <p className="hint">Sorun mağazaya iletildi. Cevaplanınca burada görünecek.</p>
        <button className="under" onClick={yeniSoru}>Başka bir soru sor</button>
      </div>
      : durum === "cevaplandi" ? <div role="status" className="sss-sonuc">
        <p className="soru"><strong>Sorun:</strong> {soru}</p>
        {cevaplar.map((c, i) => <p key={i} className="cevap"><strong>Otomatik yanıt:</strong> {c}</p>)}
        {hata && <p className="warning" role="alert">{hata}</p>}
        <div className="sss-dugmeler">
          <button className="outline" onClick={magazayaSor}>Cevap yetmedi, mağazaya sor</button>
          <button className="under" onClick={yeniSoru}>Başka bir soru sor</button>
        </div>
      </div>
      : <form onSubmit={gonder}>
        <label>Sorun<textarea rows={3} required minLength={5} maxLength={500} value={soru} onChange={e => setSoru(e.target.value)}
          placeholder="Kalıp, topuk boyu, malzeme, kargo… merak ettiğini sor." /></label>
        <label>Adın (isteğe bağlı, soruyla birlikte görünür)<input maxLength={40} value={ad} onChange={e => setAd(e.target.value)} autoComplete="given-name" /></label>
        {hata && <p className="warning" role="alert">{hata}</p>}
        <button className="outline" disabled={durum === "gonderiliyor" || soru.trim().length < 5}>
          {durum === "gonderiliyor" ? "Gönderiliyor…" : "Soruyu gönder"}</button>
      </form>}
  </section>;
}
