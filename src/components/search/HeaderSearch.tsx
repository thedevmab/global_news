"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowRight,
  FileText,
  Headphones,
  Loader2,
  Search,
  Sparkles,
  Video,
  X,
} from "lucide-react";
import { localePath, type Locale } from "@/i18n";
import { sanitizeSearchHighlight } from "@/lib/security/html";
import { cn } from "@/lib/utils";
import type { SearchHit } from "@/server/search/query";

const POPULAR_TOPICS = [
  { slug: "politics", labelEn: "Politics", labelAm: "ፖለቲካ" },
  { slug: "business", labelEn: "Business", labelAm: "ቢዝነስ" },
  { slug: "technology", labelEn: "Technology", labelAm: "ቴክኖሎጂ" },
  { slug: "sports", labelEn: "Sports", labelAm: "ስፖርት" },
  { slug: "entertainment", labelEn: "Entertainment", labelAm: "መዝናኛ" },
  { slug: "world", labelEn: "World", labelAm: "ዓለም" },
];

export function HeaderSearch({
  locale,
  placeholder,
  label,
}: {
  locale: Locale;
  placeholder: string;
  label: string;
}) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ items: SearchHit[]; total: number }>({
    items: [],
    total: 0,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock background scrolling when modal is open
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  const closeOverlay = useCallback(() => {
    setIsOpen(false);
    setQuery("");
    setResults({ items: [], total: 0 });
    setSelectedIndex(-1);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  const openOverlay = useCallback(() => {
    setIsOpen(true);
  }, []);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      // Small timeout for portal mount animation
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Global keydown: ESC to close
  useEffect(() => {
    if (!isOpen) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeOverlay();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeOverlay]);

  // Debounced live search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ items: [], total: 0 });
      setIsLoading(false);
      setSelectedIndex(-1);
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);

    const timeout = setTimeout(async () => {
      try {
        const url = `/api/search?q=${encodeURIComponent(trimmed)}&locale=${locale}&limit=6`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error("Search request failed");
        const data = await res.json();
        setResults({
          items: data.items || [],
          total: data.total || 0,
        });
        setSelectedIndex(-1);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        console.error("Live search error:", err);
      } finally {
        setIsLoading(false);
      }
    }, 280);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, locale]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    if (selectedIndex >= 0 && results.items[selectedIndex]) {
      router.push(results.items[selectedIndex].href);
      closeOverlay();
      return;
    }

    const targetUrl = localePath(locale, `/search?q=${encodeURIComponent(trimmed)}`);
    router.push(targetUrl);
    closeOverlay();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!results.items.length) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev < results.items.length - 1 ? prev + 1 : 0,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev > 0 ? prev - 1 : results.items.length - 1,
      );
    }
  }

  const allResultsUrl = query.trim()
    ? localePath(locale, `/search?q=${encodeURIComponent(query.trim())}`)
    : localePath(locale, "/search");

  return (
    <>
      {/* Search trigger icon button - STAYS IN HEADER, NEVER SHIFTS LAYOUT */}
      <button
        type="button"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-chrome-foreground/90 transition-colors hover:bg-chrome-muted hover:text-chrome-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={label}
        aria-expanded={isOpen}
        onClick={openOverlay}
      >
        <Search className="h-4 w-4" />
      </button>

      {/* Floating search overlay portal */}
      {mounted && isOpen
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex flex-col items-center justify-start overflow-y-auto p-4 sm:p-6 md:p-10"
              role="dialog"
              aria-modal="true"
              aria-label={label}
            >
              {/* Semi-transparent backdrop with blur */}
              <div
                className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in-0 duration-200"
                onClick={closeOverlay}
                aria-hidden="true"
              />

              {/* Floating search panel */}
              <div
                ref={panelRef}
                className={cn(
                  "relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card/95 text-card-foreground shadow-2xl backdrop-blur-xl",
                  "animate-in fade-in-0 zoom-in-95 duration-200",
                )}
              >
                {/* Search input form */}
                <form
                  onSubmit={handleSubmit}
                  className="flex h-14 items-center gap-3 border-b border-border/80 px-4"
                  role="search"
                >
                  <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
                  <input
                    ref={inputRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    className="h-full flex-1 bg-transparent text-base text-foreground placeholder:text-muted-foreground/70 outline-none sm:text-lg"
                    aria-label={placeholder}
                    autoComplete="off"
                    spellCheck="false"
                  />

                  {isLoading ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                  ) : query ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        inputRef.current?.focus();
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                      aria-label="Clear search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={closeOverlay}
                    className="inline-flex h-8 items-center rounded-md border border-border/60 bg-muted/50 px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label="Close search"
                  >
                    <span className="hidden sm:inline">ESC</span>
                    <X className="h-4 w-4 sm:hidden" />
                  </button>
                </form>

                {/* Suggestions & Results Panel */}
                <div className="max-h-[65vh] overflow-y-auto">
                  {/* State 1: Active query with results */}
                  {query.trim() && results.items.length > 0 ? (
                    <div>
                      <div className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {locale === "am" ? "የዜና ውጤቶች" : "News Articles"} (
                        {results.total})
                      </div>
                      <ul className="divide-y divide-border/60">
                        {results.items.map((item, idx) => {
                          const isSelected = selectedIndex === idx;
                          const category =
                            locale === "am" && item.categoryNameAm
                              ? item.categoryNameAm
                              : item.categoryNameEn;
                          const date = item.publishedAt
                            ? format(new Date(item.publishedAt), "MMM d, yyyy")
                            : null;

                          return (
                            <li key={`${item.type}-${item.id}`}>
                              <Link
                                href={item.href}
                                onClick={closeOverlay}
                                onMouseEnter={() => setSelectedIndex(idx)}
                                className={cn(
                                  "flex items-start gap-3.5 px-4 py-3 transition-colors",
                                  isSelected
                                    ? "bg-muted/80 text-foreground"
                                    : "hover:bg-muted/50 text-foreground",
                                )}
                              >
                                {/* Thumbnail / Media Icon */}
                                <div className="relative mt-0.5 flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                                  {item.imageUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={item.imageUrl}
                                      alt=""
                                      className="h-full w-full object-cover"
                                      loading="lazy"
                                    />
                                  ) : item.type === "video" ? (
                                    <Video className="h-6 w-6 text-muted-foreground" />
                                  ) : item.type === "podcast" ? (
                                    <Headphones className="h-6 w-6 text-muted-foreground" />
                                  ) : (
                                    <FileText className="h-6 w-6 text-muted-foreground" />
                                  )}
                                </div>

                                {/* Content Details */}
                                <div className="min-w-0 flex-1">
                                  <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                    <span className="font-semibold uppercase tracking-wider text-gvn-red">
                                      {item.type}
                                    </span>
                                    {category ? (
                                      <>
                                        <span>•</span>
                                        <span>{category}</span>
                                      </>
                                    ) : null}
                                    {date ? (
                                      <>
                                        <span>•</span>
                                        <span>{date}</span>
                                      </>
                                    ) : null}
                                  </div>
                                  <h4
                                    className="font-serif text-sm font-semibold leading-snug line-clamp-2"
                                    dangerouslySetInnerHTML={{
                                      __html: sanitizeSearchHighlight(
                                        item.titleHl,
                                      ),
                                    }}
                                  />
                                  {item.snippet ? (
                                    <p
                                      className="mt-1 text-xs leading-relaxed text-muted-foreground line-clamp-2"
                                      dangerouslySetInnerHTML={{
                                        __html: sanitizeSearchHighlight(
                                          item.snippet,
                                        ),
                                      }}
                                    />
                                  ) : null}
                                </div>

                                <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground opacity-60" />
                              </Link>
                            </li>
                          );
                        })}
                      </ul>

                      {/* View all results footer */}
                      <div className="border-t border-border/80 bg-muted/40 p-3 text-center">
                        <Link
                          href={allResultsUrl}
                          onClick={closeOverlay}
                          className="inline-flex items-center gap-2 text-sm font-semibold text-gvn-red hover:underline"
                        >
                          <span>
                            {locale === "am"
                              ? `ሁሉንም ${results.total} ውጤቶች ይመልከቱ`
                              : `View all ${results.total} results`}
                          </span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  ) : null}

                  {/* State 2: Active query with zero results */}
                  {query.trim() && !isLoading && results.items.length === 0 ? (
                    <div className="px-6 py-12 text-center">
                      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                        <Search className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <h4 className="font-serif text-base font-semibold text-foreground">
                        {locale === "am"
                          ? `ለ "${query.trim()}" ምንም ውጤት አልተገኘም`
                          : `No results found for "${query.trim()}"`}
                      </h4>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {locale === "am"
                          ? "የፊደል አጻጻፍዎን ያረጋግጡ ወይም በሌላ ቃል ይፈልጉ።"
                          : "Check your spelling or try searching for another topic."}
                      </p>
                    </div>
                  ) : null}

                  {/* State 3: Empty query - suggestions & popular categories */}
                  {!query.trim() ? (
                    <div className="p-5">
                      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Sparkles className="h-3.5 w-3.5 text-gvn-red" />
                        <span>
                          {locale === "am"
                            ? "ተወዳጅ ርዕሶች"
                            : "Explore Popular Categories"}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {POPULAR_TOPICS.map((topic) => {
                          const catLabel =
                            locale === "am" ? topic.labelAm : topic.labelEn;
                          return (
                            <Link
                              key={topic.slug}
                              href={localePath(locale, `/${topic.slug}`)}
                              onClick={closeOverlay}
                              className="rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-gvn-red hover:bg-muted"
                            >
                              {catLabel}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Keyboard hints footer */}
                <div className="hidden items-center justify-between border-t border-border/80 bg-muted/20 px-4 py-2 text-[11px] text-muted-foreground sm:flex">
                  <div className="flex items-center gap-3">
                    <span>
                      <kbd className="rounded border border-border bg-muted px-1.5 py-0.5">
                        ↑
                      </kbd>{" "}
                      <kbd className="rounded border border-border bg-muted px-1.5 py-0.5">
                        ↓
                      </kbd>{" "}
                      to navigate
                    </span>
                    <span>
                      <kbd className="rounded border border-border bg-muted px-1.5 py-0.5">
                        ↵
                      </kbd>{" "}
                      to select
                    </span>
                  </div>
                  <span>
                    <kbd className="rounded border border-border bg-muted px-1.5 py-0.5">
                      ESC
                    </kbd>{" "}
                    to close
                  </span>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
