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

/** Inclusive count shown under a create-page calendar, e.g. `共 8 天` or `8 days`. */
export function formatDayCount(days: number, locale: string): string {
  if (isZh(locale)) return `共 ${days} 天`;
  const unit = days === 1 ? "day" : "days";
  return `${days} ${unit}`;
}

/** Month and day for a chip remove label, e.g. `10/9` or `Oct 9`. */
export function formatMonthDay(iso: string, locale: string): string {
  const date = fromLocalYmd(iso);
  if (isZh(locale)) return format(date, "M/d");
  return format(date, "MMM d", { locale: dateFnsLocale(locale) });
}

/** Accessible name for a specific-date chip, e.g. `移除 10/9`. */
export function formatRemoveDateLabel(iso: string, locale: string): string {
  const day = formatMonthDay(iso, locale);
  return isZh(locale) ? `移除 ${day}` : `Remove ${day}`;
}

function dayCountSuffix(days: number, locale: string): string {
  const count = formatDayCount(days, locale);
  return isZh(locale) ? `，${count}` : `, ${count}`;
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

/**
 * Space before the en dash is U+00A0 so the dash cannot start a line.
 * The space after it stays breakable.
 */
export const CANDIDATE_RANGE_SEPARATOR = "\u00A0– ";

/** Keeps one date endpoint on a single line in the dates-mode subtitle. */
export const CANDIDATE_ENDPOINT_CLASS = "whitespace-nowrap";

export interface CandidateDateSpanParts {
  start: string;
  end?: string;
  separator: typeof CANDIDATE_RANGE_SEPARATOR;
  endpointClassName: typeof CANDIDATE_ENDPOINT_CLASS;
}

function uniqueSorted(dates: readonly string[]): string[] {
  return [...new Set(dates)].sort();
}

function formatCandidateEndpoint(
  iso: string,
  locale: string,
  withYear: boolean,
  withWeekday: boolean,
): string {
  const date = fromLocalYmd(iso);
  const fnsLocale = dateFnsLocale(locale);
  if (isZh(locale)) {
    if (withWeekday) {
      return withYear
        ? format(date, "yyyy/M/d（EEEEE）", { locale: fnsLocale })
        : formatLocalDay(iso, locale);
    }
    return withYear ? format(date, "yyyy/M/d") : formatMonthDay(iso, locale);
  }
  if (withWeekday) {
    return format(date, withYear ? "EEE, MMM d, yyyy" : "EEE, MMM d", {
      locale: fnsLocale,
    });
  }
  return withYear
    ? format(date, "MMM d, yyyy", { locale: fnsLocale })
    : formatMonthDay(iso, locale);
}

/**
 * Earliest-to-latest span for a dates-mode subtitle (`{span}` in `datesSummary`).
 * A single day includes its weekday. Years are omitted when every day is in
 * `today`'s local calendar year; otherwise both ends include the year.
 * A range joins the ends with {@link CANDIDATE_RANGE_SEPARATOR}.
 */
export function candidateDateSpanParts(
  dates: readonly string[],
  locale: string,
  today: Date,
): CandidateDateSpanParts {
  const sorted = uniqueSorted(dates);
  const todayYear = today.getFullYear();
  const withYear = sorted.some((iso) => Number(iso.slice(0, 4)) !== todayYear);
  const single = sorted.length <= 1;
  const start = sorted[0]
    ? formatCandidateEndpoint(sorted[0], locale, withYear, single)
    : "";
  const parts: CandidateDateSpanParts = {
    start,
    separator: CANDIDATE_RANGE_SEPARATOR,
    endpointClassName: CANDIDATE_ENDPOINT_CLASS,
  };
  if (sorted.length < 2) return parts;
  parts.end = formatCandidateEndpoint(
    sorted[sorted.length - 1]!,
    locale,
    withYear,
    false,
  );
  return parts;
}

/** Same text as {@link candidateDateSpanParts}, joined for message interpolation. */
export function formatCandidateDateSpan(
  dates: readonly string[],
  locale: string,
  today: Date,
): string {
  const parts = candidateDateSpanParts(dates, locale, today);
  if (!parts.start) return "";
  if (!parts.end) return parts.start;
  return `${parts.start}${parts.separator}${parts.end}`;
}

/**
 * One line for a specific-date selection, used on the create success screen.
 * An empty list is only the day count.
 */
export function formatSpecificDatesSummary(
  dates: readonly string[],
  locale: string,
): string {
  const sorted = [...new Set(dates)].sort();
  const count = formatDayCount(sorted.length, locale);
  if (sorted.length === 0) return count;
  const joiner = isZh(locale) ? "、" : ", ";
  const labels = sorted.map((iso) => formatLocalDay(iso, locale)).join(joiner);
  return isZh(locale) ? `${labels}，${count}` : `${labels}, ${count}`;
}
