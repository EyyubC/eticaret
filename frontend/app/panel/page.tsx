import type { Metadata } from "next";
import "./panel.css";
import { Panel } from "../../components/panel/panel";

export const metadata: Metadata = { title: "Mağaza paneli", robots: { index: false, follow: false } };

export default function PanelSayfasi() {
  return <Panel />;
}
