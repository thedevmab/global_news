import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { listTags } from "@/server/tags/service";
import { TagsManager } from "@/components/admin/TagsManager";

export const metadata = { title: "Tags" };

export default async function AdminTagsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/tags");
  try {
    requirePermission(user, "tag:manage");
  } catch {
    redirect("/admin");
  }

  const tags = await listTags();

  return (
    <TagsManager
      items={tags.map((t) => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
        articleCount: t._count.articles,
      }))}
    />
  );
}
