"use client";

import { formatShortDate, type IsoDate } from "@/lib/calendar";

interface UnanimousChipsProps {
  dates: IsoDate[];
  onSelect?: (iso: IsoDate) => void;
}

export function UnanimousChips({ dates, onSelect }: UnanimousChipsProps) {
  if (dates.length === 0) return null;
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">
        Works for everyone
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {dates.map((d) => (
          <li key={d}>
            <button
              type="button"
              onClick={() => onSelect?.(d)}
              className="rounded-full bg-emerald-600 px-3 py-1 text-sm font-medium text-white hover:bg-emerald-500"
            >
              {formatShortDate(d)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
