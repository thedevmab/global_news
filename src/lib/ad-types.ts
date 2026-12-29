import type { AdType } from "@prisma/client";

export const AD_TYPE_OPTIONS: readonly { value: AdType; label: string }[] = [
  { value: "STANDARD", label: "Standard" },
  { value: "PREMIUM", label: "Premium" },
  { value: "PLATINUM", label: "Platinum" },
  { value: "GOLD", label: "Gold" },
  { value: "SILVER", label: "Silver" },
  { value: "BRONZE", label: "Bronze" },
];

export const AD_TYPE_LABELS: Record<AdType, string> = {
  STANDARD: "Standard",
  PREMIUM: "Premium",
  PLATINUM: "Platinum",
  GOLD: "Gold",
  SILVER: "Silver",
  BRONZE: "Bronze",
};

/** Formats an advertisement tier enum into its display label. */
export function formatAdTypeLabel(adType?: AdType | null): string {
  if (!adType) return "Standard";
  return AD_TYPE_LABELS[adType] ?? "Standard";
}
