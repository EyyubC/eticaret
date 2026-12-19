"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import {
  productReviews, reviewsPerPage, type ReviewPage, type ReviewSort, type ReviewSummary,
} from "../lib/reviews";
import styles from "./reviews.module.css";

const score = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "Europe/Istanbul" });
const fitLabels = { dar: "Dar kalıp", tam: "Tam kalıp", genis: "Geniş kalıp" };

export function Rating({ summary }: { summary?: ReviewSummary }) {
  if (!summary?.adet || summary.ortalama == null) return null;
  const value = score.format(summary.ortalama);
  return <span className={styles.rating}>
    <Star aria-hidden="true" />
    <span aria-hidden="true">{value} ({summary.adet})</span>
    <span className={styles.srOnly}>{value} / 5 puan, {summary.adet} değerlendirme</span>
  </span>;
}

export function ProductReviews({ handle }: { handle: string }) {
  const [sort, setSort] = useState<ReviewSort>("yeni");
  const [offset, setOffset] = useState(0);
  const [retry, setRetry] = useState(0);
  const [summary, setSummary] = useState<ReviewPage["ozet"]>();
  const [page, setPage] = useState<ReviewPage>();
  const [error, setError] = useState(false);

  useEffect(() => {
    let current = true;
    productReviews(handle, sort, offset).then(result => {
      if (!current) return;
      setPage(result);
      setSummary(result.ozet);
    }).catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [handle, sort, offset, retry]);

  function clearPage() {
    setPage(undefined);
    setError(false);
  }

  return <section className={styles.reviews} aria-labelledby="reviews-heading">
    <h2 id="reviews-heading">Müşteri değerlendirmeleri</h2>
    {!!summary?.adet && <div className={styles.overview}>
      <div>
        <Rating summary={summary} />
        <ul className={styles.distribution} aria-label="Puan dağılımı">
          {[5, 4, 3, 2, 1].map(stars => <li key={stars}>
            <span>{stars} yıldız</span>
            <meter aria-label={stars + " yıldız"} min={0} max={summary.adet} value={summary.dagilim[stars]} />
            <span>{summary.dagilim[stars]}</span>
          </li>)}
        </ul>
      </div>
      <label className={styles.sort}>
        Sırala
        <select value={sort} onChange={event => {
          clearPage();
          setSort(event.target.value as ReviewSort);
          setOffset(0);
        }}>
          <option value="yeni">En yeni</option>
          <option value="yuksek">En yüksek puan</option>
          <option value="dusuk">En düşük puan</option>
          <option value="yorumlu">Yorum içerenler önce</option>
        </select>
      </label>
    </div>}
    {error ? <div role="status">
      <p>Değerlendirmeler yüklenemedi.</p>
      <button className="under" onClick={() => { clearPage(); setRetry(n => n + 1); }}>Yeniden dene</button>
    </div> : !page ? <p role="status">Değerlendirmeler yükleniyor…</p>
      : !page.toplam ? <p>Henüz değerlendirme yok.</p>
      : <>
        <ul className={styles.list}>
          {page.yorumlar.map(review => <li key={review.id} className={styles.review}>
            <div className={styles.reviewHeader}>
              <strong>{review.ad}</strong>
              <time dateTime={review.tarih}>{date.format(new Date(review.tarih))}</time>
            </div>
            <span className={styles.rating}><Star aria-hidden="true" />{review.puan} / 5</span>
            {(review.numara || review.kalip) && <p className={styles.fit}>
              {[review.numara && review.numara + " numara", review.kalip && fitLabels[review.kalip]].filter(Boolean).join(" · ")}
            </p>}
            {review.metin && <p className={styles.body}>{review.metin}</p>}
            {review.satici_yaniti && <div className={styles.reply}>
              <strong>Walk Women yanıtı</strong>
              <p className={styles.body}>{review.satici_yaniti}</p>
            </div>}
          </li>)}
        </ul>
        {(offset > 0 || offset + reviewsPerPage < page.toplam) && <div className={styles.pagination}>
          <button className="outline" disabled={offset === 0} onClick={() => {
            clearPage();
            setOffset(n => Math.max(0, n - reviewsPerPage));
          }}>Önceki</button>
          <span>{Math.floor(offset / reviewsPerPage) + 1} / {Math.ceil(page.toplam / reviewsPerPage)}</span>
          <button className="outline" disabled={offset + reviewsPerPage >= page.toplam} onClick={() => {
            clearPage();
            setOffset(n => n + reviewsPerPage);
          }}>Sonraki</button>
        </div>}
      </>}
  </section>;
}
