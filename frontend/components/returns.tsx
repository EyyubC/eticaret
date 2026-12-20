"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createReturn, findReturnOrder, returnError, returnPhoto, type ReturnAccess,
  type ReturnKind, type ReturnLine, type ReturnLookup, type ReturnRequest } from "../lib/iadeler";
import { money } from "../lib/shop";
import styles from "./returns.module.css";

const kinds = { iade: "Cayma ve para iadesi", degisim: "Numara değişimi" };
const steps = [
  ["bekliyor", "Talep alındı"], ["onaylandi", "Onaylandı"], ["ulasti", "Ürün ulaştı"], ["tamamlandi", "Tamamlandı"],
] as const;
const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "Europe/Istanbul" });

export function ReturnHistory({ requests }: { requests: ReturnRequest[] }) {
  return requests.map(request => {
    const step = steps.findIndex(([value]) => value === request.durum);
    return <article className={styles.status} key={request.id}>
      <div className={styles.head}><h3>{kinds[request.tur]} · {request.no}</h3><span>Sipariş #{request.siparis_no}</span></div>
      {step === -1 ? <p><strong>Reddedildi</strong>{request.red?.sebep && <> · {request.red.sebep}</>}</p>
        : <ol className="takip-adim">{steps.map(([value, label], i) => <li key={value}
          className={i <= step ? "tamam" : ""} aria-current={i === step ? "step" : undefined}>{label}</li>)}</ol>}
      <ul>{request.kalemler.map((item, i) => <li key={i}>
        {item.ad}{item.numara ? ` · ${item.numara}` : ""}{item.yeni_numara ? ` → ${item.yeni_numara}` : ""} · {item.adet} adet
      </li>)}</ul>
      {request.gonderim && <div>
        <p><strong>{request.gonderim.kargo} gönderim kodu:</strong> {request.gonderim.kod}</p>
        {request.gonderim.adres && <p>{request.gonderim.adres}</p>}
        {request.gonderim.not && <p>{request.gonderim.not}</p>}
        <p>Kargo ücretini {request.gonderim.kargo_ucreti === "magaza" ? "mağaza karşılar" : "sen karşılarsın"}.</p>
      </div>}
      {request.iade_tutari != null && <p>İade tutarı: {money(Math.round(request.iade_tutari * 100))}</p>}
      {request.kismi_sebep && <p>{request.kismi_sebep}</p>}
      {!!request.magaza_fotograflari.length && <div className={styles.evidence}>{request.magaza_fotograflari.map((url, i) =>
        <a key={url} href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={`Mağaza inceleme fotoğrafı ${i + 1}`} /></a>)}</div>}
      {request.kargo && <a className="under" href={request.kargo.link} target="_blank" rel="noopener noreferrer">
        {request.kargo.firma} gönderisini takip et · {request.kargo.takip_no}
      </a>}
    </article>;
  });
}

export function OrderReturns({ access, includeHistory = false, onCreated }: {
  access: ReturnAccess; includeHistory?: boolean; onCreated?: () => void;
}) {
  const { no, eposta } = access;
  const [lookup, setLookup] = useState<ReturnLookup>();
  const [created, setCreated] = useState<ReturnRequest>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const title = useId();

  useEffect(() => {
    let active = true;
    findReturnOrder({ no, eposta }).then(data => { if (active) setLookup(data); })
      .catch(err => { if (active) setError(returnError(err)); });
    return () => { active = false; };
  }, [no, eposta, revision]);

  const items = lookup?.siparis.kalemler.filter(item => item.talep_edilebilir_adet > 0) ?? [];
  const requests = lookup?.talepler ?? [];
  return <section className={styles.section} aria-labelledby={title}>
    <h3 id={title}>İade ve değişim · Sipariş #{no}</h3>
    {!lookup && !error && <p role="status">Sipariş bilgileri yükleniyor…</p>}
    {error && <div><p className="warning" role="alert">{error}</p>
      <button className="under" type="button" onClick={() => { setError(""); setRevision(n => n + 1); }}>Tekrar dene</button></div>}
    {created && <p role="status">{created.tur === "iade" ? "Cayma bildirimin alındı." : "Talebin alındı."} Numaran {created.no}.</p>}
    {lookup && !created && (lookup.siparis.talep_acilabilir && items.length > 0
      ? <ReturnForm items={items} access={access} rules={lookup.kurallar}
        deadline={lookup.siparis.son_gun} exchangeAllowed={lookup.siparis.degisim_acilabilir ?? !!lookup.siparis.son_gun}
        onCreated={result => {
          setCreated(result);
          onCreated?.();
        }} />
      : <p>{lookup.siparis.neden === "teslim_edilmedi" ? "Sipariş durumun Teslim edildi olarak güncellendiğinde buradan talep açabilirsin."
        : lookup.siparis.neden === "iptal" ? "Bu sipariş iptal edildi."
        : lookup.siparis.neden === "sure_doldu" ? "Bu siparişin iade ve değişim süresi doldu."
          : !lookup.siparis.son_gun ? <>Siparişin teslim tarihi bulunamadı. <a className="under" href="/iletisim">Mağazadan yardım al</a>.</>
          : "Bu siparişte talep açılabilecek ürün kalmadı."}</p>)}
    {includeHistory && <ReturnHistory requests={created ? [created, ...requests.filter(r => r.id !== created.id)] : requests} />}
  </section>;
}

function ReturnForm({ access, items, rules, deadline, exchangeAllowed, onCreated }: {
  access: ReturnAccess; items: ReturnLookup["siparis"]["kalemler"]; rules: ReturnLookup["kurallar"];
  deadline: string | null; exchangeAllowed: boolean; onCreated: (request: ReturnRequest) => void;
}) {
  const [kind, setKind] = useState<ReturnKind>("iade");
  const [reason, setReason] = useState("");
  const [selection, setSelection] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = new FormData(event.currentTarget);
    const lines = items.filter(item => selection[item.item_id]).map(item => ({
      item_id: item.item_id,
      adet: Number(form.get(`adet-${item.item_id}`)),
      ...(kind === "degisim" && { yeni_numara: String(form.get(`numara-${item.item_id}`) ?? "") }),
    })) satisfies ReturnLine[];
    const files = form.getAll("fotograflar").filter((file): file is File => typeof file !== "string" && file.size > 0);
    const explanation = String(form.get("aciklama") ?? "").trim();
    if (!lines.length) return setError("Talep açmak için en az bir ürün seç.");
    if (files.length > 3) return setError("En fazla üç fotoğraf ekleyebilirsin.");
    if (reason === "diger" && explanation.length < 5) return setError("En az 5 karakterlik bir açıklama yaz.");
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const photos = await Promise.all(files.map(returnPhoto));
      try {
        onCreated(await createReturn(access, { tur: kind, sebep: reason, aciklama: explanation, kalemler: lines, fotograflar: photos }));
      } catch (err) {
        setError(returnError(err, lines, items));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fotoğraflar hazırlanamadı.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <form className={styles.form} onSubmit={submit} aria-busy={busy}>
    {deadline && <p className="hint">Talep için son gün {date.format(new Date(deadline))}.</p>}
    <fieldset disabled={busy}><legend>Talep türü ve sebebi</legend>
      <label>Talep türü
        <select value={kind} onChange={e => {
          setKind(e.target.value === "degisim" ? "degisim" : "iade");
          setReason("");
          setSelection({});
        }}>
          <option value="iade">{kinds.iade}</option>
          {exchangeAllowed && <option value="degisim">{kinds.degisim}</option>}
        </select>
      </label>
      {!exchangeAllowed && <p className="hint">Numara değişimi sipariş teslim edildiğinde açılır.</p>}
      <label>Sebep {kind === "iade" && "(isteğe bağlı)"}<select required={kind === "degisim"} value={reason} onChange={e => setReason(e.target.value)}>
        <option value="">{kind === "iade" ? "Sebep belirtmek istemiyorum" : "Sebep seç"}</option>
        {rules.sebepler.map(option => <option key={option.kod} value={option.kod}>{option.ad}</option>)}
      </select></label>
      <p className="hint">Geri gönderim ücretini {kind === "iade" || rules.kargo_ucreti[kind] === "magaza" || reason === "kusurlu" || reason === "yanlis"
        ? "mağaza karşılar" : "sen karşılarsın"}.</p>
    </fieldset>
    {items.map(item => {
      const sizes = item.numaralar.filter(size => size.stokta);
      const unavailable = kind === "degisim" && !sizes.length;
      return <fieldset key={item.item_id} disabled={busy || unavailable}>
        <legend>{item.ad}{item.numara ? ` · ${item.numara}` : ""}</legend>
        <label className={styles.check}><input type="checkbox" checked={!!selection[item.item_id]}
          onChange={e => {
            const checked = e.target.checked;
            setSelection(previous => ({ ...previous, [item.item_id]: checked }));
          }} /> Bu ürünü seç</label>
        {unavailable && <p className="hint">Değişim için başka numara stokta yok. İade talebi açabilirsin.</p>}
        {selection[item.item_id] && <>
          <label>Adet<input name={`adet-${item.item_id}`} type="number" required min={1}
            max={item.talep_edilebilir_adet} defaultValue={1} /></label>
          {kind === "degisim" && <label>Yeni numara<select name={`numara-${item.item_id}`} required defaultValue="">
            <option value="">Numara seç</option>
            {sizes.map(size => <option key={size.numara} value={size.numara}>{size.numara}</option>)}
          </select></label>}
        </>}
      </fieldset>;
    })}
    <fieldset disabled={busy}><legend>Açıklama ve fotoğraf</legend>
      <label>Açıklama {reason === "diger" ? "(zorunlu)" : "(isteğe bağlı)"}
        <textarea name="aciklama" rows={3} maxLength={1000} minLength={reason === "diger" ? 5 : undefined} required={reason === "diger"} /></label>
      <label>Fotoğraflar (isteğe bağlı, en fazla 3)
        <input type="file" name="fotograflar" accept="image/jpeg,image/png,image/webp" multiple /></label>
    </fieldset>
    {error && <p className="warning" role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{busy ? "Gönderiliyor…" : kind === "iade" ? "Cayma bildirimini gönder" : "Talebi gönder"}</button>
  </form>;
}
