"use client";
import { ThemeProvider, useTheme } from "next-themes";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";

function Toasts() {
  const { resolvedTheme } = useTheme();
  return <Toaster theme={resolvedTheme === "dark" ? "dark" : "light"} position="top-center" offset={76} toastOptions={{ style: { background: "var(--surface)", color: "var(--ink)", borderColor: "var(--line)", borderRadius: "1rem", fontFamily: "var(--font-sans)", fontSize: "0.95rem" } }} />;
}
export const Providers = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
    <MotionConfig reducedMotion="user">{children}</MotionConfig>
    <Toasts />
  </ThemeProvider>
);
