import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { articlePath, localePath, type Locale } from "@/i18n";
import {
  escapeIlike,
  type ParsedSearchParams,
  type SearchContentType,
  type SearchSort,
} from "./params";

export type SearchHit = {
  id: string;
  type: Exclude<SearchContentType, "all">;
  language: string;
  title: string;
  titleHl: string;
  snippet: string;
  slug: string;
  href: string;
  categorySlug: string | null;
  categoryNameEn: string | null;
  categoryNameAm: string | null;
  authorName: string | null;
  publishedAt: Date | null;
  imageUrl: string | null;
  rank: number;
};

type RawHit = {
  id: string;
  content_type: "article" | "video" | "podcast";
  language: string;
  title: string;
  title_hl: string;
  snippet: string;
  slug: string;
  category_slug: string | null;
  category_name_en: string | null;
  category_name_am: string | null;
  author_name: string | null;
  published_at: Date | null;
  image_url: string | null;
  body_plain?: string | null;
  summary_raw?: string | null;
  rank: number;
};

function orderClause(sort: SearchSort): Prisma.Sql {
  if (sort === "newest") {
    return Prisma.raw(`published_at DESC NULLS LAST, rank DESC`);
  }
  if (sort === "oldest") {
    return Prisma.raw(`published_at ASC NULLS LAST, rank DESC`);
  }
  return Prisma.raw(`rank DESC, published_at DESC NULLS LAST`);
}

function toHref(row: RawHit): string {
  const locale: Locale = row.language === "am" ? "am" : "en";
  if (row.content_type === "article" && row.category_slug) {
    return articlePath({
      language: row.language,
      slug: row.slug,
      category: { slug: row.category_slug },
    });
  }
  if (row.content_type === "video") {
    return localePath(locale, `/videos/${row.slug}`);
  }
  return localePath(locale, `/podcasts/${row.slug}`);
}

/**
 * Ensures search query keywords are highlighted with <mark> tags even when
 * matched via ILIKE rather than Postgres ts_headline.
 */
function ensureHighlight(text: string, query: string): string {
  if (!text || !query.trim()) return text || "";
  if (text.includes("<mark>")) return text;
  const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  return text.replace(regex, "<mark>$1</mark>");
}

/**
 * Extracts a contextual snippet around matching keywords in body or summary.
 */
function formatSnippet(
  rawSnippet: string,
  summary: string | null | undefined,
  bodyPlain: string | null | undefined,
  query: string,
): string {
  if (rawSnippet && rawSnippet.includes("<mark>")) {
    return rawSnippet;
  }
  const qLower = query.trim().toLowerCase();
  if (summary && summary.toLowerCase().includes(qLower)) {
    return ensureHighlight(summary, query);
  }
  if (bodyPlain && bodyPlain.toLowerCase().includes(qLower)) {
    const idx = bodyPlain.toLowerCase().indexOf(qLower);
    const start = Math.max(0, idx - 60);
    const end = Math.min(bodyPlain.length, idx + query.length + 90);
    const prefix = start > 0 ? "..." : "";
    const suffix = end < bodyPlain.length ? "..." : "";
    const excerpt = bodyPlain.slice(start, end).trim();
    return prefix + ensureHighlight(excerpt, query) + suffix;
  }
  return ensureHighlight(rawSnippet || summary || (bodyPlain ? bodyPlain.slice(0, 160) : ""), query);
}

export async function searchPublished(
  params: ParsedSearchParams,
): Promise<{
  items: SearchHit[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const {
    q,
    category,
    type,
    from,
    to,
    author,
    sort,
    language,
    page,
    pageSize,
  } = params;
  const offset = (page - 1) * pageSize;

  const normalizedQ = q.trim().replace(/\s+/g, " ");

  if (!normalizedQ) {
    return { items: [], total: 0, page, pageSize, totalPages: 1 };
  }

  const like = `%${escapeIlike(normalizedQ)}%`;
  const prefixLike = `${escapeIlike(normalizedQ)}%`;
  const categorySlug = category || null;
  const authorUsername = author || null;
  const lang = language || null;
  const fromDate = from ? new Date(`${from}T00:00:00.000Z`) : null;
  const toDate = to ? new Date(`${to}T23:59:59.999Z`) : null;
  const includeArticles = type === "all" || type === "article";
  const includeVideos = type === "all" || type === "video";
  const includePodcasts = type === "all" || type === "podcast";
  // Author filter only applies to articles; skip media when author is set.
  const runVideos = includeVideos && !authorUsername;
  const runPodcasts = includePodcasts && !authorUsername;

  const articlePart = includeArticles
    ? Prisma.sql`
      SELECT
        a.id::text AS id,
        'article'::text AS content_type,
        a.language::text AS language,
        a.headline AS title,
        ts_headline(
          'simple',
          a.headline,
          websearch_to_tsquery('simple', ${normalizedQ}),
          'StartSel=<mark>, StopSel=</mark>, MaxWords=20, MinWords=5'
        ) AS title_hl,
        ts_headline(
          'simple',
          CASE 
            WHEN a.summary ILIKE ${like} ESCAPE '\\' THEN a.summary
            WHEN a."bodyPlain" ILIKE ${like} ESCAPE '\\' THEN a."bodyPlain"
            ELSE COALESCE(NULLIF(a.summary, ''), LEFT(a."bodyPlain", 400))
          END,
          websearch_to_tsquery('simple', ${normalizedQ}),
          'StartSel=<mark>, StopSel=</mark>, MaxWords=35, MinWords=12'
        ) AS snippet,
        a.slug AS slug,
        c.slug AS category_slug,
        c."nameEn" AS category_name_en,
        c."nameAm" AS category_name_am,
        COALESCE(ap."displayName", u.name) AS author_name,
        a."publishedAt" AS published_at,
        CASE 
          WHEN m."storageKey" IS NOT NULL THEN '/media/' || m."storageKey"
          ELSE NULL 
        END AS image_url,
        a."bodyPlain" AS body_plain,
        a.summary AS summary_raw,
        (
          -- Priority 1: Exact headline/title match (case-insensitive)
          CASE WHEN LOWER(a.headline) = LOWER(${normalizedQ}) THEN 100.0 ELSE 0.0 END
          +
          -- Priority 2: Headline starts with or contains query
          CASE 
            WHEN a.headline ILIKE ${normalizedQ} THEN 50.0
            WHEN a.headline ILIKE ${prefixLike} THEN 40.0
            WHEN a.headline ILIKE ${like} ESCAPE '\\' THEN 30.0
            ELSE 0.0
          END
          +
          -- Priority 3: Subheadline, summary, or SEO match
          CASE 
            WHEN a.subheadline ILIKE ${like} ESCAPE '\\' THEN 20.0
            WHEN a.summary ILIKE ${like} ESCAPE '\\' THEN 15.0
            WHEN a."seoTitle" ILIKE ${like} ESCAPE '\\' OR a."seoDescription" ILIKE ${like} ESCAPE '\\' THEN 10.0
            ELSE 0.0
          END
          +
          -- Priority 4: Body content match (bodyPlain)
          CASE 
            WHEN a."bodyPlain" ILIKE ${like} ESCAPE '\\' THEN 8.0
            ELSE 0.0
          END
          +
          -- Priority 5: Tag, Category, or Author match
          CASE 
            WHEN c."nameEn" ILIKE ${like} ESCAPE '\\' OR c."nameAm" ILIKE ${like} ESCAPE '\\' THEN 5.0
            WHEN EXISTS (
              SELECT 1 FROM "ArticleTag" at2 
              INNER JOIN "Tag" t2 ON t2.id = at2."tagId" 
              WHERE at2."articleId" = a.id AND t2.name ILIKE ${like} ESCAPE '\\'
            ) THEN 5.0
            WHEN COALESCE(ap."displayName", u.name) ILIKE ${like} ESCAPE '\\' THEN 3.0
            ELSE 0.0
          END
          +
          -- Full-text search ts_rank bonus
          COALESCE(
            GREATEST(
              ts_rank(a."searchVector", websearch_to_tsquery('simple', ${normalizedQ})),
              ts_rank(a."searchVector", websearch_to_tsquery('english', ${normalizedQ}))
            ) * 10.0,
            0.0
          )
        ) AS rank
      FROM "Article" a
      INNER JOIN "Category" c ON c.id = a."categoryId"
      INNER JOIN "User" u ON u.id = a."authorId"
      LEFT JOIN "AuthorProfile" ap ON ap.id = a."authorProfileId"
      LEFT JOIN "Media" m ON m.id = a."featuredMediaId"
      WHERE
        a.status = 'PUBLISHED'
        AND a."deletedAt" IS NULL
        AND (a."publishedAt" IS NULL OR a."publishedAt" <= NOW())
        AND (
          a."searchVector" @@ websearch_to_tsquery('simple', ${normalizedQ})
          OR a."searchVector" @@ websearch_to_tsquery('english', ${normalizedQ})
          OR a.headline ILIKE ${like} ESCAPE '\\'
          OR a.subheadline ILIKE ${like} ESCAPE '\\'
          OR a.summary ILIKE ${like} ESCAPE '\\'
          OR a."bodyPlain" ILIKE ${like} ESCAPE '\\'
          OR a."seoTitle" ILIKE ${like} ESCAPE '\\'
          OR a."seoDescription" ILIKE ${like} ESCAPE '\\'
          OR c."nameEn" ILIKE ${like} ESCAPE '\\'
          OR c."nameAm" ILIKE ${like} ESCAPE '\\'
          OR EXISTS (
            SELECT 1
            FROM "ArticleTag" at
            INNER JOIN "Tag" t ON t.id = at."tagId"
            WHERE at."articleId" = a.id AND t.name ILIKE ${like} ESCAPE '\\'
          )
          OR COALESCE(ap."displayName", u.name) ILIKE ${like} ESCAPE '\\'
        )
        AND (${lang}::text IS NULL OR a.language::text = ${lang})
        AND (${categorySlug}::text IS NULL OR c.slug = ${categorySlug})
        AND (${authorUsername}::text IS NULL OR ap.username = ${authorUsername})
        AND (${fromDate}::timestamptz IS NULL OR a."publishedAt" >= ${fromDate})
        AND (${toDate}::timestamptz IS NULL OR a."publishedAt" <= ${toDate})
    `
    : null;

  const videoPart = runVideos
    ? Prisma.sql`
      SELECT
        v.id::text AS id,
        'video'::text AS content_type,
        v.language::text AS language,
        v.title AS title,
        ts_headline(
          'simple',
          v.title,
          websearch_to_tsquery('simple', ${normalizedQ}),
          'StartSel=<mark>, StopSel=</mark>, MaxWords=20, MinWords=5'
        ) AS title_hl,
        ts_headline(
          'simple',
          COALESCE(v.description, ''),
          websearch_to_tsquery('simple', ${normalizedQ}),
          'StartSel=<mark>, StopSel=</mark>, MaxWords=35, MinWords=12'
        ) AS snippet,
        v.slug AS slug,
        c.slug AS category_slug,
        c."nameEn" AS category_name_en,
        c."nameAm" AS category_name_am,
        NULL::text AS author_name,
        v."publishedAt" AS published_at,
        CASE 
          WHEN v.provider = 'youtube' AND v."providerId" IS NOT NULL
          THEN 'https://i.ytimg.com/vi/' || v."providerId" || '/hqdefault.jpg'
          ELSE NULL
        END AS image_url,
        NULL::text AS body_plain,
        v.description AS summary_raw,
        (
          CASE WHEN LOWER(v.title) = LOWER(${normalizedQ}) THEN 100.0 ELSE 0.0 END
          +
          CASE 
            WHEN v.title ILIKE ${normalizedQ} THEN 50.0
            WHEN v.title ILIKE ${prefixLike} THEN 40.0
            WHEN v.title ILIKE ${like} ESCAPE '\\' THEN 30.0
            ELSE 0.0
          END
          +
          CASE WHEN v.description ILIKE ${like} ESCAPE '\\' THEN 15.0 ELSE 0.0 END
          +
          CASE WHEN c."nameEn" ILIKE ${like} ESCAPE '\\' OR c."nameAm" ILIKE ${like} ESCAPE '\\' THEN 5.0 ELSE 0.0 END
          +
          COALESCE(
            GREATEST(
              ts_rank(v."searchVector", websearch_to_tsquery('simple', ${normalizedQ})),
              ts_rank(v."searchVector", websearch_to_tsquery('english', ${normalizedQ}))
            ) * 10.0,
            0.0
          )
        ) AS rank
      FROM "Video" v
      LEFT JOIN "Category" c ON c.id = v."categoryId"
      WHERE
        v.status = 'PUBLISHED'
        AND v."deletedAt" IS NULL
        AND (v."publishedAt" IS NULL OR v."publishedAt" <= NOW())
        AND (
          v."searchVector" @@ websearch_to_tsquery('simple', ${normalizedQ})
          OR v."searchVector" @@ websearch_to_tsquery('english', ${normalizedQ})
          OR v.title ILIKE ${like} ESCAPE '\\'
          OR COALESCE(v.description, '') ILIKE ${like} ESCAPE '\\'
          OR c."nameEn" ILIKE ${like} ESCAPE '\\'
          OR c."nameAm" ILIKE ${like} ESCAPE '\\'
        )
        AND (${lang}::text IS NULL OR v.language::text = ${lang})
        AND (${categorySlug}::text IS NULL OR c.slug = ${categorySlug})
        AND (${fromDate}::timestamptz IS NULL OR v."publishedAt" >= ${fromDate})
        AND (${toDate}::timestamptz IS NULL OR v."publishedAt" <= ${toDate})
    `
    : null;

  const podcastPart = runPodcasts
    ? Prisma.sql`
      SELECT
        p.id::text AS id,
        'podcast'::text AS content_type,
        p.language::text AS language,
        p.title AS title,
        ts_headline(
          'simple',
          p.title,
          websearch_to_tsquery('simple', ${normalizedQ}),
          'StartSel=<mark>, StopSel=</mark>, MaxWords=20, MinWords=5'
        ) AS title_hl,
        ts_headline(
          'simple',
          COALESCE(p."showNotes", ''),
          websearch_to_tsquery('simple', ${normalizedQ}),
          'StartSel=<mark>, StopSel=</mark>, MaxWords=35, MinWords=12'
        ) AS snippet,
        p.slug AS slug,
        c.slug AS category_slug,
        c."nameEn" AS category_name_en,
        c."nameAm" AS category_name_am,
        NULL::text AS author_name,
        p."publishedAt" AS published_at,
        NULL::text AS image_url,
        NULL::text AS body_plain,
        p."showNotes" AS summary_raw,
        (
          CASE WHEN LOWER(p.title) = LOWER(${normalizedQ}) THEN 100.0 ELSE 0.0 END
          +
          CASE 
            WHEN p.title ILIKE ${normalizedQ} THEN 50.0
            WHEN p.title ILIKE ${prefixLike} THEN 40.0
            WHEN p.title ILIKE ${like} ESCAPE '\\' THEN 30.0
            ELSE 0.0
          END
          +
          CASE WHEN p."showNotes" ILIKE ${like} ESCAPE '\\' THEN 15.0 ELSE 0.0 END
          +
          CASE WHEN c."nameEn" ILIKE ${like} ESCAPE '\\' OR c."nameAm" ILIKE ${like} ESCAPE '\\' THEN 5.0 ELSE 0.0 END
          +
          COALESCE(
            GREATEST(
              ts_rank(p."searchVector", websearch_to_tsquery('simple', ${normalizedQ})),
              ts_rank(p."searchVector", websearch_to_tsquery('english', ${normalizedQ}))
            ) * 10.0,
            0.0
          )
        ) AS rank
      FROM "Podcast" p
      LEFT JOIN "Category" c ON c.id = p."categoryId"
      WHERE
        p.status = 'PUBLISHED'
        AND p."deletedAt" IS NULL
        AND (p."publishedAt" IS NULL OR p."publishedAt" <= NOW())
        AND (
          p."searchVector" @@ websearch_to_tsquery('simple', ${normalizedQ})
          OR p."searchVector" @@ websearch_to_tsquery('english', ${normalizedQ})
          OR p.title ILIKE ${like} ESCAPE '\\'
          OR COALESCE(p."showNotes", '') ILIKE ${like} ESCAPE '\\'
          OR c."nameEn" ILIKE ${like} ESCAPE '\\'
          OR c."nameAm" ILIKE ${like} ESCAPE '\\'
        )
        AND (${lang}::text IS NULL OR p.language::text = ${lang})
        AND (${categorySlug}::text IS NULL OR c.slug = ${categorySlug})
        AND (${fromDate}::timestamptz IS NULL OR p."publishedAt" >= ${fromDate})
        AND (${toDate}::timestamptz IS NULL OR p."publishedAt" <= ${toDate})
    `
    : null;

  const parts = [articlePart, videoPart, podcastPart].filter(
    (p): p is Prisma.Sql => p !== null,
  );

  if (parts.length === 0) {
    return { items: [], total: 0, page, pageSize, totalPages: 1 };
  }

  let unionSql = parts[0]!;
  for (let i = 1; i < parts.length; i++) {
    unionSql = Prisma.sql`${unionSql} UNION ALL ${parts[i]!}`;
  }

  try {
    const items = await prisma.$queryRaw<RawHit[]>`
      SELECT * FROM (${unionSql}) AS hits
      ORDER BY ${orderClause(sort)}
      LIMIT ${pageSize} OFFSET ${offset}
    `;

    const countRows = await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint AS count FROM (${unionSql}) AS hits
    `;

    const total = Number(countRows[0]?.count ?? 0);

    return {
      items: items.map((row) => ({
        id: row.id,
        type: row.content_type,
        language: row.language,
        title: row.title,
        titleHl: ensureHighlight(row.title_hl || row.title, normalizedQ),
        snippet: formatSnippet(row.snippet, row.summary_raw, row.body_plain, normalizedQ),
        slug: row.slug,
        href: toHref(row),
        categorySlug: row.category_slug,
        categoryNameEn: row.category_name_en,
        categoryNameAm: row.category_name_am,
        authorName: row.author_name,
        publishedAt: row.published_at,
        imageUrl: row.image_url,
        rank: Number(row.rank ?? 0),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  } catch (error) {
    console.error("searchPublished query error:", error);
    return { items: [], total: 0, page, pageSize, totalPages: 1 };
  }
}
