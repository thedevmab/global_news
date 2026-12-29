import Image from "next/image";
import Link from "next/link";
import type { AdSlotKey } from "@prisma/client";
import { getActiveAd } from "@/server/articles/public";
import { formatAdTypeLabel } from "@/lib/ad-types";
import { isSafePublicUrl } from "@/lib/security/html";
import { cn } from "@/lib/utils";

const AD_SLOGAN =
  "Amplify your brand with Global Voice Network — Trusted reach across Ethiopia & the diaspora";
const MASTHEAD_SLOGAN = "Amplify your brand across Ethiopia & the world";

export async function AdSlot({
  slotKey,
  className,
  variant = "default",
}: {
  slotKey: AdSlotKey;
  className?: string;
  variant?: "default" | "masthead";
}) {
  let ad: Awaited<ReturnType<typeof getActiveAd>> = null;
  try {
    ad = await getActiveAd(slotKey);
  } catch {
    return null;
  }

  const isMasthead = variant === "masthead";

  if (!ad) {
    if (isMasthead) return null;
    return (
      <aside
        className={cn("w-full", className)}
        aria-label="Premium Advertisement"
      >
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 rounded-lg border border-border/80 bg-gradient-to-r from-gvn-deep-navy via-gvn-navy to-gvn-deep-navy px-5 py-4 text-white shadow-sm sm:flex-row">
          <div className="min-w-0 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span className="inline-flex shrink-0 whitespace-nowrap items-center rounded bg-gvn-red px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                Premium Adv
              </span>
              <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">
                Sponsored Placement
              </span>
            </div>
            <p className="mt-1.5 font-sans text-sm font-medium text-white/95">
              {AD_SLOGAN}
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex shrink-0 items-center justify-center rounded-sm bg-white px-4 py-2 font-sans text-xs font-bold uppercase tracking-wider text-gvn-deep-navy transition-colors hover:bg-gvn-red hover:text-white"
          >
            Advertise with us
          </Link>
        </div>
      </aside>
    );
  }

  const destination =
    ad.destinationUrl && isSafePublicUrl(ad.destinationUrl)
      ? ad.destinationUrl
      : null;

  const isSameOriginImage = Boolean(ad.imageUrl?.startsWith("/"));

  const image = ad.imageUrl ? (
    isSameOriginImage ? (
      <Image
        src={ad.imageUrl}
        alt={ad.name}
        width={isMasthead ? 440 : 1024}
        height={isMasthead ? 112 : 192}
        sizes={
          isMasthead
            ? "(max-width: 768px) 380px, 440px"
            : "(max-width: 1024px) 100vw, 1024px"
        }
        quality={75}
        loading={isMasthead ? "eager" : "lazy"}
        className={cn(
          "gvn-media object-contain",
          isMasthead
            ? "mx-auto block h-auto max-h-32 w-full max-w-full rounded-lg border border-border/70 bg-white/95 p-1 shadow-xs dark:border-white/15 sm:max-h-36 md:ml-auto md:mr-0 md:max-h-24 lg:max-h-28"
            : "mx-auto h-auto max-h-40 w-full max-w-5xl md:max-h-48",
        )}
      />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element -- external arbitrary ad hosts
      <img
        src={ad.imageUrl}
        alt={ad.name}
        width={isMasthead ? 440 : 1024}
        height={isMasthead ? 112 : 192}
        loading={isMasthead ? "eager" : "lazy"}
        decoding="async"
        className={cn(
          "gvn-media object-contain",
          isMasthead
            ? "mx-auto block h-auto max-h-32 w-full max-w-full rounded-lg border border-border/70 bg-white/95 p-1 shadow-xs dark:border-white/15 sm:max-h-36 md:ml-auto md:mr-0 md:max-h-24 lg:max-h-28"
            : "mx-auto h-auto max-h-40 w-full max-w-5xl md:max-h-48",
        )}
      />
    )
  ) : null;

  const adTypeLabel = formatAdTypeLabel(ad.adType);

  return (
    <aside
      className={cn(isMasthead ? "w-full md:w-auto" : "w-full", className)}
      aria-label={`${adTypeLabel} Advertisement`}
    >
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-2 gap-y-1",
          isMasthead
            ? "mb-1 justify-center md:justify-end"
            : "mb-2 justify-center",
        )}
      >
        <strong className="inline-flex shrink-0 whitespace-nowrap items-center rounded bg-gvn-red px-2 py-0.5 font-sans text-[10px] font-extrabold uppercase tracking-[0.14em] text-white">
          {adTypeLabel} Adv
        </strong>
        <span className="font-sans text-[11px] font-medium text-muted-foreground">
          {isMasthead ? MASTHEAD_SLOGAN : AD_SLOGAN}
        </span>
      </div>
      {ad.scriptHtml ? (
        // Isolate third-party ad markup from the parent document (no allow-same-origin).
        <iframe
          title={ad.name}
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
          srcDoc={ad.scriptHtml}
          className={cn(
            "mx-auto w-full border-0",
            isMasthead ? "h-24 md:h-[90px]" : "h-28 max-w-5xl md:h-36",
          )}
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      ) : image ? (
        destination ? (
          <a
            href={destination}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="block"
          >
            {image}
          </a>
        ) : (
          image
        )
      ) : destination ? (
        <a
          href={destination}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="block text-center text-sm font-medium text-[#c9202e] hover:underline dark:text-[#ff6b76]"
        >
          {ad.name}
        </a>
      ) : (
        <p className="text-center text-sm text-muted-foreground">{ad.name}</p>
      )}
    </aside>
  );
}
