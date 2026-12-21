"use client";

import { useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import Youtube from "@tiptap/extension-youtube";
import { uploadMediaFiles } from "@/lib/admin-media-client";
import { EMPTY_DOC } from "@/lib/tiptap-text";

export function TipTapBodyEditor({
  initialContent,
  onChangeJson,
  onError,
}: {
  initialContent: unknown;
  onChangeJson: (json: unknown) => void;
  onError: (msg: string | null) => void;
}) {
  const imageFileRef = useRef<HTMLInputElement>(null);
  const [imageUploadProgress, setImageUploadProgress] = useState<string | null>(
    null,
  );
  const imageUploading = imageUploadProgress !== null;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      Link.configure({ openOnClick: false }),
      Image,
      Placeholder.configure({ placeholder: "Write the story…" }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Youtube.configure({ width: 640, height: 360 }),
    ],
    content: (initialContent as object) || EMPTY_DOC,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      onChangeJson(ed.getJSON());
    },
  });

  async function insertBodyImages(fileList: FileList | null) {
    const files = fileList ? Array.from(fileList) : [];
    if (files.length === 0 || !editor) return;
    setImageUploadProgress(`0/${files.length}`);
    onError(null);
    try {
      const { uploaded, failed } = await uploadMediaFiles(files, {
        onProgress: (done, total) => setImageUploadProgress(`${done}/${total}`),
      });
      if (uploaded.length > 0) {
        const nodes = uploaded.flatMap((media) => [
          {
            type: "image",
            attrs: { src: media.url, alt: media.altText || undefined },
          },
          { type: "paragraph" },
        ]);
        editor.chain().focus().insertContent(nodes).run();
        onChangeJson(editor.getJSON());
      }
      if (failed.length > 0) {
        onError(
          `Failed to upload ${failed.length} image(s): ${failed
            .map((f) => `${f.name} (${f.error})`)
            .join(", ")}`,
        );
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setImageUploadProgress(null);
      if (imageFileRef.current) imageFileRef.current.value = "";
    }
  }

  function openImagePicker() {
    if (imageUploading) return;
    imageFileRef.current?.click();
  }

  const btnCls =
    "inline-flex min-h-10 min-w-10 items-center justify-center rounded border border-border bg-background px-2 py-1 text-xs font-semibold hover:bg-muted disabled:opacity-50";

  return (
    <div className="min-w-0 overflow-x-auto rounded-md border border-border bg-background">
      <input
        ref={imageFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => void insertBodyImages(e.target.files)}
      />
      <div className="flex flex-wrap gap-1 border-b border-border bg-muted/40 p-2">
        <button
          type="button"
          className={btnCls}
          onClick={() => editor?.chain().focus().toggleBold().run()}
          disabled={!editor}
        >
          B
        </button>
        <button
          type="button"
          className={btnCls}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
          disabled={!editor}
        >
          I
        </button>
        <button
          type="button"
          className={btnCls}
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 2 }).run()
          }
          disabled={!editor}
        >
          H2
        </button>
        <button
          type="button"
          className={btnCls}
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 3 }).run()
          }
          disabled={!editor}
        >
          H3
        </button>
        <button
          type="button"
          className={btnCls}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          disabled={!editor}
        >
          Quote
        </button>
        <button
          type="button"
          className={btnCls}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          disabled={!editor}
        >
          List
        </button>
        <button
          type="button"
          className={btnCls}
          onClick={() => {
            const url = window.prompt("URL");
            if (!url) return;
            editor?.chain().focus().setLink({ href: url }).run();
          }}
          disabled={!editor}
        >
          Link
        </button>
        <button
          type="button"
          className={btnCls}
          onClick={openImagePicker}
          disabled={!editor || imageUploading}
        >
          {imageUploading ? `Uploading ${imageUploadProgress}…` : "Images"}
        </button>
        <button
          type="button"
          className={btnCls}
          onClick={() => {
            const url = window.prompt("YouTube URL");
            if (!url) return;
            editor?.chain().focus().setYoutubeVideo({ src: url }).run();
          }}
          disabled={!editor}
        >
          YouTube
        </button>
        <button
          type="button"
          className={btnCls}
          onClick={() =>
            editor
              ?.chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }
          disabled={!editor}
        >
          Table
        </button>
      </div>
      {editor ? (
        <EditorContent
          editor={editor}
          className="prose-article min-h-[360px] min-w-0 px-4 py-3 focus-within:outline-none [&_.tiptap]:min-h-[340px] [&_.tiptap]:outline-none"
        />
      ) : (
        <div className="min-h-[360px] space-y-3 p-4">
          <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
        </div>
      )}
    </div>
  );
}
