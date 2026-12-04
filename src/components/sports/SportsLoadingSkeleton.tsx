import { Skeleton } from "@/components/ui/skeleton";

export function SportsLoadingSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading sports dashboard">
      <Skeleton className="h-32 w-full rounded-xl bg-slate-800/40" />
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-28 shrink-0 rounded-lg" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-36 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}
