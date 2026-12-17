import type { Delivery } from "./delivery.ts";

export type Address = {
  id: string; address_name?: string | null; first_name: string; last_name: string;
  address_1: string; phone: string; city: string; province: string;
  postal_code?: string | null; is_default_shipping: boolean;
};

export function deliveryFrom(address: Address, email: string): Delivery {
  return { ad: address.first_name, soyad: address.last_name, eposta: email, telefon: address.phone,
    il: address.province, ilce: address.city, acik_adres: address.address_1, posta_kodu: address.postal_code ?? "" };
}

export function addressBody(d: Delivery, title: string, primary: boolean) {
  return { first_name: d.ad, last_name: d.soyad, phone: d.telefon, province: d.il, city: d.ilce,
    address_1: d.acik_adres, postal_code: d.posta_kodu, address_name: title.trim(),
    country_code: "tr", is_default_shipping: primary };
}
