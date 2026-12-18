import Link from "next/link";
import styles from "../../components/support.module.css";
import { yasalListe } from "../../lib/yasal";
import { SaticiBilgileri } from "../../components/satici";

export const dynamic = "force-dynamic";
export const metadata = { title: "Yasal bilgiler" };

export default async function Page() {
  const l = await yasalListe();
  return <article className={styles.page}>
    <Link className="under" href="/">← Mağazaya dön</Link>
    <h1>Yasal bilgiler</h1>
    {!l ? <p role="alert">Liste şu an yüklenemedi. Biraz sonra tekrar dene.</p> : <>
      {l.belgeler.map(b => <section key={b.kod}>
        <h2><Link href={b.yol}>{b.baslik}</Link></h2>
        <p>{b.ozet}</p>
      </section>)}
      <SaticiBilgileri satici={l.satici} />
    </>}
  </article>;
}
