"use client";

import { useEffect, useState } from "react";
import {
  ETH_MONTHS_AM,
  ETH_MONTHS_EN,
  WEEKDAYS_AM,
  WEEKDAYS_EN,
  ethWeekday,
  gregorianToEth,
  type EthDate,
  type GregDate,
} from "@/lib/ethiopian-calendar";
import type { Locale } from "@/i18n";

const ADDIS_TZ = "Africa/Addis_Ababa";

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: ADDIS_TZ,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  weekday: "long",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

const gregEnFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: ADDIS_TZ,
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});

const gregAmFmt = new Intl.DateTimeFormat("am-ET", {
  timeZone: ADDIS_TZ,
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});

type DateLabels = { gregLabel: string; ethLabel: string; dayKey: string };

function addisGreg(now: Date): GregDate {
  const parts = Object.fromEntries(
    partsFmt.formatToParts(now).map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
  };
}

function buildDateLabels(now: Date, locale: Locale): DateLabels {
  const greg = addisGreg(now);
  const eth: EthDate = gregorianToEth(greg);
  const dayKey = `${greg.year}-${greg.month}-${greg.day}`;

  const gregLabel =
    locale === "am" ? gregAmFmt.format(now) : gregEnFmt.format(now);

  const wd = ethWeekday(eth);
  const ethWeekdayName =
    locale === "am" ? WEEKDAYS_AM[wd] : WEEKDAYS_EN[wd];
  const ethMonthName =
    locale === "am"
      ? ETH_MONTHS_AM[eth.month - 1]
      : ETH_MONTHS_EN[eth.month - 1];

  const ethLabel =
    locale === "am"
      ? `${ethWeekdayName}፣ ${ethMonthName} ${eth.day}፣ ${eth.year} ዓ.ም.`
      : `${ethWeekdayName}, ${ethMonthName} ${eth.day}, ${eth.year} E.C.`;

  return { gregLabel, ethLabel, dayKey };
}

function formatTime(now: Date): string {
  const parts = Object.fromEntries(
    partsFmt.formatToParts(now).map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  return `${parts.hour}:${parts.minute}:${parts.second} ${parts.dayPeriod} EAT`;
}

function ClockTime() {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    let id: number | null = null;
    const tick = () => {
      if (document.hidden || !mq.matches) return;
      setTime(formatTime(new Date()));
    };
    const syncTimer = () => {
      if (id !== null) {
        window.clearInterval(id);
        id = null;
      }
      if (mq.matches) {
        tick();
        const startTimer = window.setTimeout(() => {
          id = window.setInterval(tick, 1000);
        }, 1200);
        return () => window.clearTimeout(startTimer);
      }
    };
    syncTimer();
    const onVis = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", onVis);
    mq.addEventListener("change", syncTimer);
    return () => {
      if (id !== null) window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      mq.removeEventListener("change", syncTimer);
    };
  }, []);

  return (
    <span className="font-semibold tabular-nums tracking-wide text-chrome-foreground">
      {time ?? "—"}
    </span>
  );
}

export function SiteDateTimeBar({ locale }: { locale: Locale }) {
  const [labels, setLabels] = useState<DateLabels | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    let id: number | null = null;
    const refresh = () => {
      if (document.hidden || !mq.matches) return;
      const next = buildDateLabels(new Date(), locale);
      setLabels((prev) =>
        prev && prev.dayKey === next.dayKey ? prev : next,
      );
    };
    const syncTimer = () => {
      if (id !== null) {
        window.clearInterval(id);
        id = null;
      }
      if (mq.matches) {
        refresh();
        id = window.setInterval(refresh, 60_000);
      }
    };
    syncTimer();
    const onVis = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", onVis);
    mq.addEventListener("change", syncTimer);
    return () => {
      if (id !== null) window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      mq.removeEventListener("change", syncTimer);
    };
  }, [locale]);

  return (
    <div className="hidden border-b border-border/70 bg-surface/95 text-muted-foreground md:block">
      <div className="mx-auto flex min-h-9 max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-1.5 text-center text-[11px] font-medium tracking-[0.01em] sm:text-xs">
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.65)]"
            />
            <ClockTime />
          </span>
          <span aria-hidden className="text-border">
            |
          </span>
          <span className="font-medium text-foreground/85">Addis Ababa</span>
          <span aria-hidden className="text-border">
            ·
          </span>
          <span>{labels?.gregLabel ?? "—"}</span>
        </div>
        <span aria-hidden className="hidden text-border md:inline">
          |
        </span>
        <div className="flex items-center justify-center gap-2">
          <span className="rounded bg-gvn-red/12 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-gvn-red">
            {locale === "am" ? "ኢትዮጵያዊ" : "ETH"}
          </span>
          <span>{labels?.ethLabel ?? "—"}</span>
        </div>
      </div>
    </div>
  );
}
