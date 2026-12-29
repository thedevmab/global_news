"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AdSlotKey, AdType } from "@prisma/client";
import { AD_TYPE_OPTIONS, formatAdTypeLabel } from "@/lib/ad-types";
import {
  adCreateAction,
  adDeleteAction,
  adUpdateAction,
} from "@/server/admin/actions";
import { uploadMediaFile } from "@/lib/admin-media-client";
import { AdminTable } from "@/components/admin/AdminTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

const PRIMARY_SLOTS: AdSlotKey[] = ["HEADER", "MIDDLE", "SIDEBAR", "FOOTER"];

const SLOT_LABELS: Record<string, string> = {
  HEADER: "Below header",
  MIDDLE: "Middle of page",
  SIDEBAR: "Article sidebar",
  IN_ARTICLE: "Inside article",
  FOOTER: "Above footer",
};

function getAdStatus(ad: AdRow): {
  label: string;
  variant: "success" | "muted" | "warning" | "outline";
} {
  if (!ad.isActive) {
    return { label: "Off", variant: "muted" };
  }
  const now = new Date();
  if (ad.endsAt && new Date(ad.endsAt) <= now) {
    return { label: "Expired", variant: "warning" };
  }
  if (ad.startsAt && new Date(ad.startsAt) > now) {
    return { label: "Scheduled", variant: "outline" };
  }
  return { label: "Active", variant: "success" };
}

export type AdSlotRow = {
  id: string;
  key: AdSlotKey;
  name: string;
  advertisements: AdRow[];
};

export type AdRow = {
  id: string;
  slotId: string;
  name: string;
  adType: AdType;
  imageUrl: string | null;
  destinationUrl: string | null;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
};

type FormState = {
  id?: string;
  slotId: string;
  name: string;
  adType: AdType;
  imageUrl: string;
  destinationUrl: string;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
};

const emptyForm = (slotId = ""): FormState => ({
  slotId,
  name: "",
  adType: "STANDARD",
  imageUrl: "",
  destinationUrl: "",
  isActive: true,
  startsAt: "",
  endsAt: "",
});

export function AdsManager({ slots }: { slots: AdSlotRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<FormState | null>(null);

  const primarySlots = useMemo(() => {
    const ordered = PRIMARY_SLOTS.map((key) =>
      slots.find((s) => s.key === key),
    ).filter((s): s is AdSlotRow => Boolean(s));
    const seen = new Set(ordered.map((s) => s.id));
    const extras = slots.filter((s) => !seen.has(s.id));
    return [...ordered, ...extras];
  }, [slots]);

  const defaultSlotId = primarySlots[0]?.id ?? "";

  function openCreate(slotId?: string) {
    setError(null);
    setMessage(null);
    setEditing(emptyForm(slotId || defaultSlotId));
  }

  function openEdit(ad: AdRow) {
    setError(null);
    setMessage(null);
    setEditing({
      id: ad.id,
      slotId: ad.slotId,
      name: ad.name,
      adType: ad.adType ?? "STANDARD",
      imageUrl: ad.imageUrl ?? "",
      destinationUrl: ad.destinationUrl ?? "",
      isActive: ad.isActive,
      startsAt: ad.startsAt ? ad.startsAt.slice(0, 16) : "",
      endsAt: ad.endsAt ? ad.endsAt.slice(0, 16) : "",
    });
  }

  async function onUpload(file: File | null) {
    if (!file || !editing) return;
    setUploading(true);
    setError(null);
    try {
      const media = await uploadMediaFile(file, { altText: editing.name || "Advertisement" });
      setEditing({ ...editing, imageUrl: media.url });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function save() {
    if (!editing) return;
    if (!editing.name.trim()) {
      setError("Name is required");
      return;
    }
    if (!editing.imageUrl.trim()) {
      setError("Upload an advertisement image");
      return;
    }
    if (!editing.slotId) {
      setError("Select a placement slot");
      return;
    }

    setError(null);
    setMessage(null);
    const payload = {
      slotId: editing.slotId,
      name: editing.name.trim(),
      adType: editing.adType,
      imageUrl: editing.imageUrl.trim(),
      destinationUrl: editing.destinationUrl.trim() || null,
      isActive: editing.isActive,
      startsAt: editing.startsAt ? new Date(editing.startsAt).toISOString() : null,
      endsAt: editing.endsAt ? new Date(editing.endsAt).toISOString() : null,
      scriptHtml: null,
    };

    startTransition(async () => {
      const result = editing.id
        ? await adUpdateAction(editing.id, payload)
        : await adCreateAction(payload);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage(editing.id ? "Advertisement updated." : "Advertisement created.");
      setEditing(null);
      router.refresh();
    });
  }

  function remove(id: string) {
    if (!window.confirm("Delete this advertisement permanently?")) return;
    setError(null);
    startTransition(async () => {
      const result = await adDeleteAction(id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage("Advertisement deleted.");
      if (editing?.id === id) setEditing(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Upload image ads for below header, middle of page, article sidebar, and above footer.
        </p>
        <Button type="button" onClick={() => openCreate()} disabled={pending}>
          New advertisement
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-gvn-red" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">
          {message}
        </p>
      ) : null}

      {editing ? (
        <div className="space-y-4 border border-border bg-card p-4">
          <h2 className="font-serif text-lg font-semibold">
            {editing.id ? "Edit advertisement" : "New advertisement"}
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="promo-name">Name</Label>
              <Input
                id="promo-name"
                value={editing.name}
                onChange={(e) =>
                  setEditing({ ...editing, name: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="placement-slot">Placement</Label>
              <select
                id="placement-slot"
                className="block h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={editing.slotId}
                onChange={(e) =>
                  setEditing({ ...editing, slotId: e.target.value })
                }
              >
                {primarySlots.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {SLOT_LABELS[slot.key] ?? slot.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="promo-image">Advertisement image</Label>
              <Input
                id="promo-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading || pending}
                onChange={(e) => onUpload(e.target.files?.[0] ?? null)}
              />
              {editing.imageUrl ? (
                <div className="mt-2 overflow-hidden rounded-md border border-border bg-muted/30 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={editing.imageUrl}
                    alt={editing.name || "Preview"}
                    className="mx-auto max-h-40 w-auto object-contain"
                  />
                </div>
              ) : null}
              {uploading ? (
                <p className="text-xs text-muted-foreground">Uploading…</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="promo-dest">Click-through URL</Label>
              <Input
                id="promo-dest"
                type="url"
                placeholder="https://…"
                value={editing.destinationUrl}
                onChange={(e) =>
                  setEditing({ ...editing, destinationUrl: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="promo-ad-type">Ad Type</Label>
              <select
                id="promo-ad-type"
                className="block h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={editing.adType}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    adType: e.target.value as AdType,
                  })
                }
              >
                {AD_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="promo-start">Starts at (optional)</Label>
              <Input
                id="promo-start"
                type="datetime-local"
                value={editing.startsAt}
                onChange={(e) =>
                  setEditing({ ...editing, startsAt: e.target.value })
                }
              />
              <p className="text-xs text-muted-foreground">
                Leave blank to start immediately.
              </p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="promo-end">Ends at (optional)</Label>
              <Input
                id="promo-end"
                type="datetime-local"
                value={editing.endsAt}
                onChange={(e) =>
                  setEditing({ ...editing, endsAt: e.target.value })
                }
              />
              {editing.endsAt && new Date(editing.endsAt) <= new Date() ? (
                <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                  ⚠️ This end time is in the past. Clear it or choose a future time so the ad can display.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Leave blank to run indefinitely without expiring.
                </p>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm md:col-span-2">
              <input
                type="checkbox"
                checked={editing.isActive}
                onChange={(e) =>
                  setEditing({ ...editing, isActive: e.target.checked })
                }
              />
              Active
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={save} disabled={pending || uploading}>
              {editing.id ? "Save changes" : "Create advertisement"}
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
        </div>
      ) : null}

      <div className="space-y-8">
        {primarySlots.map((slot) => (
          <section key={slot.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="min-w-0 break-words font-serif text-lg font-semibold">
                {SLOT_LABELS[slot.key] ?? slot.name}
              </h2>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() => openCreate(slot.id)}
                disabled={pending}
              >
                Add to this slot
              </Button>
            </div>
            {slot.advertisements.length === 0 ? (
              <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                No advertisements in this slot yet.
              </p>
            ) : (
              <AdminTable>
                <thead>
                  <tr>
                    <th>Preview</th>
                    <th>Name</th>
                    <th>Type</th>
                    <th>Link</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {slot.advertisements.map((ad) => (
                    <tr key={ad.id}>
                      <td data-label="Preview">
                        {ad.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={ad.imageUrl}
                            alt=""
                            className="h-12 w-24 max-w-full object-contain"
                          />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td data-label="Name" className="break-words font-medium">
                        {ad.name}
                      </td>
                      <td data-label="Type" className="whitespace-nowrap">
                        <strong className="font-bold">
                          {formatAdTypeLabel(ad.adType)}
                        </strong>
                      </td>
                      <td
                        data-label="Link"
                        className="max-w-full break-all text-muted-foreground md:max-w-[14rem] md:truncate md:break-normal"
                      >
                        {ad.destinationUrl || "—"}
                      </td>
                      <td data-label="Status">
                        {(() => {
                          const status = getAdStatus(ad);
                          return (
                            <Badge variant={status.variant}>
                              {status.label}
                            </Badge>
                          );
                        })()}
                      </td>
                      <td data-label="Actions" className="admin-table-actions">
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={pending}
                            onClick={() => openEdit(ad)}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={pending}
                            onClick={() => remove(ad.id)}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
