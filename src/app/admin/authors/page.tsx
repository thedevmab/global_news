import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { listAuthors } from "@/server/authors/service";
import { AuthorsManager } from "@/components/admin/AuthorsManager";

export const metadata = { title: "Authors" };

export default async function AdminAuthorsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/authors");
  try {
    requirePermission(user, "author:manage");
  } catch {
    redirect("/admin");
  }

  const authors = await listAuthors();

  return (
    <AuthorsManager
      items={authors.map((a) => ({
        id: a.id,
        displayName: a.displayName,
        username: a.username,
        bio: a.bio,
        isPublic: a.isPublic,
        articleCount: a._count.articles,
        userName: a.user?.name ?? null,
      }))}
    />
  );
}
