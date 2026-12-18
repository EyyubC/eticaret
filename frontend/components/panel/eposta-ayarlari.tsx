"use client";

import { useEffect, useState } from "react";
import { yonetim } from "../../lib/panel-api";

// Gerçek e-posta gönderimi (T-CL-023): Resend API anahtarı ve gönderen adresi panelden girilir.
// Anahtar sunucuda saklanır ve bir daha gösterilmez (yalnız son 4 karakteri). Boş bırakılırsa eskisi korunur.

type Ayar = { bagli: boolean; anahtar_var: boolean; anahtar_sonu: string | null; gonderen_adres: string | null; gonderen_ad: string | null; yanit_adresi: string | null };

export function EpostaAyarlari({ oturumBitti, degisti }: { oturumBitti: (e: unknown) => boolean; degisti: () => void }) {
  const [a, setA] = useState<Ayar | null>(null);
  const [acik, setAcik] = useState(false);
  const [form, setForm] = useState({ resend_anahtar: "", gonderen_adres: "", gonderen_ad: "", yanit_adresi: "" });
  const [denemeAdresi, setDenemeAdresi] = useState("");
  const [bilgi, setBilgi] = useState("");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);

  const yukle = (y: Ayar) => {
    setA(y);
    setForm({ resend_anahtar: "", gonderen_adres: y.gonderen_adres ?? "siparis@walkwomen.com", gonderen_ad: y.gonderen_ad ?? "Walk Women", yanit_adresi: y.yanit_adresi ?? "" });
  };
  useEffect(() => {
    yonetim<Ayar>("/eposta-ayarlari").then(y => { yukle(y); setAcik(!y.bagli); })
      .catch(e => { if (!oturumBitti(e)) setHata((e as Error).message); });
  }, [oturumBitti]);

  const calis = (is: () => Promise<void>) => {
    setBilgi(""); setHata(""); setMesgul(true);
    is().catch(e => { if (!oturumBitti(e)) setHata((e as Error).message); }).finally(() => setMesgul(false));
  };
  const kaydet = (govde: Record<string, unknown>, mesaj: string) => calis(async () => {
    const y = await yonetim<Ayar>("/eposta-ayarlari", govde); yukle(y); setBilgi(mesaj); degisti();
  });

  if (!a) return hata ? <p className="pn-uyari">{hata}</p> : null;
  return <div className="pn-eposta-ayar">
    <div className="pn-baslik">
      <strong>{a.bagli ? "E-postalar müşterilere gidiyor" : "E-posta gönderimi kapalı"}</strong>
      <button className="pn-ikincil" onClick={() => setAcik(!acik)} aria-expanded={acik}>{acik ? "Kapat" : "Ayarlar"}</button>
    </div>
    {a.bagli && <p className="pn-soluk">Gönderen: {a.gonderen_ad} &lt;{a.gonderen_adres}&gt;{a.yanit_adresi ? ` · Yanıtlar: ${a.yanit_adresi}` : ""}</p>}
    {acik && <>
      <form className="pn-form" onSubmit={e => { e.preventDefault(); kaydet(form, "Kaydedildi"); }}>
        <label>Resend API anahtarı{a.anahtar_var ? ` (kayıtlı, sonu …${a.anahtar_sonu}; değiştirmek için yenisini yapıştır)` : ""}
          <input type="password" autoComplete="off" spellCheck={false} placeholder="re_…" value={form.resend_anahtar}
            onChange={e => setForm({ ...form, resend_anahtar: e.target.value })} /></label>
        <label>Gönderen adresi<input type="email" value={form.gonderen_adres} onChange={e => setForm({ ...form, gonderen_adres: e.target.value })} /></label>
        <label>Gönderen adı<input value={form.gonderen_ad} onChange={e => setForm({ ...form, gonderen_ad: e.target.value })} /></label>
        <label>Müşteri yanıtları hangi adrese gelsin? (senin e-postan)
          <input type="email" value={form.yanit_adresi} onChange={e => setForm({ ...form, yanit_adresi: e.target.value })} /></label>
        <button className="pn-ana" disabled={mesgul}>Kaydet</button>
        {a.anahtar_var && <button type="button" className="pn-ikincil" disabled={mesgul}
          onClick={() => kaydet({ anahtari_sil: true }, "Anahtar silindi, e-postalar artık gitmiyor")}>Anahtarı sil (gönderimi kapat)</button>}
      </form>
      {a.bagli && <form className="pn-form" onSubmit={e => {
        e.preventDefault();
        calis(async () => {
          const r = await yonetim<{ gonderildi: boolean; hata?: string }>("/eposta-ayarlari/deneme", { kime: denemeAdresi });
          if (r.gonderildi) setBilgi(`Deneme e-postası gönderildi. ${denemeAdresi} gelen kutusuna (ve gereksiz klasörüne) bak.`);
          else setHata(r.hata ?? "Gönderilemedi");
        });
      }}>
        <label>Deneme e-postası gönder<input type="email" required placeholder="kendi e-posta adresin" value={denemeAdresi}
          onChange={e => setDenemeAdresi(e.target.value)} /></label>
        <button className="pn-ikincil" disabled={mesgul}>Deneme gönder</button>
      </form>}
    </>}
    {bilgi && <p className="pn-iyi" role="status">{bilgi}</p>}
    {hata && <p className="pn-uyari" role="alert">{hata}</p>}
  </div>;
}
