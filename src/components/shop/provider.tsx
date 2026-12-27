"use client";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { CartView } from "@/server/services/cart";
import type { MenuItem } from "@/server/services/catalog";
import { api, ApiError, messageOf } from "@/lib/api";
import { Button } from "../ui/button";
import { Dialog, DialogContent } from "../ui/overlay";
import { CartDrawer } from "./cart-drawer";
import { ItemDialog } from "./item-dialog";
import { MealMatePanel } from "./mealmate-panel";

export type AddLine = { menuItemId: string; quantity?: number; optionIds?: string[]; instructions?: string | null; surplusOfferId?: string | null };
type Source = "menu" | "mealmate" | "builder" | "reorder" | "surplus";
export type SheetItem = MenuItem & { restaurantName?: string };
export type ShopUser = { id: string; name: string; email: string } | null;
type Coupon = { code: string; description: string };
type Initial = { cart: CartView; user: ShopUser; favorites: string[]; coupons: Coupon[]; demo: boolean; engine: "ai" | "rules" };
type Shop = Initial & {
  busy: boolean;
  add: (lines: AddLine[], o?: { source?: Source; open?: boolean; label?: string }) => Promise<boolean>;
  reorder: (orderId: string) => Promise<boolean>;
  setQuantity: (itemId: string, quantity: number) => Promise<void>;
  clear: () => Promise<void>;
  applyCoupon: (code: string | null) => Promise<string | null>;
  toggleFavorite: (kind: "restaurantId" | "menuItemId", id: string, name: string) => Promise<void>;
  openCart: () => void; openItem: (i: SheetItem, surplus?: boolean) => void; openMealMate: (prompt?: string) => void;
};
const Ctx = createContext<Shop | null>(null);
export const useShop = () => { const c = useContext(Ctx); if (!c) throw new Error("useShop outside ShopProvider"); return c; };

export function ShopProvider({ children, ...initial }: Initial & { children: React.ReactNode }) {
  const router = useRouter();
  const [cart, setCart] = useState(initial.cart);
  const [favorites, setFavorites] = useState(initial.favorites);
  // Server refreshes win over whatever this tab was holding.
  const [seen, setSeen] = useState({ cart: initial.cart, favorites: initial.favorites });
  if (seen.cart !== initial.cart || seen.favorites !== initial.favorites) { setSeen({ cart: initial.cart, favorites: initial.favorites }); setCart(initial.cart); setFavorites(initial.favorites); }

  const [busy, setBusy] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [sheet, setSheet] = useState<{ item: SheetItem; surplus: boolean } | null>(null);
  const [mate, setMate] = useState<{ open: boolean; prompt?: string }>({ open: false });
  const [conflict, setConflict] = useState<{ message: string; next: string; retry: () => Promise<unknown> } | null>(null);

  const run = useCallback(async (fn: () => Promise<CartView>) => {
    setBusy(true);
    try { setCart(await fn()); return true; } catch (e) { toast.error(messageOf(e)); return false; } finally { setBusy(false); }
  }, []);

  const add: Shop["add"] = useCallback(async (lines, o = {}) => {
    const attempt = async (replace: boolean): Promise<boolean> => {
      setBusy(true);
      try {
        setCart(await api<CartView>("/cart", "POST", { lines, replace, source: o.source ?? "menu" }));
        setConflict(null);
        if (o.open) { setMate({ open: false }); setCartOpen(true); }
        else toast.success(o.label ? `${o.label} added` : "Added to cart", { id: "added", action: { label: "View cart", onClick: () => setCartOpen(true) } });
        return true;
      } catch (e) {
        if (e instanceof ApiError && e.code === "different_restaurant") setConflict({ message: e.message, next: String(e.details.next), retry: () => attempt(true) });
        else toast.error(messageOf(e));
        return false;
      } finally { setBusy(false); }
    };
    return attempt(false);
  }, []);

  const reorder = useCallback(async (orderId: string) => {
    const attempt = async (replace: boolean): Promise<boolean> => {
      setBusy(true);
      try {
        const { skipped } = await api<{ skipped: string[] }>(`/orders/${orderId}/reorder`, "POST", { replace });
        setCart(await api<CartView>("/cart"));
        setConflict(null); setCartOpen(true);
        if (skipped.length) toast(`Left out ${skipped.join(", ")}`, { description: "Not available right now." });
        return true;
      } catch (e) {
        if (e instanceof ApiError && e.code === "different_restaurant") setConflict({ message: e.message, next: String(e.details.next), retry: () => attempt(true) });
        else toast.error(messageOf(e));
        return false;
      } finally { setBusy(false); }
    };
    return attempt(false);
  }, []);

  const value = useMemo<Shop>(() => ({
    ...initial, cart, favorites, busy, add, reorder,
    setQuantity: async (itemId, quantity) => { await run(() => api("/cart", "PATCH", { itemId, quantity })); },
    clear: async () => { await run(() => api("/cart", "DELETE")); },
    applyCoupon: async (code) => {
      setBusy(true);
      try { setCart(await api<CartView>("/cart/coupon", "PUT", { code })); return null; } catch (e) { return messageOf(e); } finally { setBusy(false); }
    },
    toggleFavorite: async (kind, id, name) => {
      if (!initial.user) return void toast("Sign in to save favourites", { action: { label: "Sign in", onClick: () => router.push(`/login?next=${encodeURIComponent(location.pathname)}`) } });
      const was = favorites.includes(id);
      setFavorites((f) => (was ? f.filter((x) => x !== id) : [...f, id]));
      try { await api("/favorites", "POST", { [kind]: id }); toast(was ? `${name} removed from favourites` : `${name} saved to favourites`, { id: "fav" }); }
      catch (e) { setFavorites((f) => (was ? [...f, id] : f.filter((x) => x !== id))); toast.error(messageOf(e)); }
    },
    openCart: () => setCartOpen(true), openItem: (item, surplus = false) => setSheet({ item, surplus }), openMealMate: (prompt) => setMate({ open: true, prompt }),
  }), [initial, cart, favorites, busy, add, reorder, run, router]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <CartDrawer open={cartOpen} onOpenChange={setCartOpen} />
      <MealMatePanel open={mate.open} prompt={mate.prompt} onOpenChange={(open) => setMate({ open })} />
      <ItemDialog sheet={sheet} onClose={() => setSheet(null)} />
      <Dialog open={Boolean(conflict)} onOpenChange={(o) => !o && setConflict(null)}>
        <DialogContent title="Start a new cart?" description={conflict?.message}>
          <div className="flex flex-wrap justify-end gap-2 p-5 sm:px-6">
            <Button variant="outline" onClick={() => setConflict(null)}>Keep my cart</Button>
            <Button loading={busy} onClick={() => conflict?.retry()}>Clear and add from {conflict?.next}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  );
}
