import {
  ArticleStatus,
  ContentLanguage,
  HomepageSlotType,
  Prisma,
  type AdSlotKey,
} from "@prisma/client";
import { cache } from "react";
import { prisma } from "@/lib/db";
import type { Locale } from "@/i18n";
import { renderArticleHtml } from "@/lib/article-html";
import { cachedQuery, tags } from "@/server/cache";

type Lang = ContentLanguage | Locale;

const publishedWhere = (language?: Lang): Prisma.ArticleWhereInput => {
  const now = new Date();
  return {
    status: ArticleStatus.PUBLISHED,
    deletedAt: null,
    publishedAt: { lte: now },
    ...(language ? { language: language as ContentLanguage } : {}),
  };
};

export const publishedArticleWhere: Prisma.ArticleWhereInput = {
  status: ArticleStatus.PUBLISHED,
  deletedAt: null,
};

export const articleCardSelect = {
  id: true,
  headline: true,
  subheadline: true,
  slug: true,
  summary: true,
  language: true,
  publishedAt: true,
  readingTimeMinutes: true,
  isBreaking: true,
  isFeatured: true,
  viewCount: true,
  category: {
    select: {
      id: true,
      slug: true,
      nameEn: true,
      nameAm: true,
      color: true,
    },
  },
  authorProfile: {
    select: {
      displayName: true,
      username: true,
    },
  },
  author: {
    select: {
      name: true,
    },
  },
  featuredMedia: {
    select: {
      id: true,
      storageKey: true,
      altText: true,
      width: true,
      height: true,
      caption: true,
      credit: true,
      variants: {
        select: { label: true, storageKey: true, width: true, height: true },
      },
    },
  },
} satisfies Prisma.ArticleSelect;

export type ArticleCardData = Prisma.ArticleGetPayload<{
  select: typeof articleCardSelect;
}>;

const articleDetailSelect = {
  ...articleCardSelect,
  body: true,
  seoTitle: true,
  seoDescription: true,
  updatedAt: true,
  createdAt: true,
  categoryId: true,
  tags: {
    select: {
      tagId: true,
      tag: { select: { id: true, name: true, slug: true } },
    },
  },
} satisfies Prisma.ArticleSelect;

export type PublishedArticle = Prisma.ArticleGetPayload<{
  select: typeof articleDetailSelect;
}> & { bodyHtml: string };

export function isArticlePubliclyVisible(article: {
  status: string;
  deletedAt: Date | null;
  publishedAt?: Date | null;
}): boolean {
  if (article.status !== "PUBLISHED" || article.deletedAt !== null) {
    return false;
  }
  if (article.publishedAt && article.publishedAt > new Date()) return false;
  return true;
}

async function getPublishedArticleBySlugUncached(
  categorySlugOrSlug: string,
  slugOrLanguage: string | undefined,
  maybeLanguage: Lang,
) {
  // (slug) | (slug, language) | (categorySlug, slug, language?)
  if (
    slugOrLanguage === undefined ||
    slugOrLanguage === "en" ||
    slugOrLanguage === "am"
  ) {
    const slug = categorySlugOrSlug;
    const language = (slugOrLanguage ?? "en") as Lang;
    return prisma.article.findFirst({
      where: {
        ...publishedWhere(language),
        slug,
      },
      select: articleDetailSelect,
    });
  }

  // Prefer the UI locale, then any published language for this category/slug.
  // Homepage lists mixed-language stories, so EN pages must still open AM articles.
  const preferred = await prisma.article.findFirst({
    where: {
      ...publishedWhere(maybeLanguage),
      slug: slugOrLanguage,
      category: { slug: categorySlugOrSlug, isActive: true },
    },
    select: articleDetailSelect,
  });
  if (preferred) return preferred;

  return prisma.article.findFirst({
    where: {
      ...publishedWhere(),
      slug: slugOrLanguage,
      category: { slug: categorySlugOrSlug, isActive: true },
    },
    select: articleDetailSelect,
  });
}

const cachedArticleBySlug = cachedQuery(
  getPublishedArticleBySlugUncached,
  ["getPublishedArticleBySlug"],
  { tags: [tags.articles], revalidate: 300 },
);

export async function getPublishedArticleBySlug(
  categorySlugOrSlug: string,
  slugOrLanguage?: string,
  maybeLanguage: Lang = "en",
): Promise<PublishedArticle | null> {
  const article = await cachedArticleBySlug(
    categorySlugOrSlug,
    slugOrLanguage,
    maybeLanguage,
  );
  if (!article) return null;

  // Second keyed entry so writes can invalidate tags.article(id); include bodyHtml.
  return cachedQuery(
    async () => ({
      ...article,
      bodyHtml: renderArticleHtml(article.body),
    }),
    ["article-entity", article.id],
    { tags: [tags.articles, tags.article(article.id)], revalidate: 300 },
  )();
}

/** Dedupes generateMetadata + page within one request. Always pass all three args. */
export const getArticleForRequest = cache(
  (category: string, slug: string, lang: Lang) =>
    getPublishedArticleBySlug(category, slug, lang),
);

async function listLatestArticlesUncached(opts: {
  page?: number;
  pageSize?: number;
  language?: Lang;
  excludeIds?: string[];
}) {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, opts.pageSize ?? 12));
  const where: Prisma.ArticleWhereInput = {
    ...publishedWhere(opts.language),
    hideFromHomepage: false,
    ...(opts.excludeIds?.length ? { id: { notIn: opts.excludeIds } } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.article.findMany({
      where,
      select: articleCardSelect,
      orderBy: [{ updatedAt: "desc" }, { publishedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.article.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    hasMore: page * pageSize < total,
  };
}

const cachedLatestPage1 = cachedQuery(
  async (pageSize: number, language: string) =>
    listLatestArticlesUncached({
      page: 1,
      pageSize,
      language: language === "all" ? undefined : (language as Lang),
    }),
  ["listLatestArticles"],
  { tags: [tags.homepage, tags.articles], revalidate: 60 },
);

export async function listLatestArticles(opts: {
  page?: number;
  pageSize?: number;
  language?: Lang;
  excludeIds?: string[];
}) {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, opts.pageSize ?? 12));
  if (page === 1 && !opts.excludeIds?.length) {
    return cachedLatestPage1(pageSize, opts.language ?? "all");
  }
  return listLatestArticlesUncached(opts);
}

export async function listPublishedArticles(opts?: {
  categoryId?: string;
  take?: number;
  skip?: number;
  language?: Lang;
}) {
  const where: Prisma.ArticleWhereInput = {
    ...publishedWhere(opts?.language),
    ...(opts?.categoryId ? { categoryId: opts.categoryId } : {}),
  };
  return prisma.article.findMany({
    where,
    orderBy: { publishedAt: "desc" },
    take: opts?.take ?? 20,
    skip: opts?.skip ?? 0,
    select: articleCardSelect,
  });
}

type ListOpts = {
  page?: number;
  pageSize?: number;
  language?: Lang;
};

async function listByCategoryUncached(
  categorySlug: string,
  opts: ListOpts,
) {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, opts.pageSize ?? 12));

  const category = await prisma.category.findFirst({
    where: { slug: categorySlug, isActive: true },
    include: {
      children: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, slug: true, nameEn: true, nameAm: true },
      },
    },
  });
  if (!category) return null;

  const where: Prisma.ArticleWhereInput = {
    ...publishedWhere(opts.language),
    categoryId: category.id,
  };

  const [items, total] = await Promise.all([
    prisma.article.findMany({
      where,
      select: articleCardSelect,
      orderBy: [
        { pinToCategory: "desc" },
        { publishedAt: "desc" },
        { id: "desc" },
      ],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.article.count({ where }),
  ]);

  return {
    category,
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

const cachedListByCategory = cachedQuery(
  listByCategoryUncached,
  ["listByCategory"],
  { tags: [tags.articles, tags.categories], revalidate: 120 },
);

export async function listByCategory(
  categorySlugOrOpts: string | (ListOpts & { categorySlug: string }),
  maybeOpts?: ListOpts,
) {
  const categorySlug =
    typeof categorySlugOrOpts === "string"
      ? categorySlugOrOpts
      : categorySlugOrOpts.categorySlug;
  const opts =
    typeof categorySlugOrOpts === "string"
      ? (maybeOpts ?? {})
      : categorySlugOrOpts;

  const page = Math.max(1, opts.page ?? 1);
  if (page >= 1 && page <= 5) {
    return cachedListByCategory(categorySlug, opts);
  }
  return listByCategoryUncached(categorySlug, opts);
}

/** Dedupes generateMetadata + CategoryPage within one request lifecycle */
export const getCategoryForRequest = cache(
  (categorySlug: string, language: Lang = "en", page: number = 1) =>
    listByCategory(categorySlug, { page, pageSize: 12, language }),
);

async function listByTagUncached(tagSlug: string, opts: ListOpts) {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, opts.pageSize ?? 12));

  const tag = await prisma.tag.findUnique({ where: { slug: tagSlug } });
  if (!tag) return null;

  const where: Prisma.ArticleWhereInput = {
    ...publishedWhere(opts.language),
    tags: { some: { tagId: tag.id } },
  };

  const [items, total] = await Promise.all([
    prisma.article.findMany({
      where,
      select: articleCardSelect,
      orderBy: [{ updatedAt: "desc" }, { publishedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.article.count({ where }),
  ]);

  return {
    tag,
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

const cachedListByTag = cachedQuery(
  listByTagUncached,
  ["listByTag"],
  { tags: [tags.articles, tags.tagsAll], revalidate: 120 },
);

export async function listByTag(
  tagSlugOrOpts: string | (ListOpts & { tagSlug: string }),
  maybeOpts?: ListOpts,
) {
  const tagSlug =
    typeof tagSlugOrOpts === "string"
      ? tagSlugOrOpts
      : tagSlugOrOpts.tagSlug;
  const opts =
    typeof tagSlugOrOpts === "string" ? (maybeOpts ?? {}) : tagSlugOrOpts;

  const page = Math.max(1, opts.page ?? 1);
  if (page >= 1 && page <= 5) {
    return cachedListByTag(tagSlug, opts);
  }
  return listByTagUncached(tagSlug, opts);
}

async function listByAuthorUncached(username: string, opts: ListOpts) {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, opts.pageSize ?? 12));

  const author = await prisma.authorProfile.findFirst({
    where: { username, isPublic: true },
    include: {
      photo: {
        select: { storageKey: true, altText: true, width: true, height: true },
      },
    },
  });
  if (!author) return null;

  const where: Prisma.ArticleWhereInput = {
    ...publishedWhere(opts.language),
    authorProfileId: author.id,
  };

  const [items, total] = await Promise.all([
    prisma.article.findMany({
      where,
      select: articleCardSelect,
      orderBy: [{ updatedAt: "desc" }, { publishedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.article.count({ where }),
  ]);

  return {
    author,
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

const cachedListByAuthor = cachedQuery(
  listByAuthorUncached,
  ["listByAuthor"],
  { tags: [tags.articles, tags.authors], revalidate: 120 },
);

export async function listByAuthor(
  usernameOrOpts: string | (ListOpts & { username: string }),
  maybeOpts?: ListOpts,
) {
  const username =
    typeof usernameOrOpts === "string"
      ? usernameOrOpts
      : usernameOrOpts.username;
  const opts =
    typeof usernameOrOpts === "string" ? (maybeOpts ?? {}) : usernameOrOpts;

  const page = Math.max(1, opts.page ?? 1);
  if (page >= 1 && page <= 5) {
    return cachedListByAuthor(username, opts);
  }
  return listByAuthorUncached(username, opts);
}

async function getRelatedArticlesUncached(
  id: string,
  categoryId: string,
  language: ContentLanguage,
  tagIdList: string[],
  limit: number,
) {
  return prisma.article.findMany({
    where: {
      ...publishedWhere(language),
      id: { not: id },
      OR: [
        { categoryId },
        ...(tagIdList.length
          ? [{ tags: { some: { tagId: { in: tagIdList } } } }]
          : []),
      ],
    },
    select: articleCardSelect,
    orderBy: [{ publishedAt: "desc" }],
    take: limit,
  });
}

const cachedRelatedArticles = cachedQuery(
  getRelatedArticlesUncached,
  ["getRelatedArticles"],
  { tags: [tags.articles], revalidate: 300 },
);

export async function getRelatedArticles(
  articleOrId:
    | string
    | {
        id: string;
        categoryId: string;
        language: ContentLanguage;
        tags?: { tagId: string }[];
      },
  categoryIdOrLimit?: string | number,
  tagIds?: string[],
  maybeLimit?: number,
) {
  let id: string;
  let categoryId: string;
  let language: ContentLanguage = ContentLanguage.en;
  let tagIdList: string[] = [];
  let limit = 4;

  if (typeof articleOrId === "string") {
    id = articleOrId;
    categoryId = String(categoryIdOrLimit || "");
    tagIdList = tagIds ?? [];
    limit = maybeLimit ?? 4;
  } else {
    id = articleOrId.id;
    categoryId = articleOrId.categoryId;
    language = articleOrId.language;
    tagIdList = articleOrId.tags?.map((t) => t.tagId) ?? [];
    limit = typeof categoryIdOrLimit === "number" ? categoryIdOrLimit : 4;
  }

  return cachedRelatedArticles(id, categoryId, language, tagIdList, limit);
}

export const getBreakingNews = cachedQuery(
  async (language?: Lang, limit?: number) => {
    const take = limit ?? 5;
    const now = new Date();
    const articleSelect = {
      id: true,
      headline: true,
      slug: true,
      language: true,
      category: { select: { slug: true, nameEn: true, nameAm: true } },
    } as const;

    const [curatedItems, flaggedArticles] = await Promise.all([
      prisma.breakingNewsItem.findMany({
        where: {
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
        take: take * 2,
      }),
      prisma.article.findMany({
        where: {
          ...publishedWhere(language),
          isBreaking: true,
          OR: [{ breakingExpiresAt: null }, { breakingExpiresAt: { gt: now } }],
        },
        select: articleSelect,
        orderBy: [{ publishedAt: "desc" }],
        take,
      }),
    ]);

    const curatedArticleIds = Array.from(
      new Set(curatedItems.map((item) => item.articleId)),
    );
    const curatedArticles = curatedArticleIds.length
      ? await prisma.article.findMany({
          where: {
            ...publishedWhere(language),
            id: { in: curatedArticleIds },
          },
          select: articleSelect,
        })
      : [];
    const curatedById = new Map(curatedArticles.map((a) => [a.id, a]));

    const combined: typeof flaggedArticles = [];
    const seen = new Set<string>();

    for (const item of curatedItems) {
      const article = curatedById.get(item.articleId);
      if (!article || seen.has(article.id)) continue;
      seen.add(article.id);
      combined.push({
        ...article,
        headline: item.label?.trim() || article.headline,
      });
      if (combined.length >= take) return combined;
    }

    for (const article of flaggedArticles) {
      if (seen.has(article.id)) continue;
      seen.add(article.id);
      combined.push(article);
      if (combined.length >= take) break;
    }

    return combined;
  },
  ["getBreakingNews"],
  { tags: [tags.breaking, tags.articles], revalidate: 30 },
);

/** Published article titles from the last `hours` (default 12). Homepage ticker. */
export const listRecentHeadlines = cachedQuery(
  async (opts?: { hours?: number; limit?: number; language?: Lang }) => {
    const hours = Math.max(1, opts?.hours ?? 12);
    const limit = Math.min(40, Math.max(1, opts?.limit ?? 20));
    const now = new Date();
    const since = new Date(now.getTime() - hours * 60 * 60 * 1000);

    return prisma.article.findMany({
      where: {
        ...publishedWhere(opts?.language),
        hideFromHomepage: false,
        publishedAt: { gte: since, lte: now },
      },
      select: {
        id: true,
        headline: true,
        slug: true,
        language: true,
        publishedAt: true,
        category: { select: { slug: true } },
      },
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      take: limit,
    });
  },
  ["listRecentHeadlines"],
  { tags: [tags.homepage, tags.articles], revalidate: 60 },
);

export const getHomepageLeadAndSecondary = cachedQuery(
  async (language?: Lang) => {
    const slots = await prisma.homepageSlot.findMany({
      orderBy: [{ type: "asc" }, { position: "asc" }],
    });

    const ids = slots.map((s) => s.articleId);
    if (ids.length === 0) {
      return {
        lead: null as ArticleCardData | null,
        secondary: [] as ArticleCardData[],
      };
    }

    const live = await prisma.article.findMany({
      where: {
        id: { in: ids },
        ...publishedWhere(language),
        hideFromHomepage: false,
      },
      select: articleCardSelect,
    });
    const byId = new Map(live.map((a) => [a.id, a]));

    const leadSlot = slots.find((s) => s.type === HomepageSlotType.LEAD);
    const lead = leadSlot ? (byId.get(leadSlot.articleId) ?? null) : null;

    const secondary = slots
      .filter((s) => s.type === HomepageSlotType.SECONDARY)
      .sort((a, b) => a.position - b.position)
      .map((s) => byId.get(s.articleId))
      .filter((a): a is ArticleCardData => Boolean(a))
      .slice(0, 4);

    return { lead, secondary };
  },
  ["getHomepageLeadAndSecondary"],
  { tags: [tags.homepage, tags.articles], revalidate: 60 },
);

export { searchPublished, type SearchHit } from "@/server/search/query";
export { parseSearchParams } from "@/server/search/params";

export const getHomepageCategorySections = cachedQuery(
  async (language?: Lang, perCategory?: number) => {
    const take = perCategory ?? 4;
    const homepageCats = await prisma.homepageCategory.findMany({
      include: { category: true },
      orderBy: { position: "asc" },
    });

    const sections = await Promise.all(
      homepageCats
        .filter((hc) => hc.category.isActive)
        .map(async (hc) => {
          const articles = await prisma.article.findMany({
            where: {
              ...publishedWhere(language),
              categoryId: hc.categoryId,
              hideFromHomepage: false,
            },
            select: articleCardSelect,
            orderBy: [{ updatedAt: "desc" }, { publishedAt: "desc" }],
            take,
          });
          return { category: hc.category, articles };
        }),
    );

    return sections.filter((s) => s.articles.length > 0);
  },
  ["getHomepageCategorySections"],
  { tags: [tags.homepage, tags.articles], revalidate: 60 },
);

export const listPublishedVideos = cachedQuery(
  async (opts: { page?: number; pageSize?: number; language?: Lang }) => {
    const page = Math.max(1, opts.page ?? 1);
    const pageSize = Math.min(48, Math.max(1, opts.pageSize ?? 12));
    const now = new Date();
    const where: Prisma.VideoWhereInput = {
      status: ArticleStatus.PUBLISHED,
      deletedAt: null,
      publishedAt: { lte: now },
      ...(opts.language ? { language: opts.language as ContentLanguage } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.video.findMany({
        where,
        include: {
          category: {
            select: { slug: true, nameEn: true, nameAm: true },
          },
        },
        orderBy: [{ publishedAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.video.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  },
  ["listPublishedVideos"],
  { tags: [tags.videos], revalidate: 300 },
);

export const getPublishedVideoBySlug = cachedQuery(
  async (slug: string) => {
    const now = new Date();
    return prisma.video.findFirst({
      where: {
        slug,
        status: ArticleStatus.PUBLISHED,
        deletedAt: null,
        publishedAt: { lte: now },
      },
      include: {
        category: {
          select: { slug: true, nameEn: true, nameAm: true },
        },
      },
    });
  },
  ["getPublishedVideoBySlug"],
  { tags: [tags.videos], revalidate: 300 },
);

export const listPublishedPodcasts = cachedQuery(
  async (opts: { page?: number; pageSize?: number; language?: Lang }) => {
    const page = Math.max(1, opts.page ?? 1);
    const pageSize = Math.min(48, Math.max(1, opts.pageSize ?? 12));
    const now = new Date();
    const where: Prisma.PodcastWhereInput = {
      status: ArticleStatus.PUBLISHED,
      deletedAt: null,
      publishedAt: { lte: now },
      ...(opts.language ? { language: opts.language as ContentLanguage } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.podcast.findMany({
        where,
        include: {
          category: {
            select: { slug: true, nameEn: true, nameAm: true },
          },
          audioMedia: {
            select: { storageKey: true, originalName: true },
          },
        },
        orderBy: [{ publishedAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.podcast.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  },
  ["listPublishedPodcasts"],
  { tags: [tags.podcasts], revalidate: 300 },
);

export const getPublishedPodcastBySlug = cachedQuery(
  async (slug: string) => {
    const now = new Date();
    return prisma.podcast.findFirst({
      where: {
        slug,
        status: ArticleStatus.PUBLISHED,
        deletedAt: null,
        publishedAt: { lte: now },
      },
      include: {
        category: {
          select: { slug: true, nameEn: true, nameAm: true },
        },
        audioMedia: {
          select: { storageKey: true, originalName: true, mimeType: true },
        },
      },
    });
  },
  ["getPublishedPodcastBySlug"],
  { tags: [tags.podcasts], revalidate: 300 },
);

export const getPublishedStaticPage = cachedQuery(
  async (slug: string, language?: Lang) => {
    return prisma.staticPage.findFirst({
      where: {
        slug,
        published: true,
        ...(language ? { language: language as ContentLanguage } : {}),
      },
    });
  },
  ["getPublishedStaticPage"],
  { tags: [tags.pages], revalidate: 600 },
);

export const getActiveAd = cachedQuery(
  async (slotKey: AdSlotKey) => {
    try {
      const now = new Date();
      const slot = await prisma.adSlot.findUnique({
        where: { key: slotKey },
        include: {
          advertisements: {
            where: {
              isActive: true,
              AND: [
                { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
                { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
              ],
            },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });
      return slot?.advertisements[0] ?? null;
    } catch {
      // Missing enum/slot on a lagging DB must not 500 the page.
      return null;
    }
  },
  ["getActiveAd"],
  { tags: [tags.ads], revalidate: 60 },
);

export const getActiveCategories = cachedQuery(
  async () => {
    return prisma.category.findMany({
      where: { isActive: true, parentId: null },
      orderBy: { sortOrder: "asc" },
    });
  },
  ["getActiveCategories"],
  { tags: [tags.categories, tags.nav], revalidate: 300 },
);

export const getNavigationItems = cachedQuery(
  async (location: string) => {
    return prisma.navigationItem.findMany({
      where: { location, parentId: null },
      orderBy: { sortOrder: "asc" },
      include: {
        children: { orderBy: { sortOrder: "asc" } },
      },
    });
  },
  ["getNavigationItems"],
  { tags: [tags.categories, tags.nav], revalidate: 300 },
);

export const getSiteSettingsRow = cachedQuery(
  async () => {
    return prisma.siteSetting.findUnique({ where: { id: "default" } });
  },
  ["getSiteSettingsRow"],
  { tags: [tags.settings], revalidate: 300 },
);
