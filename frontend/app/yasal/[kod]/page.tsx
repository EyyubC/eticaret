import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "../../../components/support.module.css";
import { yasalBelge, yasalListe } from "../../../lib/yasal";
import { noindex, sayfaSeo } from "../../../lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ kod: string }>; searchParams: Promise<{ sepet?: string }> };

export async function generateMetadata({ params, searchParams }: Props) {
  const { kod } = await params;
  const b = await yasalBelge(kod);
  const title = b?.baslik ?? "Yasal bilgiler";
  if (!b || (await searchParams).sepet) return { title, robots: noindex };
  return sayfaSeo("/yasal/" + encodeURIComponent(kod), { title });
}

// Ödeme adımından ?sepet=cart_… ile açılırsa ön bilgilendirme ve sözleşmede alıcı, ürünler ve tutar dolu gelir.
export default async function Page({ params, searchParams }: Props) {
  const { kod } = await params;
  const { sepet } = await searchParams;
  const [b, liste] = await Promise.all([yasalBelge(kod, sepet), yasalListe()]);
  if (!b) {
    if (!liste) return <article className={styles.page}><h1>Yasal bilgiler</h1>
      <p role="alert">Metin şu an yüklenemedi. Biraz sonra tekrar dene.</p></article>;
    notFound();
  }
  return <article className={styles.page}>
    <Link className="under" href="/yasal">← Yasal bilgiler</Link>
    <h1>{b.baslik}</h1>
    {b.bolumler.map(bolum => <section key={bolum.baslik}>
      <h2>{bolum.baslik}</h2>
      {bolum.metin.map((m, i) => <p key={i} style={{ whiteSpace: "pre-line" }}>{m}</p>)}
    </section>)}
    <p><small>Sürüm: {b.surum}</small></p>
    <div className={styles.more}>
      {liste?.belgeler.filter(x => x.kod !== b.kod).map(x => <Link key={x.kod} href={x.yol}>{x.baslik} →</Link>)}
    </div>
  </article>;
}
