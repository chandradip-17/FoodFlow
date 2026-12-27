import Image from "@/components/photo";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { photo } from "@/lib/catalog";
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col px-5 py-4 md:px-10"><div className="flex items-center justify-between"><Logo /><ThemeToggle /></div><main id="main" className="mx-auto grid w-full max-w-md flex-1 content-center py-10">{children}</main></div>
      <div className="relative hidden lg:block"><Image src={photo("1585937421612-70a008356fbe", 1600)} alt="Two copper pans of curry with bowls of rice" fill preload sizes="50vw" className="object-cover" /></div>
    </div>
  );
}
