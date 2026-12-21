export default function AdminArticleEditorLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-44 rounded bg-muted" />
        <div className="flex gap-2">
          <div className="h-10 w-24 rounded-md bg-muted" />
          <div className="h-10 w-20 rounded-md bg-muted" />
        </div>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <div className="h-10 w-full rounded-md bg-muted" />
          <div className="h-[420px] w-full rounded-md border border-border bg-muted/40" />
        </div>
        <div className="space-y-4 rounded-md border border-border bg-background p-4">
          <div className="h-10 w-full rounded bg-muted" />
          <div className="h-10 w-full rounded bg-muted" />
          <div className="h-36 w-full rounded bg-muted" />
          <div className="aspect-video w-full rounded bg-muted" />
        </div>
      </div>
    </div>
  );
}
