"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp } from "lucide-react";
import { homepageUpdateAction } from "@/server/admin/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export type HomepageArticleOption = {
  id: string;
  headline: string;
  categoryName: string;
  language: string;
  publishedAt: string | null;
};

export type HomepageCategoryOption = {
  id: string;
  nameEn: string;
  slug: string;
  articleCount: number;
};

export function HomepageLayoutForm({
  articles,
  initialLeadId,
  initialSecondaryIds,
  categories = [],
  initialCategoryIds = [],
}: {
  articles: HomepageArticleOption[];
  initialLeadId: string | null;
  initialSecondaryIds: string[];
  categories?: HomepageCategoryOption[];
  initialCategoryIds?: string[];
}) {
  const router = useRouter();
  const [leadArticleId, setLeadArticleId] = useState(initialLeadId ?? "");
  const [secondaryIds, setSecondaryIds] = useState<string[]>(
    initialSecondaryIds.slice(0, 4),
  );
  const [mode, setMode] = useState<"auto" | "curated">(
    initialLeadId || initialSecondaryIds.length ? "curated" : "auto",
  );
  const [categoryIds, setCategoryIds] = useState<string[]>(initialCategoryIds);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const secondaryChoices = useMemo(
    () => articles.filter((a) => a.id !== leadArticleId),
    [articles, leadArticleId],
  );

  const orderedCategories = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    const selected = categoryIds
      .map((id) => byId.get(id))
      .filter((c): c is HomepageCategoryOption => Boolean(c));
    const selectedSet = new Set(categoryIds);
    const unselected = categories.filter((c) => !selectedSet.has(c.id));
    return [...selected, ...unselected];
  }, [categories, categoryIds]);

  function toggleSecondary(id: string) {
    setSecondaryIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  }

  function toggleCategory(id: string) {
    setCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function moveCategory(id: string, delta: -1 | 1) {
    setCategoryIds((prev) => {
      const idx = prev.indexOf(id);
      if (idx === -1) return prev;
      const nextIdx = idx + delta;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  }

  function save() {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const payload =
        mode === "auto"
          ? {
              leadArticleId: null,
              secondaryArticleIds: [],
              categoryIds,
            }
          : {
              leadArticleId: leadArticleId || null,
              secondaryArticleIds: secondaryIds.filter(
                (id) => id !== leadArticleId,
              ),
              categoryIds,
            };

      const result = await homepageUpdateAction(payload);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage(
        mode === "auto"
          ? "Homepage hero set to automatic latest stories; category desks saved."
          : "Curated homepage layout and category desks saved.",
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-md border border-border bg-background p-4">
        <div className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Hero & Top Stories curation
          </h2>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="hp-mode"
                checked={mode === "auto"}
                onChange={() => setMode("auto")}
              />
              Automatic (latest published stories)
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="hp-mode"
                checked={mode === "curated"}
                onChange={() => setMode("curated")}
              />
              Curated lead and supporting slots
            </label>
          </div>
        </div>

        {mode === "curated" ? (
          <div className="space-y-4 border-t border-border pt-4">
            <div className="space-y-2">
              <Label htmlFor="leadArticleId">Lead story</Label>
              <select
                id="leadArticleId"
                value={leadArticleId}
                onChange={(e) => {
                  const id = e.target.value;
                  setLeadArticleId(id);
                  setSecondaryIds((prev) => prev.filter((x) => x !== id));
                }}
                className="flex h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
              >
                <option value="">— Automatic (latest) —</option>
                {articles.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.headline} ({a.categoryName})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label>Top stories & supporting slots (up to 4)</Label>
              {secondaryChoices.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No published articles available.
                </p>
              ) : (
                <ul className="max-h-72 space-y-2 overflow-y-auto rounded-md border border-border p-3">
                  {secondaryChoices.map((a) => {
                    const checked = secondaryIds.includes(a.id);
                    const disabled = !checked && secondaryIds.length >= 4;
                    return (
                      <li key={a.id}>
                        <label
                          className={`flex items-start gap-2 text-sm ${
                            disabled ? "opacity-50" : ""
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggleSecondary(a.id)}
                          />
                          <span>
                            <span className="font-medium">{a.headline}</span>
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              {a.categoryName} · {a.language}
                              {a.publishedAt
                                ? ` · ${new Date(a.publishedAt).toLocaleDateString()}`
                                : ""}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="text-xs text-muted-foreground">
                Selected: {secondaryIds.length}/4
              </p>
            </div>
          </div>
        ) : null}
      </section>

      {categories.length > 0 ? (
        <section className="space-y-3 rounded-md border border-border bg-background p-4">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Homepage category desks ({categoryIds.length} active)
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Select which category sections render on the public homepage and
              set their display order.
            </p>
          </div>
          <ul className="divide-y divide-border rounded-md border border-border">
            {orderedCategories.map((cat) => {
              const selectedIdx = categoryIds.indexOf(cat.id);
              const isSelected = selectedIdx !== -1;
              return (
                <li
                  key={cat.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm"
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleCategory(cat.id)}
                    />
                    <span className="font-medium">{cat.nameEn}</span>
                    <span className="text-xs text-muted-foreground">
                      /{cat.slug} · {cat.articleCount} stories
                    </span>
                  </label>
                  {isSelected ? (
                    <div className="flex items-center gap-1.5">
                      <span className="mr-1 font-mono text-xs text-muted-foreground">
                        #{selectedIdx + 1}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={pending || selectedIdx === 0}
                        onClick={() => moveCategory(cat.id, -1)}
                        aria-label={`Move ${cat.nameEn} up`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={
                          pending || selectedIdx === categoryIds.length - 1
                        }
                        onClick={() => moveCategory(cat.id, 1)}
                        aria-label={`Move ${cat.nameEn} down`}
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {error ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-muted-foreground" role="status">
          {message}
        </p>
      ) : null}

      <Button type="button" onClick={save} disabled={pending}>
        {pending ? "Saving…" : "Save homepage"}
      </Button>
    </div>
  );
}
