"use client";

import type { ArticleEditorProps } from "@/components/editor/ArticleEditor";
import { ArticleEditor } from "@/components/editor/ArticleEditor";

export function ArticleEditorLazy(props: ArticleEditorProps) {
  return <ArticleEditor {...props} />;
}
