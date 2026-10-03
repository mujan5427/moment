"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { enUS, zhTW } from "date-fns/locale";
import { useLocale, useTranslations } from "next-intl";
import {
  DayPicker,
  type DateRange,
  type DayButtonProps,
  type Modifiers,
} from "react-day-picker";
import {
  formatCreateDatesSummary,
  formatDateRangeSummary,
} from "@/lib/dateSummary";
import {
  fromLocalYmd,
  rangeToYmd,
  toLocalYmd,
  ymdToDates,
  ymdToRange,
  type DatePickerSelection,
} from "@/lib/localYmd";
import { useTouchDayToggle } from "@/components/useTouchDayToggle";

const navButton =
  "pointer-events-auto inline-flex size-11 items-center justify-center rounded-full border-0 bg-transparent p-0 text-ink-60 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:text-ink-45";

const pickerClassNames = {
  root: "w-full",
  months: "relative w-full",
  month: "w-full",
  month_caption: "mb-1 flex h-11 items-center justify-center px-11",
  caption_label: "text-base font-semibold text-ink",
  nav: "pointer-events-none absolute inset-x-0 top-0 z-10 flex h-11 items-center justify-between",
  button_previous: navButton,
  button_next: navButton,
  chevron: "size-5 fill-ink-60",
  month_grid: "w-full table-fixed border-collapse",
  weekday:
    "pb-1 text-center text-[0.7rem] font-medium text-ink-60",
  // Day cells and buttons opt out of double-tap zoom so the second tap still toggles.
  day: "touch-manipulation p-0.5 text-center align-middle",
  day_button:
    "touch-manipulation mx-auto flex size-10 items-center justify-center rounded-lg border-0 p-0 text-sm select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-100",
  hidden: "invisible",
  footer: "mt-2 text-center text-sm text-ink-60",
};

function dayStateClass(modifiers: Modifiers): string {
  if (modifiers.range_middle) {
    return "bg-primary/15 font-medium text-ink hover:bg-primary/25";
  }
  if (modifiers.selected || modifiers.range_start || modifiers.range_end) {
    return "bg-primary font-semibold text-primary-text hover:bg-primary-dark";
  }
  // Outside days stay muted and unfilled, including when they are also in the past.
  if (modifiers.outside) {
    return "bg-transparent text-ink-45";
  }
  if (modifiers.disabled) {
    return "cursor-not-allowed bg-transparent text-ink-45";
  }
  const todayMark = modifiers.today ? " ring-1 ring-inset ring-ink-75" : "";
  return `bg-subtle text-ink hover:bg-divider${todayMark}`;
}

function localTodayDate(): Date {
  return fromLocalYmd(toLocalYmd(new Date()));
}

function PickerDayButton({
  day,
  modifiers,
  className,
  ...buttonProps
}: DayButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  return (
    <button
      {...buttonProps}
      ref={ref}
      data-day={toLocalYmd(day.date)}
      className={[className, dayStateClass(modifiers)].filter(Boolean).join(" ")}
    />
  );
}

function pickerLocale(locale: string) {
  return locale === "zh-tw" ? zhTW : enUS;
}

type FieldChrome = {
  "aria-label"?: string;
  className?: string;
  footer?: ReactNode;
};

export type DatePickerFieldProps = FieldChrome &
  (
    | {
        mode: "range";
        value: DatePickerSelection<"range">;
        onChange: (value: DatePickerSelection<"range">) => void;
      }
    | {
        mode: "multiple";
        value: DatePickerSelection<"multiple">;
        onToggleDay: (day: string) => void;
      }
  );

function useCalendarChrome(label: string | undefined) {
  const locale = useLocale();
  const t = useTranslations("heatmap");
  const labels = useMemo(
    () => ({
      labelPrevious: () => t("previousMonth"),
      labelNext: () => t("nextMonth"),
    }),
    [t],
  );
  const components = useMemo(() => ({ DayButton: PickerDayButton }), []);
  return useMemo(
    () => ({
      locale: pickerLocale(locale),
      weekStartsOn: 0 as const,
      showOutsideDays: true as const,
      classNames: pickerClassNames,
      components,
      "aria-label": label,
      labels,
    }),
    [locale, label, labels, components],
  );
}

// Range stays on react-day-picker's click path. A range is a start/end state
// machine (partial range, resetOnSelect), not a per-day functional toggle, so
// the touch pointer path is not shared with specific dates.
function RangeDatePicker({
  value,
  onChange,
  footer,
  ...chrome
}: FieldChrome & {
  value: DatePickerSelection<"range">;
  onChange: (value: DatePickerSelection<"range">) => void;
}) {
  const locale = useLocale();
  const shared = useCalendarChrome(chrome["aria-label"]);
  const { start, end } = value;
  const [today] = useState(localTodayDate);
  const [range, setRange] = useState<DateRange | undefined>(() =>
    ymdToRange({ start, end }),
  );
  const [month, setMonth] = useState(() => fromLocalYmd(start));

  useEffect(() => {
    setRange((current) => {
      if (current?.from && !current.to) return current;
      const committed = rangeToYmd(current);
      if (committed && committed.start === start && committed.end === end) {
        return current;
      }
      return ymdToRange({ start, end });
    });
  }, [start, end]);

  const summary = formatDateRangeSummary(
    range?.from
      ? {
          start: toLocalYmd(range.from),
          end: range.to ? toLocalYmd(range.to) : undefined,
        }
      : { start, end },
    locale,
  );

  return (
    <div className={chrome.className}>
      <DayPicker
        mode="range"
        required
        resetOnSelect
        selected={range}
        month={month}
        onMonthChange={setMonth}
        today={today}
        disabled={{ before: today }}
        onSelect={(next) => {
          const committed = rangeToYmd(next);
          if (!committed) {
            setRange(next);
            return;
          }
          setRange(ymdToRange(committed));
          onChange(committed);
        }}
        footer={footer}
        {...shared}
      />
      <p className="mt-3 text-sm text-ink">{summary}</p>
    </div>
  );
}

function SpecificDatesSummary({
  dates,
  today,
}: {
  dates: readonly string[];
  today: Date;
}) {
  const locale = useLocale();
  const summary = formatCreateDatesSummary(dates, locale, today);

  return (
    <div aria-live="polite" className="mt-3 text-sm">
      {summary.kind === "many" ? (
        <>
          <p className="font-semibold text-ink">{summary.count}</p>
          <p className="text-ink-75">{summary.span}</p>
          <p className="text-ink-60">{summary.note}</p>
        </>
      ) : (
        <p className={summary.kind === "single" ? "font-semibold text-ink" : "text-ink"}>
          {summary.text}
        </p>
      )}
    </div>
  );
}

function MultipleDatePicker({
  value,
  onToggleDay,
  footer,
  ...chrome
}: FieldChrome & {
  value: DatePickerSelection<"multiple">;
  onToggleDay: (day: string) => void;
}) {
  const shared = useCalendarChrome(chrome["aria-label"]);
  const touchRootRef = useTouchDayToggle(onToggleDay);
  const [today] = useState(localTodayDate);
  const [month, setMonth] = useState(() =>
    value[0] ? fromLocalYmd(value[0]) : today,
  );
  const selected = useMemo(() => ymdToDates(value), [value]);
  const disabled = useMemo(() => ({ before: today }), [today]);
  const handleSelect = useCallback(
    (_dates: Date[] | undefined, triggerDate: Date) => {
      // `_dates` is the whole selection computed from the rendered `selected`
      // prop. Writing that array back drops any tap that has not re-rendered
      // yet. The page toggles only this day against its latest state.
      onToggleDay(toLocalYmd(triggerDate));
    },
    [onToggleDay],
  );

  return (
    <div className={chrome.className} ref={touchRootRef}>
      {/* A second tap removes a day. `required` and `min` would block that. */}
      <DayPicker
        mode="multiple"
        selected={selected}
        month={month}
        onMonthChange={setMonth}
        today={today}
        disabled={disabled}
        onSelect={handleSelect}
        footer={footer}
        {...shared}
      />
      <SpecificDatesSummary dates={value} today={today} />
    </div>
  );
}

/**
 * One calendar for picking either a continuous range or several separate days.
 * Dates stay `YYYY-MM-DD` strings. The create page uses `mode="range"`.
 */
export function DatePickerField(props: DatePickerFieldProps) {
  if (props.mode === "multiple") {
    return (
      <MultipleDatePicker
        value={props.value}
        onToggleDay={props.onToggleDay}
        aria-label={props["aria-label"]}
        className={props.className}
        footer={props.footer}
      />
    );
  }
  return (
    <RangeDatePicker
      value={props.value}
      onChange={props.onChange}
      aria-label={props["aria-label"]}
      className={props.className}
      footer={props.footer}
    />
  );
}
