"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { deleteReview, memberReviews, reviewError, saveReview, type Fit, type MemberReview,
  type MemberReviewList, type ReviewInput, type ReviewTarget } from "../../lib/reviews";
import styles from "./account.module.css";
import reviewStyles from "./member-reviews.module.css";

const labels = { bekliyor: "Onay bekliyor", yayinda: "Yayında", gizli: "Yayında değil" };
const fits: Record<Fit, string> = { dar: "Dar kalıp", tam: "Tam kalıp", genis: "Geniş kalıp" };
type Editor = { target: ReviewTarget; existing?: MemberReview };

export function MemberReviews() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<MemberReviewList>();
  const [editor, setEditor] = useState<Editor>();
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const writing = useRef(false);
  const confirmation = useId();

  useEffect(() => {
    if (!open) return;
    let active = true;
    memberReviews().then(list => { if (active) setData(list); })
      .catch(err => { if (active) setError(reviewError(err)); });
    return () => { active = false; };
  }, [open, revision]);

  function edit(target: ReviewTarget, existing?: MemberReview) {
    setEditor({ target, existing }); setConfirm(""); setNotice(""); setError("");
  }

  async function change(action: () => Promise<void>) {
    if (writing.current) return;
    writing.current = true;
    setBusy(true); setError(""); setNotice("");
    try { await action(); }
    catch (err) { setError(reviewError(err)); }
    finally { setBusy(false); writing.current = false; }
  }

  function save(input: ReviewInput) {
    return change(async () => {
      const { yorum } = await saveReview(input);
      setData(previous => previous && ({
        yorumlanabilir: previous.yorumlanabilir.filter(item => item.handle !== yorum.handle),
        yorumlarim: [yorum, ...previous.yorumlarim.filter(item => item.handle !== yorum.handle)],
      }));
      setEditor(undefined);
      setNotice("Değerlendirmen kaydedildi. Mağaza onayladıktan sonra ürün sayfasında görünecek.");
    });
  }

  function remove(handle: string) {
    return change(async () => {
      await deleteReview(handle);
      setData(previous => previous && ({
        ...previous, yorumlarim: previous.yorumlarim.filter(item => item.handle !== handle),
      }));
      setConfirm("");
      setNotice("Değerlendirmen silindi.");
      setRevision(n => n + 1);
    });
  }

  return <details onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>Değerlendirmelerim</summary>
    <section className={reviewStyles.section} aria-label="Değerlendirmelerim">
      {notice && <p className={styles.note} role="status">{notice}</p>}
      {editor ? <ReviewForm key={editor.target.handle} editor={editor} busy={busy} error={error}
        onSave={save} onCancel={() => { setEditor(undefined); setError(""); }} />
        : <>
          {error && <div><p role="alert" className="warning">{error}</p>
            <button type="button" className="under" onClick={() => { setError(""); setRevision(n => n + 1); }}>Listeyi yenile</button></div>}
          {!data && !error && <p role="status">Değerlendirmeler yükleniyor…</p>}
          {data && <>
            <h2>Değerlendirebileceğin ürünler</h2>
            {!data.yorumlanabilir.length && <p>Değerlendirme bekleyen teslim edilmiş ürünün yok.</p>}
            {data.yorumlanabilir.map(item => <article className={styles.note} key={item.handle}>
              <h3><Link href={`/urun/${encodeURIComponent(item.handle)}`}>{item.urun_adi}</Link></h3>
              <p>Sipariş #{item.siparis_no}{item.numara ? ` · ${item.numara} numara` : ""}</p>
              <button className="under" type="button" disabled={busy} onClick={() => edit(item)}>Değerlendir</button>
            </article>)}
            <h2>Yazdığım değerlendirmeler</h2>
            {!data.yorumlarim.length && <p>Henüz değerlendirme yazmadın.</p>}
            {data.yorumlarim.map(item => <article className={styles.note} key={item.handle}>
              <h3>{item.urun_adi}</h3>
              <p><strong>{item.puan} / 5</strong> · {labels[item.durum]}{item.numara ? ` · ${item.numara} numara` : ""}
                {item.kalip ? ` · ${fits[item.kalip]}` : ""}</p>
              {item.metin && <p>{item.metin}</p>}
              <p className="hint">Görünen ad: {item.ad}</p>
              {item.satici_yaniti && <p><strong>Mağaza yanıtı</strong> · {item.satici_yaniti}</p>}
              {confirm === item.handle ? <div role="group" aria-labelledby={confirmation}>
                <p id={confirmation}>Bu değerlendirmeyi kalıcı olarak silmek istiyor musun?</p>
                <div className={styles.links}>
                  <button className="under" type="button" disabled={busy} onClick={() => remove(item.handle)}>Evet, sil</button>
                  <button className="under" type="button" disabled={busy} onClick={() => setConfirm("")}>Vazgeç</button>
                </div>
              </div> : <div className={styles.links}>
                <button className="under" type="button" disabled={busy} onClick={() => edit(item, item)}>Düzenle</button>
                <button className="under" type="button" disabled={busy} onClick={() => { setConfirm(item.handle); setError(""); }}>Sil</button>
              </div>}
            </article>)}
          </>}
        </>}
    </section>
  </details>;
}

function ReviewForm({ editor, busy, error, onSave, onCancel }: {
  editor: Editor; busy: boolean; error: string; onSave: (input: ReviewInput) => void; onCancel: () => void;
}) {
  const { target, existing } = editor;
  const [validation, setValidation] = useState("");
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const score = Number(form.get("puan"));
    const comment = String(form.get("metin") ?? "").trim().replace(/\s+/g, " ");
    if (!Number.isInteger(score) || score < 1 || score > 5) return setValidation("1 ile 5 arasında bir yıldız puanı seç.");
    if (comment.length > 0 && comment.length < 10) return setValidation("Yorum yazarsan en az 10 karakter kullan.");
    setValidation("");
    onSave({ handle: target.handle, puan: score, metin: comment, kalip: String(form.get("kalip") ?? "") as Fit | "",
      isim_gizle: form.has("isim_gizle") });
  }

  return <form onSubmit={submit} aria-busy={busy}>
    <h2>{existing ? "Değerlendirmeyi düzenle" : "Değerlendirme yaz"}</h2>
    <p>{target.urun_adi}{target.numara ? ` · ${target.numara} numara` : ""}</p>
    {existing?.durum === "yayinda" && <p className="hint">Düzenlediğin değerlendirme yeniden mağaza onayına gönderilir.</p>}
    <fieldset disabled={busy} className={reviewStyles.stars}>
      <legend>Yıldız puanı</legend>
      <div>{[1, 2, 3, 4, 5].map(score => <label key={score}>
        <input type="radio" name="puan" value={score} required defaultChecked={score === existing?.puan} />
        <span>{score} <span aria-hidden="true">★</span><span className={reviewStyles.srOnly}> yıldız</span></span>
      </label>)}</div>
    </fieldset>
    <label>Kalıp (isteğe bağlı)<select name="kalip" defaultValue={existing?.kalip ?? ""} disabled={busy}>
      <option value="">Seç</option>
      {Object.entries(fits).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    <label>Yorum (isteğe bağlı, 10–1.000 karakter)
      <textarea name="metin" rows={4} maxLength={1000} defaultValue={existing?.metin ?? ""} disabled={busy} />
    </label>
    <label className={styles.check}><input type="checkbox" name="isim_gizle" disabled={busy}
      defaultChecked={existing?.ad.endsWith("***")} /> Adımı baş harflerle göster</label>
    {(validation || error) && <p className="warning" role="alert">{validation || error}</p>}
    <button className="primary" disabled={busy}>{busy ? "Kaydediliyor…" : "Değerlendirmeyi kaydet"}</button>
    <button className="under" type="button" disabled={busy} onClick={onCancel}>Vazgeç</button>
  </form>;
}
