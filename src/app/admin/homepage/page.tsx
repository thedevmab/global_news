import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/rbac";
import {
  getHomepageCategoryIds,
  getHomepageLayout,
} from "@/server/homepage/service";
import { listCategories } from "@/server/categories/service";
import {
  HomepageLayoutForm,
  type HomepageArticleOption,
  type HomepageCategoryOption,
} from "@/components/admin/HomepageLayoutForm";

export const metadata = { title: "Homepage" };

export default async function AdminHomepagePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/homepage");
  try {
    requirePermission(user, "homepage:manage");
  } catch {
    redirect("/admin");
  }

  const [slots, published, categories, selectedCategoryIds] = await Promise.all(
    [
      getHomepageLayout(),
      prisma.article.findMany({
        where: { status: "PUBLISHED", deletedAt: null },
        select: {
          id: true,
          headline: true,
          language: true,
          publishedAt: true,
          category: { select: { nameEn: true } },
        },
        orderBy: [{ publishedAt: "desc" }],
        take: 80,
      }),
      listCategories(),
      getHomepageCategoryIds(),
    ],
  );

  const lead = slots.find((s) => s.type === "LEAD") ?? null;
  const secondary = slots
    .filter((s) => s.type === "SECONDARY")
    .sort((a, b) => a.position - b.position);

  const articles: HomepageArticleOption[] = published.map((a) => ({
    id: a.id,
    headline: a.headline,
    categoryName: a.category.nameEn,
    language: a.language,
    publishedAt: a.publishedAt?.toISOString() ?? null,
  }));

  const categoryOptions: HomepageCategoryOption[] = categories
    .filter((c) => c.isActive)
    .map((c) => ({
      id: c.id,
      nameEn: c.nameEn,
      slug: c.slug,
      articleCount: c._count.articles,
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold">Homepage</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose the lead story, supporting top stories, and featured category
          desks shown on the public homepage.
        </p>
      </div>
      <HomepageLayoutForm
        articles={articles}
        initialLeadId={lead?.articleId ?? null}
        initialSecondaryIds={secondary.map((s) => s.articleId)}
        categories={categoryOptions}
        initialCategoryIds={selectedCategoryIds}
      />
    </div>
  );
}
