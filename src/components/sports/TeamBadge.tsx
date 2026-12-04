"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

const SIZE_MAP = {
  xs: { box: "h-4 w-4 text-[8px]", px: 16 },
  sm: { box: "h-5 w-5 text-[9px]", px: 20 },
  md: { box: "h-7 w-7 text-[10px]", px: 28 },
  lg: { box: "h-10 w-10 text-xs", px: 40 },
  xl: { box: "h-12 w-12 text-sm", px: 48 },
} as const;

export function TeamBadge({
  src,
  name,
  size = "md",
  className,
}: {
  src: string | null | undefined;
  name: string;
  size?: keyof typeof SIZE_MAP;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const { box, px } = SIZE_MAP[size];

  if (!src || broken) {
    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full bg-gvn-navy font-bold tracking-tight text-white ring-1 ring-white/15",
          box,
          className,
        )}
        aria-hidden
      >
        {initials || "?"}
      </span>
    );
  }

  return (
    <Image
      src={src}
      alt={name ? `${name} crest` : ""}
      width={px}
      height={px}
      className={cn("shrink-0 object-contain", box, className)}
      onError={() => setBroken(true)}
      unoptimized
    />
  );
}
