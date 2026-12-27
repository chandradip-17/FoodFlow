import Image from "@/components/photo";
import Link from "next/link";
import { Leaf } from "lucide-react";
import type { RestaurantCard as R } from "@/server/services/catalog";
import { plural, rupees } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Rating } from "../ui/bits";
import { FavoriteButton } from "./dish-card";

export function RestaurantCard({ r, priority, className }: { r: R; priority?: boolean; className?: string }) {
  const off = !r.isOpen || !r.deliverable;
  return (
    <article className={cn("group relative min-w-0", className)}>
      <div className="relative aspect-[3/2] overflow-hidden rounded-card bg-subtle">
        <Image src={r.coverImage} alt="" fill preload={priority} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" className={cn("object-cover transition-transform duration-500 group-hover:scale-[1.04]", off && "grayscale")} />
        {off ? <span className="absolute bottom-3 left-3 rounded-full bg-ink px-3 py-1 text-sm font-semibold text-bg">{r.isOpen ? "Too far away" : "Closed now"}</span>
          : r.surplusCount > 0 ? <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-green-soft px-3 py-1 text-sm font-semibold text-green-ink"><Leaf className="size-4" aria-hidden />{plural(r.surplusCount, "surplus deal")}</span>
          : r.freeDeliveryAbove != null && r.fee > 0 ? <span className="absolute bottom-3 left-3 rounded-full bg-surface px-3 py-1 text-sm font-semibold text-ink">Free delivery over {rupees(r.freeDeliveryAbove)}</span> : null}
      </div>
      <div className="pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="min-w-0 text-lg font-semibold leading-snug"><Link href={`/restaurants/${r.slug}`} className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-brand-ink">{r.name}</Link></h3>
          <Rating value={r.ratingAvg} count={r.ratingCount} className="shrink-0 text-sm" />
        </div>
        <p className="text-sm text-muted">{r.cuisines.join(", ")}, {"₹".repeat(r.priceLevel)}<span className="sr-only"> price level {r.priceLevel} of 3</span></p>
        <p className="tnum mt-1 text-sm">{r.etaMinutes} min <span className="text-muted">({r.km} km)</span>, {r.fee ? `${rupees(r.fee)} delivery` : "free delivery"}</p>
      </div>
      <FavoriteButton kind="restaurantId" id={r.id} name={r.name} className="absolute right-3 top-3 z-10" />
    </article>
  );
}
