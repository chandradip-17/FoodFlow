import { Compass } from "lucide-react";
import { Logo } from "@/components/logo";
import { EmptyState } from "@/components/ui/bits";
export default function NotFound() { return <main id="main" className="wrap pt-6"><Logo /><EmptyState icon={Compass} title="This page does not exist" action={{ href: "/", label: "Go home" }}>Check the address, or start again from the home page.</EmptyState></main>; }
