"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  addMonths,
  compareIso,
  isBetweenIso,
  monthGrid,
  monthLabel,
  monthOf,
  weekdayLabels,
  type IsoDate,
} from "@/lib/calendar";
import type { IntersectionDate } from "@/lib/intersection";

interface HeatmapCalendarProps {
  minDate: IsoDate;
  maxDate: IsoDate;
  entries: IntersectionDate[];
  /**
   * Dates mode only. Days inside the span that are absent from this list
   * have no fill and muted text, never a zero-vote cell. Omit for a range.
   */
  candidateDates?: readonly IsoDate[] | null;
  /** Total submitted participants (may be 0). */
  total: number;
  /** Called when a day cell with any data is tapped. */
  onSelectDate: (iso: IsoDate) => void;
}

/**
 * Result heatmap: month calendar with per-day styling driven by intersection
 * data. Unanimous days use full brand orange + black label + red star; partial
 * days an orange-family ramp; empty days the subtle wash. White-on-orange is
 * reserved for the picking calendar.
 */
export function HeatmapCalendar({
  minDate,
  maxDate,
  entries,
  candidateDates,
  total,
  onSelectDate,
}: HeatmapCalendarProps) {
  const locale = useLocale();
  const t = useTranslations("heatmap");
  const labels = useMemo(() => weekdayLabels(locale), [locale]);

  const byDate = useMemo(() => {
    const m = new Map<string, IntersectionDate>();
    for (const e of entries) m.set(e.date, e);
    return m;
  }, [entries]);

  const candidates = useMemo(
    () => (candidateDates ? new Set(candidateDates) : null),
    [candidateDates],
  );

  const [{ year, month1 }, setMonth] = useState(() => monthOf(minDate));
  const cells = useMemo(() => monthGrid(year, month1, 0), [year, month1]);

  const canGoPrev = compareIso(
    `${year}-${String(month1).padStart(2, "0")}-01`,
    minDate.slice(0, 7) + "-01",
  ) > 0;
  const nextMonth = addMonths(year, month1, 1);
  const canGoNext = compareIso(
    `${nextMonth.year}-${String(nextMonth.month1).padStart(2, "0")}-01`,
    maxDate.slice(0, 7) + "-01",
  ) <= 0;

  return (
    <div className="w-full">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMonth((m) => addMonths(m.year, m.month1, -1))}
          disabled={!canGoPrev}
          aria-label={t("previousMonth")}
          className="rounded-full px-3 py-2 text-lg text-ink-60 hover:bg-subtle disabled:cursor-not-allowed disabled:text-ink-45"
        >
          ‹
        </button>
        <div className="text-base font-semibold text-ink">
          {monthLabel(year, month1, locale)}
        </div>
        <button
          type="button"
          onClick={() => setMonth((m) => addMonths(m.year, m.month1, 1))}
          disabled={!canGoNext}
          aria-label={t("nextMonth")}
          className="rounded-full px-3 py-2 text-lg text-ink-60 hover:bg-subtle disabled:cursor-not-allowed disabled:text-ink-45"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium uppercase tracking-wide text-ink-60">
        {labels.map((w, i) => (
          <div key={`${w}-${i}`} className="py-1">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          const inRange = isBetweenIso(cell.iso, minDate, maxDate);
          const isCandidate = !candidates || candidates.has(cell.iso);
          const entry = isCandidate ? byDate.get(cell.iso) : undefined;
          const hasData = Boolean(entry && entry.count > 0);
          const clickable = cell.inMonth && inRange && isCandidate && hasData;
          const nonCandidate = cell.inMonth && inRange && !isCandidate;

          let stateClass: string;
          if (!cell.inMonth) {
            stateClass = "text-ink-45";
          } else if (!inRange) {
            stateClass = "text-ink-45";
          } else if (!isCandidate) {
            stateClass = "day-non-candidate";
          } else if (entry?.isUnanimous) {
            // Black label on #FF850E — white is reserved for picking / CTAs.
            stateClass =
              "bg-heat text-ink font-semibold hover:brightness-95";
          } else if (hasData) {
            const frac = entry ? entry.count / Math.max(entry.total, 1) : 0;
            const tone =
              frac >= 0.66
                ? "bg-heat-most text-heat-ink hover:brightness-95"
                : frac >= 0.34
                  ? "bg-heat-some text-heat-ink hover:brightness-95"
                  : "bg-heat-few text-heat-ink hover:brightness-95";
            stateClass = tone;
          } else {
            stateClass = "bg-subtle text-ink-45";
          }

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onSelectDate(cell.iso)}
              className={`relative aspect-square flex items-center justify-center rounded-lg text-sm select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${stateClass} ${nonCandidate ? "disabled:cursor-not-allowed" : "disabled:cursor-default"}`}
              aria-label={
                nonCandidate
                  ? t("notCandidate", { date: cell.iso })
                  : entry
                    ? t("dayAria", {
                        date: cell.iso,
                        count: entry.count,
                        total: entry.total,
                      })
                    : cell.iso
              }
              data-candidate={
                cell.inMonth && inRange ? (isCandidate ? "true" : "false") : undefined
              }
            >
              {cell.day}
              {entry && !entry.isUnanimous && entry.count > 0 && (
                <span className="absolute -top-1 -right-1 rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-text shadow">
                  {entry.count}/{entry.total}
                </span>
              )}
              {entry?.isUnanimous && (
                <span className="absolute -top-1 -right-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-surface shadow">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-[11px] w-[11px] fill-star"
                    aria-hidden="true"
                  >
                    <path d="M12 2.4l2.7 6.5 7 .6-5.3 4.6 1.6 6.8L12 17.6 5.9 20.9l1.6-6.8L2.2 9.5l7-.6L12 2.4z" />
                  </svg>
                </span>
              )}
            </button>
          );
        })}
      </div>

      <Legend total={total} showNonCandidate={Boolean(candidates)} />
    </div>
  );
}

function Legend({
  total,
  showNonCandidate,
}: {
  total: number;
  showNonCandidate: boolean;
}) {
  const t = useTranslations("heatmap");
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-ink-60">
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-sm bg-heat" />
        {t("unanimous", { total })}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-sm bg-heat-most" />
        {t("most")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-sm bg-heat-some" />
        {t("some")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-sm bg-subtle ring-1 ring-border" />
        {t("nobody")}
      </span>
      {showNonCandidate && (
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-transparent ring-1 ring-ink-45" />
          {t("notCandidateLegend")}
        </span>
      )}
    </div>
  );
}
