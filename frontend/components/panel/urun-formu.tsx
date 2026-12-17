"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import { fotografYukle, yonetim, type Kategori, type PanelUrun } from "../../lib/panel-api";

// Panel › Ürünler: yeni ürün ekleme ve mevcut ürünün bilgilerini/fotoğraflarını düzenleme (T-CL-014).
// Onaylanan taslak: https://claude.ai/artifact/RUKGQgJ7AmpipuBwd57zgA

type Ortak = { oturumBitti: (e: unknown) => boolean };
const NUMARALAR = ["36", "37", "38", "39", "40"];
const KATEGORI: [Kategori, string][] = [["klasik", "Klasik"], ["stiletto", "Stiletto"], ["takim", "Çantalı takım"]];
const SECKI: [string, string][] = [["gunluk", "Günlük"], ["ofis", "Ofis"], ["davet", "Davet"]];
const TOPUK: [string, string][] = [["blok", "Blok"], ["ince", "İnce"], ["geometrik", "Geometrik"]];
const EN_COK = 12;

const sayi = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

export function UrunFormu({ urun, urunler, geri, bitti, oturumBitti }: Ortak & {
  urun?: PanelUrun; urunler: PanelUrun[]; geri: () => void; bitti: (u: PanelUrun, mesaj: string) => void;
}) {
  const duzenle = !!urun;
  const [fotolar, setFotolar] = useState<string[]>(urun?.gorseller ?? []);
  const [ad, setAd] = useState(urun?.baslik ?? "");
  const [renk, setRenk] = useState(urun?.renk ?? "");
  const [model, setModel] = useState(duzenle ? urun!.model ?? "" : "");
  const [kategori, setKategori] = useState<Kategori | "">(urun?.kategori ?? "");
  const [seckiler, setSeckiler] = useState<string[]>(urun?.seckiler ?? []);
  const [aciklama, setAciklama] = useState(urun?.aciklama ?? "");
  const [topuk, setTopuk] = useState(urun?.topuk_tipi ?? "");
  const [topukCm, setTopukCm] = useState(urun?.topuk_cm != null ? String(urun.topuk_cm).replace(".", ",") : "");
  const [kalip, setKalip] = useState(urun?.kalip ?? "normal");
  const [malzeme, setMalzeme] = useState(urun?.malzeme ?? "");
  const [fiyat, setFiyat] = useState("");
  const [numaralar, setNumaralar] = useState<string[]>(NUMARALAR);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  const secici = useRef<HTMLInputElement>(null);

  // Aynı modelin başka rengi: her modelden bir ürün adı (kendi modeli hariç).
  const modeller = [...new Map(urunler.filter(u => u.model && u.durum !== "arsiv" && u.id !== urun?.id)
    .map(u => [u.model!, u.baslik] as const)).entries()].sort((a, b) => a[1].localeCompare(b[1], "tr"));

  async function sec(liste: FileList | null) {
    if (!liste?.length) return;
    const dosyalar = [...liste].slice(0, EN_COK - fotolar.length);
    setYukleniyor(true); setHata("");
    try {
      // Tek tek yükle: telefonda büyük fotoğraflarda istek küçük kalsın.
      for (const d of dosyalar) {
        const [url] = await fotografYukle([d]);
        setFotolar(f => [...f, url]);
      }
    } catch (e) { if (!oturumBitti(e)) setHata((e as Error).message); }
    finally { setYukleniyor(false); if (secici.current) secici.current.value = ""; }
  }
  const tasi = (i: number, yon: -1 | 1) => setFotolar(f => {
    const j = i + yon; if (j < 0 || j >= f.length) return f;
    const k = [...f]; [k[i], k[j]] = [k[j], k[i]]; return k;
  });
  const cevir = (l: string[], v: string) => l.includes(v) ? l.filter(x => x !== v) : [...l, v];

  async function kaydet(yayinda: boolean) {
    setHata("");
    if (ad.trim().length < 2) return setHata("Ürün adını yaz");
    if (!duzenle && renk.trim().length < 2) return setHata("Rengi yaz");
    if (!kategori) return setHata("Kategori seç");
    if (!topuk) return setHata("Topuk tipini seç");
    if (!duzenle && !(sayi(fiyat) > 0)) return setHata("Fiyatı yaz");
    if (!duzenle && numaralar.length === 0) return setHata("En az bir numara açık olmalı");
    if (topukCm && !Number.isFinite(sayi(topukCm))) return setHata("Topuk boyunu sayı olarak yaz (ör. 8 ya da 7,5)");
    const bilgi = {
      ad: ad.trim(), kategori, seckiler, aciklama: aciklama.trim() || null, topuk_tipi: topuk,
      topuk_cm: topukCm ? sayi(topukCm) : null, kalip, malzeme: malzeme.trim() || null, gorseller: fotolar,
      ...(model ? { model } : {}),
    };
    setMesgul(true);
    try {
      if (duzenle) {
        const { urun: u } = await yonetim<{ urun: PanelUrun }>(`/urunler/${urun!.id}`, { bilgi });
        bitti(u, "Ürün bilgileri kaydedildi");
      } else {
        const { urun: u } = await yonetim<{ urun: PanelUrun }>("/urunler", {
          ...bilgi, renk: renk.trim(), fiyat: sayi(fiyat), numaralar: NUMARALAR.filter(n => numaralar.includes(n)), yayinda,
        });
        bitti(u, yayinda ? "Ürün eklendi ve satışa açıldı" : "Ürün taslak olarak kaydedildi");
      }
    } catch (e) { if (!oturumBitti(e)) setHata((e as Error).message); }
    finally { setMesgul(false); }
  }

  return <section className="pn-bolum pn-urun-formu">
    <button className="pn-geri" onClick={geri}><ChevronLeft /> Ürünler</button>
    <h1>{duzenle ? urun!.ad : "Yeni ürün"}</h1>

    <div className="pn-kutucuk">
      <h2>Fotoğraflar</h2>
      <p className="pn-soluk">Telefonun galerisinden birden çok fotoğraf seçebilirsin. İlk fotoğraf kapak olur. Oklarla sırasını değiştir.</p>
      {duzenle && fotolar.length === 0 && <div className="pn-urun-satir">
        <img src={`/urunler/${urun!.handle}/1.webp`} alt="" width={56} height={56} />
        <span className="pn-soluk">Bu ürünün fotoğrafları sitede hazır duruyor. Buraya fotoğraf eklersen sitede onların yerine bunlar görünür.</span>
      </div>}
      <ul className="pn-fotolar">
        {fotolar.map((f, i) => <li key={f}>
          <div className="pn-foto"><img src={f} alt={`${i + 1}. fotoğraf`} />
            <span>{i === 0 ? "Kapak" : i + 1}</span>
            <button type="button" aria-label={`${i + 1}. fotoğrafı kaldır`} onClick={() => setFotolar(l => l.filter(x => x !== f))}><X /></button>
          </div>
          <div className="pn-foto-ok">
            <button type="button" aria-label="Öne al" disabled={i === 0} onClick={() => tasi(i, -1)}><ChevronLeft /></button>
            <button type="button" aria-label="Geriye al" disabled={i === fotolar.length - 1} onClick={() => tasi(i, 1)}><ChevronRight /></button>
          </div>
        </li>)}
        {fotolar.length < EN_COK && <li>
          <button type="button" className="pn-foto-ekle" disabled={yukleniyor} onClick={() => secici.current?.click()}>
            <ImagePlus />{yukleniyor ? "Yükleniyor…" : "Fotoğraf ekle"}</button>
        </li>}
      </ul>
      <input ref={secici} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={e => sec(e.target.files)} />
    </div>

    <div className="pn-kutucuk">
      <h2>Ürün bilgileri</h2>
      <label>Ürün adı<input value={ad} onChange={e => setAd(e.target.value)} maxLength={80} placeholder="ör. Fiyonklu Stiletto" /></label>
      {duzenle ? <p className="pn-soluk">Renk: {urun!.renk ?? "—"}. Renk ve ürün adresi değişmez; başka renk için yeni ürün ekle.</p>
        : <>
          <label>Renk<input value={renk} onChange={e => setRenk(e.target.value)} maxLength={30} placeholder="ör. Bordo" /></label>
          <p className="pn-soluk">Sitede "{ad.trim() || "Ürün adı"} · {renk.trim() || "Renk"}" olarak görünür.</p>
        </>}
      <label>Aynı modelin başka rengi var mı?
        <select value={model} onChange={e => setModel(e.target.value)}>
          {!duzenle && <option value="">Yok, yeni model</option>}
          {duzenle && urun!.model && !modeller.some(([m]) => m === urun!.model) && <option value={urun!.model}>Hayır, ayrı model</option>}
          {modeller.map(([m, ad]) => <option key={m} value={m}>{ad}</option>)}
        </select></label>
      <p className="pn-soluk">Seçersen ürün sayfasında renkler yan yana çıkar.</p>
      <div className="pn-alan"><span>Kategori</span>
        <Cipler secenekler={KATEGORI} secili={v => v === kategori} tikla={v => setKategori(v as Kategori)} /></div>
      <div className="pn-alan"><span>Nereye giyilir</span>
        <Cipler secenekler={SECKI} secili={v => seckiler.includes(v)} tikla={v => setSeckiler(l => cevir(l, v))} /></div>
      <label>Açıklama<textarea rows={4} value={aciklama} onChange={e => setAciklama(e.target.value)} maxLength={2000} /></label>
    </div>

    <div className="pn-kutucuk">
      <h2>Topuk ve kalıp</h2>
      <div className="pn-alan"><span>Topuk tipi</span>
        <Cipler secenekler={TOPUK} secili={v => v === topuk} tikla={setTopuk} /></div>
      <label>Topuk boyu (cm)<input inputMode="decimal" value={topukCm} onChange={e => setTopukCm(e.target.value)} placeholder="ör. 8" /></label>
      <p className="pn-soluk">Sitedeki topuk filtresi bunu kullanır. Bilmiyorsan boş bırak.</p>
      <label>Kalıp<select value={kalip} onChange={e => setKalip(e.target.value)}>
        <option value="normal">Normal (kendi numarası)</option><option value="dar">Dar</option><option value="genis">Geniş</option></select></label>
      <label>Malzeme (isteğe bağlı)<input value={malzeme} onChange={e => setMalzeme(e.target.value)} maxLength={60} placeholder="ör. Saten" list="pn-malzemeler" /></label>
      <datalist id="pn-malzemeler">{[...new Set(urunler.map(u => u.malzeme).filter(Boolean))].map(m => <option key={m} value={m!} />)}</datalist>
      <p className="pn-soluk">Sitedeki malzeme filtresi bunu kullanır; mevcut ürünlerdekiyle aynı yazarsan aynı grupta çıkar.</p>
    </div>

    {!duzenle && <div className="pn-kutucuk">
      <h2>Fiyat ve numaralar</h2>
      <label>Fiyat (TL)<input inputMode="decimal" value={fiyat} onChange={e => setFiyat(e.target.value)} placeholder="ör. 1.899" /></label>
      <p className="pn-soluk">Normal satış fiyatı. Kampanyada üstü çizili eski fiyat olarak bu görünür.</p>
      <div className="pn-alan"><span>Satılan numaralar</span>
        <div className="pn-numaralar">{NUMARALAR.map(n => <button key={n} type="button" aria-pressed={numaralar.includes(n)}
          onClick={() => setNumaralar(l => cevir(l, n))}>{n}</button>)}</div></div>
      <p className="pn-soluk">Her açık numara için stok 1000 olarak girilir. Sonra listeden tek tek kapatabilirsin.</p>
    </div>}

    {hata && <p className="pn-uyari" role="alert">{hata}</p>}
    {duzenle
      ? <button className="pn-ana" disabled={mesgul || yukleniyor} onClick={() => kaydet(true)}>{mesgul ? "Bekle…" : "Kaydet"}</button>
      : <>
        <button className="pn-ana" disabled={mesgul || yukleniyor} onClick={() => kaydet(true)}>{mesgul ? "Bekle…" : "Kaydet ve satışa aç"}</button>
        <button className="pn-ikincil" disabled={mesgul || yukleniyor} onClick={() => kaydet(false)}>Taslak olarak kaydet (sitede görünmez)</button>
      </>}
  </section>;
}

function Cipler({ secenekler, secili, tikla }: { secenekler: [string, string][]; secili: (v: string) => boolean; tikla: (v: string) => void }) {
  return <div className="pn-cipler pn-secim">{secenekler.map(([v, ad]) =>
    <button key={v} type="button" aria-pressed={secili(v)} onClick={() => tikla(v)}>{ad}</button>)}</div>;
}
