"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { kampanyaGetir, kampanyalarGetir, type CampaignInfo } from "../lib/backend";
import { money, type Product } from "../lib/shop";
import { useShop } from "./context";
import { ProductCard } from "./product";
import s from "./kampanya.module.css";

// Kampanya gösterimi (T-CL-011). Fiyatlar sunucudan gelir: `price` kampanya fiyatı, `compareAt` üstü çizili normal fiyat.

export function Price({ product: p, badge = true }: { product: Product; badge?: boolean }) {
  if (!p.compareAt) return <strong>{money(p.price)}</strong>;
  return <span className={s.price}>
    <s className={s.old} aria-label={"Normal fiyat " + money(p.compareAt)}>{money(p.compareAt)}</s>
    <strong className={s.now}>{money(p.price)}</strong>
    {badge && p.campaign?.badge && p.campaign.rate > 0 && <span className={s.rate}>%{p.campaign.rate}</span>}
  </span>;
}

function kalan(bitis: string, simdi: number) {
  const ms = Math.max(0, new Date(bitis).getTime() - simdi);
  return { gun: Math.floor(ms / 864e5), saat: Math.floor(ms / 36e5) % 24, dakika: Math.floor(ms / 6e4) % 60, saniye: Math.floor(ms / 1e3) % 60, bitti: ms === 0 };
}

// Saniyede bir yenilenir; hareket azaltma açıksa dakikada bir.
function useSimdi() {
  const [simdi, setSimdi] = useState(() => Date.now());
  useEffect(() => {
    const az = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setInterval(() => setSimdi(Date.now()), az ? 60_000 : 1_000);
    return () => window.clearInterval(t);
  }, []);
  return simdi;
}

const kalanYazi = (bitis: string, simdi: number) => {
  const k = kalan(bitis, simdi);
  return k.gun ? `${k.gun} gün ${k.saat} saat` : k.saat ? `${k.saat} saat ${k.dakika} dakika` : `${k.dakika} dakika`;
};

// Ürün sayfasında fiyatın altında: kampanya adı, kalan süre, kampanya sayfasına bağlantı.
export function CampaignLink({ product: p }: { product: Product }) {
  const simdi = useSimdi();
  if (!p.campaign) return null;
  return <Link className={s.link} href={"/kampanya/" + p.campaign.slug}>
    <div><strong>{p.campaign.name}</strong><br /><span>Bitmesine {kalanYazi(p.campaign.endsAt, simdi)}</span></div>
    <ChevronRight aria-hidden="true" />
  </Link>;
}

// Ana sayfanın üstünde: yayındaki kampanyaların şeridi (panelde "şerit" seçiliyse).
export function CampaignStrip() {
  const { products } = useShop();
  const [liste, setListe] = useState<CampaignInfo[]>([]);
  useEffect(() => { kampanyalarGetir().then(setListe).catch(() => setListe([])); }, []);
  const simdi = useSimdi();
  const k = liste.find(x => x.strip && new Date(x.endsAt).getTime() > simdi);
  if (!k) return null;
  const oranlar = products.filter(p => p.campaign?.slug === k.slug).map(p => p.campaign!.rate);
  const enCok = oranlar.length ? Math.max(...oranlar) : 0;
  const ayni = oranlar.every(r => r === enCok);
  return <Link className={s.strip} href={"/kampanya/" + k.slug}>
    {k.name}{enCok > 0 && <> · <strong>%{enCok}{ayni ? "" : "'ye varan"} indirim</strong></>}
    {k.countdown && <> · {kalanYazi(k.endsAt, simdi)} kaldı</>} · Ürünleri gör
  </Link>;
}

function GeriSayim({ bitis }: { bitis: string }) {
  const k = kalan(bitis, useSimdi());
  const iki = (n: number) => String(n).padStart(2, "0");
  return <div><div className={s.eyebrow}>Bitmesine kalan</div>
    <div className={s.clock} role="timer" aria-label={`${k.gun} gün ${k.saat} saat ${k.dakika} dakika kaldı`}>
      <div><b>{iki(k.gun)}</b><span>gün</span></div>
      <div><b>{iki(k.saat)}</b><span>saat</span></div>
      <div><b>{iki(k.dakika)}</b><span>dakika</span></div>
      <div><b>{iki(k.saniye)}</b><span>saniye</span></div>
    </div></div>;
}

// /kampanya/<adres>
export function CampaignPage({ slug }: { slug: string }) {
  const { products, catalog } = useShop();
  const [k, setK] = useState<CampaignInfo | null>(null);
  const [durum, setDurum] = useState<"yukleniyor" | "hazir" | "yok">("yukleniyor");
  useEffect(() => {
    kampanyaGetir(slug).then(x => { setK(x); setDurum("hazir"); }).catch(() => setDurum("yok"));
  }, [slug]);
  if (durum === "yukleniyor") return <p className="empty">Kampanya yükleniyor…</p>;
  if (durum === "yok" || !k) return <div className="empty">
    <h1>Bu kampanya sona erdi</h1><p>Güncel modellere ana sayfadan bakabilirsin.</p>
    <Link className="primary" href="/">Modellere dön</Link></div>;
  const urunler = products.filter(p => k.handles?.includes(p.handle));
  return <>
    <Link className="back" href="/"><ArrowLeft /> Modellere dön</Link>
    <section className={s.hero}>
      <div><div className={s.eyebrow}>Kampanya</div><h1>{k.name}</h1>{k.description && <p>{k.description}</p>}</div>
      {k.countdown && <GeriSayim bitis={k.endsAt} />}
    </section>
    <div className="catalog-heading"><h2>Kampanyadaki ürünler <sup>{urunler.length} model</sup></h2></div>
    {urunler.length ? <div className="grid">{urunler.map(p => <ProductCard key={p.handle} product={p} />)}</div>
      : <p className="empty">{catalog === "error" ? "Ürünler yüklenemedi." : "Ürünler yükleniyor…"}</p>}
    <p className={s.note}>Üstü çizili fiyat, ürünün son 30 gün içindeki en düşük satış fiyatıdır.
      Kampanya {new Date(k.endsAt).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} tarihinde sona erer.</p>
  </>;
}
