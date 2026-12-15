import Link from "next/link";

export default function NotFound() {
  return <section className="empty">
    <h1>Bu ürün bulunamadı</h1>
    <Link className="primary" href="/">Modellere dön</Link>
  </section>;
}
