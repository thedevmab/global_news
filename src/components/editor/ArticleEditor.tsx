"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Plus, Search, X } from "lucide-react";
import { ContentLanguage, type ArticleStatus } from "@prisma/client";
import { EMPTY_DOC, extractTipTapText } from "@/lib/tiptap-text";
import { slugify } from "@/lib/utils";
import {
  autosaveArticleAction,
  createArticleAction,
  createPreviewTokenAction,
  transitionArticleAction,
  updateArticleAction,
} from "@/server/articles/actions";
import { tagCreateAction } from "@/server/admin/actions";
import { FeaturedImagePicker } from "@/components/editor/FeaturedImagePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";

const TipTapBodyEditor = dynamic(
  () =>
    import("@/components/editor/TipTapBodyEditor").then((m) => ({
      default: m.TipTapBodyEditor,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-[416px] rounded-md border border-border bg-background">
        <div className="flex flex-wrap gap-1 border-b border-border bg-muted/40 p-2">
          {["B", "I", "H2", "H3", "Quote", "List", "Link", "Images", "YouTube", "Table"].map(
            (label) => (
              <span
                key={label}
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded border border-border bg-background px-2 py-1 text-xs font-semibold text-muted-foreground"
              >
                {label}
              </span>
            ),
          )}
        </div>
        <div className="space-y-3 p-4">
          <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
        </div>
      </div>
    ),
  },
);

type Option = { id: string; label: string };

export type ArticleEditorProps = {
  mode: "create" | "edit";
  articleId?: string;
  initial?: {
    headline: string;
    body: unknown;
    categoryId: string;
    tagIds: string[];
    language: ContentLanguage;
    seoTitle: string | null;
    seoDescription: string | null;
    featuredMediaId: string | null;
    featuredMediaUrl?: string | null;
    isFeatured: boolean;
    isBreaking: boolean;
    breakingExpiresAt: string | null;
    pinToCategory: boolean;
    hideFromHomepage: boolean;
    scheduledAt: string | null;
    status: ArticleStatus;
  };
  categories: Option[];
  tags: Option[];
  canPublish?: boolean;
  canManageBreaking?: boolean;
  canManageTags?: boolean;
};

export function ArticleEditor({
  mode,
  articleId,
  initial,
  categories,
  tags: initialTags,
  canPublish,
  canManageBreaking,
  canManageTags = false,
}: ArticleEditorProps) {
  const router = useRouter();
  const [headline, setHeadline] = useState(initial?.headline ?? "");
  const [bodyJson, setBodyJson] = useState<unknown>(initial?.body ?? EMPTY_DOC);
  const [categoryId, setCategoryId] = useState(
    initial?.categoryId ?? categories[0]?.id ?? "",
  );
  const [createdTags, setCreatedTags] = useState<Option[]>([]);
  const availableTags = useMemo(() => {
    const map = new Map<string, Option>();
    for (const t of initialTags) map.set(t.id, t);
    for (const t of createdTags) map.set(t.id, t);
    return Array.from(map.values()).sort((a, b) =>
      a.label.localeCompare(b.label),
    );
  }, [initialTags, createdTags]);
  const [tagIds, setTagIds] = useState<string[]>(initial?.tagIds ?? []);
  const [tagQuery, setTagQuery] = useState("");
  const [creatingTag, setCreatingTag] = useState(false);
  const [language, setLanguage] = useState<ContentLanguage>(
    initial?.language ?? ContentLanguage.en,
  );
  const [seoTitle, setSeoTitle] = useState(initial?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(
    initial?.seoDescription ?? "",
  );
  const [featuredMediaId, setFeaturedMediaId] = useState(
    initial?.featuredMediaId ?? "",
  );
  const [featuredMediaUrl, setFeaturedMediaUrl] = useState(
    initial?.featuredMediaUrl ?? null,
  );
  const [isFeatured, setIsFeatured] = useState(initial?.isFeatured ?? false);
  const [isBreaking, setIsBreaking] = useState(initial?.isBreaking ?? false);
  const [breakingExpiresAt, setBreakingExpiresAt] = useState(
    initial?.breakingExpiresAt
      ? initial.breakingExpiresAt.slice(0, 16)
      : "",
  );
  const [pinToCategory, setPinToCategory] = useState(
    initial?.pinToCategory ?? false,
  );
  const [hideFromHomepage, setHideFromHomepage] = useState(
    initial?.hideFromHomepage ?? false,
  );
  const [scheduledAt, setScheduledAt] = useState(
    initial?.scheduledAt ? initial.scheduledAt.slice(0, 16) : "",
  );
  const [status, setStatus] = useState<ArticleStatus>(initial?.status ?? "DRAFT");
  const [dirty, setDirty] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dirtyRef = useRef(false);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  const payload = useCallback(() => {
    return {
      headline,
      body: bodyJson ?? EMPTY_DOC,
      categoryId: categoryId || undefined,
      tagIds,
      language,
      seoTitle: seoTitle || null,
      seoDescription: seoDescription || null,
      featuredMediaId: featuredMediaId || null,
      isFeatured,
      isBreaking,
      breakingExpiresAt: breakingExpiresAt
        ? new Date(breakingExpiresAt).toISOString()
        : null,
      pinToCategory,
      hideFromHomepage,
      scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
    };
  }, [
    headline,
    bodyJson,
    categoryId,
    tagIds,
    language,
    seoTitle,
    seoDescription,
    featuredMediaId,
    isFeatured,
    isBreaking,
    breakingExpiresAt,
    pinToCategory,
    hideFromHomepage,
    scheduledAt,
  ]);

  function validateClient(): string | null {
    if (headline.trim().length < 3) {
      return "Headline is required (min 3 characters)";
    }
    const bodyText = extractTipTapText(bodyJson ?? EMPTY_DOC);
    if (bodyText.length < 3) {
      return "Article body is required";
    }
    if (!featuredMediaId) {
      return "Featured image is required";
    }
    return null;
  }

  useEffect(() => {
    if (mode !== "edit" || !articleId) return;
    const timer = setInterval(() => {
      if (!dirtyRef.current) return;
      if (validateClient()) return;
      void (async () => {
        const result = await autosaveArticleAction(articleId, payload());
        if (result.ok) {
          dirtyRef.current = false;
          setDirty(false);
          setSaveMsg(`Autosaved ${new Date().toLocaleTimeString()}`);
        }
      })();
    }, 30_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- validate uses live state via closure
  }, [mode, articleId, payload]);

  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    setDirty(true);
  }, []);

  const handleBodyChange = useCallback(
    (json: unknown) => {
      setBodyJson(json);
      markDirty();
    },
    [markDirty],
  );

  function save() {
    setError(null);
    const clientError = validateClient();
    if (clientError) {
      setError(clientError);
      return;
    }
    startTransition(async () => {
      if (mode === "create") {
        const result = await createArticleAction(payload());
        if (!result.ok) {
          setError(result.error || "Create failed");
          return;
        }
        dirtyRef.current = false;
        setDirty(false);
        router.push(`/admin/articles/${result.data.id}/edit`);
        return;
      }
      if (!articleId) return;
      const result = await updateArticleAction(articleId, payload());
      if (!result.ok) {
        setError(result.error);
        return;
      }
      dirtyRef.current = false;
      setDirty(false);
      setSaveMsg(`Saved ${new Date().toLocaleTimeString()}`);
      router.refresh();
    });
  }

  function transition(to: ArticleStatus, reason?: string) {
    if (!articleId) return;
    setError(null);
    const clientError = validateClient();
    if (clientError) {
      setError(clientError);
      return;
    }
    startTransition(async () => {
      const saved = await updateArticleAction(articleId, payload());
      if (!saved.ok) {
        setError(saved.error);
        return;
      }
      const result = await transitionArticleAction({
        articleId,
        to,
        reason,
        scheduledAt: scheduledAt || null,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setStatus(result.data.status);
      dirtyRef.current = false;
      setDirty(false);
      router.refresh();
    });
  }

  async function preview() {
    if (!articleId) return;
    const result = await createPreviewTokenAction(articleId);
    if (result.ok) window.open(result.data.url, "_blank");
    else setError(result.error);
  }

  const selectedTagOptions = useMemo(
    () => availableTags.filter((t) => tagIds.includes(t.id)),
    [availableTags, tagIds],
  );

  const filteredTags = useMemo(() => {
    const q = tagQuery.trim().toLowerCase();
    if (!q) return availableTags;
    return availableTags.filter((t) => t.label.toLowerCase().includes(q));
  }, [availableTags, tagQuery]);

  const trimmedQuery = tagQuery.trim();
  const canCreateInlineTag =
    canManageTags &&
    trimmedQuery.length >= 2 &&
    !availableTags.some(
      (t) => t.label.toLowerCase() === trimmedQuery.toLowerCase(),
    );

  async function handleQuickCreateTag() {
    if (!canCreateInlineTag || creatingTag) return;
    setCreatingTag(true);
    setError(null);
    try {
      const result = await tagCreateAction({
        name: trimmedQuery,
        slug: slugify(trimmedQuery),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const created = result.data;
      setCreatedTags((prev) => [...prev, { id: created.id, label: created.name }]);
      setTagIds((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
      setTagQuery("");
      markDirty();
    } finally {
      setCreatingTag(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h1 className="font-serif text-2xl font-semibold">
            {mode === "create" ? "New article" : "Edit article"}
          </h1>
          <Badge variant="muted">{status.replace("_", " ")}</Badge>
          {dirty ? <Badge variant="warning">Unsaved</Badge> : null}
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {articleId ? (
            <>
              <Button
                type="button"
                variant="outline"
                className="min-h-10 grow sm:grow-0"
                onClick={preview}
              >
                Preview
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-10 grow sm:grow-0"
                onClick={() => router.push(`/admin/articles/${articleId}/revisions`)}
              >
                Revisions
              </Button>
              {status === "DRAFT" && !canPublish ? (
                <Button
                  type="button"
                  className="min-h-10 grow sm:grow-0"
                  onClick={() => transition("IN_REVIEW")}
                >
                  Submit review
                </Button>
              ) : null}
              {status === "IN_REVIEW" ? (
                <>
                  <Button
                    type="button"
                    className="min-h-10 grow sm:grow-0"
                    onClick={() => transition("APPROVED")}
                  >
                    Approve
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-10 grow sm:grow-0"
                    onClick={() => {
                      const reason = window.prompt("Return reason");
                      if (reason) transition("DRAFT", reason);
                    }}
                  >
                    Return
                  </Button>
                </>
              ) : null}
              {canPublish &&
              (status === "DRAFT" ||
                status === "APPROVED" ||
                status === "SCHEDULED") ? (
                <Button
                  type="button"
                  variant="accent"
                  className="min-h-10 grow sm:grow-0"
                  onClick={() => transition("PUBLISHED")}
                  disabled={pending}
                >
                  Publish
                </Button>
              ) : null}
              {canPublish &&
              (status === "DRAFT" || status === "APPROVED") &&
              scheduledAt ? (
                <Button
                  type="button"
                  className="min-h-10 grow sm:grow-0"
                  onClick={() => transition("SCHEDULED")}
                >
                  Schedule
                </Button>
              ) : null}
            </>
          ) : null}
          <Button
            type="button"
            className="min-h-10 grow sm:grow-0"
            onClick={save}
            disabled={pending}
          >
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      {error ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300" role="alert">
          {error}
        </p>
      ) : null}
      {saveMsg ? (
        <p className="text-xs text-muted-foreground">{saveMsg}</p>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="headline">
              Headline <span className="text-gvn-red">*</span>
            </Label>
            <Input
              id="headline"
              value={headline}
              onChange={(e) => {
                setHeadline(e.target.value);
                markDirty();
              }}
              placeholder="Enter article headline…"
              required
            />
          </div>
          <div className="space-y-2">
            <Label>
              Body <span className="text-gvn-red">*</span>
            </Label>
            <TipTapBodyEditor
              initialContent={initial?.body ?? EMPTY_DOC}
              onChangeJson={handleBodyChange}
              onError={setError}
            />
          </div>
        </div>

        <aside className="space-y-5 rounded-md border border-border bg-background p-4">
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Publishing details
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div className="space-y-1.5">
                <Label htmlFor="category">Category</Label>
                <select
                  id="category"
                  className="flex h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    markDirty();
                  }}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="language">Language</Label>
                <select
                  id="language"
                  className="flex h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                  value={language}
                  onChange={(e) => {
                    setLanguage(e.target.value as ContentLanguage);
                    markDirty();
                  }}
                >
                  <option value="en">English</option>
                  <option value="am">Amharic</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="article-tag-search">Tags</Label>
                <span className="text-[11px] text-muted-foreground">
                  {tagIds.length} selected
                </span>
              </div>

              {selectedTagOptions.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {selectedTagOptions.map((t) => (
                    <span
                      key={t.id}
                      className="inline-flex items-center gap-1 rounded-full border border-gvn-navy/20 bg-gvn-navy/10 px-2.5 py-0.5 text-xs font-medium text-foreground dark:border-white/20 dark:bg-white/10"
                    >
                      #{t.label}
                      <button
                        type="button"
                        aria-label={`Remove ${t.label}`}
                        className="rounded-full p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                        onClick={() => {
                          setTagIds((prev) => prev.filter((id) => id !== t.id));
                          markDirty();
                        }}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}

              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  id="article-tag-search"
                  value={tagQuery}
                  onChange={(e) => setTagQuery(e.target.value)}
                  placeholder={
                    canManageTags ? "Search or add a tag…" : "Search tags…"
                  }
                  className="h-9 pl-8 text-xs"
                />
              </div>

              {canCreateInlineTag ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 w-full justify-start gap-1.5 text-xs"
                  disabled={creatingTag}
                  onClick={() => void handleQuickCreateTag()}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  {creatingTag
                    ? "Adding tag…"
                    : `Create & select "${trimmedQuery}"`}
                </Button>
              ) : null}

              <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border border-border bg-muted/20 p-2">
                {filteredTags.length === 0 ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    {availableTags.length === 0
                      ? canManageTags
                        ? "No tags yet. Type a name above to add one."
                        : "No tags available yet."
                      : "No tags match your search."}
                  </p>
                ) : (
                  filteredTags.map((t) => {
                    const checked = tagIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-muted/60"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setTagIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== t.id)
                                : [...prev, t.id],
                            );
                            markDirty();
                          }}
                        />
                        <span className="truncate">{t.label}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          <section className="space-y-2 border-t border-border pt-4">
            <FeaturedImagePicker
              value={featuredMediaId}
              previewUrl={featuredMediaUrl}
              onChange={(next) => {
                setFeaturedMediaId(next?.id ?? "");
                setFeaturedMediaUrl(next?.url ?? null);
                markDirty();
              }}
            />
            <p className="text-xs text-muted-foreground">
              Featured image is required. Slug is generated automatically from the
              headline.
            </p>
          </section>

          <section className="space-y-2 border-t border-border pt-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Placement &amp; visibility
            </h2>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => {
                  setIsFeatured(e.target.checked);
                  markDirty();
                }}
              />
              Featured
            </label>
            {canManageBreaking ? (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={isBreaking}
                    onChange={(e) => {
                      setIsBreaking(e.target.checked);
                      markDirty();
                    }}
                  />
                  Breaking news ticker
                </label>
                {isBreaking ? (
                  <Input
                    type="datetime-local"
                    value={breakingExpiresAt}
                    onChange={(e) => {
                      setBreakingExpiresAt(e.target.value);
                      markDirty();
                    }}
                  />
                ) : null}
              </>
            ) : null}
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={pinToCategory}
                onChange={(e) => {
                  setPinToCategory(e.target.checked);
                  markDirty();
                }}
              />
              Pin to category
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={hideFromHomepage}
                onChange={(e) => {
                  setHideFromHomepage(e.target.checked);
                  markDirty();
                }}
              />
              Hide from homepage
            </label>
            {canPublish ? (
              <div className="space-y-1.5 pt-2">
                <Label htmlFor="scheduledAt">Schedule publish</Label>
                <Input
                  id="scheduledAt"
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => {
                    setScheduledAt(e.target.value);
                    markDirty();
                  }}
                />
              </div>
            ) : null}
          </section>

          <section className="space-y-3 border-t border-border pt-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              SEO (Optional)
            </h2>
            <div className="space-y-1.5">
              <Label htmlFor="seoTitle">SEO title</Label>
              <Input
                id="seoTitle"
                maxLength={70}
                value={seoTitle}
                onChange={(e) => {
                  setSeoTitle(e.target.value);
                  markDirty();
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="seoDescription">SEO description</Label>
              <Textarea
                id="seoDescription"
                maxLength={160}
                value={seoDescription}
                onChange={(e) => {
                  setSeoDescription(e.target.value);
                  markDirty();
                }}
              />
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
