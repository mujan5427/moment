"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { enUS, zhTW } from "date-fns/locale";
import { useLocale, useTranslations } from "next-intl";
import {
  DayPicker,
  type DateRange,
  type DayButtonProps,
  type Modifiers,
} from "react-day-picker";
import {
  fromLocalYmd,
  multipleDatesToYmd,
  rangeToYmd,
  toLocalYmd,
  ymdToDates,
  ymdToRange,
  type DatePickerSelection,
} from "@/lib/localYmd";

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
  day: "p-0.5 text-center align-middle",
  day_button:
    "mx-auto flex size-10 items-center justify-center rounded-lg border-0 p-0 text-sm select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
  hidden: "invisible",
  footer: "mt-2 text-center text-sm text-ink-60",
};

function dayStateClass(modifiers: Modifiers): string {
  const todayRing =
    modifiers.today && !modifiers.selected
      ? " ring-1 ring-inset ring-primary"
      : "";
  if (modifiers.range_middle) {
    return `bg-primary/15 font-medium text-ink hover:bg-primary/25${todayRing}`;
  }
  if (modifiers.selected || modifiers.range_start || modifiers.range_end) {
    return "bg-primary font-semibold text-primary-text hover:bg-primary-dark";
  }
  if (modifiers.outside || modifiers.disabled) {
    return "bg-transparent text-ink-45";
  }
  return `bg-subtle text-ink hover:bg-divider${todayRing}`;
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
        onChange: (value: DatePickerSelection<"multiple">) => void;
      }
  );

function useCalendarChrome(label: string | undefined) {
  const locale = useLocale();
  const t = useTranslations("heatmap");
  return {
    locale: pickerLocale(locale),
    weekStartsOn: 0 as const,
    showOutsideDays: true,
    classNames: pickerClassNames,
    components: { DayButton: PickerDayButton },
    "aria-label": label,
    labels: {
      labelPrevious: () => t("previousMonth"),
      labelNext: () => t("nextMonth"),
    },
  };
}

function RangeDatePicker({
  value,
  onChange,
  footer,
  ...chrome
}: FieldChrome & {
  value: DatePickerSelection<"range">;
  onChange: (value: DatePickerSelection<"range">) => void;
}) {
  const shared = useCalendarChrome(chrome["aria-label"]);
  const { start, end } = value;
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

  return (
    <div className={chrome.className}>
      <DayPicker
        mode="range"
        required
        resetOnSelect
        selected={range}
        month={month}
        onMonthChange={setMonth}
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
    </div>
  );
}

function MultipleDatePicker({
  value,
  onChange,
  footer,
  ...chrome
}: FieldChrome & {
  value: DatePickerSelection<"multiple">;
  onChange: (value: DatePickerSelection<"multiple">) => void;
}) {
  const shared = useCalendarChrome(chrome["aria-label"]);
  const [month, setMonth] = useState(() =>
    value[0] ? fromLocalYmd(value[0]) : new Date(),
  );

  return (
    <div className={chrome.className}>
      <DayPicker
        mode="multiple"
        selected={ymdToDates(value)}
        month={month}
        onMonthChange={setMonth}
        onSelect={(dates) => onChange(multipleDatesToYmd(dates))}
        footer={footer}
        {...shared}
      />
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
        onChange={props.onChange}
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
