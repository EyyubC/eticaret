"use client";

import { AddressBook } from "./addresses";
import { MemberReviews } from "./member-reviews";
import { useShop } from "../../components/context";
import { all } from "../../lib/shop";
import Link from "next/link";
import { useEffect, useState } from "react";
import { accountRequest, BackendHatasi, currentMember, type Member } from "../../lib/backend";
import type { Takip } from "../../lib/musteri";
import { MemberOrders } from "./order-returns";
import styles from "./account.module.css";

const titles = {
  giris: "Giriş yap", kayit: "Üye ol", unuttum: "Şifremi unuttum",
  yenile: "Yeni şifre belirle", dogrula: "E-postanı doğrula",
};
type Mode = keyof typeof titles;

function PersonalFields({ member }: { member?: Member }) {
  return <>
    <div className={styles.pair}>
      <label>Ad<input required name="ad" defaultValue={member?.ad} autoComplete="given-name" maxLength={60} /></label>
      <label>Soyad<input required name="soyad" defaultValue={member?.soyad} autoComplete="family-name" maxLength={60} /></label>
    </div>
    <label>Telefon (isteğe bağlı)<input name="telefon" type="tel" autoComplete="tel" defaultValue={member?.telefon ?? ""} maxLength={24} /></label>
  </>;
}

export default function Account({ initial = "giris" }: { initial?: Mode }) {
  const { favorites, change } = useShop();
  const [mode, setMode] = useState(initial);
  const [member, setMember] = useState<Member | null>(null);
  const [orders, setOrders] = useState<Takip[]>();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [email, setEmail] = useState("");
  const [key, setKey] = useState("");

  async function refresh(active = () => true) {
    const user = await currentMember();
    if (!active()) return;
    setMember(user);
    setOrders(undefined);
    if (user) {
      const data = await accountRequest<{ siparisler: Takip[] }>("siparisler");
      if (active()) setOrders(data.siparisler);
    }
  }

  useEffect(() => {
    let mounted = true;
    if (initial === "giris") {
      refresh(() => mounted).catch(() => { if (mounted) setError("Hesap yüklenemedi. Sayfayı yenileyerek tekrar dene."); })
        .finally(() => { if (mounted) setBusy(false); });
    } else {
      const query = new URLSearchParams(location.search);
      const token = query.get("anahtar") || "";
      setKey(token);
      if (!token) setError("Bağlantı eksik. Lütfen e-postandaki bağlantıyı tekrar aç.");
      setBusy(false);
    }
    return () => { mounted = false; };
  }, [initial]);

  function switchMode(next: Mode, message = "") {
    setMode(next);
    setError("");
    setNotice(message);
    if (location.pathname !== "/hesap") history.replaceState(null, "", "/hesap");
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setError(""); setNotice(""); setBusy(true);
    try { await action(); }
    catch (e) {
      if (e instanceof BackendHatasi && e.durum === 401 && member) {
        setMember(null); setOrders(undefined); switchMode("giris");
      }
      setError(e instanceof BackendHatasi ? e.message : "Bağlantını kontrol edip tekrar dene.");
    } finally { setBusy(false); }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const password = String(form.get("sifre") ?? "");
    const address = email.trim().toLowerCase();
    void run(async () => {
      if (member) {
        await accountRequest("profil", { first_name: value("ad"), last_name: value("soyad"), phone: value("telefon") || null });
        await refresh(); setNotice("Bilgilerin güncellendi.");
      } else if (mode === "kayit") {
        const result = await accountRequest<{ dogrulama_gonderildi: boolean }>("kayit", {
          ad: value("ad"), soyad: value("soyad"), eposta: address, telefon: value("telefon") || undefined,
          sifre: password, kvkk_onay: form.has("kvkk"),
        });
        switchMode("giris", result.dogrulama_gonderildi
          ? "Hesabın oluşturuldu. E-postana gelen bağlantıyla adresini doğrula."
          : "Hesabın oluşturuldu. Giriş yaptıktan sonra doğrulama e-postasını tekrar iste.");
      } else if (mode === "giris") {
        await accountRequest("giris", { email: address, password });
        await refresh();
      } else if (mode === "unuttum") {
        await accountRequest("unuttum", { identifier: address });
        switchMode("giris", "Adresin kayıtlıysa şifre yenileme bağlantısı gönderildi. Bağlantı 15 dakika geçerli.");
      } else if (mode === "yenile") {
        await accountRequest("yenile", { password }, key);
        switchMode("giris", "Şifren değişti. Yeni şifrenle giriş yapabilirsin.");
      } else {
        await accountRequest("dogrula", { anahtar: key });
        switchMode("giris", "E-posta adresin doğrulandı.");
        await refresh();
      }
    });
  }

  const link = mode === "yenile" || mode === "dogrula";
  return <div className={styles.shell}>
    <section className={"takip " + styles.card}>
      <h1>{member ? "Hesabım" : titles[mode]}</h1>
      {error && <p role="alert" className="warning">{error}</p>}
      {notice && <p role="status" className={styles.note}>{notice}</p>}
      {busy && <p role="status">İşlemin sürüyor…</p>}
      {member ? <>
        <div><h3>{member.ad} {member.soyad}</h3><p>{member.eposta}</p></div>
        {!member.eposta_dogrulandi ? <div className={styles.note}>
          <p>Misafir siparişlerini görmek için e-postanı doğrula. Bağlantı 72 saat geçerli.</p>
          <button className="under" disabled={busy} onClick={() => run(async () => {
            const result = await accountRequest<{ zaten_dogrulandi?: boolean; gonderildi?: boolean }>("gonder");
            if (result.zaten_dogrulandi) await refresh();
            else setNotice(result.gonderildi ? "Doğrulama e-postası gönderildi." : "E-posta gönderilemedi. Daha sonra tekrar dene.");
          })}>Doğrulama e-postasını tekrar gönder</button>
        </div> : member.bagli_olmayan_siparis > 0 && <button className="outline" disabled={busy}
          onClick={() => run(async () => { await accountRequest("bagla"); await refresh(); })}>
          Misafir siparişlerimi ekle ({member.bagli_olmayan_siparis})</button>}
        <Link className="outline" href="/" onClick={() => change({ ...all, favoritesOnly: true })}>Favorilerim ({favorites.length})</Link>
        {orders && <a className="outline" href="#iadelerim">İadelerim ve değişim taleplerim</a>}
        <AddressBook key={member.eposta} email={member.eposta} />
        <MemberReviews key={member.eposta} />
        <details><summary>Bilgilerimi düzenle</summary>
          <form onSubmit={submit}><PersonalFields member={member} /><button className="primary" disabled={busy}>Kaydet</button></form>
        </details>
        <button className="under" disabled={busy} onClick={() => run(async () => {
          await accountRequest("cikis"); setMember(null); setOrders(undefined); setEmail(""); switchMode("giris", "Çıkış yaptın.");
        })}>Çıkış yap</button>
      </> : <>
        <form key={mode} onSubmit={submit}>
          {mode === "kayit" && <PersonalFields />}
          {!link && <label>E-posta<input type="email" name="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>}
          {mode !== "dogrula" && mode !== "unuttum" && <label>{mode === "giris" ? "Şifre" : "Şifre (en az 8 karakter)"}
            <input type="password" name="sifre" required minLength={mode === "giris" ? 1 : 8} autoComplete={mode === "giris" ? "current-password" : "new-password"} /></label>}
          {mode === "kayit" && <>
            <p className="hint">Kişisel verilerin nasıl işlendiğini <a className="under" href="/yasal/kvkk-aydinlatma" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a>’nden öğrenebilirsin.</p>
            <label className={styles.check}><input type="checkbox" name="kvkk" required />
              <span><a className="under" href="/yasal/uyelik-sozlesmesi" target="_blank" rel="noopener">Üyelik Sözleşmesi</a>’ni okudum, kabul ediyorum.</span>
            </label>
          </>}
          {mode === "dogrula" && <p>Bu adresle verdiğin misafir siparişleri hesabına eklenecek.</p>}
          <button disabled={busy || (link && !key)} className="primary">{mode === "unuttum" ? "Yenileme bağlantısı gönder" : titles[mode]}</button>
        </form>
        <div className={styles.links}>
          {mode === "giris" && <button className="under" disabled={busy} onClick={() => switchMode("kayit")}>Üye ol</button>}
          {mode !== "giris" && <button className="under" disabled={busy} onClick={() => switchMode("giris")}>Girişe dön</button>}
          {(mode === "giris" || mode === "yenile") && <button className="under" disabled={busy} onClick={() => switchMode("unuttum")}>Şifremi unuttum</button>}
        </div>
        <Link href="/takip" className="under">Misafir siparişimi takip et</Link>
      </>}
    </section>
    {member && <section className={"takip " + styles.orders}>
      <h2>Siparişlerim</h2>
      {orders?.length === 0 && <><p>Hesabına bağlı sipariş bulunmuyor.</p><Link className="outline" href="/">Modelleri keşfet</Link></>}
      {!orders && !busy && <button className="under" onClick={() => run(() => refresh())}>Siparişleri yeniden yükle</button>}
      {orders && <MemberOrders key={member.eposta} orders={orders} />}
    </section>}
  </div>;
}
