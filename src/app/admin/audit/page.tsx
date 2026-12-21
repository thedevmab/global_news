import { redirect } from "next/navigation";
import { format } from "date-fns";
import { getCurrentUser } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { listAuditLogs } from "@/server/dashboard/service";
import { AdminTable } from "@/components/admin/AdminTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";

export const metadata = { title: "Audit log" };

function formatMetadata(meta: unknown): string {
  if (!meta || typeof meta !== "object") return "—";
  try {
    const entries = Object.entries(meta as Record<string, unknown>);
    if (entries.length === 0) return "—";
    return entries
      .map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
      .join(" · ");
  } catch {
    return "—";
  }
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/audit");
  try {
    requirePermission(user, "audit:view");
  } catch {
    redirect("/admin");
  }

  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const data = await listAuditLogs(user, { q: sp.q, page });

  const hrefForPage = (p: number) => {
    const params = new URLSearchParams();
    if (sp.q) params.set("q", sp.q);
    params.set("page", String(p));
    return `/admin/audit?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold">Audit log</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track editorial, user access, and system actions across the CMS (
            {data.total} events recorded).
          </p>
        </div>
      </div>

      <form className="flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={sp.q}
          placeholder="Search by action, entity, or user…"
          className="h-10 w-full min-w-0 rounded-md border border-border bg-background px-3 text-sm sm:w-80"
        />
        <Button type="submit" variant="outline" className="min-h-10">
          Filter
        </Button>
      </form>

      {/* Mobile cards */}
      <ul className="space-y-3 md:hidden">
        {data.items.map((log) => (
          <li
            key={log.id}
            className="space-y-2 rounded-md border border-border bg-background p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <Badge variant="muted" className="font-mono text-[11px]">
                {log.action}
              </Badge>
              <time
                dateTime={log.createdAt.toISOString()}
                className="text-xs text-muted-foreground"
              >
                {format(log.createdAt, "MMM d, yyyy HH:mm")}
              </time>
            </div>
            <p className="text-xs font-medium">
              {log.actor ? `${log.actor.name} (${log.actor.email})` : "System"}
            </p>
            <p className="text-xs text-muted-foreground">
              {log.entityType}
              {log.entityId ? ` · ${log.entityId.slice(0, 8)}…` : ""}
            </p>
            {log.metadata ? (
              <p className="break-all text-[11px] text-muted-foreground">
                {formatMetadata(log.metadata)}
              </p>
            ) : null}
          </li>
        ))}
        {data.items.length === 0 ? (
          <li className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            No audit events match your filter.
          </li>
        ) : null}
      </ul>

      {/* Desktop table */}
      <div className="hidden md:block">
        <AdminTable>
          <thead>
            <tr>
              <th>Time</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Entity</th>
              <th>Details</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((log) => (
              <tr key={log.id}>
                <td className="whitespace-nowrap text-xs text-muted-foreground">
                  {format(log.createdAt, "yyyy-MM-dd HH:mm:ss")}
                </td>
                <td>
                  {log.actor ? (
                    <div>
                      <p className="text-sm font-medium">{log.actor.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {log.actor.email}
                      </p>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">System</span>
                  )}
                </td>
                <td>
                  <Badge variant="muted" className="font-mono text-[11px]">
                    {log.action}
                  </Badge>
                </td>
                <td className="text-xs">
                  <span className="font-medium">{log.entityType}</span>
                  {log.entityId ? (
                    <span className="block font-mono text-[11px] text-muted-foreground">
                      {log.entityId}
                    </span>
                  ) : null}
                </td>
                <td className="max-w-xs break-words text-xs text-muted-foreground">
                  {formatMetadata(log.metadata)}
                </td>
                <td className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                  {log.ipAddress || "—"}
                </td>
              </tr>
            ))}
            {data.items.length === 0 ? (
              <tr>
                <td colSpan={6} className="admin-table-empty">
                  No audit events match your filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </AdminTable>
      </div>

      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        hrefForPage={hrefForPage}
      />
    </div>
  );
}
