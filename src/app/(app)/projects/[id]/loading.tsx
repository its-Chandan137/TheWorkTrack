import { Skeleton } from "@/components/skeleton";

export default function ProjectLoading() {
  return (
    <div className="space-y-4">
      <div className="space-y-2 border-b border-border pb-4">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="flex gap-4 border-b border-border pb-2">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-20" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-28" />
        <Skeleton className="h-8 w-28" />
        <Skeleton className="h-8 w-36" />
      </div>
      <div className="rounded-xl border border-border bg-surface overflow-hidden">
        {["To do", "In progress", "Done"].map((label) => (
          <div key={label} className="border-b border-border last:border-b-0">
            <div className="px-3 py-2 bg-surface-muted/50 flex items-center gap-2">
              <Skeleton className="h-2 w-2 rounded-full" />
              <Skeleton className="h-3 w-20" />
            </div>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-3 py-3 border-t border-border/60">
                <Skeleton className="h-4 w-4 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-6 w-20 hidden sm:block" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
