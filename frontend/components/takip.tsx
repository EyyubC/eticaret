"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { siparisTakip, type Takip } from "../lib/musteri";
import { money } from "../lib/shop";
import { OrderReturns } from "./returns";

const ADIMLAR = [["yeni", "Sipariş alındı"], ["hazirlaniyor", "Hazırlanıyor"], ["kargoda", "Kargoda"], ["teslim", "Teslim edildi"]] as const;
const gun = (t: string) => new Date(t).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });

// Müşterinin sipariş ve DHL kargo takibi. Sipariş no ile e-posta birlikte istenir.
export function SiparisTakip() {
  const [no, setNo] = useState("");
  useEffect(() => {
    const number = new URLSearchParams(window.location.search).get("no");
    if (number && /^\d{1,16}$/.test(number)) setNo(number);
  }, []);
  const [eposta, setEposta] = useState("");
  const [found, setFound] = useState<{ order: Takip; email: string }>();
  const [returnsOpen, setReturnsOpen] = useState(false);
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  async function sor(e: React.FormEvent) {
    e.preventDefault();
    if (mesgul) return;
    const email = eposta.trim();
    setHata(""); setMesgul(true); setFound(undefined); setReturnsOpen(false);
    try {
      setFound({ order: await siparisTakip(no, email), email });
      setReturnsOpen(new URLSearchParams(window.location.search).get("iade") === "1");
    }
    catch (x) { setHata((x as Error).message); }
    finally { setMesgul(false); }
  }
  return <div className="takip">
    <h1>Sipariş takibi</h1>
    <form onSubmit={sor}>
      <label>Sipariş no<input inputMode="numeric" required value={no} onChange={e => setNo(e.target.value)} placeholder="Örn. 1045" /></label>
      <label>E-posta<input type="email" required value={eposta} onChange={e => setEposta(e.target.value)} autoComplete="email" /></label>
      {hata && <p className="warning" role="alert">{hata}</p>}
      <button className="primary" disabled={mesgul}>{mesgul ? "Sorgulanıyor…" : "Siparişimi bul"}</button>
    </form>
    <p className="hint">Sipariş numaranı bulamıyor musun? <Link className="under" href="/iletisim">Yardım al</Link></p>
    {found && <>
      <OrderDetails sonuc={found.order} />
      <button className="outline" type="button" aria-expanded={returnsOpen} onClick={() => setReturnsOpen(!returnsOpen)}>
        {returnsOpen ? "İade ve değişim ekranını kapat" : "İade / değişim işlemleri"}
      </button>
      {returnsOpen && <OrderReturns access={{ no: found.order.no, eposta: found.email }} includeHistory />}
    </>}
  </div>;
}

export function OrderDetails({ sonuc }: { sonuc: Takip }) {
  const sira = ADIMLAR.findIndex(([a]) => a === sonuc.asama);
  return <section className="takip-sonuc" aria-live="polite">
      <h2>Sipariş #{sonuc.no}</h2>
      {sonuc.asama === "iptal" ? <p className="warning">Bu sipariş iptal edildi. Ödemen kartına iade edilir.</p>
        : <ol className="takip-adim">{ADIMLAR.map(([a, ad], i) => <li key={a} className={i <= sira ? "tamam" : ""}>{ad}</li>)}</ol>}
      {sonuc.kargo ? <div className="takip-kargo">
        <p><strong>{sonuc.kargo.firma} takip numarası:</strong> {sonuc.kargo.takip_no}</p>
        <a className="outline" href={sonuc.kargo.link} target="_blank" rel="noopener">DHL'de kargonu takip et</a>
      </div> : sonuc.asama !== "iptal" && <p className="hint">Tahmini kargoya veriliş: {gun(sonuc.tahmini_kargo_tarihi)}. Kargoya verilince takip numarası burada görünür.</p>}
      <ul>{sonuc.urunler.map((u, i) => <li key={i}>{u.ad} · {u.secenek}{u.adet > 1 ? " × " + u.adet : ""}</li>)}</ul>
      <p><strong>Toplam {money(Math.round(sonuc.toplam * 100))}</strong></p>
    </section>;
}
