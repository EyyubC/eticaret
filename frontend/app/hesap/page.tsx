import Account from "./account";

export const metadata = { title: "Hesabım", referrer: "no-referrer" as const };

export default function Page() {
  return <Account initial="giris" />;
}
