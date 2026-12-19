"use client";

import { useEffect, useRef, useState } from "react";
import { OrderReturns, ReturnHistory } from "../../components/returns";
import { OrderDetails } from "../../components/takip";
import { accountRequest } from "../../lib/backend";
import { returnError, type AccountReturns } from "../../lib/iadeler";
import type { Takip } from "../../lib/musteri";
import styles from "../../components/returns.module.css";

export function MemberOrders({ orders }: { orders: Takip[] }) {
  const [returns, setReturns] = useState<AccountReturns>();
  const [selected, setSelected] = useState<number>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const returnsSection = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    accountRequest<AccountReturns>("iadeler").then(data => {
      if (!active) return;
      setReturns(data);
      setError("");
    }).catch(err => { if (active) setError(returnError(err)); });
    return () => { active = false; };
  }, [revision]);

  const eligible = returns?.siparisler ?? [];
  function openReturn(no: number) {
    setSelected(no);
    returnsSection.current?.focus();
  }

  return <>
    {orders.map(order => <article key={order.no}>
      <p className="hint">{new Date(order.tarih).toLocaleDateString("tr-TR")}</p>
      <OrderDetails sonuc={order} />
      {eligible.some(item => item.no === order.no) &&
        <button className="outline" type="button" aria-controls="iadelerim" onClick={() => openReturn(order.no)}>
          İade / değişim talebi aç
        </button>}
    </article>)}
    <section id="iadelerim" ref={returnsSection} tabIndex={-1} className={styles.section}>
      <h2>İade ve değişim taleplerim</h2>
      {selected !== undefined ? <>
        <OrderReturns key={selected} access={{ no: selected }} onCreated={() => setRevision(n => n + 1)} />
        <button className="under" type="button" onClick={() => {
          setSelected(undefined);
          returnsSection.current?.focus();
        }}>Talep ekranını kapat</button>
      </> : eligible.length > 0 ? <form className={styles.form} onSubmit={e => {
        e.preventDefault();
        const no = eligible.length === 1 ? eligible[0].no : Number(new FormData(e.currentTarget).get("siparis"));
        if (eligible.some(order => order.no === no)) openReturn(no);
      }}>
        {eligible.length > 1 && <label>Sipariş seç
          <select name="siparis" required defaultValue="">
            <option value="">Bir sipariş seç</option>
            {eligible.map(order => <option key={order.no} value={order.no}>
              #{order.no} · {order.kalemler.filter(item => item.talep_edilebilir_adet > 0).map(item => item.ad).join(", ")}
            </option>)}
          </select>
        </label>}
        <button className="outline" type="submit">İade / değişim talebi aç{eligible.length === 1 ? ` · #${eligible[0].no}` : ""}</button>
      </form> : returns && !error && <p>Şu anda iade veya değişim talebi açabileceğin sipariş yok.</p>}
      {error ? <><p className="warning" role="alert">{error}</p>
        <button className="under" type="button" onClick={() => { setError(""); setRevision(n => n + 1); }}>Tekrar dene</button></>
        : !returns ? <p role="status">Talepler yükleniyor…</p>
          : !returns.talepler.length && <p>Henüz iade veya değişim talebin yok.</p>}
      {returns && <ReturnHistory requests={returns.talepler} />}
    </section>
  </>;
}
