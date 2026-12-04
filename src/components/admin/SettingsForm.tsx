"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SiteSettings } from "@/server/settings/service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const SOCIAL_FIELDS = [
  ["facebook", "Facebook URL"],
  ["x", "X / Twitter URL"],
  ["instagram", "Instagram URL"],
  ["youtube", "YouTube URL"],
  ["tiktok", "TikTok URL"],
  ["telegram", "Telegram URL"],
  ["linkedin", "LinkedIn URL"],
] as const;

export function SettingsForm({ initial }: { initial: SiteSettings }) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save settings");
        return;
      }
      setForm(data);
      setMsg("Settings saved and public site cache updated.");
      router.refresh();
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6 rounded-lg border bg-card p-4 sm:p-6">
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          General & SEO
        </h2>
        {(
          [
            ["siteName", "Site name"],
            ["tagline", "Tagline"],
            ["contactEmail", "Contact email"],
            ["phone", "Phone"],
            ["address", "Address"],
            ["seoTitleTemplate", "SEO title template"],
            ["googleAnalyticsId", "Google Analytics ID"],
            ["searchConsoleVerification", "Search Console verification"],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="space-y-2">
            <Label htmlFor={`setting-${key}`}>{label}</Label>
            <Input
              id={`setting-${key}`}
              value={String(form[key] ?? "")}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          </div>
        ))}
      </div>

      <div className="space-y-4 border-t border-border pt-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Social media links
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIAL_FIELDS.map(([key, label]) => (
            <div key={key} className="space-y-2">
              <Label htmlFor={`social-${key}`}>{label}</Label>
              <Input
                id={`social-${key}`}
                value={String(form.socialLinks?.[key] ?? "")}
                onChange={(e) =>
                  setForm({
                    ...form,
                    socialLinks: {
                      ...form.socialLinks,
                      [key]: e.target.value,
                    },
                  })
                }
                placeholder="https://..."
              />
            </div>
          ))}
        </div>
      </div>

      <label className="flex items-center gap-2 border-t border-border pt-4 text-sm">
        <input
          type="checkbox"
          checked={form.maintenanceMode}
          onChange={(e) =>
            setForm({ ...form, maintenanceMode: e.target.checked })
          }
        />
        Maintenance mode
      </label>

      {error ? (
        <p
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {msg ? (
        <p className="text-sm text-muted-foreground" role="status">
          {msg}
        </p>
      ) : null}

      <Button type="submit" disabled={saving}>
        {saving ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
