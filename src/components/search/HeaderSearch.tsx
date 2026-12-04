"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import type { Locale } from "@/i18n";
import { cn } from "@/lib/utils";

const SearchModal = dynamic(() => import("./SearchModal"), { ssr: false });

export function HeaderSearch({
  locale,
  placeholder,
  label,
  buttonClassName,
}: {
  locale: Locale;
  placeholder: string;
  label: string;
  buttonClassName?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const openOverlay = useCallback(() => setIsOpen(true), []);
  const closeOverlay = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen(true);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <button
        type="button"
        className={cn(
          "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-chrome-foreground/90 transition-colors hover:bg-chrome-muted hover:text-chrome-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          buttonClassName,
        )}
        aria-label={label}
        aria-expanded={isOpen}
        onClick={openOverlay}
      >
        <Search className="h-4 w-4" />
      </button>

      {isOpen ? (
        <SearchModal
          locale={locale}
          placeholder={placeholder}
          label={label}
          onClose={closeOverlay}
        />
      ) : null}
    </>
  );
}
