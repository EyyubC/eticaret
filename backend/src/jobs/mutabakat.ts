import { mutabakatCalistir } from "../lib/mutabakat"

// Her dakika ödeme mutabakatı. Redis varsa iş tek süreçte çalışır.
export default async function mutabakatIsi(container: any) {
  await mutabakatCalistir(container)
}

export const config = { name: "odeme-mutabakati", schedule: "* * * * *" }
