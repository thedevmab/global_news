"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import {
  authorCreateAction,
  authorDeleteAction,
  authorUpdateAction,
} from "@/server/admin/actions";
import { slugify } from "@/lib/utils";
import { AdminTable } from "@/components/admin/AdminTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type AuthorRow = {
  id: string;
  displayName: string;
  username: string;
  bio: string | null;
  isPublic: boolean;
  articleCount: number;
  userName: string | null;
};

type FormState = {
  id?: string;
  displayName: string;
  username: string;
  bio: string;
  isPublic: boolean;
};

const emptyForm = (): FormState => ({
  displayName: "",
  username: "",
  bio: "",
  isPublic: true,
});

export function AuthorsManager({ items }: { items: AuthorRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<FormState | null>(null);
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function openCreate() {
    setError(null);
    setMessage(null);
    setUsernameTouched(false);
    setEditing(emptyForm());
  }

  function openEdit(author: AuthorRow) {
    setError(null);
    setMessage(null);
    setUsernameTouched(true);
    setEditing({
      id: author.id,
      displayName: author.displayName,
      username: author.username,
      bio: author.bio ?? "",
      isPublic: author.isPublic,
    });
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const payload = {
        displayName: editing.displayName.trim(),
        username: editing.username.trim() || slugify(editing.displayName),
        bio: editing.bio.trim() || null,
        isPublic: editing.isPublic,
      };
      const result = editing.id
        ? await authorUpdateAction(editing.id, payload)
        : await authorCreateAction(payload);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setEditing(null);
      setMessage(editing.id ? "Author updated." : "Author profile created.");
      router.refresh();
    });
  }

  function remove(author: AuthorRow) {
    if (!window.confirm(`Delete author "${author.displayName}"?`)) return;
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await authorDeleteAction(author.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage("Author deleted.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold">Authors</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage journalist bylines, bios, and public author profile pages.
          </p>
        </div>
        <Button type="button" onClick={openCreate} disabled={pending}>
          Add author
        </Button>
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

      {editing ? (
        <form
          onSubmit={save}
          className="space-y-4 rounded-md border border-border bg-background p-4"
        >
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {editing.id ? "Edit author profile" : "New author profile"}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="author-displayName">Display name</Label>
              <Input
                id="author-displayName"
                value={editing.displayName}
                onChange={(e) => {
                  const displayName = e.target.value;
                  setEditing((prev) =>
                    prev
                      ? {
                          ...prev,
                          displayName,
                          username: usernameTouched
                            ? prev.username
                            : slugify(displayName),
                        }
                      : prev,
                  );
                }}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="author-username">Username slug</Label>
              <Input
                id="author-username"
                value={editing.username}
                onChange={(e) => {
                  setUsernameTouched(true);
                  setEditing((prev) =>
                    prev ? { ...prev, username: e.target.value } : prev,
                  );
                }}
                placeholder="auto-from-name"
                required
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="author-bio">Editorial bio</Label>
            <Textarea
              id="author-bio"
              rows={3}
              value={editing.bio}
              onChange={(e) =>
                setEditing((prev) =>
                  prev ? { ...prev, bio: e.target.value } : prev,
                )
              }
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={editing.isPublic}
              onChange={(e) =>
                setEditing((prev) =>
                  prev ? { ...prev, isPublic: e.target.checked } : prev,
                )
              }
            />
            Show public profile page
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save author"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      <AdminTable>
        <thead>
          <tr>
            <th>Author</th>
            <th>Username</th>
            <th>Articles</th>
            <th>Visibility</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((author) => (
            <tr key={author.id}>
              <td data-label="Author">
                <span className="block font-medium">{author.displayName}</span>
                {author.bio ? (
                  <span className="mt-0.5 block line-clamp-1 max-w-md text-xs text-muted-foreground">
                    {author.bio}
                  </span>
                ) : null}
              </td>
              <td data-label="Username" className="font-mono text-xs">
                @{author.username}
              </td>
              <td data-label="Articles">
                <Badge variant="outline">{author.articleCount}</Badge>
              </td>
              <td data-label="Visibility">
                <Badge variant={author.isPublic ? "success" : "muted"}>
                  {author.isPublic ? "Public" : "Hidden"}
                </Badge>
              </td>
              <td data-label="Actions">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => openEdit(author)}
                  >
                    <Pencil className="mr-1 h-3.5 w-3.5" aria-hidden />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={pending || author.articleCount > 0}
                    title={
                      author.articleCount > 0
                        ? "Reassign articles before deleting author"
                        : undefined
                    }
                    onClick={() => remove(author)}
                  >
                    <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden />
                    Delete
                  </Button>
                </div>
              </td>
            </tr>
          ))}
          {items.length === 0 ? (
            <tr>
              <td
                colSpan={5}
                className="py-8 text-center text-sm text-muted-foreground"
              >
                No author profiles yet.
              </td>
            </tr>
          ) : null}
        </tbody>
      </AdminTable>
    </div>
  );
}
