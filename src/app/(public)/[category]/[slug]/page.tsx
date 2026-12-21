import type { Metadata } from "next";
import { ArticlePageView } from "@/components/public/ArticlePage";
import { pickVariantKey } from "@/lib/media-url";
import { absoluteUrl, safeDecodeURIComponent } from "@/lib/utils";
import { getArticleForRequest, listLatestArticles } from "@/server/articles/public";

export const revalidate = 300;

export async function generateStaticParams() {
  try {
    const { items } = await listLatestArticles({ page: 1, pageSize: 12 });
    return items.map((a) => ({
      category: a.category.slug,
      slug: a.slug,
    }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}): Promise<Metadata> {
  const raw = await params;
  const category = safeDecodeURIComponent(raw.category);
  const slug = safeDecodeURIComponent(raw.slug);
  const article = await getArticleForRequest(category, slug, "en");
  if (!article) return { title: "Not found" };
  const url = absoluteUrl(`/${category}/${slug}`);
  const title = article.seoTitle || article.headline;
  const description = article.seoDescription || article.summary;
  const imagePath = pickVariantKey(article.featuredMedia, 1600);
  const ogImage = imagePath ? absoluteUrl(imagePath) : absoluteUrl("/brand/gvn-logo-navy.jpg");

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      type: "article",
      url,
      publishedTime: article.publishedAt?.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      images: [
        {
          url: ogImage,
          alt: article.featuredMedia?.altText || article.headline,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const raw = await params;
  const category = safeDecodeURIComponent(raw.category);
  const slug = safeDecodeURIComponent(raw.slug);
  return <ArticlePageView locale="en" categorySlug={category} slug={slug} />;
}
