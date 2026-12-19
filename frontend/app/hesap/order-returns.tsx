"use client";

import { useEffect, useState } from "react";
import { OrderReturns, ReturnHistory } from "../../components/returns";
import { OrderDetails } from "../../components/takip";
import { accountRequest } from "../../lib/backend";
import { returnError, type AccountReturns } from "../../lib/iadeler";
import type { Takip } from "../../lib/musteri";

export function MemberOrders({ orders }: { orders: Takip[] }) {
  const [returns, setReturns] = useState<AccountReturns>();
  const [selected, setSelected] = useState<number>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    accountRequest<AccountReturns>("iadeler").then(data => {
      if (!active) return;
      setReturns(data);
      setError("");
    }).catch(err => { if (active) setError(returnError(err)); });
    return () => { active = false; };
  }, [revision]);

  return <>
    {orders.map(order => <article key={order.no}>
      <p className="hint">{new Date(order.tarih).toLocaleDateString("tr-TR")}</p>
      <OrderDetails sonuc={order} />
      {(selected === order.no || returns?.siparisler.some(item => item.no === order.no)) &&
        <button className="outline" type="button" aria-expanded={selected === order.no}
          onClick={() => setSelected(current => current === order.no ? undefined : order.no)}>
          {selected === order.no ? "İade ve değişim ekranını kapat" : "İade / değişim talebi aç"}
        </button>}
      {selected === order.no && <OrderReturns access={{ no: order.no }} onCreated={() => setRevision(n => n + 1)} />}
    </article>)}
    <section>
      <h2>İade ve değişim taleplerim</h2>
      {error ? <><p className="warning" role="alert">{error}</p>
        <button className="under" type="button" onClick={() => { setError(""); setRevision(n => n + 1); }}>Tekrar dene</button></>
        : !returns ? <p role="status">Talepler yükleniyor…</p>
          : !returns.talepler.length && <p>Henüz iade veya değişim talebin yok.</p>}
      {returns && <ReturnHistory requests={returns.talepler} />}
    </section>
  </>;
}
