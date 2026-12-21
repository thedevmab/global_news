"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import {
  tagCreateAction,
  tagDeleteAction,
  tagMergeAction,
  tagUpdateAction,
} from "@/server/admin/actions";
import { slugify } from "@/lib/utils";
import { AdminTable } from "@/components/admin/AdminTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type TagRow = {
  id: string;
  name: string;
  slug: string;
  articleCount: number;
};

export function TagsManager({ items }: { items: TagRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [mergeSource, setMergeSource] = useState("");
  const [mergeTarget, setMergeTarget] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const filtered = query.trim()
    ? items.filter(
        (t) =>
          t.name.toLowerCase().includes(query.toLowerCase()) ||
          t.slug.toLowerCase().includes(query.toLowerCase()),
      )
    : items;

  function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await tagCreateAction({
        name: name.trim(),
        slug: slug.trim() || slugify(name),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setName("");
      setSlug("");
      setMessage("Tag created.");
      router.refresh();
    });
  }

  function startEdit(tag: TagRow) {
    setEditingId(tag.id);
    setEditName(tag.name);
    setEditSlug(tag.slug);
    setError(null);
  }

  function saveEdit(id: string) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await tagUpdateAction(id, {
        name: editName.trim(),
        slug: editSlug.trim() || slugify(editName),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setEditingId(null);
      setMessage("Tag updated.");
      router.refresh();
    });
  }

  function merge(e: React.FormEvent) {
    e.preventDefault();
    if (!mergeSource || !mergeTarget || mergeSource === mergeTarget) {
      setError("Pick two different tags to merge.");
      return;
    }
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await tagMergeAction(mergeSource, mergeTarget);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMergeSource("");
      setMergeTarget("");
      setMessage("Tags merged.");
      router.refresh();
    });
  }

  function remove(tag: TagRow) {
    if (!window.confirm(`Delete tag "${tag.name}"?`)) return;
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await tagDeleteAction(tag.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage("Tag deleted.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold">Tags</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create, rename, merge, and remove editorial topic tags.
        </p>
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
        <p className="text-sm text-muted-foreground" role="status">
          {message}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={create}
          className="space-y-3 rounded-md border border-border bg-background p-4"
        >
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Create tag
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Add a topic tag for grouping articles. The slug is the web URL
              part (auto-filled from the name, e.g. /tag/digital-governance).
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="tag-name">Name</Label>
              <Input
                id="tag-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSlug(slugify(e.target.value));
                }}
                placeholder="e.g. Digital Governance"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tag-slug">Slug (URL name)</Label>
              <Input
                id="tag-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="digital-governance"
              />
            </div>
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Add tag"}
          </Button>
        </form>

        <form
          onSubmit={merge}
          className="space-y-3 rounded-md border border-border bg-background p-4"
        >
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Merge duplicate tags
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Combine two similar tags into one. Every article using the
              source tag is moved into the kept tag, then the source tag is
              removed.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="merge-source">Tag to remove (source)</Label>
              <select
                id="merge-source"
                value={mergeSource}
                onChange={(e) => setMergeSource(e.target.value)}
                className="flex h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
              >
                <option value="">Select tag to remove…</option>
                {items.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    disabled={t.id === mergeTarget}
                  >
                    {t.name} ({t.articleCount})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="merge-target">Tag to keep (destination)</Label>
              <select
                id="merge-target"
                value={mergeTarget}
                onChange={(e) => setMergeTarget(e.target.value)}
                className="flex h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
              >
                <option value="">Select tag to keep…</option>
                {items.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    disabled={t.id === mergeSource}
                  >
                    {t.name} ({t.articleCount})
                  </option>
                ))}
              </select>
            </div>
          </div>
          {mergeSource && mergeTarget && mergeSource !== mergeTarget ? (
            <p className="rounded border border-border bg-muted/40 px-2.5 py-1.5 text-xs text-foreground">
              Will move{" "}
              <strong>
                {items.find((t) => t.id === mergeSource)?.articleCount ?? 0}
              </strong>{" "}
              article(s) from{" "}
              <strong>
                {items.find((t) => t.id === mergeSource)?.name}
              </strong>{" "}
              into{" "}
              <strong>
                {items.find((t) => t.id === mergeTarget)?.name}
              </strong>
              , and remove{" "}
              <strong>
                {items.find((t) => t.id === mergeSource)?.name}
              </strong>
              .
            </p>
          ) : null}
          <Button
            type="submit"
            variant="outline"
            disabled={
              pending ||
              items.length < 2 ||
              !mergeSource ||
              !mergeTarget ||
              mergeSource === mergeTarget
            }
          >
            Merge tags
          </Button>
        </form>
      </div>

      <div className="space-y-3">
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter tags by name or slug…"
          className="max-w-sm"
        />

        <AdminTable>
          <thead>
            <tr>
              <th>Tag</th>
              <th>Slug</th>
              <th>Articles</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((tag) => {
              const isEditing = editingId === tag.id;
              return (
                <tr key={tag.id}>
                  <td data-label="Tag">
                    {isEditing ? (
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="h-8 text-sm"
                      />
                    ) : (
                      <span className="font-medium">{tag.name}</span>
                    )}
                  </td>
                  <td data-label="Slug">
                    {isEditing ? (
                      <Input
                        value={editSlug}
                        onChange={(e) => setEditSlug(e.target.value)}
                        className="h-8 font-mono text-xs"
                      />
                    ) : (
                      <span className="font-mono text-xs text-muted-foreground">
                        {tag.slug}
                      </span>
                    )}
                  </td>
                  <td data-label="Articles">
                    <Badge variant="outline">{tag.articleCount}</Badge>
                  </td>
                  <td data-label="Actions">
                    <div className="flex flex-wrap gap-2">
                      {isEditing ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            disabled={pending}
                            onClick={() => saveEdit(tag.id)}
                          >
                            Save
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={pending}
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={pending}
                            onClick={() => startEdit(tag)}
                          >
                            <Pencil className="mr-1 h-3.5 w-3.5" aria-hidden />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={pending}
                            onClick={() => remove(tag)}
                          >
                            <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden />
                            Delete
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  {items.length === 0
                    ? "No tags created yet. Use Create tag above to add your first topic tag."
                    : "No tags match your filter."}
                </td>
              </tr>
            ) : null}
          </tbody>
        </AdminTable>
      </div>
    </div>
  );
}
