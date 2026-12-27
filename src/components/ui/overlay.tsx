"use client";
import { Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;
const Overlay = () => <D.Overlay className="fixed inset-0 z-50 animate-fade bg-scrim" />;
const Close = ({ className }: { className?: string }) => (
  <D.Close className={cn("grid size-10 place-items-center rounded-full bg-surface text-ink transition-colors hover:bg-subtle", className)} aria-label="Close"><X className="size-5" aria-hidden /></D.Close>
);

type Shared = { title: string; description?: string; hideHeader?: boolean; children: React.ReactNode; className?: string };
/** Centred dialog on desktop, bottom sheet on phones. */
export function DialogContent({ title, description, hideHeader, children, className }: Shared) {
  return (
    <D.Portal>
      <Overlay />
      <D.Content aria-describedby={description ? undefined : ""} className={cn("fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] animate-rise flex-col overflow-hidden rounded-t-3xl bg-surface shadow-lift outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(32rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:animate-fade sm:rounded-3xl", className)}>
        <div className={cn("flex items-start justify-between gap-4 px-5 pt-5 sm:px-6", hideHeader && "sr-only")}>
          <div className="min-w-0">
            <D.Title className="display text-2xl">{title}</D.Title>
            {description && <D.Description className="mt-1 text-muted">{description}</D.Description>}
          </div>
          {!hideHeader && <Close className="-mr-2 -mt-1" />}
        </div>
        {hideHeader && <Close className="absolute right-3 top-3 z-10 shadow-soft" />}
        {children}
      </D.Content>
    </D.Portal>
  );
}
export function Sheet({ title, children, className, action }: Shared & { action?: React.ReactNode }) {
  return (
    <D.Portal>
      <Overlay />
      <D.Content aria-describedby="" className={cn("fixed inset-y-0 right-0 z-50 flex w-full max-w-md animate-sheet flex-col bg-bg shadow-lift outline-none", className)}>
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line px-4 sm:px-5">
          <D.Title className="display text-xl">{title}</D.Title>
          <div className="flex items-center gap-1">{action}<Close className="bg-transparent" /></div>
        </div>
        {children}
      </D.Content>
    </D.Portal>
  );
}
