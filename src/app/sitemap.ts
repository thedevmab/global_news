import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { getSiteUrl } from "@/lib/env";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const [articles, categories, pages, videos, podcasts] = await Promise.all([
    prisma.article.findMany({
      where: {
        status: "PUBLISHED",
        deletedAt: null,
        publishedAt: { lte: new Date() },
      },
      select: {
        slug: true,
        language: true,
        updatedAt: true,
        publishedAt: true,
        category: { select: { slug: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 5000,
    }),
    prisma.category.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
    }),
    prisma.staticPage.findMany({
      where: { published: true },
      select: { slug: true, updatedAt: true },
    }),
    prisma.video.findMany({
      where: { status: "PUBLISHED", deletedAt: null },
      select: { slug: true, language: true, updatedAt: true },
    }),
    prisma.podcast.findMany({
      where: { status: "PUBLISHED", deletedAt: null },
      select: { slug: true, language: true, updatedAt: true },
    }),
  ]);

  const staticRoutes = [
    { url: base, changeFrequency: "hourly" as const, priority: 1 },
    { url: `${base}/am`, changeFrequency: "hourly" as const, priority: 0.95 },
    { url: `${base}/news`, changeFrequency: "hourly" as const, priority: 0.9 },
    { url: `${base}/am/news`, changeFrequency: "hourly" as const, priority: 0.85 },
    { url: `${base}/videos`, changeFrequency: "daily" as const, priority: 0.7 },
    { url: `${base}/am/videos`, changeFrequency: "daily" as const, priority: 0.65 },
    { url: `${base}/podcasts`, changeFrequency: "daily" as const, priority: 0.7 },
    { url: `${base}/am/podcasts`, changeFrequency: "daily" as const, priority: 0.65 },
    { url: `${base}/about`, changeFrequency: "monthly" as const, priority: 0.5 },
    { url: `${base}/am/about`, changeFrequency: "monthly" as const, priority: 0.5 },
    { url: `${base}/calendar`, changeFrequency: "daily" as const, priority: 0.5 },
    { url: `${base}/am/calendar`, changeFrequency: "daily" as const, priority: 0.5 },
  ];

  return [
    ...staticRoutes,
    ...categories.flatMap((c) => [
      {
        url: `${base}/${c.slug}`,
        lastModified: c.updatedAt,
        changeFrequency: "daily" as const,
        priority: 0.8,
      },
      {
        url: `${base}/am/${c.slug}`,
        lastModified: c.updatedAt,
        changeFrequency: "daily" as const,
        priority: 0.75,
      },
    ]),
    ...articles.map((a) => ({
      url:
        a.language === "am"
          ? `${base}/am/${a.category.slug}/${a.slug}`
          : `${base}/${a.category.slug}/${a.slug}`,
      lastModified: a.updatedAt,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...pages.map((p) => ({
      url: `${base}/page/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
    ...videos.map((v) => ({
      url:
        v.language === "am"
          ? `${base}/am/videos/${v.slug}`
          : `${base}/videos/${v.slug}`,
      lastModified: v.updatedAt,
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
    ...podcasts.map((p) => ({
      url:
        p.language === "am"
          ? `${base}/am/podcasts/${p.slug}`
          : `${base}/podcasts/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
  ];
}
