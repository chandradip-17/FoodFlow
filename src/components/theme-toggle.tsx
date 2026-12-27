"use client";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { Chip } from "./ui/form";

const never = () => () => {};
export const useMounted = () => useSyncExternalStore(never, () => true, () => false);

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = useMounted() && resolvedTheme === "dark";
  return (
    <button type="button" onClick={() => setTheme(dark ? "light" : "dark")} aria-label={dark ? "Use light theme" : "Use dark theme"} className="grid size-11 place-items-center rounded-full transition-colors hover:bg-subtle">
      {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
    </button>
  );
}
export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Theme">
      {([["light", "Light", Sun], ["dark", "Dark", Moon], ["system", "Match device", Monitor]] as const).map(([v, label, Icon]) => (
        <Chip key={v} active={mounted && theme === v} onClick={() => setTheme(v)}><Icon aria-hidden />{label}</Chip>
      ))}
    </div>
  );
}
