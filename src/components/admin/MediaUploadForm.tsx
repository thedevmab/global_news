"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { uploadMediaFiles } from "@/lib/admin-media-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function MediaUploadForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const loading = progress !== null;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    const form = e.currentTarget;
    const fileInput = form.elements.namedItem("file") as HTMLInputElement | null;
    const files = fileInput?.files ? Array.from(fileInput.files) : [];
    if (files.length === 0) {
      setError("Please select at least one image");
      return;
    }

    const fd = new FormData(form);
    const meta = {
      altText: String(fd.get("altText") || "") || undefined,
      caption: String(fd.get("caption") || "") || undefined,
      credit: String(fd.get("credit") || "") || undefined,
    };

    setProgress(`0/${files.length}`);
    try {
      const { uploaded, failed } = await uploadMediaFiles(files, {
        meta,
        onProgress: (done, total) => setProgress(`${done}/${total}`),
      });
      if (uploaded.length > 0) {
        setStatusMsg(`Uploaded ${uploaded.length} image(s)`);
        form.reset();
        router.refresh();
      }
      if (failed.length > 0) {
        setError(
          `Failed ${failed.length} file(s): ${failed
            .map((f) => `${f.name} (${f.error})`)
            .join(", ")}`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setProgress(null);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 border border-border bg-background p-4"
      encType="multipart/form-data"
    >
      <div className="space-y-2">
        <Label htmlFor="file">Images (max 5MB each, select one or multiple)</Label>
        <Input id="file" name="file" type="file" accept="image/*" multiple required />
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Input name="altText" placeholder="Alt text" />
        <Input name="caption" placeholder="Caption" />
        <Input name="credit" placeholder="Credit" />
      </div>
      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : null}
      {statusMsg ? (
        <p className="text-sm text-green-700">{statusMsg}</p>
      ) : null}
      <Button type="submit" disabled={loading}>
        {loading ? `Uploading ${progress}…` : "Upload"}
      </Button>
    </form>
  );
}
