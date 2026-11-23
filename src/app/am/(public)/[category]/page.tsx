import type { Metadata } from "next";
import { CategoryPage } from "@/components/public/CategoryPage";
import { getCategoryForRequest } from "@/server/articles/public";

type Props = {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ page?: string; tab?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category: slug } = await params;
  const data = await getCategoryForRequest(slug, "am", 1);
  if (!data?.category) return { title: "ምድብ" };
  const category = data.category;
  return {
    title: category.nameAm || category.nameEn,
    description: category.description || undefined,
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { category } = await params;
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  return (
    <CategoryPage
      locale="am"
      categorySlug={category}
      page={page}
      tab={sp.tab}
    />
  );
}
