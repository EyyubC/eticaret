"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, Minus, Plus, TriangleAlert } from "lucide-react";
import {
  KAMPANYA_DURUMU, tarih, tl, yonetim, yonetimSil,
  type KampanyaDetayi, type KampanyaDurumu, type KampanyaFormUrunu, type KampanyaOzeti,
} from "../../lib/panel-api";

// Panelin "Kampanyalar" bölümü (T-CL-011). Onaylanan taslak: https://claude.ai/artifact/51TYb4sxNb3BeDAKzDJrkj
// Her ürün toplu indirimi alır; "Bu ürüne ayrı fiyat" ile ürün başına kampanya fiyatı elle yazılır.

type Ortak = { oturumBitti: (e: unknown) => boolean };
const SIRA: KampanyaDurumu[] = ["yayinda", "planlandi", "bitti"];

export function KampanyalarEkrani({ oturumBitti }: Ortak) {
  const [ekran, setEkran] = useState<{ tur: "liste" } | { tur: "form"; id?: string }>({ tur: "liste" });
  if (ekran.tur === "form") return <KampanyaFormu id={ekran.id} geri={() => setEkran({ tur: "liste" })} oturumBitti={oturumBitti} />;
  return <KampanyaListesi ac={(id) => setEkran({ tur: "form", id })} oturumBitti={oturumBitti} />;
}

function KampanyaListesi({ ac, oturumBitti }: Ortak & { ac: (id?: string) => void }) {
  const [liste, setListe] = useState<KampanyaOzeti[] | null>(null);
  const [hata, setHata] = useState("");
  const [sekme, setSekme] = useState<KampanyaDurumu>("yayinda");
  const [islem, setIslem] = useState<string | null>(null);
  const [soru, setSoru] = useState<string | null>(null);
  const yenile = useCallback(() => {
    yonetim<{ kampanyalar: KampanyaOzeti[] }>("/kampanyalar").then(j => { setListe(j.kampanyalar); setHata(""); })
      .catch(e => { if (!oturumBitti(e)) setHata((e as Error).message); });
  }, [oturumBitti]);
  useEffect(yenile, [yenile]);

  async function bitir(id: string) {
    setIslem(id); setHata("");
    try { await yonetim(`/kampanyalar/${id}/bitir`, {}); setSoru(null); yenile(); }
    catch (e) { if (!oturumBitti(e)) setHata((e as Error).message); }
    finally { setIslem(null); }
  }
  const say = (d: KampanyaDurumu) => liste?.filter(k => k.durum === d).length ?? 0;
  const gorunen = liste?.filter(k => k.durum === sekme) ?? [];
  return <section className="pn-bolum">
    <div className="pn-baslik"><h1>Kampanyalar</h1></div>
    <button className="pn-ana" onClick={() => ac()}><Plus /> Yeni kampanya</button>
    <div className="pn-cipler" role="tablist">
      {SIRA.map(d => <button key={d} role="tab" aria-selected={d === sekme} onClick={() => setSekme(d)}>{KAMPANYA_DURUMU[d]} {say(d) || ""}</button>)}
    </div>
    {hata && <p className="pn-uyari" role="alert">{hata}</p>}
    {!liste ? <p className="pn-soluk">Yükleniyor…</p>
      : gorunen.length === 0 ? <p className="pn-soluk">{sekme === "yayinda" ? "Şu an yayında kampanya yok." : sekme === "planlandi" ? "Planlanmış kampanya yok." : "Biten kampanya yok."}</p>
      : <ul className="pn-liste">{gorunen.map(k => <li key={k.id} className="pn-kampanya">
        <div className="pn-baslik"><h2>{k.ad}</h2><span className={"pn-etiket " + k.durum}>{KAMPANYA_DURUMU[k.durum]}</span></div>
        <span className="pn-soluk">{tarih(k.baslangic)} → {tarih(k.bitis)}</span>
        <div className="pn-kampanya-sayilar">
          <div><b>{k.indirim_turu === "yuzde" ? "%" + k.indirim_degeri : tl(k.indirim_degeri)}</b><span>toplu indirim</span></div>
          <div><b>{k.urun_sayisi}</b><span>ürün</span></div>
          <div><b>%{k.en_yuksek_oran}</b><span>en yüksek</span></div>
        </div>
        {k.durum !== "bitti" && <span className="pn-soluk">Site adresi: /kampanya/{k.adres}</span>}
        <div className="pn-satir">
          <button className="pn-ikincil" onClick={() => ac(k.id)}>{k.durum === "bitti" ? "İncele" : "Düzenle"}</button>
          {k.durum === "yayinda" && (soru === k.id
            ? <span className="pn-satir"><button className="pn-tehlike" disabled={islem === k.id} onClick={() => bitir(k.id)}>Evet, bitir</button>
              <button className="pn-ikincil" onClick={() => setSoru(null)}>Vazgeç</button></span>
            : <button className="pn-tehlike-cizgi" onClick={() => setSoru(k.id)}>Şimdi bitir</button>)}
        </div>
        {soru === k.id && <p className="pn-soluk">Fiyatlar hemen normale döner, kampanya sayfası kapanır.</p>}
      </li>)}</ul>}
    <p className="pn-soluk">Aynı ürün iki kampanyadaysa müşteriye en düşük fiyat gösterilir.</p>
  </section>;
}

// Numaraya özel indirim: varsayılan bütün numaralar; dokunulan numara indirimden çıkar ya da girer.
function NumaraSecimi({ tum, secili, degis }: { tum: string[]; secili?: string[]; degis: (n: string[] | null) => void }) {
  const aktif = secili ?? tum;
  const tikla = (n: string) => {
    const y = aktif.includes(n) ? aktif.filter(x => x !== n) : [...aktif, n].sort((a, b) => Number(a) - Number(b));
    degis(y.length === tum.length ? null : y);
  };
  return <div className="pn-numara-sec">
    <span className="pn-soluk">{secili ? `İndirim yalnız ${secili.length ? secili.join(", ") + " numarada" : "— numara seç"}` : "İndirim bütün numaralarda"}</span>
    <div className="pn-numaralar" role="group" aria-label="İndirimli numaralar">
      {tum.map(n => <button key={n} type="button" aria-pressed={aktif.includes(n)} onClick={() => tikla(n)}>{n}</button>)}
      {secili && <button type="button" className="pn-yazi-dugme" onClick={() => degis(null)}>Hepsi</button>}
    </div>
    {secili?.length === 0 && <p className="pn-uyari">En az bir numara seç.</p>}
  </div>;
}

// datetime-local alanı yerel saatle çalışır.
const yerel = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
const sayi = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

function KampanyaFormu({ id, geri, oturumBitti }: Ortak & { id?: string; geri: () => void }) {
  const [urunler, setUrunler] = useState<KampanyaFormUrunu[] | null>(null);
  const [mevcut, setMevcut] = useState<KampanyaDetayi | null>(null);
  const [hata, setHata] = useState("");
  const [bilgi, setBilgi] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [silSor, setSilSor] = useState(false);

  const [ad, setAd] = useState("Açılışa Özel");
  const [aciklama, setAciklama] = useState("");
  const [baslangic, setBaslangic] = useState(() => yerel(new Date()));
  const [bitis, setBitis] = useState(() => yerel(new Date(Date.now() + 14 * 864e5)));
  const [tur, setTur] = useState<"yuzde" | "tl">("yuzde");
  const [deger, setDeger] = useState("15");
  const [secili, setSecili] = useState<Record<string, boolean>>({});
  const [elle, setElle] = useState<Record<string, string>>({});
  // Numaraya özel: ürün için seçili numaralar; kayıt yoksa bütün numaralar.
  const [numSec, setNumSec] = useState<Record<string, string[]>>({});
  const [serit, setSerit] = useState(true);
  const [geriSayim, setGeriSayim] = useState(true);
  const [rozet, setRozet] = useState(true);

  useEffect(() => {
    const yukle = async () => {
      const u = (await yonetim<{ urunler: KampanyaFormUrunu[] }>("/kampanyalar/urunler" + (id ? "?haric=" + id : ""))).urunler;
      setUrunler(u);
      if (!id) { setSecili(Object.fromEntries(u.filter(x => x.yayinda && x.normal != null).map(x => [x.product_id, true]))); return; }
      const k = (await yonetim<{ kampanya: KampanyaDetayi }>("/kampanyalar/" + id)).kampanya;
      setMevcut(k); setAd(k.ad); setAciklama(k.aciklama ?? ""); setBaslangic(yerel(new Date(k.baslangic))); setBitis(yerel(new Date(k.bitis)));
      setTur(k.indirim_turu); setDeger(String(k.indirim_degeri)); setSerit(k.serit); setGeriSayim(k.geri_sayim); setRozet(k.rozet);
      setSecili(Object.fromEntries(k.urunler.map(x => [x.product_id, true])));
      setElle(Object.fromEntries(k.urunler.filter(x => x.elle_fiyat != null).map(x => [x.product_id, String(x.elle_fiyat)])));
      setNumSec(Object.fromEntries(k.urunler.filter(x => x.numaralar?.length).map(x => [x.product_id, x.numaralar!])));
    };
    yukle().catch(e => { if (!oturumBitti(e)) setHata((e as Error).message); });
  }, [id, oturumBitti]);

  const d = sayi(deger);
  const adim = tur === "yuzde" ? 5 : 50;
  const hesapla = useCallback((normal: number) => Math.round(tur === "yuzde" ? normal * (100 - d) / 100 : normal - d), [tur, d]);
  const satirlar = useMemo(() => (urunler ?? []).filter(u => u.normal != null).map(u => {
    const on = !!secili[u.product_id];
    const elleVar = elle[u.product_id] !== undefined;
    const fiyat = elleVar ? Math.round(sayi(elle[u.product_id])) : hesapla(u.normal!);
    const gecerli = Number.isFinite(fiyat) && fiyat >= 1 && fiyat < u.normal!;
    return { ...u, on, elleVar, fiyat, gecerli, oran: gecerli ? Math.round((1 - fiyat / u.normal!) * 100) : 0,
      otuzGun: u.en_dusuk_30 != null && u.normal! > u.en_dusuk_30 };
  }), [urunler, secili, elle, hesapla]);
  const seciliSatirlar = satirlar.filter(s => s.on);
  const bitti = mevcut?.durum === "bitti";

  async function kaydet(e: React.FormEvent) {
    e.preventDefault(); setHata(""); setBilgi("");
    if (seciliSatirlar.some(s => !s.gecerli)) return setHata("Kırmızı işaretli ürünlerde kampanya fiyatı normal fiyattan düşük olmalı.");
    if (seciliSatirlar.some(s => numSec[s.product_id]?.length === 0)) return setHata("İndirimli numara seçilmeyen ürün var.");
    setMesgul(true);
    const govde = {
      ad, aciklama: aciklama || null, baslangic: new Date(baslangic).toISOString(), bitis: new Date(bitis).toISOString(),
      indirim_turu: tur, indirim_degeri: d, serit, geri_sayim: geriSayim, rozet,
      urunler: seciliSatirlar.map(s => ({ product_id: s.product_id, elle_fiyat: s.elleVar ? s.fiyat : null, numaralar: numSec[s.product_id] ?? null })),
    };
    try {
      const k = (await yonetim<{ kampanya: KampanyaDetayi }>(id ? "/kampanyalar/" + id : "/kampanyalar", govde)).kampanya;
      setMevcut(k); setBilgi(id ? "Kampanya güncellendi" : `Kampanya kaydedildi. Site adresi: /kampanya/${k.adres}`);
      if (!id) window.setTimeout(geri, 1500);
    } catch (x) { if (!oturumBitti(x)) setHata((x as Error).message); }
    finally { setMesgul(false); }
  }
  async function sil() {
    setMesgul(true);
    try { await yonetimSil("/kampanyalar/" + id); geri(); }
    catch (x) { if (!oturumBitti(x)) setHata((x as Error).message); setMesgul(false); }
  }

  if (!urunler) return <section className="pn-bolum"><button className="pn-geri" onClick={geri}><ChevronLeft /> Kampanyalar</button>
    {hata ? <p className="pn-uyari">{hata}</p> : <p className="pn-soluk">Yükleniyor…</p>}</section>;
  const hepsi = satirlar.length > 0 && satirlar.every(s => s.on);
  return <form className="pn-bolum" onSubmit={kaydet}>
    <button type="button" className="pn-geri" onClick={geri}><ChevronLeft /> Kampanyalar</button>
    <div className="pn-baslik"><h1>{id ? ad : "Yeni kampanya"}</h1>{mevcut && <span className={"pn-etiket " + mevcut.durum}>{mevcut.durum === "yayinda" ? "Yayında" : mevcut.durum === "planlandi" ? "Planlandı" : "Bitti"}</span>}</div>
    {bitti && <p className="pn-soluk">Bu kampanya bitti, değiştirilemez. Yeni kampanya açabilirsin.</p>}
    <fieldset className="pn-kutucuk pn-kampanya-form" disabled={bitti}>
      <h2>1. Kampanya bilgileri</h2>
      <label>Kampanya adı<input required minLength={2} maxLength={60} value={ad} onChange={e => setAd(e.target.value)} /></label>
      <label>Sayfada görünecek kısa yazı<input maxLength={200} value={aciklama} onChange={e => setAciklama(e.target.value)} placeholder="Ör. Mağazamızın açılışına özel indirim" /></label>
      <div className="pn-iki">
        <label>Başlangıç<input type="datetime-local" required value={baslangic} onChange={e => setBaslangic(e.target.value)} /></label>
        <label>Bitiş<input type="datetime-local" required value={bitis} onChange={e => setBitis(e.target.value)} /></label>
      </div>
      <p className="pn-soluk">Başlangıçta indirim kendiliğinden açılır, bitişte fiyatlar kendiliğinden normale döner.</p>
    </fieldset>

    <fieldset className="pn-kutucuk pn-kampanya-form" disabled={bitti}>
      <h2>2. Toplu indirim</h2>
      <div className="pn-iki" role="group" aria-label="İndirim türü">
        <button type="button" className={tur === "yuzde" ? "pn-ana" : "pn-ikincil"} aria-pressed={tur === "yuzde"} onClick={() => { setTur("yuzde"); setDeger("15"); }}>Yüzde (%)</button>
        <button type="button" className={tur === "tl" ? "pn-ana" : "pn-ikincil"} aria-pressed={tur === "tl"} onClick={() => { setTur("tl"); setDeger("150"); }}>TL indirim</button>
      </div>
      <div className="pn-sayac">
        <button type="button" className="pn-ikincil" aria-label="Azalt" onClick={() => setDeger(String(Math.max(adim, (d || 0) - adim)))}><Minus /></button>
        <label><span className="pn-gizli-etiket">{tur === "yuzde" ? "İndirim yüzdesi" : "İndirim TL"}</span>
          <input inputMode="decimal" value={deger} onChange={e => setDeger(e.target.value)} />{tur === "yuzde" ? "%" : "TL"}</label>
        <button type="button" className="pn-ikincil" aria-label="Artır" onClick={() => setDeger(String(Math.min(tur === "yuzde" ? 90 : 100000, (d || 0) + adim)))}><Plus /></button>
      </div>
      <p className="pn-not"><TriangleAlert aria-hidden="true" />Üstü çizili fiyat, ürünün son 30 günde satıldığı en düşük fiyat olmalı (yasal kural). Normal fiyat olarak Trendyol fiyatını kullanıyoruz; Trendyol'da daha ucuza sattıysan o fiyatı Ürünler bölümünden normal fiyat olarak yaz.</p>
    </fieldset>

    <fieldset className="pn-kutucuk pn-kampanya-form" disabled={bitti}>
      <div className="pn-baslik"><h2>3. Ürünler</h2>
        <button type="button" className="pn-yazi-dugme" onClick={() => setSecili(Object.fromEntries(satirlar.map(s => [s.product_id, !hepsi])))}>{hepsi ? "Hiçbirini seçme" : "Hepsini seç"}</button></div>
      <p className="pn-soluk">{seciliSatirlar.length} / {satirlar.length} ürün seçili · {seciliSatirlar.filter(s => s.elleVar).length} üründe elle fiyat.
        Her ürün toplu indirimi alır; maliyeti farklı olan üründe "Bu ürüne ayrı fiyat" deyip kampanya fiyatını yaz.</p>
      <ul className="pn-liste">{satirlar.map(s => <li key={s.product_id} className={"pn-kampanya-urun" + (s.on ? " secili" : "")}>
        <label className="pn-urun-satir">
          <input type="checkbox" checked={s.on} onChange={e => setSecili({ ...secili, [s.product_id]: e.target.checked })} />
          <img src={s.gorsel || `/urunler/${s.handle}/1.webp`} alt="" width={56} height={56} />
          <span><strong>{s.ad}</strong>
            <span className="pn-soluk">Normal: {tl(s.normal!)}{!s.yayinda && " · yayında değil"}</span>
            <b className={s.on && !s.gecerli ? "pn-uyari" : "pn-kampanya-fiyat"}>{!s.on ? "Kampanyada değil" : !s.gecerli ? "Fiyatı kontrol et" : `Kampanyada: ${tl(s.fiyat)} (%${s.oran}${s.elleVar ? ", elle" : ""})`}</b></span>
        </label>
        {s.on && <div className="pn-satir pn-elle">
          <button type="button" className={s.elleVar ? "pn-ikincil" : "pn-ana"} onClick={() => {
            const y = { ...elle }; if (s.elleVar) delete y[s.product_id]; else y[s.product_id] = String(hesapla(s.normal!)); setElle(y);
          }}>{s.elleVar ? "Toplu indirime dön" : "Bu ürüne ayrı fiyat"}</button>
          {s.elleVar && <label className="pn-elle-fiyat">Kampanya fiyatı<input inputMode="decimal" value={elle[s.product_id]} onChange={e => setElle({ ...elle, [s.product_id]: e.target.value })} /> TL</label>}
        </div>}
        {s.on && <NumaraSecimi tum={s.numaralar} secili={numSec[s.product_id]} degis={(n) => {
          const y = { ...numSec }; if (n) y[s.product_id] = n; else delete y[s.product_id]; setNumSec(y);
        }} />}
        {s.on && !s.gecerli && <p className="pn-uyari">Kampanya fiyatı normal fiyattan ({tl(s.normal!)}) düşük olmalı.</p>}
        {s.on && s.otuzGun && <p className="pn-dikkat-yazi">Son 30 günde bu ürün {tl(s.en_dusuk_30!)} fiyatla satıldı. Üstü çizili fiyat bundan yüksek olamaz; normal fiyatı düşür ya da kampanyayı ertele.</p>}
        {s.on && (mevcut?.urunler.find(x => x.product_id === s.product_id)?.diger_kampanyalar.length ?? 0) > 0 &&
          <p className="pn-soluk">Bu ürün "{mevcut!.urunler.find(x => x.product_id === s.product_id)!.diger_kampanyalar.join(", ")}" kampanyasında da var; düşük olan fiyat geçerli olur.</p>}
      </li>)}</ul>
    </fieldset>

    <fieldset className="pn-kutucuk pn-kampanya-form" disabled={bitti}>
      <h2>4. Sitede nasıl görünsün</h2>
      <label className="pn-sss-onay"><input type="checkbox" checked={serit} onChange={e => setSerit(e.target.checked)} />Ana sayfada kampanya şeridi</label>
      <label className="pn-sss-onay"><input type="checkbox" checked={geriSayim} onChange={e => setGeriSayim(e.target.checked)} />Geri sayım göster</label>
      <label className="pn-sss-onay"><input type="checkbox" checked={rozet} onChange={e => setRozet(e.target.checked)} />Ürün kartlarında indirim oranı rozeti</label>
      <p className="pn-soluk">Kampanyanın kendi sayfası her zaman açılır: /kampanya/{mevcut?.adres ?? "…"}</p>
    </fieldset>

    {hata && <p className="pn-uyari" role="alert">{hata}</p>}
    {bilgi && <p className="pn-iyi" role="status">{bilgi}</p>}
    {!bitti && <button className="pn-ana" disabled={mesgul || !seciliSatirlar.length}>{mesgul ? "Bekle…" : id ? "Değişiklikleri kaydet" : "Kampanyayı kaydet"}</button>}
    {mevcut?.durum === "yayinda" && <a className="pn-baglanti" href={"/kampanya/" + mevcut.adres} target="_blank" rel="noopener">Sitede gör</a>}
    {mevcut?.durum === "planlandi" && (silSor
      ? <div className="pn-onay"><p>Kampanya silinecek. Emin misin?</p><div className="pn-satir">
        <button type="button" className="pn-tehlike" disabled={mesgul} onClick={sil}>Evet, sil</button>
        <button type="button" className="pn-ikincil" onClick={() => setSilSor(false)}>Vazgeç</button></div></div>
      : <button type="button" className="pn-tehlike-cizgi" onClick={() => setSilSor(true)}>Kampanyayı sil</button>)}
  </form>;
}
