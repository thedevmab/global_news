import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import {
  listBreakingNews,
  listFlaggedBreakingArticles,
} from "@/server/homepage/service";
import { BreakingManager } from "@/components/admin/BreakingManager";

export const metadata = { title: "Breaking news" };

export default async function AdminBreakingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/breaking");
  try {
    requirePermission(user, "article:manage_breaking");
  } catch {
    redirect("/admin");
  }

  const [items, articles, flaggedArticles] = await Promise.all([
    listBreakingNews(),
    prisma.article.findMany({
      where: { status: "PUBLISHED", deletedAt: null },
      select: { id: true, headline: true },
      orderBy: { publishedAt: "desc" },
      take: 60,
    }),
    listFlaggedBreakingArticles(),
  ]);

  return (
    <BreakingManager
      items={items.map((item) => ({
        id: item.id,
        articleId: item.articleId,
        label: item.label,
        position: item.position,
        isActive: item.isActive,
        expiresAt: item.expiresAt?.toISOString() ?? null,
        article: item.article
          ? {
              id: item.article.id,
              headline: item.article.headline,
              slug: item.article.slug,
              status: item.article.status,
            }
          : null,
      }))}
      articles={articles}
      flaggedArticles={flaggedArticles.map((a) => ({
        id: a.id,
        headline: a.headline,
        breakingExpiresAt: a.breakingExpiresAt?.toISOString() ?? null,
        publishedAt: a.publishedAt?.toISOString() ?? null,
      }))}
    />
  );
}
