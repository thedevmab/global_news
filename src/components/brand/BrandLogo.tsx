import Image from "next/image";
import { cn } from "@/lib/utils";

export function BrandLogo({
  className,
  imageClassName,
  priority = false,
  width = 56,
  height = 56,
}: {
  className?: string;
  imageClassName?: string;
  priority?: boolean;
  width?: number;
  height?: number;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gvn-deep-navy shadow-sm ring-1 ring-black/10 dark:ring-white/15",
        className,
      )}
    >
      <Image
        src="/brand/gvn-logo-navy.jpg"
        alt=""
        width={width}
        height={height}
        priority={priority}
        className={cn("h-12 w-12 object-cover", imageClassName)}
      />
    </span>
  );
}
