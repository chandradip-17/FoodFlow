"use client";
import { useId } from "react";
import { Checkbox as RCheckbox, Switch as RSwitch } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

const control = "w-full rounded-xl border border-line bg-surface px-3.5 text-ink placeholder:text-muted transition-colors hover:border-muted aria-invalid:border-red disabled:opacity-60";
export const Input = ({ className, ...p }: React.ComponentProps<"input">) => <input className={cn(control, "h-11", className)} {...p} />;
export const Textarea = ({ className, ...p }: React.ComponentProps<"textarea">) => <textarea className={cn(control, "min-h-20 py-2.5", className)} {...p} />;
export const Select = ({ className, ...p }: React.ComponentProps<"select">) => (
  <span className={cn("relative block", className)}>
    <select className={cn(control, "h-11 appearance-none pr-9")} {...p} />
    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
  </span>
);

type FieldProps = { label: string; error?: string; hint?: string; className?: string; children: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => React.ReactNode };
export function Field({ label, error, hint, className, children }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={cn("text-sm", error ? "text-red" : "text-muted")}>{note}</p>}
    </div>
  );
}

export function Check2({ label, detail, className, ...p }: React.ComponentProps<typeof RCheckbox.Root> & { label: React.ReactNode; detail?: React.ReactNode }) {
  const id = useId();
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <RCheckbox.Root id={id} className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border border-muted bg-surface data-[state=checked]:border-brand data-[state=checked]:bg-brand" {...p}>
        <RCheckbox.Indicator><Check className="size-3.5 text-on-brand" strokeWidth={3} aria-hidden /></RCheckbox.Indicator>
      </RCheckbox.Root>
      <label htmlFor={id} className="min-w-0 cursor-pointer leading-snug">{label}{detail && <span className="block text-sm text-muted">{detail}</span>}</label>
    </div>
  );
}
export const Switch = ({ className, ...p }: React.ComponentProps<typeof RSwitch.Root>) => (
  <RSwitch.Root className={cn("relative h-6.5 w-11 shrink-0 rounded-full bg-muted/50 transition-colors data-[state=checked]:bg-green disabled:opacity-50", className)} {...p}>
    <RSwitch.Thumb className="block size-5.5 translate-x-0.5 rounded-full bg-on-night shadow-soft transition-transform data-[state=checked]:translate-x-5" />
  </RSwitch.Root>
);

/** Toggle chip: a real button with aria-pressed. */
export function Chip({ active, className, ...p }: React.ComponentProps<"button"> & { active?: boolean }) {
  return <button type="button" aria-pressed={active} className={cn("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors [&_svg]:size-4", active ? "border-ink bg-ink text-bg" : "border-line bg-surface hover:border-muted", className)} {...p} />;
}
