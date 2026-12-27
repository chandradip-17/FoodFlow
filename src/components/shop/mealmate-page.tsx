"use client";
import { useState } from "react";
import { MealMateChat } from "./mealmate-chat";
import { ClearChat } from "./mealmate-panel";

export function MealMatePage({ prompt }: { prompt?: string }) {
  const [round, setRound] = useState(0);
  return (
    <div className="wrap pt-6">
      <div className="mx-auto flex h-[calc(100dvh-12rem)] min-h-[32rem] max-w-3xl flex-col overflow-hidden rounded-[1.75rem] border border-line bg-bg md:h-[calc(100dvh-9rem)]">
        <div className="flex items-center justify-between border-b border-line px-5 py-3"><h1 className="display text-2xl">MealMate</h1><ClearChat onCleared={() => setRound((r) => r + 1)} /></div>
        <MealMateChat key={round} wide prompt={round ? undefined : prompt} />
      </div>
    </div>
  );
}
