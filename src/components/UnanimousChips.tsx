"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatShortDate, type IsoDate } from "@/lib/calendar";

interface UnanimousChipsProps {
  dates: IsoDate[];
  onSelect?: (iso: IsoDate) => void;
}

export function UnanimousChips({ dates, onSelect }: UnanimousChipsProps) {
  const t = useTranslations("heatmap");
  const locale = useLocale();
  if (dates.length === 0) return null;
  return (
    <div className="rounded-xl border border-divider bg-subtle p-3">
      <div className="eyebrow mb-2">{t("worksForEveryone")}</div>
      <ul className="flex flex-wrap gap-1.5">
        {dates.map((d) => (
          <li key={d}>
            <button
              type="button"
              onClick={() => onSelect?.(d)}
              className="rounded-full bg-success px-3 py-1 text-sm font-medium text-ink hover:brightness-95"
            >
              {formatShortDate(d, locale)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
