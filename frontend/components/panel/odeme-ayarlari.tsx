"use client";

import { useEffect, useState } from "react";
import { yonetim } from "../../lib/panel-api";

// PayTR mağaza bilgileri: Mağaza No, Mağaza Parola, Mağaza Gizli Anahtar (PayTR Mağaza Paneli > Bilgi).
// Üçü girilince site gerçek PayTR ödeme formunu kullanır; girilmeden deneme ödemesi sürer.
// Parola ve gizli anahtar sunucuda saklanır, bir daha gösterilmez (yalnız son 4 karakteri). Boş bırakılırsa eskisi korunur.

type Ayar = { bagli: boolean; merchant_id: string | null; parola_sonu: string | null; gizli_anahtar_sonu: string | null; test_modu: boolean; bildirim_url: string };

export function OdemeAyarlari({ oturumBitti }: { oturumBitti: (e: unknown) => boolean }) {
  const [a, setA] = useState<Ayar | null>(null);
  const [acik, setAcik] = useState(false);
  const [form, setForm] = useState({ merchant_id: "", merchant_key: "", merchant_salt: "" });
  const [bilgi, setBilgi] = useState("");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);

  const yukle = (y: Ayar) => { setA(y); setForm({ merchant_id: y.merchant_id ?? "", merchant_key: "", merchant_salt: "" }); };
  useEffect(() => {
    yonetim<Ayar>("/odeme-ayarlari").then(y => { yukle(y); setAcik(!y.bagli); })
      .catch(e => { if (!oturumBitti(e)) setHata((e as Error).message); });
  }, [oturumBitti]);

  const kaydet = (govde: Record<string, unknown>, mesaj: string) => {
    setBilgi(""); setHata(""); setMesgul(true);
    yonetim<Ayar>("/odeme-ayarlari", govde).then(y => { yukle(y); setBilgi(mesaj); })
      .catch(e => { if (!oturumBitti(e)) setHata((e as Error).message); }).finally(() => setMesgul(false));
  };

  if (!a) return hata ? <p className="pn-uyari">{hata}</p> : null;
  return <div className="pn-eposta-ayar">
    <div className="pn-baslik">
      <h2>Ödeme (PayTR)</h2>
      <button className="pn-ikincil" onClick={() => setAcik(!acik)} aria-expanded={acik}>{acik ? "Kapat" : "Ayarlar"}</button>
    </div>
    <p>{!a.bagli ? <strong>Kapalı: site deneme ödemesiyle çalışıyor, gerçek para alınmıyor.</strong>
      : a.test_modu ? <strong>PayTR bağlı, test modunda: kartlardan gerçek para çekilmiyor.</strong>
      : <strong>PayTR bağlı: gerçek ödeme alınıyor.</strong>}</p>
    {a.bagli && <p className="pn-soluk">Mağaza No: {a.merchant_id}</p>}
    <label className="pn-soluk">PayTR panelindeki &quot;Bildirim URL&quot; alanına bunu yaz:
      <input readOnly value={a.bildirim_url} onFocus={e => e.currentTarget.select()} /></label>
    {acik && <>
      <form className="pn-form" onSubmit={e => { e.preventDefault(); kaydet(form, "Kaydedildi"); }}>
        <p className="pn-soluk">Bu üç bilgiyi PayTR Mağaza Paneli &gt; Bilgi sayfasından kopyala.</p>
        <label>Mağaza No<input inputMode="numeric" autoComplete="off" value={form.merchant_id}
          onChange={e => setForm({ ...form, merchant_id: e.target.value })} /></label>
        <label>Mağaza Parola{a.parola_sonu ? ` (kayıtlı, sonu …${a.parola_sonu}; değiştirmek için yenisini yapıştır)` : ""}
          <input type="password" autoComplete="off" spellCheck={false} value={form.merchant_key}
            onChange={e => setForm({ ...form, merchant_key: e.target.value })} /></label>
        <label>Mağaza Gizli Anahtar{a.gizli_anahtar_sonu ? ` (kayıtlı, sonu …${a.gizli_anahtar_sonu})` : ""}
          <input type="password" autoComplete="off" spellCheck={false} value={form.merchant_salt}
            onChange={e => setForm({ ...form, merchant_salt: e.target.value })} /></label>
        <button className="pn-ana" disabled={mesgul}>Kaydet</button>
      </form>
      {a.bagli && <div className="pn-form">
        {a.test_modu
          ? <button className="pn-ana" disabled={mesgul} onClick={() => {
              if (confirm("Test modu kapanacak ve müşterilerin kartlarından gerçek para çekilecek. PayTR'de test ödemesini denedin ve mağazan canlıya alındı mı?"))
                kaydet({ test_modu: false }, "Gerçek ödeme açıldı");
            }}>Gerçek ödemeyi aç (test modunu kapat)</button>
          : <button className="pn-ikincil" disabled={mesgul} onClick={() => kaydet({ test_modu: true }, "Test moduna dönüldü")}>Test moduna dön</button>}
        <button className="pn-ikincil" disabled={mesgul} onClick={() => {
          if (confirm("PayTR bağlantısı silinecek ve site deneme ödemesine dönecek. Emin misin?")) kaydet({ sil: true }, "PayTR bağlantısı silindi");
        }}>PayTR bağlantısını sil</button>
      </div>}
    </>}
    {bilgi && <p className="pn-iyi" role="status">{bilgi}</p>}
    {hata && <p className="pn-uyari" role="alert">{hata}</p>}
  </div>;
}
