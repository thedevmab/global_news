import type { AdSlotKey } from "@prisma/client";
import { getActiveAd } from "@/server/articles/public";
import { isSafePublicUrl } from "@/lib/security/html";
import { cn } from "@/lib/utils";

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
  if (!ad) return null;

  const destination =
    ad.destinationUrl && isSafePublicUrl(ad.destinationUrl)
      ? ad.destinationUrl
      : null;

  const isMasthead = variant === "masthead";

  const image = ad.imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- ad hosts are arbitrary
    <img
      src={ad.imageUrl}
      alt={ad.name}
      loading={isMasthead ? "eager" : "lazy"}
      decoding="async"
      className={cn(
        "gvn-media object-contain",
        isMasthead
          ? "mx-auto block h-auto max-h-32 w-full max-w-full rounded-lg border border-border/70 bg-white/95 p-1 shadow-xs dark:border-white/15 sm:max-h-36 md:ml-auto md:mr-0 md:max-h-24 lg:max-h-28"
          : "mx-auto h-auto max-h-40 w-full max-w-5xl md:max-h-48",
      )}
    />
  ) : null;

  return (
    <aside
      className={cn(isMasthead ? "w-full md:w-auto" : "w-full", className)}
      aria-label="Advertisement"
    >
      <p
        className={cn(
          "font-sans text-[9px] font-semibold uppercase tracking-[0.2em] text-muted-foreground/80",
          isMasthead ? "mb-1 text-center md:text-right" : "mb-1.5 text-center",
        )}
      >
        Advertisement
      </p>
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
          className="block text-center text-sm font-medium text-gvn-red hover:underline"
        >
          {ad.name}
        </a>
      ) : (
        <p className="text-center text-sm text-muted-foreground">{ad.name}</p>
      )}
    </aside>
  );
}
