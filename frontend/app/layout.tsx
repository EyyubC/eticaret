import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import "./style.css";
import { Storefront } from "../components/storefront";
import { store } from "../lib/catalog";

export const metadata: Metadata = {
  title: { default: store.brand + " | Kadın ayakkabıları", template: "%s · " + store.brand },
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="tr"><body><Storefront>{children}</Storefront></body></html>;
}
