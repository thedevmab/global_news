export default function PublicLoading() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse space-y-8 px-4 py-8">
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="aspect-[16/9] w-full rounded-sm bg-muted" />
          <div className="h-8 w-3/4 rounded bg-muted" />
          <div className="h-4 w-full rounded bg-muted" />
        </div>
        <div className="space-y-4 lg:col-span-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex gap-3 border-b border-border pb-4">
              <div className="flex-1 space-y-2">
                <div className="h-3 w-16 rounded bg-muted" />
                <div className="h-4 w-full rounded bg-muted" />
              </div>
              <div className="h-20 w-24 shrink-0 rounded-sm bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
