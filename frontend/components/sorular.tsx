"use client";

import { useEffect, useState } from "react";
import { soruSor, sorulariGetir, type CevapliSoru } from "../lib/musteri";

// Ürün sayfasındaki soru-cevap: cevaplanan sorular görünür, yeni soru mağazanın paneline düşer.
export function UrunSorulari({ handle }: { handle: string }) {
  const [sorular, setSorular] = useState<CevapliSoru[] | null>(null);
  const [soru, setSoru] = useState("");
  const [ad, setAd] = useState("");
  const [durum, setDurum] = useState<"bos" | "gonderiliyor" | "gonderildi">("bos");
  const [hata, setHata] = useState("");
  useEffect(() => { sorulariGetir(handle).then(setSorular).catch(() => setSorular([])); }, [handle]);

  async function gonder(e: React.FormEvent) {
    e.preventDefault(); setHata(""); setDurum("gonderiliyor");
    try { await soruSor(handle, soru.trim(), ad.trim()); setSoru(""); setDurum("gonderildi"); }
    catch (x) { setHata((x as Error).message); setDurum("bos"); }
  }
  return <section className="sorular" aria-labelledby="sorular-baslik">
    <h2 id="sorular-baslik">Soru ve cevaplar</h2>
    {sorular?.length ? <ul>{sorular.map(s => <li key={s.id}>
      <p className="soru"><strong>{s.ad ?? "Müşteri"}:</strong> {s.soru}</p>
      <p className="cevap"><strong>Mağaza:</strong> {s.cevap}</p>
    </li>)}</ul> : sorular && <p className="hint">Bu ürün için henüz cevaplanmış soru yok.</p>}
    {durum === "gonderildi" ? <p className="hint" role="status">Sorun mağazaya iletildi. Cevaplanınca burada görünecek.</p>
      : <form onSubmit={gonder}>
        <label>Sorun<textarea rows={3} required minLength={5} maxLength={500} value={soru} onChange={e => setSoru(e.target.value)}
          placeholder="Kalıp, topuk boyu, malzeme… merak ettiğini sor." /></label>
        <label>Adın (isteğe bağlı, soruyla birlikte görünür)<input maxLength={40} value={ad} onChange={e => setAd(e.target.value)} autoComplete="given-name" /></label>
        {hata && <p className="warning" role="alert">{hata}</p>}
        <button className="outline" disabled={durum === "gonderiliyor" || soru.trim().length < 5}>
          {durum === "gonderiliyor" ? "Gönderiliyor…" : "Soruyu gönder"}</button>
      </form>}
  </section>;
}
