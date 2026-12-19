import { ProductRoute } from "../../../components/product";
import { seoGorseli, urunMetadata, urunSeo } from "../../../lib/seo";

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props) {
  return urunMetadata(await urunSeo((await params).handle));
}

export default async function Product({ params }: Props) {
  const { handle } = await params;
  const seo = await urunSeo(handle);
  const jsonLd = seo && {
    ...seo.json_ld,
    image: seo.json_ld.image.map(gorsel => seoGorseli(gorsel, seo.kanonik)).filter(Boolean),
  };
  return <>
    {seo && <meta property="og:type" content="product" />}
    {jsonLd && <script type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
    <ProductRoute handle={handle} hasSeo={!!seo} />
  </>;
}
