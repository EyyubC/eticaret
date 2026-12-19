"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, ChevronLeft, LayoutDashboard, LogOut, Mail, MessageCircleQuestion, Package, Plus, RotateCcw, Settings, ShoppingBag, Star, Tag, Truck } from "lucide-react";
import { EpostaAyarlari } from "./eposta-ayarlari";
import { IadelerEkrani } from "./iadeler";
import { KampanyalarEkrani } from "./kampanyalar";
import { RaporlarEkrani } from "./raporlar";
import { SirketBilgileriEkrani } from "./sirket-bilgileri";
import { UrunFormu } from "./urun-formu";
import {
  ASAMA_ADI, URUN_DURUMU, cikis, giris, ilkKurulum, kapak, kuruluMu, oturum, tarih, tl, yonetim,
  type Asama, type UrunDurumu, type EpostaListesi, type Ozet, type PanelUrun, type PanelYorum, type SiparisDetayi, type SiparisOzeti, type Soru,
} from "../../lib/panel-api";

type Ekran = "ozet" | "siparisler" | "urunler" | "kampanyalar" | "sorular" | "yorumlar" | "iadeler" | "epostalar" | "raporlar" | "sirket";

// Mağaza sahibinin paneli: telefonda alttaki sekmelerle, bilgisayarda aynı düzenle çalışır.
export function Panel() {
  const [durum, setDurum] = useState<"yukleniyor" | "kurulum" | "giris" | "acik" | "hata">("yukleniyor");
  const [hata, setHata] = useState("");
  const [ekran, setEkran] = useState<Ekran>("ozet");
  const [siparisId, setSiparisId] = useState<string | null>(null);
  const [sekme, setSekme] = useState<Asama>("yeni");

  const basla = useCallback(() => {
    setDurum("yukleniyor");
    if (oturum()) return setDurum("acik");
    kuruluMu().then(k => setDurum(k ? "giris" : "kurulum"))
      .catch((e: Error) => { setHata(e.message); setDurum("hata"); });
  }, []);
  useEffect(basla, [basla]);

  const oturumBitti = useCallback((e: unknown) => {
    if ((e as { durum?: number })?.durum === 401) { setDurum("giris"); return true; }
    return false;
  }, []);

  if (durum === "yukleniyor") return <div className="pn-tam"><p>Panel açılıyor…</p></div>;
  if (durum === "hata") return <div className="pn-tam"><div className="pn-kutu">
    <h1>Mağaza sunucusuna ulaşılamadı</h1><p>{hata}</p><p>Mağaza.cmd penceresinin açık olduğundan emin ol.</p>
    <button className="pn-ana" onClick={basla}>Yeniden dene</button></div></div>;
  if (durum === "kurulum" || durum === "giris") return <Giris ilk={durum === "kurulum"} bitti={() => setDurum("acik")} />;

  const git = (e: Ekran) => { setEkran(e); setSiparisId(null); };
  return <div className="pn">
    <header className="pn-ust">
      <strong>Mağaza paneli</strong>
      <nav className="pn-menu" aria-label="Panel bölümleri">
        <SekmeDugme ad="Özet" simge={<LayoutDashboard />} aktif={ekran === "ozet"} tikla={() => git("ozet")} />
        <SekmeDugme ad="Siparişler" simge={<ShoppingBag />} aktif={ekran === "siparisler"} tikla={() => git("siparisler")} />
        <SekmeDugme ad="Ürünler" simge={<Package />} aktif={ekran === "urunler"} tikla={() => git("urunler")} />
        <SekmeDugme ad="Kampanya" simge={<Tag />} aktif={ekran === "kampanyalar"} tikla={() => git("kampanyalar")} />
        <SekmeDugme ad="Sorular" simge={<MessageCircleQuestion />} aktif={ekran === "sorular"} tikla={() => git("sorular")} />
        <SekmeDugme ad="Yorumlar" simge={<Star />} aktif={ekran === "yorumlar"} tikla={() => git("yorumlar")} />
        <SekmeDugme ad="İadeler" simge={<RotateCcw />} aktif={ekran === "iadeler"} tikla={() => git("iadeler")} />
      </nav>
      <button className="pn-cikis pn-eposta" onClick={() => git("raporlar")} aria-label="Raporlar" aria-current={ekran === "raporlar" ? "page" : undefined}><BarChart3 /></button>
      <button className="pn-cikis pn-eposta" onClick={() => git("sirket")} aria-label="Şirket bilgileri" aria-current={ekran === "sirket" ? "page" : undefined}><Settings /></button>
      <button className="pn-cikis pn-eposta" onClick={() => git("epostalar")} aria-label="Giden e-postalar" aria-current={ekran === "epostalar" ? "page" : undefined}><Mail /></button>
      <button className="pn-cikis" onClick={() => { cikis(); setDurum("giris"); }} aria-label="Çıkış yap"><LogOut /></button>
    </header>
    <main className="pn-govde">
      {siparisId ? <SiparisEkrani id={siparisId} geri={() => setSiparisId(null)} oturumBitti={oturumBitti} />
        : ekran === "ozet" ? <OzetEkrani ac={setSiparisId} git={(s) => { setSekme(s); git("siparisler"); }} soruya={() => git("sorular")} yoruma={() => git("yorumlar")} iadeye={() => git("iadeler")} oturumBitti={oturumBitti} />
        : ekran === "siparisler" ? <SiparislerEkrani sekme={sekme} setSekme={setSekme} ac={setSiparisId} oturumBitti={oturumBitti} />
        : ekran === "urunler" ? <UrunlerEkrani oturumBitti={oturumBitti} />
        : ekran === "kampanyalar" ? <KampanyalarEkrani oturumBitti={oturumBitti} />
        : ekran === "epostalar" ? <EpostalarEkrani oturumBitti={oturumBitti} />
        : ekran === "raporlar" ? <RaporlarEkrani oturumBitti={oturumBitti} />
        : ekran === "sirket" ? <SirketBilgileriEkrani oturumBitti={oturumBitti} />
        : ekran === "yorumlar" ? <YorumlarEkrani oturumBitti={oturumBitti} />
        : ekran === "iadeler" ? <IadelerEkrani oturumBitti={oturumBitti} />
        : <SorularEkrani oturumBitti={oturumBitti} />}
    </main>
  </div>;
}

function SekmeDugme({ ad, simge, aktif, tikla }: { ad: string; simge: React.ReactNode; aktif: boolean; tikla: () => void }) {
  return <button aria-current={aktif ? "page" : undefined} onClick={tikla}>{simge}<span>{ad}</span></button>;
}

// Veri getir; hata olursa göster, oturum düştüyse giriş ekranına dön.
function useVeri<T>(getir: () => Promise<T>, oturumBitti: (e: unknown) => boolean, bag: unknown[] = []) {
  const [veri, setVeri] = useState<T | null>(null);
  const [hata, setHata] = useState("");
  const yenile = useCallback(() => {
    getir().then(v => { setVeri(v); setHata(""); })
      .catch((e: Error) => { if (!oturumBitti(e)) setHata(e.message); });
  }, bag); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(yenile, [yenile]);
  return { veri, setVeri, hata, yenile };
}

function Giris({ ilk, bitti }: { ilk: boolean; bitti: () => void }) {
  const [eposta, setEposta] = useState("");
  const [sifre, setSifre] = useState("");
  const [sifre2, setSifre2] = useState("");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  async function gonder(e: React.FormEvent) {
    e.preventDefault(); setHata("");
    if (ilk && sifre !== sifre2) return setHata("Şifreler aynı değil");
    setMesgul(true);
    try { await (ilk ? ilkKurulum(eposta, sifre) : giris(eposta, sifre)); bitti(); }
    catch (x) { setHata((x as Error).message); }
    finally { setMesgul(false); }
  }
  return <div className="pn-tam"><form className="pn-kutu" onSubmit={gonder}>
    <h1>{ilk ? "Paneli kur" : "Panele giriş"}</h1>
    {ilk && <p>İlk kez açıyorsun. Panele girerken kullanacağın e-postayı ve şifreyi belirle. Şifreyi bir yere not et.</p>}
    <label>E-posta<input type="email" autoComplete="username" required value={eposta} onChange={e => setEposta(e.target.value)} /></label>
    <label>Şifre{ilk && " (en az 8 karakter)"}<input type="password" autoComplete={ilk ? "new-password" : "current-password"} required minLength={ilk ? 8 : 1} value={sifre} onChange={e => setSifre(e.target.value)} /></label>
    {ilk && <label>Şifre (tekrar)<input type="password" autoComplete="new-password" required value={sifre2} onChange={e => setSifre2(e.target.value)} /></label>}
    {hata && <p className="pn-uyari" role="alert">{hata}</p>}
    <button className="pn-ana" disabled={mesgul}>{mesgul ? "Bekle…" : ilk ? "Kur ve gir" : "Giriş yap"}</button>
  </form></div>;
}

type Ortak = { oturumBitti: (e: unknown) => boolean };

function OzetEkrani({ ac, git, soruya, yoruma, iadeye, oturumBitti }: Ortak & { ac: (id: string) => void; git: (s: Asama) => void; soruya: () => void; yoruma: () => void; iadeye: () => void }) {
  const { veri: o, hata } = useVeri(() => yonetim<Ozet>("/ozet"), oturumBitti);
  if (hata) return <p className="pn-uyari">{hata}</p>;
  if (!o) return <p className="pn-soluk">Yükleniyor…</p>;
  const bugun = new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
  return <section className="pn-bolum">
    <div className="pn-baslik"><h1>Bugün</h1><span className="pn-soluk">{bugun}</span></div>
    <div className="pn-kartlar">
      <button className="pn-sayi vurgulu" onClick={() => git("yeni")}><b>{o.sayilar.yeni}</b>Yeni sipariş</button>
      <button className="pn-sayi" onClick={() => git("hazirlaniyor")}><b>{o.sayilar.hazirlaniyor}</b>Kargoya verilecek</button>
      <div className="pn-satis">
        <div><span>Bugünkü satış</span><b>{tl(o.satis.bugun)}</b><span className="pn-soluk">{o.satis.bugun_adet} sipariş</span></div>
        <div className="pn-sag"><span>Bu hafta {tl(o.satis.hafta)}</span><span>Bu ay {tl(o.satis.ay)}</span>
          {!!o.satis.deneme_ay && <span className="pn-soluk">Bu ay {o.satis.deneme_ay} deneme siparişi sayılmadı</span>}</div>
      </div>
      <button className="pn-sayi" onClick={() => git("kargoda")}><b>{o.sayilar.kargoda}</b>Kargoda</button>
      <button className="pn-sayi" onClick={soruya}><b>{o.sayilar.bekleyen_soru}</b>Cevap bekleyen soru</button>
      <button className="pn-sayi" onClick={yoruma}><b>{o.sayilar.bekleyen_yorum ?? 0}</b>Onay bekleyen yorum</button>
      <button className="pn-sayi" onClick={iadeye}><b>{o.sayilar.bekleyen_iade ?? 0}</b>İşlem bekleyen iade</button>
    </div>
    <h2>Dikkat isteyenler</h2>
    {o.dikkat.length === 0 ? <p className="pn-soluk">Şu an geciken sipariş yok.</p>
      : <ul className="pn-liste">{o.dikkat.map(d => <li key={d.id}>
        <button className="pn-dikkat" onClick={() => ac(d.id)}>#{d.no} · {d.musteri} · son kargo günü {new Date(d.son_kargo_tarihi).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}</button>
      </li>)}</ul>}
  </section>;
}

const SEKMELER: Asama[] = ["yeni", "hazirlaniyor", "kargoda", "teslim", "iptal"];

function SiparislerEkrani({ sekme, setSekme, ac, oturumBitti }: Ortak & { sekme: Asama; setSekme: (s: Asama) => void; ac: (id: string) => void }) {
  const { veri, hata, yenile } = useVeri(
    () => yonetim<{ sayilar: Record<Asama, number>; siparisler: SiparisOzeti[] }>("/siparisler?sekme=" + sekme), oturumBitti, [sekme]);
  const [islem, setIslem] = useState<string | null>(null);
  const [islemHata, setIslemHata] = useState("");
  async function onayla(id: string) {
    setIslem(id); setIslemHata("");
    try { await yonetim(`/siparisler/${id}`, { islem: "onayla" }); yenile(); }
    catch (e) { if (!oturumBitti(e)) setIslemHata((e as Error).message); }
    finally { setIslem(null); }
  }
  return <section className="pn-bolum">
    <div className="pn-baslik"><h1>Siparişler</h1></div>
    <div className="pn-cipler" role="tablist">
      {SEKMELER.map(s => <button key={s} role="tab" aria-selected={s === sekme} onClick={() => setSekme(s)}>
        {ASAMA_ADI[s]}{veri && veri.sayilar[s] ? " " + veri.sayilar[s] : ""}</button>)}
    </div>
    {(hata || islemHata) && <p className="pn-uyari" role="alert">{hata || islemHata}</p>}
    {!veri ? <p className="pn-soluk">Yükleniyor…</p>
      : veri.siparisler.length === 0 ? <p className="pn-soluk">Bu bölümde sipariş yok.</p>
      : <ul className="pn-liste">{veri.siparisler.map(s => <li key={s.id} className="pn-siparis">
        <button className="pn-siparis-ac" onClick={() => ac(s.id)}>
          <span className="pn-satir pn-soluk"><span>#{s.no} · {tarih(s.tarih)}</span>{s.gecikiyor && <span className="pn-gec">Kargo günü yaklaştı</span>}</span>
          <strong>{s.urunler.map(u => `${u.ad} · ${u.secenek}${u.adet > 1 ? " ×" + u.adet : ""}`).join(", ")}</strong>
          <span className="pn-satir"><span>{s.musteri}{s.sehir ? " · " + s.sehir : ""}</span><b>{tl(s.toplam)}</b></span>
          {s.takip_no && <span className="pn-soluk">DHL {s.takip_no}</span>}
        </button>
        {s.asama === "yeni" && <button className="pn-ana" disabled={islem === s.id} onClick={() => onayla(s.id)}>
          {islem === s.id ? "Bekle…" : "Siparişi onayla, hazırla"}</button>}
        {s.asama === "hazirlaniyor" && <button className="pn-ikincil" onClick={() => ac(s.id)}><Truck /> Kargoya ver</button>}
      </li>)}</ul>}
  </section>;
}

const ADIMLAR: Asama[] = ["yeni", "hazirlaniyor", "kargoda", "teslim"];

function SiparisEkrani({ id, geri, oturumBitti }: Ortak & { id: string; geri: () => void }) {
  const { veri, setVeri, hata } = useVeri(async () => (await yonetim<{ siparis: SiparisDetayi }>(`/siparisler/${id}`)).siparis, oturumBitti, [id]);
  const [takip, setTakip] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [islemHata, setIslemHata] = useState("");
  const [iptalSor, setIptalSor] = useState(false);
  useEffect(() => { if (veri?.takip_no) setTakip(veri.takip_no); }, [veri?.takip_no]);

  async function yap(islem: string, ek: Record<string, string> = {}) {
    setMesgul(true); setIslemHata("");
    try { setVeri((await yonetim<{ siparis: SiparisDetayi }>(`/siparisler/${id}`, { islem, ...ek })).siparis); setIptalSor(false); }
    catch (e) { if (!oturumBitti(e)) setIslemHata((e as Error).message); }
    finally { setMesgul(false); }
  }
  if (hata) return <section className="pn-bolum"><button className="pn-geri" onClick={geri}><ChevronLeft /> Siparişler</button><p className="pn-uyari">{hata}</p></section>;
  if (!veri) return <p className="pn-soluk">Yükleniyor…</p>;
  const s = veri;
  const sira = ADIMLAR.indexOf(s.asama);
  return <section className="pn-bolum">
    <button className="pn-geri" onClick={geri}><ChevronLeft /> Siparişler</button>
    <div className="pn-baslik"><h1>#{s.no}</h1><span className={"pn-etiket " + s.asama}>{ASAMA_ADI[s.asama]}</span></div>
    {s.asama !== "iptal" && <ol className="pn-adimlar">{ADIMLAR.map((a, i) => <li key={a} className={i <= sira ? "tamam" : ""}>{ASAMA_ADI[a]}</li>)}</ol>}
    <div className="pn-kutucuk">
      {s.urunler.map((u, i) => <div key={i} className="pn-urun-satir">
        {(u.gorsel || u.handle) && <img src={u.gorsel || `/urunler/${u.handle}/1.webp`} alt="" width={56} height={56} />}
        <div><strong>{u.ad}</strong><span>{u.secenek} · {u.adet} adet · {tl(u.birim_fiyat)}</span></div>
      </div>)}
      <span className="pn-soluk">Ürünler {tl(s.ara_toplam)} · Kargo {tl(s.kargo)} · <b>Toplam {tl(s.toplam)}</b></span>
    </div>
    <div className="pn-bilgi"><h2>Teslimat</h2>
      <p>{s.adres.ad}{s.adres.telefon ? " · " + s.adres.telefon : ""}<br />{s.adres.satir}<br />
        {[s.adres.ilce, s.adres.il, s.adres.posta_kodu].filter(Boolean).join(" / ")}</p>
      <p className="pn-soluk">{s.eposta}</p>
    </div>
    <div className="pn-bilgi"><h2>Ödeme</h2><p>{s.deneme ? "Deneme ödemesi (karttan para alınmadı)" : "Kartla ödendi"} · {tarih(s.tarih)}</p>
      {!!s.iade_tutari && <p>İade edilen: {tl(s.iade_tutari)}</p>}
      <p className="pn-soluk">{s.sozlesme_onayi
        ? `Ön bilgilendirme ve mesafeli satış sözleşmesi onaylandı · ${tarih(s.sozlesme_onayi.zaman)} · metin sürümü ${s.sozlesme_onayi.surum}`
        : "Sözleşme onayı kaydı yok (bu kayıt 19 Aralık 2026'dan önceki siparişlerde tutulmuyordu)."}</p>
      {s.asama !== "iptal" && s.asama !== "teslim" && s.asama !== "kargoda" && <p className="pn-soluk">
        En geç {new Date(s.son_kargo_tarihi).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })} kargoya verilmeli.</p>}
    </div>
    {islemHata && <p className="pn-uyari" role="alert">{islemHata}</p>}
    {s.asama === "yeni" && <button className="pn-ana" disabled={mesgul} onClick={() => yap("onayla")}>Siparişi onayla, hazırlamaya başla</button>}
    {(s.asama === "yeni" || s.asama === "hazirlaniyor" || s.asama === "kargoda") && <form className="pn-form" onSubmit={e => { e.preventDefault(); yap("kargola", { takip_no: takip }); }}>
      <label>DHL takip numarası<input value={takip} onChange={e => setTakip(e.target.value)} placeholder="DHL'in verdiği gönderi numarası" inputMode="text" autoComplete="off" /></label>
      <button className={s.asama === "kargoda" ? "pn-ikincil" : "pn-ana"} disabled={mesgul || takip.trim().length < 6}>
        {s.asama === "kargoda" ? "Takip numarasını düzelt" : "Kargoya verildi olarak işaretle"}</button>
      <span className="pn-soluk">Müşteri sipariş takibi sayfasında bu numarayı ve DHL bağlantısını görür.</span>
    </form>}
    {s.takip_linki && <a className="pn-baglanti" href={s.takip_linki} target="_blank" rel="noopener">DHL'de takip et</a>}
    {s.asama === "kargoda" && <button className="pn-ikincil" disabled={mesgul} onClick={() => yap("teslim")}>Teslim edildi</button>}
    {(s.asama === "yeni" || s.asama === "hazirlaniyor") && (iptalSor
      ? <div className="pn-onay"><p>Sipariş iptal edilecek, ödeme müşteriye iade edilecek. Emin misin?</p>
        <div className="pn-satir"><button className="pn-tehlike" disabled={mesgul} onClick={() => yap("iptal")}>Evet, iptal et</button>
          <button className="pn-ikincil" onClick={() => setIptalSor(false)}>Vazgeç</button></div></div>
      : <button className="pn-tehlike-cizgi" onClick={() => setIptalSor(true)}>Siparişi iptal et</button>)}
  </section>;
}

// Ürünler: satışta / yayında değil / arşiv sekmeleri, yeni ürün ekleme ve düzenleme (T-CL-014).
function UrunlerEkrani({ oturumBitti }: Ortak) {
  const { veri, setVeri, hata } = useVeri(async () => (await yonetim<{ urunler: PanelUrun[] }>("/urunler")).urunler, oturumBitti);
  const [acik, setAcik] = useState<string | null>(null);
  const [sekme, setSekme] = useState<UrunDurumu>("satista");
  const [form, setForm] = useState<{ id?: string } | null>(null);
  const [bilgi, setBilgi] = useState("");
  if (hata) return <p className="pn-uyari">{hata}</p>;
  if (!veri) return <p className="pn-soluk">Yükleniyor…</p>;
  const degisti = (u: PanelUrun) => setVeri(veri.some(x => x.id === u.id) ? veri.map(x => x.id === u.id ? u : x) : [u, ...veri]);
  if (form) return <UrunFormu urun={form.id ? veri.find(u => u.id === form.id) : undefined} urunler={veri}
    geri={() => setForm(null)} oturumBitti={oturumBitti}
    bitti={(u, mesaj) => { degisti(u); setForm(null); setSekme(u.durum); setAcik(u.id); setBilgi(mesaj); }} />;
  const liste = veri.filter(u => u.durum === sekme);
  return <section className="pn-bolum">
    <div className="pn-baslik"><h1>Ürünler</h1>
      <button className="pn-ana" onClick={() => { setBilgi(""); setForm({}); }}><Plus /> Yeni ürün</button></div>
    <div className="pn-cipler" role="tablist">
      {(["satista", "taslak", "arsiv"] as const).map(d => <button key={d} role="tab" aria-selected={d === sekme} onClick={() => { setSekme(d); setBilgi(""); }}>
        {URUN_DURUMU[d]} {veri.filter(u => u.durum === d).length}</button>)}
    </div>
    {bilgi && <p className="pn-iyi" role="status">{bilgi}</p>}
    {liste.length === 0 ? <p className="pn-soluk">{sekme === "arsiv" ? "Arşivde ürün yok." : "Bu bölümde ürün yok."}</p>
      : <ul className="pn-liste">{liste.map(u => <li key={u.id} className="pn-urun">
        <button className="pn-urun-ust" aria-expanded={acik === u.id} onClick={() => { setAcik(acik === u.id ? null : u.id); setBilgi(""); }}>
          <img src={kapak(u)} alt="" width={56} height={56} />
          <span><strong>{u.ad}</strong>
            <span className={u.durum === "satista" ? "pn-iyi" : "pn-soluk"}>{URUN_DURUMU[u.durum]} · {u.fiyat != null ? tl(u.fiyat) : "fiyat yok"} · {u.numaralar.filter(n => n.acik).length} numara açık</span></span>
        </button>
        {acik === u.id && <UrunDuzenle urun={u} degisti={u2 => {
          degisti(u2);
          if (u2.durum !== sekme) { setAcik(null); setBilgi(`"${u2.ad}" ${URUN_DURUMU[u2.durum]} bölümüne taşındı`); }
        }}
          duzenle={() => setForm({ id: u.id })} oturumBitti={oturumBitti} />}
      </li>)}</ul>}
  </section>;
}

function UrunDuzenle({ urun, degisti, duzenle, oturumBitti }: Ortak & { urun: PanelUrun; degisti: (u: PanelUrun) => void; duzenle: () => void }) {
  const [fiyat, setFiyat] = useState(urun.fiyat != null ? String(urun.fiyat) : "");
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  const [bilgi, setBilgi] = useState("");
  const [arsivSor, setArsivSor] = useState(false);
  async function kaydet(govde: object, mesaj: string) {
    setMesgul(true); setHata(""); setBilgi("");
    try { degisti((await yonetim<{ urun: PanelUrun }>(`/urunler/${urun.id}`, govde)).urun); setBilgi(mesaj); setArsivSor(false); }
    catch (e) { if (!oturumBitti(e)) setHata((e as Error).message); }
    finally { setMesgul(false); }
  }
  const sayi = Number(fiyat.replace(/\./g, "").replace(",", "."));
  if (urun.durum === "arsiv") return <div className="pn-duzenle">
    <p className="pn-soluk">Bu ürün arşivde: sitede görünmüyor ve satılmıyor. Eski siparişlerde olduğu gibi duruyor.</p>
    <button className="pn-ikincil" disabled={mesgul} onClick={() => kaydet({ arsiv: false }, "Ürün arşivden çıkarıldı, Yayında değil bölümünde")}>Arşivden çıkar</button>
    {hata && <p className="pn-uyari" role="alert">{hata}</p>}
  </div>;
  return <div className="pn-duzenle">
    <button className="pn-ikincil" onClick={duzenle}>Bilgileri ve fotoğrafları düzenle</button>
    <form className="pn-satir" onSubmit={e => { e.preventDefault(); kaydet({ fiyat: sayi }, "Fiyat kaydedildi"); }}>
      <label className="pn-fiyat">Fiyat (TL)<input inputMode="decimal" value={fiyat} onChange={e => setFiyat(e.target.value)} /></label>
      <button className="pn-ikincil" disabled={mesgul || !Number.isFinite(sayi) || sayi <= 0 || sayi === urun.fiyat}>Kaydet</button>
    </form>
    <p className="pn-soluk">Numaralar (dokununca açılır ya da kapanır)</p>
    <div className="pn-numaralar">{urun.numaralar.map(n => <button key={n.variant_id} aria-pressed={n.acik} disabled={mesgul}
      aria-label={`${n.numara} numara ${n.acik ? "açık, kapatmak için dokun" : "kapalı, açmak için dokun"}`}
      onClick={() => kaydet({ numaralar: { [n.variant_id]: !n.acik } }, `${n.numara} numara ${n.acik ? "kapatıldı" : "açıldı"}`)}>{n.numara}</button>)}</div>
    <div className="pn-kaldir">
      <strong>{urun.yayinda ? "Yayından kaldır" : "Satışa aç"}</strong>
      <p className="pn-soluk">{urun.yayinda
        ? "Ürün sitede görünmez, satılmaz. Yayında değil bölümünde durur, istediğinde tekrar satışa açılır."
        : "Ürün sitede görünür ve satılmaya başlar."}</p>
      <button className="pn-ikincil" disabled={mesgul} onClick={() => kaydet({ yayinda: !urun.yayinda }, urun.yayinda ? "Ürün yayından kaldırıldı" : "Ürün satışa açıldı")}>
        {urun.yayinda ? "Yayından kaldır" : "Satışa aç"}</button>
    </div>
    <div className="pn-kaldir">
      <strong>Arşive kaldır</strong>
      <p className="pn-soluk">Artık satmayacağın ürün içindir. Listeden çıkar, Arşiv bölümüne gider. Eski siparişler bozulmaz. Arşivden geri alınabilir.</p>
      {arsivSor ? <div className="pn-onay"><p>"{urun.ad}" sitede görünmeyecek ve satılmayacak. Emin misin?</p>
        <div className="pn-satir"><button className="pn-tehlike" disabled={mesgul} onClick={() => kaydet({ arsiv: true }, "Ürün arşive kaldırıldı")}>Evet, arşive kaldır</button>
          <button className="pn-ikincil" onClick={() => setArsivSor(false)}>Vazgeç</button></div></div>
        : <button className="pn-tehlike-cizgi" disabled={mesgul} onClick={() => setArsivSor(true)}>Arşive kaldır</button>}
    </div>
    {hata && <p className="pn-uyari" role="alert">{hata}</p>}
    {bilgi && <p className="pn-iyi" role="status">{bilgi}</p>}
  </div>;
}

function SorularEkrani({ oturumBitti }: Ortak) {
  const [durum, setDurum] = useState<Soru["durum"]>("bekliyor");
  const { veri, hata, yenile } = useVeri(async () => (await yonetim<{ sorular: Soru[] }>("/sorular?durum=" + durum)).sorular, oturumBitti, [durum]);
  return <section className="pn-bolum">
    <div className="pn-baslik"><h1>Sorular</h1></div>
    <div className="pn-cipler" role="tablist">
      {(["bekliyor", "cevaplandi", "gizli"] as const).map(d => <button key={d} role="tab" aria-selected={d === durum} onClick={() => setDurum(d)}>
        {d === "bekliyor" ? "Cevap bekleyen" : d === "cevaplandi" ? "Cevaplanan" : "Gizlenen"}</button>)}
    </div>
    {hata && <p className="pn-uyari">{hata}</p>}
    {!veri ? <p className="pn-soluk">Yükleniyor…</p>
      : veri.length === 0 ? <p className="pn-soluk">Bu bölümde soru yok.</p>
      : <ul className="pn-liste">{veri.map(s => <SoruKart key={s.id} soru={s} bitti={yenile} oturumBitti={oturumBitti} />)}</ul>}
  </section>;
}

function SoruKart({ soru, bitti, oturumBitti }: Ortak & { soru: Soru; bitti: () => void }) {
  const [cevap, setCevap] = useState(soru.cevap ?? "");
  const [sss, setSss] = useState(soru.sss);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  async function gonder(govde: object) {
    setMesgul(true); setHata("");
    try { await yonetim(`/sorular/${soru.id}`, govde); bitti(); }
    catch (e) { if (!oturumBitti(e)) setHata((e as Error).message); }
    finally { setMesgul(false); }
  }
  return <li className="pn-soru">
    <span className="pn-soluk">{soru.urun_adi} · {soru.ad ?? "Müşteri"} · {tarih(soru.created_at)}</span>
    <strong>{soru.soru}</strong>
    <form onSubmit={e => { e.preventDefault(); gonder({ cevap, sss }); }}>
      <label className="pn-gizli-etiket" htmlFor={"c-" + soru.id}>Cevap</label>
      <textarea id={"c-" + soru.id} rows={3} value={cevap} onChange={e => setCevap(e.target.value)} placeholder="Cevabını yaz. Ürün sayfasında soruyla birlikte görünür." />
      {soru.durum !== "gizli" && <label className="pn-sss-onay">
        <input type="checkbox" checked={sss} onChange={e => setSss(e.target.checked)} />
        {soru.urun_handle === "genel" ? "Otomatik yanıtlara ekle" : "Otomatik yanıtlara ekle (yalnız bu ürün için)"}
      </label>}
      <div className="pn-satir">
        <button className="pn-ana" disabled={mesgul || cevap.trim().length < 2}>{soru.cevap ? (sss !== soru.sss && cevap === soru.cevap ? "Kaydet" : "Cevabı güncelle") : "Cevapla"}</button>
        <button type="button" className="pn-ikincil" disabled={mesgul} onClick={() => gonder({ gizle: soru.durum !== "gizli" })}>
          {soru.durum === "gizli" ? "Geri al" : "Gizle"}</button>
      </div>
    </form>
    {hata && <p className="pn-uyari" role="alert">{hata}</p>}
  </li>;
}

const YILDIZ = (n: number) => <>{"★".repeat(n)}<span className="pn-yildiz-bos">{"★".repeat(5 - n)}</span></>;
const KALIP_ADI = { dar: "Dar kalıp", tam: "Tam kalıp", genis: "Geniş kalıp" } as const;

// Müşteri değerlendirmeleri: yalnız ürünü teslim almış üyeler yazar. Mağaza onaylayınca vitrinde görünür.
function YorumlarEkrani({ oturumBitti }: Ortak) {
  const [durum, setDurum] = useState<PanelYorum["durum"]>("bekliyor");
  const { veri, hata, yenile } = useVeri(async () => (await yonetim<{ yorumlar: PanelYorum[] }>("/yorumlar?durum=" + durum)).yorumlar, oturumBitti, [durum]);
  return <section className="pn-bolum">
    <div className="pn-baslik"><h1>Yorumlar</h1></div>
    <p className="pn-soluk">Yalnız ürünü teslim almış üyeler yorum yazabilir. Onayladığın yorumlar ürün sayfasında görünür ve yıldız ortalamasına girer.</p>
    <div className="pn-cipler" role="tablist">
      {(["bekliyor", "yayinda", "gizli"] as const).map(d => <button key={d} role="tab" aria-selected={d === durum} onClick={() => setDurum(d)}>
        {d === "bekliyor" ? "Onay bekleyen" : d === "yayinda" ? "Yayında" : "Gizlenen"}</button>)}
    </div>
    {hata && <p className="pn-uyari">{hata}</p>}
    {!veri ? <p className="pn-soluk">Yükleniyor…</p>
      : veri.length === 0 ? <p className="pn-soluk">Bu bölümde yorum yok.</p>
      : <ul className="pn-liste">{veri.map(y => <YorumKart key={y.id + y.updated_at} yorum={y} bitti={yenile} oturumBitti={oturumBitti} />)}</ul>}
  </section>;
}

function YorumKart({ yorum, bitti, oturumBitti }: Ortak & { yorum: PanelYorum; bitti: () => void }) {
  const [yanit, setYanit] = useState(yorum.satici_yaniti ?? "");
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  async function gonder(govde: object) {
    setMesgul(true); setHata("");
    try { await yonetim(`/yorumlar/${yorum.id}`, govde); bitti(); }
    catch (e) { if (!oturumBitti(e)) setHata((e as Error).message); }
    finally { setMesgul(false); }
  }
  const yanitDegisti = yanit.trim() !== (yorum.satici_yaniti ?? "");
  return <li className="pn-soru">
    <span className="pn-soluk">{yorum.urun_adi}{yorum.numara ? ` · ${yorum.numara} numara` : ""} · {yorum.ad} · {tarih(yorum.updated_at)}</span>
    <strong aria-label={`${yorum.puan} yıldız`} className="pn-yildiz">{YILDIZ(yorum.puan)}</strong>
    {yorum.kalip && <span className="pn-soluk">{KALIP_ADI[yorum.kalip]}</span>}
    {yorum.metin ? <p>{yorum.metin}</p> : <p className="pn-soluk">Yalnız yıldız verdi, yorum yazmadı.</p>}
    <label className="pn-gizli-etiket" htmlFor={"y-" + yorum.id}>Mağaza yanıtı</label>
    <textarea id={"y-" + yorum.id} rows={2} value={yanit} onChange={e => setYanit(e.target.value)} placeholder="İstersen yanıt yaz. Yorumun altında “Mağaza yanıtı” olarak görünür." />
    <div className="pn-satir">
      {yorum.durum !== "yayinda" && <button className="pn-ana" disabled={mesgul}
        onClick={() => gonder(yanitDegisti ? { islem: "yayinla", yanit } : { islem: "yayinla" })}>Onayla, yayınla</button>}
      {yorum.durum === "yayinda" && <button className="pn-ana" disabled={mesgul || !yanitDegisti} onClick={() => gonder({ yanit })}>Yanıtı kaydet</button>}
      {yorum.durum !== "gizli" && <button type="button" className="pn-ikincil" disabled={mesgul} onClick={() => gonder({ islem: "gizle" })}>Gizle</button>}
    </div>
    {hata && <p className="pn-uyari" role="alert">{hata}</p>}
  </li>;
}

// Mağazanın müşterilere gönderdiği e-postalar (üyelik onayı, şifre yenileme, sipariş alındı, kargoda).
// Yerel denemede e-postalar gerçekten gönderilmez; içerik ve bağlantılar buradan açılır.
function EpostalarEkrani({ oturumBitti }: Ortak) {
  const { veri, hata, yenile } = useVeri(() => yonetim<EpostaListesi>("/epostalar"), oturumBitti);
  const [acik, setAcik] = useState<string | null>(null);
  return <section className="pn-bolum">
    <div className="pn-baslik"><h1>E-postalar</h1><button className="pn-ikincil" onClick={yenile}>Yenile</button></div>
    <EpostaAyarlari oturumBitti={oturumBitti} degisti={yenile} />
    {veri?.yerel && <p className="pn-soluk">Şimdilik e-postalar müşteriye gitmiyor, yalnız burada görünüyor. Yukarıdan e-posta hizmeti bağlanınca gerçekten gönderilecek.</p>}
    {hata && <p className="pn-uyari">{hata}</p>}
    {!veri ? <p className="pn-soluk">Yükleniyor…</p>
      : veri.epostalar.length === 0 ? <p className="pn-soluk">Henüz e-posta yok.</p>
      : <ul className="pn-liste">{veri.epostalar.map(e => <li key={e.id} className="pn-soru">
        <button className="pn-eposta-satir" onClick={() => setAcik(acik === e.id ? null : e.id)} aria-expanded={acik === e.id}>
          <span className="pn-soluk">{e.kime} · {tarih(e.tarih)}{e.durum === "failure" ? " · gönderilemedi" : ""}</span>
          <strong>{e.konu}</strong>
        </button>
        {acik === e.id && e.html && <iframe className="pn-eposta-icerik" title={e.konu}
          sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={e.html.replace("<head>", '<head><base target="_blank">')} />}
      </li>)}</ul>}
  </section>;
}
