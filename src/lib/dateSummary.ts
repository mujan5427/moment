import { differenceInCalendarDays, format } from "date-fns";
import { enUS, zhTW } from "date-fns/locale";
import type { Locale } from "date-fns/locale";

import { fromLocalYmd } from "./localYmd.ts";

function isZh(locale: string): boolean {
  return locale.toLowerCase().startsWith("zh");
}

function dateFnsLocale(locale: string): Locale {
  return isZh(locale) ? zhTW : enUS;
}

/** One local calendar day, e.g. `Oct 5 (Mon)` or `10/5（一）`. */
export function formatLocalDay(iso: string, locale: string): string {
  const date = fromLocalYmd(iso);
  if (isZh(locale)) {
    return format(date, "M/d（EEEEE）", { locale: dateFnsLocale(locale) });
  }
  return format(date, "MMM d (EEE)", { locale: dateFnsLocale(locale) });
}

function dayCountSuffix(days: number, locale: string): string {
  if (isZh(locale)) return `，共 ${days} 天`;
  const unit = days === 1 ? "day" : "days";
  return `, ${days} ${unit}`;
}

function inclusiveDays(start: string, end: string): number {
  return differenceInCalendarDays(fromLocalYmd(end), fromLocalYmd(start)) + 1;
}

/**
 * Readable range for the create calendar.
 * A missing end is an in-progress pick and shows only the start day.
 * Same-day ranges include an inclusive count of 1.
 */
export function formatDateRangeSummary(
  range: { start: string; end?: string },
  locale: string,
): string {
  if (!range.end) return formatLocalDay(range.start, locale);
  const [start, end] = range.start <= range.end
    ? [range.start, range.end]
    : [range.end, range.start];
  const count = dayCountSuffix(inclusiveDays(start, end), locale);
  const startLabel = formatLocalDay(start, locale);
  if (start === end) return `${startLabel}${count}`;
  const separator = isZh(locale) ? "– " : " – ";
  return `${startLabel}${separator}${formatLocalDay(end, locale)}${count}`;
}
