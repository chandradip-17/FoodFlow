"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Maximize2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, messageOf } from "@/lib/api";
import { buttonStyles, Button } from "../ui/button";
import { Dialog, Sheet } from "../ui/overlay";
import { MealMateAvatar } from "./mealmate-avatar";
import { MealMateChat } from "./mealmate-chat";
import { useShop } from "./provider";

export function ClearChat({ onCleared }: { onCleared: () => void }) {
  return <Button variant="ghost" size="icon-sm" aria-label="Clear conversation" onClick={async () => { try { await api("/mealmate", "DELETE"); onCleared(); } catch (e) { toast.error(messageOf(e)); } }}><Trash2 aria-hidden /></Button>;
}
export function MealMatePanel({ open, prompt, onOpenChange }: { open: boolean; prompt?: string; onOpenChange: (o: boolean) => void }) {
  const [round, setRound] = useState(0);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Sheet title="MealMate" className="max-w-lg" action={<><ClearChat onCleared={() => setRound((r) => r + 1)} /><Link href="/meal-mate" onClick={() => onOpenChange(false)} aria-label="Open full page" className={buttonStyles({ variant: "ghost", size: "icon-sm" })}><Maximize2 aria-hidden /></Link></>}>
        <MealMateChat key={round} prompt={round ? undefined : prompt} />
      </Sheet>
    </Dialog>
  );
}
export function MealMateButton() {
  const { openMealMate } = useShop();
  const path = usePathname();
  if (["/meal-mate", "/checkout", "/cart"].some((p) => path.startsWith(p))) return null;
  return (
    <button type="button" onClick={() => openMealMate()} className="fixed bottom-6 right-6 z-30 hidden items-center gap-2.5 rounded-full bg-night py-2 pl-2 pr-5 font-semibold text-on-night shadow-lift transition-transform hover:-translate-y-0.5 active:scale-95 md:flex">
      <MealMateAvatar className="size-10" />Ask MealMate
    </button>
  );
}
