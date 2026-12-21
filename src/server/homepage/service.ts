import { HomepageSlotType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requirePermission, type AuthUser } from "@/lib/rbac";
import { ValidationError } from "@/lib/errors";
import { writeAudit } from "@/server/audit";
import { invalidate, tags } from "@/server/cache";
import { z } from "zod";

const homepageSchema = z.object({
  leadArticleId: z.string().uuid().nullable(),
  secondaryArticleIds: z.array(z.string().uuid()).max(4),
  categoryIds: z.array(z.string().uuid()).optional(),
});

export async function getHomepageLayout() {
  const slots = await prisma.homepageSlot.findMany({
    include: {
      article: {
        select: {
          id: true,
          headline: true,
          slug: true,
          status: true,
          publishedAt: true,
        },
      },
    },
    orderBy: [{ type: "asc" }, { position: "asc" }],
  });
  return slots;
}

export async function getHomepageCategoryIds(): Promise<string[]> {
  const rows = await prisma.homepageCategory.findMany({
    orderBy: { position: "asc" },
    select: { categoryId: true },
  });
  return rows.map((r) => r.categoryId);
}

export async function updateHomepageLayout(user: AuthUser, input: unknown) {
  requirePermission(user, "homepage:manage");
  const data = homepageSchema.parse(input);
  if (data.secondaryArticleIds.length > 4) {
    throw new ValidationError("At most 4 secondary slots allowed");
  }

  await prisma.$transaction(async (tx) => {
    await tx.homepageSlot.deleteMany();
    if (data.leadArticleId) {
      await tx.homepageSlot.create({
        data: {
          type: HomepageSlotType.LEAD,
          position: 0,
          articleId: data.leadArticleId,
        },
      });
    }
    for (let i = 0; i < data.secondaryArticleIds.length; i++) {
      await tx.homepageSlot.create({
        data: {
          type: HomepageSlotType.SECONDARY,
          position: i + 1,
          articleId: data.secondaryArticleIds[i],
        },
      });
    }
    if (data.categoryIds !== undefined) {
      const uniqueIds = Array.from(new Set(data.categoryIds));
      await tx.homepageCategory.deleteMany();
      if (uniqueIds.length > 0) {
        await tx.homepageCategory.createMany({
          data: uniqueIds.map((categoryId, idx) => ({
            categoryId,
            position: idx + 1,
          })),
        });
      }
    }
  });

  await writeAudit({
    actorId: user.id,
    action: "homepage.update",
    entityType: "HomepageSlot",
  });
  invalidate(tags.homepage, tags.articles);

  return getHomepageLayout();
}

const breakingSchema = z.object({
  articleId: z.string().uuid(),
  label: z.string().max(120).optional().nullable(),
  position: z.number().int().optional(),
  expiresAt: z.coerce.date().optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function listBreakingNews() {
  const items = await prisma.breakingNewsItem.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
  });
  const articleIds = items.map((i) => i.articleId);
  const articles = await prisma.article.findMany({
    where: { id: { in: articleIds } },
    select: { id: true, headline: true, slug: true, status: true },
  });
  const byId = new Map(articles.map((a) => [a.id, a]));
  return items.map((item) => ({
    ...item,
    article: byId.get(item.articleId) ?? null,
  }));
}

export async function createBreakingItem(user: AuthUser, input: unknown) {
  requirePermission(user, "article:manage_breaking");
  const data = breakingSchema.parse(input);
  const item = await prisma.breakingNewsItem.create({
    data: {
      articleId: data.articleId,
      label: data.label ?? null,
      position: data.position ?? 0,
      expiresAt: data.expiresAt ?? null,
      isActive: data.isActive ?? true,
    },
  });
  await writeAudit({
    actorId: user.id,
    action: "breaking.create",
    entityType: "BreakingNewsItem",
    entityId: item.id,
  });
  invalidate(tags.breaking, tags.articles, tags.homepage);
  return item;
}

export async function updateBreakingItem(
  user: AuthUser,
  id: string,
  input: unknown,
) {
  requirePermission(user, "article:manage_breaking");
  const data = breakingSchema.partial().parse(input);
  const item = await prisma.breakingNewsItem.update({
    where: { id },
    data,
  });
  await writeAudit({
    actorId: user.id,
    action: "breaking.update",
    entityType: "BreakingNewsItem",
    entityId: id,
  });
  invalidate(tags.breaking, tags.articles, tags.homepage);
  return item;
}

export async function deleteBreakingItem(user: AuthUser, id: string) {
  requirePermission(user, "article:manage_breaking");
  const existing = await prisma.breakingNewsItem.findUnique({
    where: { id },
    select: { id: true, articleId: true },
  });
  if (!existing) return;

  await prisma.$transaction(async (tx) => {
    await tx.breakingNewsItem.delete({ where: { id } });
    // Clear the article's isBreaking flag too so removing a default/seeded item
    // removes it completely from the public ticker instead of falling back.
    await tx.article.updateMany({
      where: { id: existing.articleId, isBreaking: true },
      data: { isBreaking: false, breakingExpiresAt: null },
    });
  });

  await writeAudit({
    actorId: user.id,
    action: "breaking.delete",
    entityType: "BreakingNewsItem",
    entityId: id,
    metadata: { articleId: existing.articleId },
  });
  invalidate(tags.breaking, tags.articles, tags.homepage);
}

export async function listFlaggedBreakingArticles() {
  const now = new Date();
  return prisma.article.findMany({
    where: {
      status: "PUBLISHED",
      deletedAt: null,
      isBreaking: true,
      OR: [{ breakingExpiresAt: null }, { breakingExpiresAt: { gt: now } }],
    },
    select: {
      id: true,
      headline: true,
      slug: true,
      breakingExpiresAt: true,
      publishedAt: true,
    },
    orderBy: [{ publishedAt: "desc" }],
  });
}

export async function unflagBreakingArticle(
  user: AuthUser,
  articleId: string,
) {
  requirePermission(user, "article:manage_breaking");
  await prisma.$transaction(async (tx) => {
    await tx.article.update({
      where: { id: articleId },
      data: { isBreaking: false, breakingExpiresAt: null },
    });
    await tx.breakingNewsItem.deleteMany({
      where: { articleId },
    });
  });
  await writeAudit({
    actorId: user.id,
    action: "breaking.unflag",
    entityType: "Article",
    entityId: articleId,
  });
  invalidate(tags.breaking, tags.articles, tags.homepage);
}

export async function clearAllBreakingItems(user: AuthUser) {
  requirePermission(user, "article:manage_breaking");
  await prisma.$transaction(async (tx) => {
    await tx.breakingNewsItem.deleteMany();
    await tx.article.updateMany({
      where: { isBreaking: true },
      data: { isBreaking: false, breakingExpiresAt: null },
    });
  });
  await writeAudit({
    actorId: user.id,
    action: "breaking.clear_all",
    entityType: "BreakingNewsItem",
  });
  invalidate(tags.breaking, tags.articles, tags.homepage);
}
