export default function AdminArticlesLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-32 rounded bg-muted" />
        <div className="h-10 w-28 rounded-md bg-muted" />
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="h-10 w-48 rounded-md bg-muted" />
        <div className="h-10 w-32 rounded-md bg-muted" />
        <div className="h-10 w-20 rounded-md bg-muted" />
      </div>
      <div className="overflow-hidden rounded-md border border-border bg-background">
        <div className="h-10 border-b border-border bg-muted/50" />
        <div className="divide-y divide-border">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3.5">
              <div className="h-4 w-4 rounded bg-muted" />
              <div className="h-4 flex-1 rounded bg-muted" />
              <div className="h-4 w-24 rounded bg-muted" />
              <div className="h-4 w-20 rounded bg-muted" />
              <div className="h-6 w-20 rounded-full bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
