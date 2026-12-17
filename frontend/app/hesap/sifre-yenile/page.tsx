import Account from "../account";

export const metadata = { title: "Şifre yenileme", referrer: "no-referrer" as const };

export default function Page() {
  return <Account initial="yenile" />;
}
