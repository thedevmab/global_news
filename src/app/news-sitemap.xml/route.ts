import { prisma } from "@/lib/db";
import { getSiteUrl } from "@/lib/env";

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const base = getSiteUrl();
  const since = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const articles = await prisma.article.findMany({
    where: {
      status: "PUBLISHED",
      deletedAt: null,
      publishedAt: { gte: since, lte: new Date() },
    },
    orderBy: [{ updatedAt: "desc" }, { publishedAt: "desc" }],
    take: 1000,
    select: {
      slug: true,
      language: true,
      headline: true,
      publishedAt: true,
      createdAt: true,
      category: { select: { slug: true } },
    },
  });

  const urls = articles
    .map((a) => {
      const path =
        a.language === "am"
          ? `/am/${a.category.slug}/${a.slug}`
          : `/${a.category.slug}/${a.slug}`;
      return `
  <url>
    <loc>${escapeXml(`${base}${path}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>Global Voice Network</news:name>
        <news:language>${a.language}</news:language>
      </news:publication>
      <news:publication_date>${(a.publishedAt || a.createdAt).toISOString()}</news:publication_date>
      <news:title><![CDATA[${a.headline}]]></news:title>
    </news:news>
  </url>`;
    })
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
