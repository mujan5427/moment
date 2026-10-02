"use client";

import { useRef, type KeyboardEvent } from "react";

export type DateType = "range" | "dates";

const OPTIONS = ["range", "dates"] as const;

export function DateTypeToggle({
  value,
  onChange,
  label,
  rangeLabel,
  datesLabel,
}: {
  value: DateType;
  onChange: (next: DateType) => void;
  label: string;
  rangeLabel: string;
  datesLabel: string;
}) {
  const refs = useRef<Record<DateType, HTMLButtonElement | null>>({
    range: null,
    dates: null,
  });

  function select(next: DateType) {
    onChange(next);
    refs.current[next]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, option: DateType) {
    const index = OPTIONS.indexOf(option);
    let nextIndex = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % OPTIONS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + OPTIONS.length) % OPTIONS.length;
    } else {
      return;
    }
    event.preventDefault();
    select(OPTIONS[nextIndex]!);
  }

  const labels: Record<DateType, string> = {
    range: rangeLabel,
    dates: datesLabel,
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid grid-cols-2 gap-1 rounded-xl bg-subtle p-1"
    >
      {OPTIONS.map((option) => {
        const checked = value === option;
        return (
          <button
            key={option}
            ref={(node) => {
              refs.current[option] = node;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => select(option)}
            onKeyDown={(event) => onKeyDown(event, option)}
            className={[
              "min-h-11 rounded-lg px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
              checked
                ? "bg-white text-primary ring-1 ring-primary"
                : "text-ink-75 hover:bg-surface",
            ].join(" ")}
          >
            {labels[option]}
          </button>
        );
      })}
    </div>
  );
}
