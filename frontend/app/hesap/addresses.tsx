"use client";

import { useEffect, useState } from "react";
import { accountRequest, BackendHatasi } from "../../lib/backend";
import { deliveryFrom, addressBody, type Address } from "../../lib/addresses";
import { fields, ILLER, validateDelivery, type Delivery } from "../../lib/delivery";
import { districtsFor } from "../../lib/districts";
import styles from "./account.module.css";

export function AddressBook({ email }: { email: string }) {
  const [rows, setRows] = useState<Address[]>([]);
  const [edit, setEdit] = useState<Address | null>();
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState("");
  const values = edit ? deliveryFrom(edit, email) : null;

  async function load() {
    const data = await accountRequest<{ addresses: Address[] }>("adresler");
    setRows(data.addresses);
  }
  useEffect(() => {
    load().catch(() => setError("Adresler yüklenemedi.")).finally(() => setBusy(false));
  }, []);

  async function save(op: string, body: object, id?: string) {
    setBusy(true); setError("");
    try {
      await accountRequest(op, body, undefined, id);
      setEdit(undefined); setConfirm("");
      await load();
    } catch (e) {
      setError(e instanceof BackendHatasi ? e.message : "Adresler güncellenemedi. Tekrar dene.");
    } finally { setBusy(false); }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const raw = Object.fromEntries(fields.map(([key]) => [key, String(form.get(key) ?? "")])) as Delivery;
    const result = validateDelivery({ ...raw, eposta: email });
    const problem = Object.values(result.errors)[0];
    if (problem) { setError(problem); return; }
    const body = addressBody(result.values, String(form.get("title")), form.has("primary"));
    void save(edit ? "adresDuzenle" : "adresEkle", body, edit?.id);
  }

  function start(row?: Address) {
    setError(""); setConfirm(""); setEdit(row ?? null); setCity(row?.province ?? "");
  }

  return <details>
    <summary>Adreslerim ({rows.length})</summary>
    {busy && <p role="status">Adresler güncelleniyor…</p>}
    {error && <p role="alert" className="warning">{error}</p>}
    {edit === undefined ? <>
      {rows.map(row => <article className={styles.note} key={row.id}>
        <h3>{row.address_name || row.city}{row.is_default_shipping && " · Varsayılan"}</h3>
        <p>{row.first_name} {row.last_name} · {row.phone}</p>
        <p>{row.address_1}, {row.postal_code} {row.city} / {row.province}</p>
        {confirm === row.id ? <>
          <p>Bu adres silinsin mi?</p>
          <div className={styles.links}>
            <button disabled={busy} className="under" onClick={() => save("adresSil", {}, row.id)}>Evet, sil</button>
            <button className="under" onClick={() => setConfirm("")}>Vazgeç</button>
          </div>
        </> : <div className={styles.links}>
          <button disabled={busy} className="under" onClick={() => start(row)}>Düzenle</button>
          {!row.is_default_shipping && <button disabled={busy} className="under"
            onClick={() => save("adresDuzenle", { is_default_shipping: true }, row.id)}>Varsayılan yap</button>}
          <button disabled={busy} className="under" onClick={() => setConfirm(row.id)}>Sil</button>
        </div>}
      </article>)}
      <button disabled={busy} className="outline" onClick={() => start()}>Yeni adres ekle</button>
    </> : <form onSubmit={submit}>
      <label>Adres başlığı<input required name="title" maxLength={50} placeholder="Ev, iş…" defaultValue={edit?.address_name ?? ""} /></label>
      {fields.map(([key, label, autoComplete, maxLength]) => {
        if (key === "eposta") return null;
        const props = { name: key, autoComplete, required: key !== "posta_kodu" };
        return <label key={key}>{label}
          {key === "il" ? <select {...props} value={city} onChange={e => setCity(e.target.value)}>
            <option value="">İl seç</option>{ILLER.map(il => <option key={il}>{il}</option>)}
          </select> : key === "ilce" ? <select {...props} key={city} disabled={!city}
            defaultValue={city === edit?.province ? edit.city : ""}>
            <option value="">{city ? "İlçe seç" : "Önce il seç"}</option>
            {districtsFor(city).map(name => <option key={name}>{name}</option>)}
          </select> : key === "acik_adres" ? <textarea {...props} maxLength={maxLength} defaultValue={values?.[key]} rows={3} />
          : <input {...props} type={key === "telefon" ? "tel" : "text"} maxLength={maxLength} defaultValue={values?.[key]} />}
        </label>;
      })}
      <label className={styles.check}><input type="checkbox" name="primary" defaultChecked={edit?.is_default_shipping ?? !rows.length} />Varsayılan teslimat adresim</label>
      <button className="primary" disabled={busy}>Adresi kaydet</button>
      <button type="button" disabled={busy} className="under" onClick={() => { setEdit(undefined); setError(""); }}>Vazgeç</button>
    </form>}
  </details>;
}
