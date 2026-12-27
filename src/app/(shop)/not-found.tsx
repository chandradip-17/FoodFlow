import { Compass } from "lucide-react";
import { EmptyState } from "@/components/ui/bits";
export default function NotFound() { return <EmptyState icon={Compass} title="We could not find that" action={{ href: "/discover", label: "Browse restaurants" }}>It may have moved, or the link may be wrong.</EmptyState>; }
