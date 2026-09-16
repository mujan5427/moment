"use client";

import { formatShortDate, type IsoDate } from "@/lib/calendar";

interface UnanimousChipsProps {
  dates: IsoDate[];
  onSelect?: (iso: IsoDate) => void;
}

export function UnanimousChips({ dates, onSelect }: UnanimousChipsProps) {
  if (dates.length === 0) return null;
  return (
    <div className="rounded-xl border border-success/30 bg-success-wash p-3">
      <div className="eyebrow mb-2 text-success-ink">
        Works for everyone
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {dates.map((d) => (
          <li key={d}>
            <button
              type="button"
              onClick={() => onSelect?.(d)}
              className="rounded-full bg-success px-3 py-1 text-sm font-medium text-ink hover:brightness-95"
            >
              {formatShortDate(d)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
