import Account from "../account";

export const metadata = { title: "E-posta doğrulama", referrer: "no-referrer" as const };

export default function Page() {
  return <Account initial="dogrula" />;
}
