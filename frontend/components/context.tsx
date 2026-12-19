"use client";

import { createContext, useContext } from "react";
import type { CartItem, Filters, Line, Product } from "../lib/shop";

import type { ReviewSummary } from "../lib/reviews";

export type Panel =
  | { type: "chat" }
  | { type: "menu" }
  | { type: "cart" }
  | { type: "quick"; product: Product }
  | { type: "checkout"; singleVariantId?: string }
  | { type: "filter" }
  | null;

type StoreState = {
  products: Product[];
  reviewSummaries: Record<string, ReviewSummary>;
  catalog: "loading" | "ready" | "error";
  catalogError: string;
  reload: () => void;
  clearCart: () => void;
  filters: Filters;
  change: (patch: Partial<Filters>) => void;
  favorites: string[];
  toggle: (handle: string) => void;
  cart: CartItem[];
  lines: Line[];
  resize: (product: Product, from: string, to: string) => void;
  update: (id: string, quantity: number) => void;
  open: (panel: Panel) => void;
};

export const ShopContext = createContext<StoreState | null>(null);
export function useShop() {
  const state = useContext(ShopContext);
  if (!state) throw new Error("Storefront context missing");
  return state;
}
