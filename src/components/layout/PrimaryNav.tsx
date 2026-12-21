"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Youtube } from "lucide-react";
import { cn } from "@/lib/utils";

export type NavLinkItem = {
  href: string;
  label: string;
  icon?: "youtube";
};

function isCurrent(pathname: string, href: string, exact = false) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function PrimaryNav({
  home,
  links,
  moreLabel,
  moreItems,
}: {
  home: NavLinkItem;
  links: NavLinkItem[];
  moreLabel: string;
  moreItems: NavLinkItem[];
}) {
  const pathname = usePathname() || "/";

  return (
    <nav
      className="hidden min-w-0 flex-1 items-center lg:flex"
      aria-label="Primary"
    >
      <div className="flex min-w-0 items-center gap-0.5 overflow-x-auto lg:-ml-3">
        <NavAnchor item={home} active={isCurrent(pathname, home.href, true)} />
        {links.map((item) => (
          <NavAnchor
            key={item.href}
            item={item}
            active={isCurrent(pathname, item.href)}
          />
        ))}
      </div>
      {moreItems.length > 0 ? (
        <MoreMenu label={moreLabel} items={moreItems} />
      ) : null}
    </nav>
  );
}

export function MobileCategoryBar({
  home,
  links,
}: {
  home: NavLinkItem;
  links: NavLinkItem[];
}) {
  const pathname = usePathname() || "/";
  const allItems = [home, ...links];

  return (
    <nav
      aria-label="Mobile sections"
      className="border-t border-white/10 bg-gvn-deep-navy/95 lg:hidden"
    >
      <div className="no-scrollbar mx-auto flex max-w-7xl items-center justify-start gap-1 overflow-x-auto px-4 sm:justify-center">
        {allItems.map((item, idx) => {
          const active = isCurrent(pathname, item.href, idx === 0);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative shrink-0 whitespace-nowrap py-2.5 font-sans text-xs tracking-[0.01em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60",
                idx === 0 ? "pl-0 pr-3" : "px-2.5",
                active
                  ? "font-semibold text-white after:absolute after:bottom-0 after:h-[2px] after:rounded-full after:bg-gvn-red"
                  : "font-medium text-white/70 hover:text-white",
                active && (idx === 0 ? "after:left-0 after:right-3" : "after:inset-x-2.5"),
              )}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function NavAnchor({ item, active }: { item: NavLinkItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      className={cn(
        "relative whitespace-nowrap px-2 py-3.5 font-sans text-[13px] tracking-[0.01em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 xl:px-3",
        active
          ? "font-semibold text-white after:absolute after:inset-x-2 after:bottom-0 after:h-[2.5px] after:rounded-full after:bg-gvn-red xl:after:inset-x-3"
          : "font-medium text-white/75 hover:bg-white/[0.05] hover:text-white",
      )}
      aria-current={active ? "page" : undefined}
    >
      {item.label}
    </Link>
  );
}

function MoreMenu({
  label,
  items,
}: {
  label: string;
  items: NavLinkItem[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointer(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        className="inline-flex items-center gap-1 whitespace-nowrap px-3 py-3.5 font-sans text-[13px] font-medium tracking-[0.01em] text-white/75 transition-colors hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        {label}
        <ChevronDown
          className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute left-0 top-full z-50 mt-1.5 min-w-48 rounded-lg border border-border/80 bg-card/95 p-1.5 text-card-foreground shadow-xl backdrop-blur-md"
        >
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              role="menuitem"
              aria-label={item.icon ? item.label : undefined}
              className={cn(
                "rounded-md px-3 py-2 font-sans text-[13px] font-medium text-foreground/85 transition-colors hover:bg-muted hover:text-foreground",
                item.icon === "youtube"
                  ? "flex items-center gap-2"
                  : "block",
              )}
              onClick={() => setOpen(false)}
            >
              {item.icon === "youtube" ? (
                <>
                  <Youtube className="h-4 w-4 shrink-0 text-gvn-red" aria-hidden />
                  <span>{item.label}</span>
                </>
              ) : (
                item.label
              )}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
