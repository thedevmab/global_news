"use client";

import { useCallback, useEffect, useState } from "react";
import { ContactStatus } from "@prisma/client";
import {
  Check,
  Eye,
  Mail,
  MailOpen,
  Phone,
  RefreshCw,
  Reply,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  ContactMessageDto,
  ContactSummaryCounts,
} from "@/server/messages/service";
import { AdminTable } from "@/components/admin/AdminTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function statusVariant(
  status: ContactStatus,
): "accent" | "success" | "muted" | "outline" {
  switch (status) {
    case "NEW":
      return "accent";
    case "READ":
      return "success";
    case "REPLIED":
      return "outline";
    default:
      return "muted";
  }
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function notifySidebarBadge() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("gvn:messages-updated"));
  }
}

export function MessagesInbox({
  initialItems,
  initialSummary,
  initialTotal,
  initialPage,
  initialTotalPages,
}: {
  initialItems: ContactMessageDto[];
  initialSummary: ContactSummaryCounts;
  initialTotal: number;
  initialPage: number;
  initialTotalPages: number;
}) {
  const [items, setItems] = useState<ContactMessageDto[]>(initialItems);
  const [summary, setSummary] = useState<ContactSummaryCounts>(initialSummary);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(initialPage);
  const [totalPages, setTotalPages] = useState(initialTotalPages);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");

  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selected, setSelected] = useState<ContactMessageDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchMessages = useCallback(
    async (opts?: { silent?: boolean; targetPage?: number }) => {
      if (!opts?.silent) setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (statusFilter) params.set("status", statusFilter);
        params.set("sort", sort);
        params.set("page", String(opts?.targetPage ?? page));
        params.set("pageSize", "20");

        const res = await fetch(
          `/api/admin/contact-messages?${params.toString()}`,
          { cache: "no-store" },
        );
        const json = (await res.json().catch(() => null)) as {
          success?: boolean;
          message?: string;
          data?: {
            items: ContactMessageDto[];
            summary: ContactSummaryCounts;
            total: number;
            page: number;
            totalPages: number;
          };
        } | null;

        if (!res.ok || !json?.success || !json.data) {
          if (!opts?.silent) {
            setError(json?.message || "Unable to load contact messages.");
          }
          return;
        }

        setItems(json.data.items);
        setSummary(json.data.summary);
        setTotal(json.data.total);
        setPage(json.data.page);
        setTotalPages(json.data.totalPages);
        notifySidebarBadge();
      } catch {
        if (!opts?.silent) {
          setError("Network error while loading contact messages.");
        }
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    },
    [page, query, sort, statusFilter],
  );

  // Refetch on filter/search/sort/page changes (debounced slightly for search)
  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchMessages({ silent: true, targetPage: page });
    }, 200);
    return () => window.clearTimeout(id);
  }, [fetchMessages, page, query, sort, statusFilter]);

  // Automatic background refresh every 15s + on window focus
  useEffect(() => {
    const onFocus = () => void fetchMessages({ silent: true });
    const interval = window.setInterval(() => {
      if (!document.hidden) void fetchMessages({ silent: true });
    }, 15_000);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchMessages]);

  // Escape key closes modal
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  async function patchMessage(
    id: string,
    payload: { status?: ContactStatus; isRead?: boolean },
    successMsg?: string,
  ) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/contact-messages/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        data?: ContactMessageDto;
      } | null;

      if (!res.ok || !json?.success || !json.data) {
        setError(json?.message || "Unable to update message.");
        return null;
      }

      const updated = json.data;
      setItems((prev) =>
        prev.map((row) => (row.id === id ? updated : row)),
      );
      setSelected((prev) => (prev?.id === id ? updated : prev));
      if (successMsg) setNotice(successMsg);
      setBusyId(null);
      void fetchMessages({ silent: true });
      return updated;
    } catch {
      setError("Network error while updating message.");
      return null;
    } finally {
      setBusyId(null);
    }
  }

  async function openMessage(item: ContactMessageDto) {
    setError(null);
    setNotice(null);
    setSelected(item);

    if (!item.isRead || item.status === ContactStatus.NEW) {
      await patchMessage(item.id, { isRead: true });
    }
  }

  async function handleDelete(item: ContactMessageDto) {
    if (
      !window.confirm(
        `Delete message "${item.subject}" from ${item.fullName} permanently?`,
      )
    ) {
      return;
    }

    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/contact-messages/${item.id}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !json?.success) {
        setError(json?.message || "Failed to delete message.");
        return;
      }

      setSelected((prev) => (prev?.id === item.id ? null : prev));
      setNotice("Message deleted.");
      await fetchMessages({ silent: true });
    } catch {
      setError("Network error while deleting message.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold">Contact Messages</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Visitor inquiries submitted through /contact with automatic live updates.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => void fetchMessages()}
        >
          <RefreshCw
            className={cn("mr-1.5 h-3.5 w-3.5", loading && "animate-spin")}
            aria-hidden
          />
          {loading ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-background p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total Messages
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.total}</p>
        </div>
        <div className="rounded-lg border border-border bg-background p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-gvn-red">
            New Messages
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.newCount}</p>
        </div>
        <div className="rounded-lg border border-border bg-background p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Read Messages
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.readCount}</p>
        </div>
        <div className="rounded-lg border border-border bg-background p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Replied Messages
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.repliedCount}</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => {
              setPage(1);
              setQuery(e.target.value);
            }}
            placeholder="Search by name, email, or subject…"
            aria-label="Search contact messages"
            className="pl-9"
          />
        </div>

        <select
          aria-label="Filter messages by status"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="h-10 rounded-md border border-border bg-background px-3 text-sm"
        >
          <option value="">All statuses</option>
          <option value="UNREAD">Unread only ({summary.unreadCount})</option>
          {Object.values(ContactStatus).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort messages"
          value={sort}
          onChange={(e) => {
            setPage(1);
            setSort(e.target.value === "oldest" ? "oldest" : "newest");
          }}
          className="h-10 rounded-md border border-border bg-background px-3 text-sm"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>

      {error ? (
        <p
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="text-sm text-muted-foreground" role="status">
          {notice}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">
          {query || statusFilter
            ? "No contact messages match your current filters."
            : "No contact messages yet."}
        </p>
      ) : (
        <AdminTable>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Subject</th>
              <th>Date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const unread = !item.isRead;
              return (
                <tr
                  key={item.id}
                  className={cn(
                    "align-top",
                    unread && "bg-gvn-red/[0.04]",
                  )}
                >
                  <td data-label="Name">
                    <div className="flex items-center gap-2">
                      {unread ? (
                        <span
                          title="Unread message"
                          className="h-2 w-2 shrink-0 rounded-full bg-gvn-red"
                        />
                      ) : null}
                      <span className={unread ? "font-semibold" : "font-medium"}>
                        {item.fullName}
                      </span>
                    </div>
                  </td>
                  <td data-label="Email">
                    <a
                      href={`mailto:${item.email}`}
                      className="break-all text-gvn-navy hover:underline dark:text-sky-300"
                    >
                      {item.email}
                    </a>
                  </td>
                  <td data-label="Subject">
                    <button
                      type="button"
                      onClick={() => void openMessage(item)}
                      className={cn(
                        "break-words text-left hover:text-gvn-red",
                        unread ? "font-semibold text-foreground" : "font-medium",
                      )}
                    >
                      {item.subject}
                    </button>
                  </td>
                  <td
                    data-label="Date"
                    className="whitespace-nowrap text-xs text-muted-foreground"
                  >
                    {formatShortDate(item.createdAt)}
                  </td>
                  <td data-label="Status">
                    <Badge variant={statusVariant(item.status)}>
                      {item.status}
                    </Badge>
                  </td>
                  <td data-label="Actions" className="admin-table-actions">
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId === item.id}
                        onClick={() => void openMessage(item)}
                      >
                        <Eye className="mr-1 h-3.5 w-3.5" aria-hidden />
                        View
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId === item.id}
                        onClick={() =>
                          void patchMessage(
                            item.id,
                            { isRead: !item.isRead },
                            item.isRead ? "Marked as unread." : "Marked as read.",
                          )
                        }
                      >
                        {item.isRead ? "Mark unread" : "Mark read"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={busyId === item.id}
                        onClick={() => void handleDelete(item)}
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden />
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </AdminTable>
      )}

      {totalPages > 1 ? (
        <nav
          aria-label="Contact messages pagination"
          className="flex flex-wrap items-center justify-between gap-3 text-sm"
        >
          <span className="text-muted-foreground">
            Page {page} of {totalPages} ({total} matching)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </nav>
      ) : null}

      {/* Message Details Modal */}
      {selected ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Message from ${selected.fullName}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
        >
          <div
            aria-hidden
            onClick={() => setSelected(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={statusVariant(selected.status)}>
                    {selected.status}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(selected.createdAt)}
                  </span>
                </div>
                <h2 className="mt-1.5 break-words font-serif text-xl font-semibold">
                  {selected.subject}
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close message details"
                onClick={() => setSelected(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
              <div className="grid gap-3 rounded-lg border border-border bg-muted/30 p-3.5 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Full Name
                  </p>
                  <p className="mt-0.5 font-semibold">{selected.fullName}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Email Address
                  </p>
                  <a
                    href={`mailto:${selected.email}`}
                    className="mt-0.5 inline-flex items-center gap-1.5 break-all font-medium text-gvn-navy hover:underline dark:text-sky-300"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {selected.email}
                  </a>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Phone Number
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    {selected.phone || "Not provided"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Read State
                  </p>
                  <p className="mt-0.5 font-medium">
                    {selected.isRead ? "Read" : "Unread"}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Message
                </p>
                <div className="whitespace-pre-wrap break-words rounded-lg border border-border bg-card p-4 text-sm leading-relaxed">
                  {selected.message}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-5 py-3.5">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busyId === selected.id}
                  onClick={() =>
                    void patchMessage(
                      selected.id,
                      { isRead: !selected.isRead },
                      selected.isRead ? "Marked as unread." : "Marked as read.",
                    )
                  }
                >
                  <MailOpen className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  {selected.isRead ? "Mark as Unread" : "Mark as Read"}
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={
                    busyId === selected.id ||
                    selected.status === ContactStatus.REPLIED
                  }
                  onClick={() =>
                    void patchMessage(
                      selected.id,
                      { status: ContactStatus.REPLIED, isRead: true },
                      "Marked as replied.",
                    )
                  }
                >
                  <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  Mark as Replied
                </Button>

                <a
                  href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: ${selected.subject}`)}`}
                  onClick={() => {
                    if (selected.status !== ContactStatus.REPLIED) {
                      void patchMessage(selected.id, {
                        status: ContactStatus.REPLIED,
                        isRead: true,
                      });
                    }
                  }}
                  className="inline-flex h-9 items-center justify-center rounded-md bg-gvn-navy px-3 text-xs font-medium text-white transition-colors hover:bg-gvn-red"
                >
                  <Reply className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  Reply via Email
                </a>
              </div>

              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={busyId === selected.id}
                onClick={() => void handleDelete(selected)}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                Delete Message
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
