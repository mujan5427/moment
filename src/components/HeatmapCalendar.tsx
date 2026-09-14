"use client";

import { useMemo, useState } from "react";
import {
  addMonths,
  compareIso,
  isBetweenIso,
  monthGrid,
  monthLabel,
  monthOf,
  WEEKDAY_LABELS_SUN,
  type IsoDate,
} from "@/lib/calendar";
import type { IntersectionDate } from "@/lib/intersection";

interface HeatmapCalendarProps {
  minDate: IsoDate;
  maxDate: IsoDate;
  entries: IntersectionDate[];
  /** Total submitted participants (may be 0). */
  total: number;
  /** Called when a day cell with any data is tapped. */
  onSelectDate: (iso: IsoDate) => void;
}

/**
 * Result heatmap: month calendar with per-day styling driven by intersection
 * data. Unanimous days use the strongest style; partial days a secondary
 * style with a corner `n/total` badge; empty days are blank.
 */
export function HeatmapCalendar({
  minDate,
  maxDate,
  entries,
  total,
  onSelectDate,
}: HeatmapCalendarProps) {
  const byDate = useMemo(() => {
    const m = new Map<string, IntersectionDate>();
    for (const e of entries) m.set(e.date, e);
    return m;
  }, [entries]);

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
          aria-label="Previous month"
          className="rounded-full px-3 py-2 text-lg text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-300"
        >
          ‹
        </button>
        <div className="text-base font-semibold text-slate-800">
          {monthLabel(year, month1)}
        </div>
        <button
          type="button"
          onClick={() => setMonth((m) => addMonths(m.year, m.month1, 1))}
          disabled={!canGoNext}
          aria-label="Next month"
          className="rounded-full px-3 py-2 text-lg text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-300"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium uppercase tracking-wide text-slate-500">
        {WEEKDAY_LABELS_SUN.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          const inRange = isBetweenIso(cell.iso, minDate, maxDate);
          const entry = byDate.get(cell.iso);
          const hasData = Boolean(entry && entry.count > 0);
          const clickable = cell.inMonth && inRange && hasData;

          let stateClass: string;
          if (!cell.inMonth) {
            stateClass = "text-slate-300";
          } else if (!inRange) {
            stateClass = "text-slate-300";
          } else if (entry?.isUnanimous) {
            stateClass =
              "bg-emerald-600 text-white font-semibold shadow-sm hover:bg-emerald-500";
          } else if (hasData) {
            // Secondary style, ramped by fraction of participants.
            const frac = entry ? entry.count / Math.max(entry.total, 1) : 0;
            const tone =
              frac >= 0.66
                ? "bg-emerald-200 text-emerald-900 hover:bg-emerald-300"
                : frac >= 0.34
                  ? "bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
                  : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100";
            stateClass = tone;
          } else {
            stateClass = "bg-slate-50 text-slate-500";
          }

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onSelectDate(cell.iso)}
              className={`relative aspect-square flex items-center justify-center rounded-lg text-sm select-none transition-colors ${stateClass} disabled:cursor-default`}
              aria-label={
                entry
                  ? `${cell.iso}, ${entry.count} of ${entry.total} available`
                  : cell.iso
              }
            >
              {cell.day}
              {entry && !entry.isUnanimous && entry.count > 0 && (
                <span className="absolute -top-1 -right-1 rounded-full bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white shadow">
                  {entry.count}/{entry.total}
                </span>
              )}
              {entry?.isUnanimous && (
                <span className="absolute -top-1 -right-1 rounded-full bg-white/95 px-1.5 py-0.5 text-[10px] font-bold leading-none text-emerald-700 shadow">
                  ★
                </span>
              )}
            </button>
          );
        })}
      </div>

      <Legend total={total} />
    </div>
  );
}

function Legend({ total }: { total: number }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-600">
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-sm bg-emerald-600" />
        Unanimous ({total} of {total})
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-sm bg-emerald-200" />
        Most
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-sm bg-emerald-100" />
        Some
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-sm bg-slate-50 ring-1 ring-slate-200" />
        Nobody
      </span>
    </div>
  );
}
