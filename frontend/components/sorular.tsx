"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { soruSor, sorulariGetir, sssSor, type CevapliSoru, type Oneri } from "../lib/musteri";
import { money } from "../lib/shop";
import { useShop } from "./context";
import { Photo } from "./gallery";

// Ürün sayfasındaki soru-cevap. Yeni soru önce otomatik yanıtlayıcıya gider (yalnız bu ürünün ve genel bilgilerle);
// cevap yoksa mağazanın paneline düşer. Müşteri otomatik cevabı yetersiz bulursa soruyu yine de mağazaya iletebilir.
export function UrunSorulari({ handle }: { handle: string }) {
  const [sorular, setSorular] = useState<CevapliSoru[] | null>(null);
  const [soru, setSoru] = useState("");
  const [ad, setAd] = useState("");
  const [durum, setDurum] = useState<"bos" | "gonderiliyor" | "cevaplandi" | "iletildi">("bos");
  const [cevaplar, setCevaplar] = useState<string[]>([]);
  const [oneriler, setOneriler] = useState<Oneri[]>([]);
  const [ekSoru, setEkSoru] = useState(false); // yanıtlayıcı tek kısa soru sordu (ör. topuk sınırı)
  const [ek, setEk] = useState("");
  const [hata, setHata] = useState("");
  useEffect(() => { sorulariGetir(handle).then(setSorular).catch(() => setSorular([])); }, [handle]);

  async function sor(metin: string) {
    setHata(""); setDurum("gonderiliyor");
    try {
      const y = await sssSor(handle, metin, ad.trim());
      if (y.bulundu) {
        setSoru(metin); setCevaplar(y.cevaplar.map(c => c.cevap)); setOneriler(y.oneriler ?? []);
        setEkSoru(y.tur === "soru"); setEk(""); setDurum("cevaplandi");
      } else { setSoru(""); setDurum("iletildi"); }
    } catch (x) { setHata((x as Error).message); setDurum(soru ? "cevaplandi" : "bos"); }
  }
  function gonder(e: React.FormEvent) { e.preventDefault(); sor(soru.trim()); }
  async function magazayaSor() {
    setHata(""); setDurum("gonderiliyor");
    try { await soruSor(handle, soru.trim(), ad.trim()); setSoru(""); setDurum("iletildi"); }
    catch (x) { setHata((x as Error).message); setDurum("cevaplandi"); }
  }
  const yeniSoru = () => { setSoru(""); setCevaplar([]); setOneriler([]); setEkSoru(false); setDurum("bos"); };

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
        {oneriler.length > 0 && <ul className="sss-oneriler">{oneriler.map(o => <OneriKarti key={o.handle} oneri={o} />)}</ul>}
        {ekSoru && <form className="sss-ek" onSubmit={e => { e.preventDefault(); if (ek.trim()) sor(soru + " " + ek.trim()); }}>
          <label>Cevabın<input value={ek} maxLength={100} onChange={e => setEk(e.target.value)} autoFocus /></label>
          <button className="outline" disabled={!ek.trim()}>Gönder</button>
        </form>}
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

// Öneri kartı: fotoğraf vitrinin kataloğundan, fiyat ve gerekçe sunucunun güncel verisinden.
function OneriKarti({ oneri }: { oneri: Oneri }) {
  const { products } = useShop();
  const urun = products.find(p => p.handle === oneri.handle);
  return <li>
    <Link href={oneri.link} className="sss-oneri">
      {urun && <Photo product={urun} small />}
      <span>
        <strong>{oneri.ad}</strong>
        <small>{[oneri.renk, oneri.fiyat != null ? money(Math.round(oneri.fiyat * 100)) : null].filter(Boolean).join(" · ")}</small>
        <small>{oneri.gerekce}</small>
      </span>
    </Link>
  </li>;
}
