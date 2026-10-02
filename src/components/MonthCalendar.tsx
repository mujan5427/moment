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
  todayIso,
  weekdayLabels,
  type IsoDate,
} from "@/lib/calendar";

interface MonthCalendarProps {
  /** Earliest selectable date (ISO). */
  minDate: IsoDate;
  /** Latest selectable date (ISO). */
  maxDate: IsoDate;
  /**
   * Dates mode only. Days inside the span that are absent from this list
   * match out-of-range days (no fill, muted, struck through) and are not
   * clickable. Omit for a continuous range.
   */
  candidateDates?: readonly IsoDate[] | null;
  /** Currently selected dates (ISO). */
  value: IsoDate[];
  /** Called with the next selection when the user taps a day. */
  onChange: (next: IsoDate[]) => void;
  /** Optional initial visible month. Defaults to the month of `minDate`. */
  initialMonth?: { year: number; month1: number };
}

/**
 * Mobile-first multi-select month calendar. Days outside `[minDate, maxDate]`
 * or outside the visible month are muted / non-interactive.
 */
export function MonthCalendar({
  minDate,
  maxDate,
  candidateDates,
  value,
  onChange,
  initialMonth,
}: MonthCalendarProps) {
  const locale = useLocale();
  const t = useTranslations("heatmap");
  const labels = useMemo(() => weekdayLabels(locale), [locale]);

  const [{ year, month1 }, setMonth] = useState(() => {
    if (initialMonth) return initialMonth;
    const today = todayIso();
    // Snap the initial view to the range if today falls outside it.
    if (compareIso(today, minDate) < 0) return monthOf(minDate);
    if (compareIso(today, maxDate) > 0) return monthOf(maxDate);
    return monthOf(today);
  });

  const selected = useMemo(() => new Set(value), [value]);
  const candidates = useMemo(
    () => (candidateDates ? new Set(candidateDates) : null),
    [candidateDates],
  );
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

  function toggle(iso: IsoDate) {
    if (selected.has(iso)) {
      onChange(value.filter((d) => d !== iso));
    } else {
      onChange([...value, iso].sort());
    }
  }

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
          const enabled = cell.inMonth && inRange && isCandidate;
          const isSelected = enabled && selected.has(cell.iso);

          const base =
            "aspect-square flex items-center justify-center rounded-lg text-sm select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";
          const stateClass = !cell.inMonth
            ? "text-ink-45"
            : !inRange
              ? "text-ink-45 line-through"
              : !isCandidate
                ? "day-non-candidate line-through"
                : isSelected
                  ? "bg-primary text-primary-text font-semibold hover:bg-primary-dark"
                  : "bg-subtle text-ink hover:bg-divider active:bg-border";

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={!enabled}
              onClick={() => enabled && toggle(cell.iso)}
              className={`${base} ${stateClass} disabled:cursor-not-allowed`}
              aria-pressed={isSelected}
              aria-label={cell.iso}
              data-candidate={
                cell.inMonth && inRange ? (isCandidate ? "true" : "false") : undefined
              }
            >
              {cell.day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
