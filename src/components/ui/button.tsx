import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

export const buttonStyles = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[background-color,color,transform,opacity] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-brand text-on-brand hover:bg-brand-hover",
        dark: "bg-ink text-bg hover:opacity-85",
        outline: "border border-line bg-surface text-ink hover:bg-subtle",
        ghost: "text-ink hover:bg-subtle",
        soft: "bg-brand-soft text-brand-ink hover:opacity-85",
        danger: "bg-red-soft text-red hover:opacity-85",
        green: "bg-green-soft text-green-ink hover:opacity-85",
      },
      size: { sm: "h-9 px-3.5 text-sm", md: "h-11 px-5 text-[0.95rem]", lg: "h-13 px-7 text-base", icon: "size-11", "icon-sm": "size-9" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);
type Props = React.ComponentProps<"button"> & VariantProps<typeof buttonStyles> & { asChild?: boolean; loading?: boolean };
export function Button({ className, variant, size, asChild, loading, disabled, children, ...props }: Props) {
  const cls = cn(buttonStyles({ variant, size }), className);
  if (asChild) return <Slot.Root className={cls} {...props}>{children}</Slot.Root>;
  return (
    <button type="button" className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
