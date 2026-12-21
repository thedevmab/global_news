"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Radio, Trash2 } from "lucide-react";
import {
  breakingClearAllAction,
  breakingCreateAction,
  breakingDeleteAction,
  breakingUnflagArticleAction,
  breakingUpdateAction,
} from "@/server/admin/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type BreakingItemRow = {
  id: string;
  articleId: string;
  label: string | null;
  position: number;
  isActive: boolean;
  expiresAt: string | null;
  article: {
    id: string;
    headline: string;
    slug: string;
    status: string;
  } | null;
};

export type BreakingArticleOption = {
  id: string;
  headline: string;
};

export type FlaggedBreakingArticleRow = {
  id: string;
  headline: string;
  breakingExpiresAt: string | null;
  publishedAt: string | null;
};

export function BreakingManager({
  items,
  articles,
  flaggedArticles,
}: {
  items: BreakingItemRow[];
  articles: BreakingArticleOption[];
  flaggedArticles: FlaggedBreakingArticleRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [articleId, setArticleId] = useState(articles[0]?.id ?? "");
  const [label, setLabel] = useState("");
  const [position, setPosition] = useState(items.length);
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const hasAnyTickerItems = items.length > 0 || flaggedArticles.length > 0;

  function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!articleId) {
      setError("Select a published article first.");
      return;
    }
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await breakingCreateAction({
        articleId,
        label: label.trim() || null,
        position: Number.isFinite(position) ? position : 0,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        isActive: true,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setLabel("");
      setExpiresAt("");
      setPosition(items.length + 1);
      setMessage("Breaking ticker item added and published.");
      router.refresh();
    });
  }

  function toggleActive(item: BreakingItemRow) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await breakingUpdateAction(item.id, {
        isActive: !item.isActive,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage(
        item.isActive ? "Breaking item paused." : "Breaking item activated.",
      );
      router.refresh();
    });
  }

  function movePosition(item: BreakingItemRow, nextPosition: number) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await breakingUpdateAction(item.id, {
        position: Math.max(0, nextPosition),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function removeItem(item: BreakingItemRow) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await breakingDeleteAction(item.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage("Breaking ticker item removed from the ticker.");
      router.refresh();
    });
  }

  function unflagArticle(article: FlaggedBreakingArticleRow) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await breakingUnflagArticleAction(article.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage("Removed article from the breaking-news ticker.");
      router.refresh();
    });
  }

  function clearAll() {
    if (
      !window.confirm(
        "Remove all curated and article-flagged items from the breaking-news ticker?",
      )
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await breakingClearAllAction();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage("Cleared all items from the breaking-news ticker.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold">Breaking news</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage items shown in the public breaking-news ticker. Remove
            curated items or articles marked &ldquo;Breaking&rdquo; below to
            clear them from the ticker.
          </p>
        </div>
        {hasAnyTickerItems ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={pending}
            onClick={clearAll}
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
            Clear entire ticker
          </Button>
        ) : null}
      </div>

      {error ? (
        <p
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">
          {message}
        </p>
      ) : null}

      <form
        onSubmit={addItem}
        className="space-y-4 rounded-md border border-border bg-background p-4"
      >
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <Radio className="h-3.5 w-3.5 text-gvn-red" aria-hidden />
          <span>Add ticker alert</span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="breaking-article">Published article</Label>
            <select
              id="breaking-article"
              value={articleId}
              onChange={(e) => setArticleId(e.target.value)}
              className="flex h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
              required
            >
              <option value="">Select article…</option>
              {articles.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.headline}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="breaking-label">
              Custom ticker text (optional)
            </Label>
            <Input
              id="breaking-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Defaults to article headline"
              maxLength={120}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="breaking-position">Priority order</Label>
              <Input
                id="breaking-position"
                type="number"
                min={0}
                value={position}
                onChange={(e) => setPosition(Number(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="breaking-expires">Expires (optional)</Label>
              <Input
                id="breaking-expires"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
          </div>
        </div>

        <Button type="submit" disabled={pending || articles.length === 0}>
          {pending ? "Saving…" : "Add to ticker"}
        </Button>
      </form>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Curated ticker queue ({items.length})
        </h2>

        {items.length === 0 ? (
          <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            No curated breaking-news items in queue.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border bg-background">
            {items.map((item) => {
              const expired =
                item.expiresAt && new Date(item.expiresAt) <= new Date();
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          !item.isActive
                            ? "muted"
                            : expired
                              ? "warning"
                              : "accent"
                        }
                      >
                        {!item.isActive
                          ? "Paused"
                          : expired
                            ? "Expired"
                            : "Live"}
                      </Badge>
                      <span className="text-xs font-mono text-muted-foreground">
                        #{item.position}
                      </span>
                      <p className="truncate text-sm font-medium">
                        {item.label ||
                          item.article?.headline ||
                          "Missing article"}
                      </p>
                    </div>
                    {item.label && item.article ? (
                      <p className="truncate text-xs text-muted-foreground">
                        Story: {item.article.headline}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={pending || item.position <= 0}
                      onClick={() => movePosition(item, item.position - 1)}
                    >
                      Up
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => movePosition(item, item.position + 1)}
                    >
                      Down
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => toggleActive(item)}
                    >
                      {item.isActive ? "Pause" : "Activate"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={pending}
                      onClick={() => removeItem(item)}
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden />
                      Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Articles marked &ldquo;Breaking&rdquo; ({flaggedArticles.length})
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            These articles also appear in the public ticker because their
            &ldquo;Breaking&rdquo; checkbox is enabled. Click Remove to take
            them off the ticker.
          </p>
        </div>

        {flaggedArticles.length === 0 ? (
          <p className="rounded-md border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            No articles are currently flagged as Breaking.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border bg-background">
            {flaggedArticles.map((article) => (
              <li
                key={article.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent">Live</Badge>
                    <p className="truncate text-sm font-medium">
                      {article.headline}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {article.breakingExpiresAt
                      ? `Expires ${format(new Date(article.breakingExpiresAt), "MMM d, yyyy HH:mm")}`
                      : "No expiry set"}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={pending}
                  onClick={() => unflagArticle(article)}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden />
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
