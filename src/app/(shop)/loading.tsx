import { Skeleton } from "@/components/ui/bits";
export default function Loading() {
  return (
    <div className="wrap pt-8" role="status" aria-label="Loading">
      <Skeleton className="h-10 w-64" />
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i}><Skeleton className="aspect-[3/2]" /><Skeleton className="mt-3 h-5 w-2/3" /><Skeleton className="mt-2 h-4 w-1/2" /></div>)}</div>
    </div>
  );
}
