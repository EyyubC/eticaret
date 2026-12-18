import { redirect } from "next/navigation";

// Eski üyelik aydınlatma taslağı; artık tek KVKK aydınlatma metni kullanılıyor (T-CL-022).
export default function Page() { redirect("/yasal/kvkk-aydinlatma"); }
