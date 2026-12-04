import Image from "next/image";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowRight, Headphones, Play } from "lucide-react";
import { getDictionary, localePath, type Locale } from "@/i18n";
import { getChannelVideos } from "@/lib/youtube";
import { editorial } from "@/lib/editorial-images";
import { youtubeThumbnail } from "@/lib/youtube";
import {
  listPublishedPodcasts,
  listPublishedVideos,
} from "@/server/articles/public";

type VideoCardItem = {
  id: string;
  href: string;
  title: string;
  description: string | null;
  categoryLabel: string;
  thumbnailUrl: string;
  publishedAt: string | Date | null;
};

export async function HomeMediaSection({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const [dbVideos, channelVideos, podcasts] = await Promise.all([
    listPublishedVideos({ page: 1, pageSize: 4 }),
    getChannelVideos().catch(() => []),
    listPublishedPodcasts({ page: 1, pageSize: 3 }),
  ]);

  // Prefer live YouTube RSS feed when available, seamlessly combine/fallback with DB Video records
  const mergedVideos: VideoCardItem[] = [];
  const seenTitles = new Set<string>();

  for (const cv of channelVideos) {
    if (mergedVideos.length >= 4) break;
    seenTitles.add(cv.title.toLowerCase());
    mergedVideos.push({
      id: `yt-${cv.id}`,
      href: localePath(locale, `/videos/${cv.id}`),
      title: cv.title,
      description: cv.description || null,
      categoryLabel: dict.nav.videos,
      thumbnailUrl: cv.thumbnailUrl,
      publishedAt: cv.publishedAt,
    });
  }

  for (const dv of dbVideos.items) {
    if (mergedVideos.length >= 4) break;
    if (seenTitles.has(dv.title.toLowerCase())) continue;
    const thumb =
      dv.provider === "youtube" && dv.providerId
        ? youtubeThumbnail(dv.providerId)
        : editorial.city;
    const catName =
      dv.category
        ? locale === "am" && dv.category.nameAm
          ? dv.category.nameAm
          : dv.category.nameEn
        : dict.nav.videos;
    mergedVideos.push({
      id: `db-${dv.id}`,
      href: localePath(locale, `/videos/${dv.slug}`),
      title: dv.title,
      description: dv.description || null,
      categoryLabel: catName,
      thumbnailUrl: thumb,
      publishedAt: dv.publishedAt,
    });
  }

  if (mergedVideos.length === 0 && podcasts.items.length === 0) {
    return null;
  }

  const featuredVideo = mergedVideos[0] ?? null;
  const playlistVideos = mergedVideos.slice(1, 4);

  return (
    <section
      aria-labelledby="videos-heading"
      className="bg-gvn-deep-navy py-12 text-white lg:py-14"
    >
      <div className="mx-auto max-w-7xl px-4">
        {featuredVideo ? (
          <>
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-white/15 pb-4">
              <div>
                <h2
                  id="videos-heading"
                  className="font-sans text-2xl font-bold tracking-[-0.02em] text-white md:text-3xl"
                >
                  {dict.home.featuredVideos}
                </h2>
                <p className="mt-1 flex items-center gap-2 text-xs text-white/65 sm:text-sm">
                  <span
                    aria-hidden
                    className="h-2 w-2 rounded-full bg-gvn-red"
                  />
                  <span>
                    {locale === "am"
                      ? "አዳዲስ የቪዲዮ ዘገባዎች ከዜና ክፍላችን"
                      : "Dispatches, briefings, and visual journalism from the GVN desk"}
                  </span>
                </p>
              </div>
              <Link
                href={localePath(locale, "/videos")}
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/85 transition-colors hover:text-gvn-red"
              >
                <span>{dict.home.viewAll}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>

            <div className="grid gap-8 lg:grid-cols-12">
              {/* Featured Large Video */}
              <div className="lg:col-span-7">
                <Link href={featuredVideo.href} className="group block">
                  <div className="relative aspect-video w-full overflow-hidden rounded-sm bg-black/40">
                    <Image
                      src={featuredVideo.thumbnailUrl}
                      alt=""
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                      sizes="(max-width: 1024px) 100vw, 58vw"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                    <span className="absolute left-1/2 top-1/2 inline-flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gvn-red text-white shadow-xl transition-transform duration-300 group-hover:scale-110">
                      <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden />
                    </span>
                  </div>
                  <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.16em] text-gvn-red">
                    {featuredVideo.categoryLabel}
                  </p>
                  <h3 className="mt-1.5 font-serif text-xl font-bold leading-snug text-white transition-colors group-hover:text-gvn-red sm:text-2xl">
                    {featuredVideo.title}
                  </h3>
                  {featuredVideo.description ? (
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-white/75">
                      {featuredVideo.description}
                    </p>
                  ) : null}
                  {featuredVideo.publishedAt ? (
                    <time
                      dateTime={new Date(featuredVideo.publishedAt).toISOString()}
                      className="mt-2 block text-xs text-white/55"
                    >
                      {format(new Date(featuredVideo.publishedAt), "d MMM yyyy")}
                    </time>
                  ) : null}
                </Link>
              </div>

              {/* Video Playlist Sidebar */}
              {playlistVideos.length > 0 ? (
                <div className="flex flex-col gap-3 sm:gap-0 sm:divide-y sm:divide-white/10 lg:col-span-5">
                  {playlistVideos.map((vid) => (
                    <Link
                      key={vid.id}
                      href={vid.href}
                      className="group flex flex-col gap-3 rounded-xl border border-white/10 bg-white/5 p-3 transition-colors hover:border-gvn-red/60 hover:bg-white/[0.08] sm:flex-row sm:items-start sm:gap-4 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:py-4 sm:first:pt-0 sm:last:pb-0 sm:hover:bg-transparent"
                    >
                      <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-black/40 sm:w-44 sm:rounded-sm">
                        <Image
                          src={vid.thumbnailUrl}
                          alt=""
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                          sizes="(max-width: 640px) 100vw, 176px"
                        />
                        <span className="absolute bottom-2 left-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-gvn-red/95 text-white">
                          <Play className="ml-0.5 h-3 w-3 fill-current" aria-hidden />
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gvn-red">
                          {vid.categoryLabel}
                        </p>
                        <h4 className="mt-1 font-serif text-[15px] font-semibold leading-snug text-white transition-colors group-hover:text-gvn-red sm:text-base">
                          <span className="line-clamp-2">{vid.title}</span>
                        </h4>
                        {vid.publishedAt ? (
                          <time
                            dateTime={new Date(vid.publishedAt).toISOString()}
                            className="mt-1.5 block text-xs text-white/55"
                          >
                            {format(new Date(vid.publishedAt), "d MMM yyyy")}
                          </time>
                        ) : null}
                      </div>
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          </>
        ) : null}

        {/* Audio & Podcasts Row inside Theater */}
        {podcasts.items.length > 0 ? (
          <div className={featuredVideo ? "mt-10 border-t border-white/15 pt-8" : ""}>
            <div className="mb-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Headphones className="h-5 w-5 text-gvn-red" aria-hidden />
                <h3 className="font-sans text-xl font-bold tracking-[-0.015em] text-white">
                  {dict.home.featuredPodcasts}
                </h3>
              </div>
              <Link
                href={localePath(locale, "/podcasts")}
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/80 hover:text-gvn-red"
              >
                <span>{dict.home.viewAll}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {podcasts.items.map((podcast) => (
                <Link
                  key={podcast.id}
                  href={localePath(locale, `/podcasts/${podcast.slug}`)}
                  className="group flex items-start gap-3.5 rounded-sm border border-white/10 bg-white/5 p-4 transition-colors hover:border-gvn-red/60 hover:bg-white/[0.08]"
                >
                  <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gvn-red text-white">
                    <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/60">
                      {podcast.episodeNumber != null
                        ? locale === "am"
                          ? `ክፍል ${podcast.episodeNumber}`
                          : `Episode ${podcast.episodeNumber}`
                        : dict.nav.podcasts}
                    </p>
                    <h4 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-white group-hover:text-gvn-red">
                      {podcast.title}
                    </h4>
                    {podcast.publishedAt ? (
                      <time
                        dateTime={podcast.publishedAt.toISOString()}
                        className="mt-1.5 block text-xs text-white/50"
                      >
                        {format(podcast.publishedAt, "d MMM yyyy")}
                      </time>
                    ) : null}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
