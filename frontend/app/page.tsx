import { Catalog } from "../components/catalog";
import { sayfaSeo } from "../lib/seo";

export function generateMetadata() {
  return sayfaSeo("/", { description: "Walk Women kadın ayakkabı koleksiyonunda blok topuklu modelleri, stilettoları ve çantalı takımları keşfet." });
}

export default function Home() {
  return <Catalog />;
}
