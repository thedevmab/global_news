import { NextRequest, NextResponse } from "next/server";
import { memoryRateLimit } from "@/lib/security/memory-rate-limit";
import { parseSearchParams, type SearchContentType } from "@/server/search/params";
import { searchPublished } from "@/server/search/query";

export async function GET(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "127.0.0.1";

  const rate = memoryRateLimit({
    key: `search:${ip}`,
    limit: 60,
    windowMs: 60_000,
  });

  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many search requests. Please slow down." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  const locale = searchParams.get("locale") || "";
  const type = (searchParams.get("type") || "all") as SearchContentType;
  const limitParam = Number(searchParams.get("limit") || "6");
  const limit = Math.min(20, Math.max(1, Number.isFinite(limitParam) ? limitParam : 6));

  if (!q) {
    return NextResponse.json({ items: [], total: 0 });
  }

  try {
    const parsed = parseSearchParams(
      {
        q,
        type,
        language: locale === "am" || locale === "en" ? locale : "",
      },
      {
        pageSize: limit,
      },
    );

    const results = await searchPublished(parsed);

    return NextResponse.json(
      {
        items: results.items,
        total: results.total,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (error) {
    console.error("GET /api/search error:", error);
    return NextResponse.json({ items: [], total: 0 }, { status: 500 });
  }
}
