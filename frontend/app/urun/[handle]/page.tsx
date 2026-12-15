import { notFound } from "next/navigation";
import { ProductPage } from "../../../components/product";
import { products } from "../../../lib/catalog";

type Props = { params: Promise<{ handle: string }> };

export function generateStaticParams() {
  return products.map(({ handle }) => ({ handle }));
}

async function getProduct({ params }: Props) {
  const { handle } = await params;
  return products.find(p => p.handle === handle) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const product = await getProduct(props);
  return { title: product.name + " · " + product.color };
}

export default async function Product(props: Props) {
  const product = await getProduct(props);
  return <ProductPage key={product.handle} product={product} />;
}
