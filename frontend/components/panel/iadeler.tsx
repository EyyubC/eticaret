"use client";

import { useCallback, useEffect, useState } from "react";
import { Camera, ChevronLeft, Settings } from "lucide-react";
import { fotografYukle, tarih, tl, yonetim } from "../../lib/panel-api";

// İade ve numara değişimi talepleri (T-CL-016). Taslak: https://claude.ai/artifact/K1gmNR2J44fRp1MeonSXc3
// Akış: Yeni → Onaylandı (müşteri ürünü DHL ile yollar) → Ürün geldi → Tamamlandı (para iadesi / yeni numara kargoda)
// ya da Reddedildi (talep aşamasında ya da ürün geldikten sonra ürün geri gönderilerek).

type Durum = "bekliyor" | "onaylandi" | "ulasti" | "tamamlandi" | "reddedildi";
type Kalem = { ad: string; handle: string | null; gorsel: string | null; numara: string | null; adet: number; yeni_numara: string | null; birim_tutar: number; yeni_numara_stokta?: boolean | null };
type IadeOzeti = {
  id: string; no: string; siparis_no: number; tur: "iade" | "degisim"; durum: Durum; ad: string | null; eposta: string;
  tarih: string; sebep: string | null; sebep_adi: string | null; kalemler: Kalem[]; toplam: number;
};
type IadeDetayi = IadeOzeti & {
  aciklama: string | null; musteri_fotograflari: string[]; magaza_fotograflari: string[];
  urun_durumu: "sorunsuz" | "kullanilmis" | null; iade_tutari: number | null; kismi_sebep: string | null;
  red_asamasi: "talep" | "urun" | null; red_sebebi: string | null; takip_no: string | null; takip_linki: string | null;
  onay_tarihi: string | null; ulasti_tarihi: string | null; sonuc_tarihi: string | null;
  siparis: { no: number; teslim_tarihi: string | null; son_gun: string | null } | null;
  teslimden_once: boolean;
  caymada_iptal: boolean;
  kargo_ucreti: "magaza" | "musteri";
  odeme: { odenen: number; iade_edilen: number; iade_edilebilir: number; onerilen: number };
};
type Ayarlar = { sure_gun: number; degisim_kargo: "magaza" | "musteri"; iade_kargo: "magaza" | "musteri"; adres: string | null; gonderim_notu: string | null };

const DURUM_ADI: Record<Durum, string> = { bekliyor: "Yeni", onaylandi: "Onaylandı", ulasti: "Ürün geldi", tamamlandi: "Tamamlandı", reddedildi: "Reddedildi" };
const TUR_ADI = { iade: "İade", degisim: "Değişim" } as const;
const gun = (t: string | null) => (t ? new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) : "-");
const kalemYazi = (k: Kalem) => `${k.ad} · ${k.numara ?? ""}${k.yeni_numara ? " → " + k.yeni_numara : ""}${k.adet > 1 ? " ×" + k.adet : ""}`;

type Ortak = { oturumBitti: (e: unknown) => boolean };

function useIslem(oturumBitti: Ortak["oturumBitti"]) {
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  const calistir = useCallback(async (fn: () => Promise<void>) => {
    setMesgul(true); setHata("");
    try { await fn(); } catch (e) { if (!oturumBitti(e)) setHata((e as Error).message); } finally { setMesgul(false); }
  }, [oturumBitti]);
  return { mesgul, hata, calistir };
}

export function IadelerEkrani({ oturumBitti }: Ortak) {
  const [durum, setDurum] = useState<Durum>("bekliyor");
  const [acik, setAcik] = useState<string | null>(null);
  const [ayar, setAyar] = useState(false);
  const [veri, setVeri] = useState<IadeOzeti[] | null>(null);
  const [hata, setHata] = useState("");
  const yenile = useCallback(() => {
    setVeri(null);
    yonetim<{ talepler: IadeOzeti[] }>("/iadeler?durum=" + durum).then(v => { setVeri(v.talepler); setHata(""); })
      .catch((e: Error) => { if (!oturumBitti(e)) setHata(e.message); });
  }, [durum, oturumBitti]);
  useEffect(yenile, [yenile]);

  if (ayar) return <AyarlarEkrani geri={() => setAyar(false)} oturumBitti={oturumBitti} />;
  if (acik) return <IadeEkrani id={acik} geri={() => { setAcik(null); yenile(); }} oturumBitti={oturumBitti} />;
  return <section className="pn-bolum">
    <div className="pn-baslik"><h1>İadeler</h1>
      <button className="pn-ikincil" onClick={() => setAyar(true)}><Settings /> Ayarlar</button></div>
    <p className="pn-soluk">Müşteriler teslim aldıkları sipariş için iade ya da numara değişimi talebi açar. Her adımda müşteriye e-posta gider.</p>
    <div className="pn-cipler" role="tablist">
      {(Object.keys(DURUM_ADI) as Durum[]).map(d => <button key={d} role="tab" aria-selected={d === durum} onClick={() => setDurum(d)}>{DURUM_ADI[d]}</button>)}
    </div>
    {hata && <p className="pn-uyari">{hata}</p>}
    {!veri ? <p className="pn-soluk">Yükleniyor…</p>
      : veri.length === 0 ? <p className="pn-soluk">Bu bölümde talep yok.</p>
      : <ul className="pn-liste">{veri.map(t => <li key={t.id} className="pn-siparis">
        <button className="pn-siparis-ac" onClick={() => setAcik(t.id)}>
          <span className="pn-satir pn-soluk"><span>{t.no} · {TUR_ADI[t.tur]}</span><span>{tarih(t.tarih)}</span></span>
          <strong>{t.kalemler.map(kalemYazi).join(", ")}</strong>
          <span className="pn-satir"><span>#{t.siparis_no} · {t.ad ?? t.eposta}</span><span>{t.sebep_adi}</span></span>
        </button>
      </li>)}</ul>}
  </section>;
}

function Fotograflar({ adresler, baslik }: { adresler: string[]; baslik: string }) {
  if (!adresler.length) return null;
  return <div className="pn-bilgi"><h2>{baslik}</h2>
    <div className="pn-iade-fotolar">{adresler.map(u => <a key={u} href={u} target="_blank" rel="noopener"><img src={u} alt={baslik} width={88} height={88} /></a>)}</div>
  </div>;
}

// Telefonda kamerayla çekilen fotoğraflar küçültülüp yüklenir; adresleri işleme eklenir.
function FotografSec({ adresler, setAdresler, oturumBitti }: Ortak & { adresler: string[]; setAdresler: (a: string[]) => void }) {
  const { mesgul, hata, calistir } = useIslem(oturumBitti);
  return <div className="pn-iade-foto-sec">
    <label className="pn-ikincil pn-iade-foto-dugme"><Camera /> {mesgul ? "Yükleniyor…" : "Fotoğraf çek / seç"}
      <input type="file" accept="image/*" multiple hidden disabled={mesgul} onChange={e => {
        const f = [...(e.target.files ?? [])]; e.target.value = "";
        if (f.length) calistir(async () => setAdresler([...adresler, ...(await fotografYukle(f.slice(0, 12 - adresler.length)))]));
      }} /></label>
    {adresler.length > 0 && <div className="pn-iade-fotolar">{adresler.map(u => <button key={u} type="button" onClick={() => setAdresler(adresler.filter(x => x !== u))} aria-label="Fotoğrafı kaldır">
      <img src={u} alt="" width={64} height={64} /></button>)}</div>}
    {hata && <p className="pn-uyari" role="alert">{hata}</p>}
  </div>;
}

function IadeEkrani({ id, geri, oturumBitti }: Ortak & { id: string; geri: () => void }) {
  const [t, setT] = useState<IadeDetayi | null>(null);
  const [yukHata, setYukHata] = useState("");
  const { mesgul, hata, calistir } = useIslem(oturumBitti);
  const [sebep, setSebep] = useState("");
  const [takip, setTakip] = useState("");
  const [fotolar, setFotolar] = useState<string[]>([]);
  const [urunDurumu, setUrunDurumu] = useState<"sorunsuz" | "kullanilmis">("sorunsuz");
  const [tutar, setTutar] = useState("");
  const [kismi, setKismi] = useState(false);
  const [ret, setRet] = useState(false);

  useEffect(() => {
    yonetim<{ talep: IadeDetayi }>(`/iadeler/${id}`).then(v => setT(v.talep)).catch((e: Error) => { if (!oturumBitti(e)) setYukHata(e.message); });
  }, [id, oturumBitti]);
  useEffect(() => { if (t) { setTutar(String(t.odeme.onerilen)); setKismi(t.urun_durumu === "kullanilmis"); } }, [t?.id, t?.durum]); // eslint-disable-line react-hooks/exhaustive-deps

  const yap = (govde: object) => calistir(async () => {
    setT((await yonetim<{ talep: IadeDetayi }>(`/iadeler/${id}`, govde)).talep);
    setSebep(""); setTakip(""); setFotolar([]); setRet(false);
  });
  const geriDugme = <button className="pn-geri" onClick={geri}><ChevronLeft /> İadeler</button>;
  if (yukHata) return <section className="pn-bolum">{geriDugme}<p className="pn-uyari">{yukHata}</p></section>;
  if (!t) return <p className="pn-soluk">Yükleniyor…</p>;

  const tutarSayi = Number(tutar.replace(",", "."));
  const kismiMi = kismi && tutarSayi < t.odeme.onerilen;
  return <section className="pn-bolum">
    {geriDugme}
    <div className="pn-baslik"><h1>{t.no} · {TUR_ADI[t.tur]}</h1><span className={"pn-etiket iade-" + t.durum}>{DURUM_ADI[t.durum]}</span></div>
    <div className="pn-kutucuk">
      {t.kalemler.map((k, i) => <div key={i} className="pn-urun-satir">
        {(k.gorsel || k.handle) && <img src={k.gorsel || `/urunler/${k.handle}/1.webp`} alt="" width={56} height={56} />}
        <div><strong>{k.ad}</strong>
          <span>Aldığı: {k.numara}{k.yeni_numara ? ` · İstediği: ${k.yeni_numara}${k.yeni_numara_stokta === false ? " (stokta yok)" : k.yeni_numara_stokta ? " (stokta)" : ""}` : ""} · {k.adet} adet · {tl(k.birim_tutar)}</span></div>
      </div>)}
    </div>
    <div className="pn-bilgi"><h2>Sebep: {t.sebep_adi ?? "Belirtilmedi"}</h2>
      {t.aciklama ? <p>“{t.aciklama}”</p> : <p className="pn-soluk">Açıklama yazmadı.</p>}
      <p className="pn-soluk">Sipariş #{t.siparis_no} · teslim {gun(t.siparis?.teslim_tarihi ?? null)} · son gün {gun(t.siparis?.son_gun ?? null)}<br />
        {t.ad ?? "Müşteri"} · {t.eposta} · talep {tarih(t.tarih)}<br />
        Geri gönderim kargo ücreti: {t.kargo_ucreti === "magaza" ? "mağaza öder" : "müşteri öder"}</p>
      {t.teslimden_once && t.tur === "iade" && <p>Bu cayma bildirimi teslimattan önce geldi. Geri ödeme için 14 günlük süre bildirim tarihinde başlar.</p>}
    </div>
    <Fotograflar adresler={t.musteri_fotograflari} baslik="Müşterinin fotoğrafları" />
    <Fotograflar adresler={t.magaza_fotograflari} baslik="Ürün gelince çektiğin fotoğraflar" />
    {t.urun_durumu && <p className="pn-soluk">Ürün {gun(t.ulasti_tarihi)} tarihinde geldi · {t.urun_durumu === "sorunsuz" ? "sorunsuz (stoğa geri eklendi)" : "kullanılmış"}</p>}

    {t.durum === "tamamlandi" && <div className="pn-onay"><p>{t.tur === "iade"
      ? `${tl(t.iade_tutari ?? 0)} iade edildi${t.kismi_sebep ? ` (kısmi: ${t.kismi_sebep})` : ""}.`
      : `Yeni numara kargoya verildi. DHL ${t.takip_no}`}</p>
      {t.takip_linki && <a className="pn-baglanti" href={t.takip_linki} target="_blank" rel="noopener">DHL'de takip et</a>}</div>}
    {t.durum === "reddedildi" && <div className="pn-onay"><p>{t.red_asamasi === "urun" ? "Ürün geldikten sonra reddedildi, müşteriye geri gönderildi." : "Talep reddedildi."} Sebep: {t.red_sebebi}</p>
      {t.takip_linki && <a className="pn-baglanti" href={t.takip_linki} target="_blank" rel="noopener">Geri gönderimi DHL'de takip et</a>}</div>}

    {hata && <p className="pn-uyari" role="alert">{hata}</p>}

    {t.caymada_iptal && (t.durum === "bekliyor" || t.durum === "onaylandi") &&
      <button className="pn-tehlike" disabled={mesgul} onClick={() => {
        if (window.confirm("Siparişi iptal edip geri ödemeyi başlatmak istiyor musun?")) yap({ islem: "caymada_iptal" });
      }}>Siparişi iptal et ve iadeyi işle</button>}
    {t.durum === "bekliyor" && !t.caymada_iptal && (ret
      ? <form className="pn-form" onSubmit={e => { e.preventDefault(); yap({ islem: "reddet", sebep }); }}>
        <label>Red sebebi (müşteriye e-postayla gider)<textarea rows={3} value={sebep} onChange={e => setSebep(e.target.value)} /></label>
        <div className="pn-satir"><button className="pn-tehlike" disabled={mesgul || sebep.trim().length < 5}>Talebi reddet</button>
          <button type="button" className="pn-ikincil" onClick={() => setRet(false)}>Vazgeç</button></div>
      </form>
      : <>
        <button className="pn-ana" disabled={mesgul} onClick={() => yap({ islem: "onayla" })}>Onayla</button>
        <span className="pn-soluk">Onaylayınca müşteriye ürünü DHL ile nasıl göndereceği e-postayla gider.</span>
        <button className="pn-tehlike-cizgi" onClick={() => setRet(true)}>Reddet (sebep yaz)</button>
      </>)}

    {t.durum === "onaylandi" && !t.caymada_iptal && <form className="pn-form" onSubmit={e => { e.preventDefault(); yap({ islem: "ulasti", urun_durumu: urunDurumu, fotograflar: fotolar }); }}>
      <h2>Ürün sana ulaştı mı?</h2>
      <span className="pn-soluk">Tabanın ve kutunun fotoğrafını çek. Tartışma olursa kanıt olur.</span>
      <FotografSec adresler={fotolar} setAdresler={setFotolar} oturumBitti={oturumBitti} />
      <div className="pn-cipler" role="radiogroup" aria-label="Ürünün durumu">
        <button type="button" role="radio" aria-checked={urunDurumu === "sorunsuz"} aria-selected={urunDurumu === "sorunsuz"} onClick={() => setUrunDurumu("sorunsuz")}>Sorunsuz</button>
        <button type="button" role="radio" aria-checked={urunDurumu === "kullanilmis"} aria-selected={urunDurumu === "kullanilmis"} onClick={() => setUrunDurumu("kullanilmis")}>Kullanılmış</button>
      </div>
      <button className="pn-ana" disabled={mesgul}>Ürün ulaştı</button>
    </form>}

    {t.durum === "ulasti" && !ret && <>
      {t.tur === "iade" ? <form className="pn-form" onSubmit={e => { e.preventDefault(); yap({ islem: "para_iadesi", tutar: tutarSayi, ...(kismiMi ? { sebep } : {}) }); }}>
        <h2>Para iadesi</h2>
        <span className="pn-soluk">Ödenen {tl(t.odeme.odenen)}{t.odeme.iade_edilen ? ` · daha önce iade edilen ${tl(t.odeme.iade_edilen)}` : ""}</span>
        <div className="pn-cipler" role="radiogroup" aria-label="İade tutarı">
          <button type="button" role="radio" aria-checked={!kismi} aria-selected={!kismi} onClick={() => { setKismi(false); setTutar(String(t.odeme.onerilen)); }}>Tamamı · {tl(t.odeme.onerilen)}</button>
          <button type="button" role="radio" aria-checked={kismi} aria-selected={kismi} onClick={() => setKismi(true)}>Kısmi</button>
        </div>
        {kismi && <>
          <label>İade edilecek tutar (TL)<input inputMode="decimal" value={tutar} onChange={e => setTutar(e.target.value)} /></label>
          <span className="pn-soluk">Örnek: {tl(t.odeme.onerilen)} yerine 800 TL iade edersen müşteriye 800 TL döner, kalan sende kalır.</span>
          <label>Kısmi iade sebebi (müşteriye fotoğraflarınla gider)<textarea rows={3} value={sebep} onChange={e => setSebep(e.target.value)} placeholder="Ör. Tabanda belirgin aşınma var" /></label>
        </>}
        <button className="pn-ana" disabled={mesgul || !(tutarSayi > 0) || tutarSayi > t.odeme.iade_edilebilir || (kismiMi && sebep.trim().length < 5)}>
          {mesgul ? "Bekle…" : `${tl(tutarSayi || 0)} para iadesi yap`}</button>
        <span className="pn-soluk">Para, müşterinin ödediği karta geri gider (bankaya göre birkaç iş günü). Ödeme sistemi bağlanana kadar deneme modunda çalışır, gerçek para hareket etmez.</span>
      </form>
      : <form className="pn-form" onSubmit={e => { e.preventDefault(); yap({ islem: "degisim_kargola", takip_no: takip }); }}>
        <h2>Yeni numarayı kargoya ver</h2>
        <label>DHL takip numarası<input value={takip} onChange={e => setTakip(e.target.value)} autoComplete="off" /></label>
        <button className="pn-ana" disabled={mesgul || takip.trim().length < 6}>Yeni numara kargoya verildi</button>
      </form>}
      <button className="pn-tehlike-cizgi" onClick={() => setRet(true)}>İadeyi reddet ve ürünü geri gönder</button>
    </>}

    {t.durum === "ulasti" && ret && <form className="pn-form" onSubmit={e => { e.preventDefault(); yap({ islem: "geri_gonder", sebep, takip_no: takip, fotograflar: fotolar }); }}>
      <h2>İadeyi reddet</h2>
      <span className="pn-soluk">Ürün müşteriye geri gönderilir, para iade edilmez. Müşteri itiraz ederse Tüketici Hakem Heyeti'ne başvurabilir; fotoğrafların kanıt olur. Daha güvenli yol kısmi iadedir.</span>
      <label>Red sebebi<textarea rows={3} value={sebep} onChange={e => setSebep(e.target.value)} placeholder="Ör. Ürün giyilmiş, taban aşınmış" /></label>
      {t.magaza_fotograflari.length === 0 && <FotografSec adresler={fotolar} setAdresler={setFotolar} oturumBitti={oturumBitti} />}
      <label>Geri gönderimin DHL takip numarası<input value={takip} onChange={e => setTakip(e.target.value)} autoComplete="off" /></label>
      <div className="pn-satir">
        <button className="pn-tehlike" disabled={mesgul || sebep.trim().length < 5 || takip.trim().length < 6 || (t.magaza_fotograflari.length + fotolar.length) === 0}>Reddet ve geri gönder</button>
        <button type="button" className="pn-ikincil" onClick={() => setRet(false)}>Vazgeç</button>
      </div>
    </form>}
  </section>;
}

function AyarlarEkrani({ geri, oturumBitti }: Ortak & { geri: () => void }) {
  const [a, setA] = useState<Ayarlar | null>(null);
  const [enAz, setEnAz] = useState(14);
  const [bilgi, setBilgi] = useState("");
  const { mesgul, hata, calistir } = useIslem(oturumBitti);
  useEffect(() => {
    calistir(async () => { const v = await yonetim<{ ayarlar: Ayarlar; yasal_en_az_gun: number }>("/iade-ayarlari"); setA(v.ayarlar); setEnAz(v.yasal_en_az_gun); });
  }, [calistir]);
  if (!a) return <section className="pn-bolum">{hata ? <p className="pn-uyari">{hata}</p> : <p className="pn-soluk">Yükleniyor…</p>}</section>;
  const kargo = <label>Değişimde geri kargo ücreti
    <select value={a.degisim_kargo} onChange={e => setA({ ...a, degisim_kargo: e.target.value as Ayarlar["degisim_kargo"] })}>
      <option value="magaza">Mağaza öder</option><option value="musteri">Müşteri öder</option></select></label>;
  return <section className="pn-bolum">
    <button className="pn-geri" onClick={geri}><ChevronLeft /> İadeler</button>
    <div className="pn-baslik"><h1>İade ayarları</h1></div>
    <form className="pn-form" onSubmit={e => { e.preventDefault(); setBilgi(""); calistir(async () => {
      setA((await yonetim<{ ayarlar: Ayarlar }>("/iade-ayarlari", { ...a, sure_gun: Number(a.sure_gun) })).ayarlar); setBilgi("Kaydedildi");
    }); }}>
      <label>İade / değişim süresi (gün, teslimden itibaren)
        <input type="number" min={enAz} max={365} value={a.sure_gun} onChange={e => setA({ ...a, sure_gun: e.target.value as unknown as number })} /></label>
      <span className="pn-soluk">Yasal alt sınır {enAz} gün. Daha uzun verebilirsin, daha kısa olamaz.</span>
      {kargo}
      <span className="pn-soluk">Müşteri ürünü senin belirttiğin kargoyla (DHL) gönderirse yönetmelik gereği iade kargo ücreti müşteriden alınamaz. Kusurlu ya da yanlış ürün gelmişse ücreti her zaman mağaza öder.</span>
      <label>Geri gönderim adresi<textarea rows={3} value={a.adres ?? ""} onChange={e => setA({ ...a, adres: e.target.value })} /></label>
      <label>DHL gönderim notu (anlaşmalı iade kodu varsa)<textarea rows={2} value={a.gonderim_notu ?? ""} onChange={e => setA({ ...a, gonderim_notu: e.target.value })} /></label>
      <button className="pn-ana" disabled={mesgul}>Kaydet</button>
      {bilgi && <p className="pn-iyi" role="status">{bilgi}</p>}
      {hata && <p className="pn-uyari" role="alert">{hata}</p>}
    </form>
  </section>;
}
