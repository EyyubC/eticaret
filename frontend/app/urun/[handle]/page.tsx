import { ProductRoute } from "../../../components/product";

type Props = { params: Promise<{ handle: string }> };

// Ürün bilgisi tarayıcıda yerel backend'den yüklenir (components/storefront.tsx).
export default async function Product({ params }: Props) {
  const { handle } = await params;
  return <ProductRoute handle={handle} />;
}
