"use client";

import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { DatePickerField } from "@/components/DatePickerField";
import { DateTypeToggle, type DateType } from "@/components/DateTypeToggle";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { TapDebugGate } from "@/components/tap-debug/TapDebugGate";
import { noteTapToggle } from "@/components/tap-debug/tapDebugBus";
import { api, type CreateMomentResponse } from "@/lib/api";
import { useCreateDraft, type CreatedMoment } from "@/lib/drafts";
import { datesToRange, expandRangeToDates } from "@/lib/dateMode";
import { toggleIsoDate } from "@/lib/localYmd";
import { formatSpecificDatesSummary } from "@/lib/dateSummary";
import { addLocalCreated } from "@/lib/localCreated";
import { useApiErrorMessage } from "@/lib/useApiErrorMessage";
import {
  createMomentSchema,
  type CreateDatesMomentInput,
  type CreateMomentInput,
} from "@/lib/validators/moment";
import { Link } from "@/i18n/navigation";

type CreateBody = CreateMomentInput | CreateDatesMomentInput;

function isDatesCreate(input: CreateBody): input is CreateDatesMomentInput {
  return "date_mode" in input && input.date_mode === "dates";
}

function createdFrom(moment: CreateMomentResponse, variables: CreateBody): CreatedMoment {
  if (isDatesCreate(variables)) {
    const dates = [...variables.dates].sort();
    return {
      ...moment,
      title: variables.title,
      date_mode: "dates",
      dates,
      date_start: dates[0] ?? "",
      date_end: dates[dates.length - 1] ?? "",
    };
  }
  return {
    ...moment,
    title: variables.title,
    date_mode: "range",
    dates: null,
    date_start: variables.date_start,
    date_end: variables.date_end,
  };
}

export default function HomePage() {
  const t = useTranslations("create");
  const te = useTranslations("errors");
  const locale = useLocale();
  const apiError = useApiErrorMessage();
  const {
    title,
    dateMode,
    dateStart,
    dateEnd,
    specificDates,
    showRangeFromDatesHint,
    created,
    copyState,
    setTitle,
    setDateMode,
    setDateStart,
    setDateEnd,
    setSpecificDates,
    setShowRangeFromDatesHint,
    setCreated,
    setCopyState,
    resetCreated,
  } = useCreateDraft();
  const [titleError, setTitleError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const toggleSpecificDay = useCallback(
    (day: string) => {
      setSpecificDates((current) => {
        const next = toggleIsoDate(current, day);
        noteTapToggle(day, current, next);
        return next;
      });
      setDateError(null);
    },
    [setSpecificDates],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function showCopiedToast() {
    setToastVisible(true);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
      toastTimerRef.current = null;
    }, 2000);
  }

  const createMutation = useMutation({
    mutationFn: (input: CreateBody) =>
      isDatesCreate(input) ? api.createDatesMoment(input) : api.createMoment(input),
    onSuccess: async (moment, variables) => {
      addLocalCreated({
        momentId: moment.id,
        inviteToken: moment.invite_token,
        title: variables.title,
        createdAt: new Date().toISOString(),
      });
      setCreated(createdFrom(moment, variables));
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(moment.invite_url);
          setCopyState("copied");
        }
      } catch {
        setCopyState("error");
      }
    },
  });

  async function copyLink() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.invite_url);
      setCopyState("copied");
      showCopiedToast();
    } catch {
      setCopyState("error");
    }
  }

  function selectDateMode(next: DateType) {
    if (next === dateMode) return;
    setTitleError(null);
    setDateError(null);
    if (next === "dates") {
      setSpecificDates(expandRangeToDates(dateStart, dateEnd));
      setShowRangeFromDatesHint(false);
    } else {
      const span = datesToRange(specificDates);
      if (span) {
        setDateStart(span.start);
        setDateEnd(span.end);
        setShowRangeFromDatesHint(true);
      } else {
        setShowRangeFromDatesHint(false);
      }
    }
    setDateMode(next);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTitleError(null);
    setDateError(null);
    const parsed = createMomentSchema.safeParse(
      dateMode === "dates"
        ? { title, date_mode: "dates", dates: specificDates }
        : { title, date_start: dateStart, date_end: dateEnd },
    );
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path[0];
      if (field === "title") {
        setTitleError(te("titleRequired"));
        return;
      }
      if (field === "dates") {
        setDateError(te("datesRequired"));
        return;
      }
      if (field === "date_end" || field === "date_start") {
        setDateError(te("dateRange"));
        return;
      }
      setDateError(te("invalidInput"));
      return;
    }
    if (parsed.data.date_mode === "dates") {
      createMutation.mutate({
        title: parsed.data.title,
        date_mode: "dates",
        dates: parsed.data.dates,
      });
      return;
    }
    createMutation.mutate({
      title: parsed.data.title,
      date_start: parsed.data.date_start,
      date_end: parsed.data.date_end,
    });
  }

  if (created) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-5 py-10 sm:py-16">
        <TapDebugGate />
        <div
          aria-live="polite"
          aria-atomic="true"
          className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4 sm:top-6"
        >
          <div
            role="status"
            className={`rounded-full bg-ink px-4 py-2 text-sm font-medium text-primary-text shadow-lg ring-1 ring-white/15 transition-all duration-200 ease-out ${
              toastVisible
                ? "translate-y-0 opacity-100"
                : "pointer-events-none -translate-y-2 opacity-0"
            }`}
          >
            {t("toastCopied")}
          </div>
        </div>
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-medium text-ink-75">{t("created")}</div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
              {created.title}
            </h1>
            <p className="mt-1 text-sm text-ink-60">
              {created.date_mode === "dates" && created.dates
                ? formatSpecificDatesSummary(created.dates, locale)
                : `${created.date_start} → ${created.date_end}`}
            </p>
          </div>
          <LanguageSwitcher />
        </header>

        <section className="card p-4">
          <label htmlFor="invite-url" className="eyebrow">
            {t("share")}
          </label>
          <div className="mt-2 flex items-center gap-2">
            <input
              id="invite-url"
              readOnly
              value={created.invite_url}
              onFocus={(e) => e.currentTarget.select()}
              className="field flex-1 truncate py-2 text-sm"
            />
            <button
              type="button"
              onClick={copyLink}
              className="btn-primary shrink-0 px-3 py-2"
            >
              {copyState === "copied" ? t("copied") : t("copy")}
            </button>
          </div>
          {copyState === "error" && (
            <p className="mt-2 text-xs text-error">{t("copyFailed")}</p>
          )}
          <p className="hint mt-3">{t("noLoginHint")}</p>
        </section>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href={`/m/${created.invite_token}`}
            className="btn-primary flex-1"
          >
            {t("open")}
          </Link>
          <button
            type="button"
            onClick={() => resetCreated()}
            className="btn-outline flex-1"
          >
            {t("another")}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-5 py-10 sm:py-16">
      <TapDebugGate />
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-ink-60">{t("tagline")}</p>
        </div>
        <LanguageSwitcher />
      </header>

      <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="title" className="label">
            {t("what")}
          </label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setTitleError(null);
            }}
            placeholder={t("placeholder")}
            className="field"
            maxLength={200}
            required
            aria-invalid={titleError ? true : undefined}
          />
          {titleError && (
            <p role="alert" className="text-sm text-error">
              {titleError}
            </p>
          )}
        </div>

        <DateTypeToggle
          value={dateMode}
          onChange={selectDateMode}
          label={t("dateType")}
          rangeLabel={t("dateRange")}
          datesLabel={t("specificDates")}
        />

        <div className="flex flex-col gap-1.5">
          <p className="label">
            {dateMode === "dates" ? t("datesHint") : t("rangeHint")}
          </p>
          {dateMode === "dates" ? (
            <DatePickerField
              key="dates"
              mode="multiple"
              aria-label={t("datesHint")}
              value={specificDates}
              onToggleDay={toggleSpecificDay}
            />
          ) : (
            <DatePickerField
              key="range"
              mode="range"
              aria-label={t("rangeHint")}
              value={{ start: dateStart, end: dateEnd }}
              onChange={(next) => {
                setDateStart(next.start);
                setDateEnd(next.end);
                setShowRangeFromDatesHint(false);
                setDateError(null);
              }}
            />
          )}
          {dateMode === "range" && showRangeFromDatesHint && (
            <p role="status" className="text-sm text-ink-60">
              {t("rangeFromDates")}
            </p>
          )}
          {dateError && (
            <p role="alert" className="text-sm text-error">
              {dateError}
            </p>
          )}
        </div>

        {createMutation.error && (
          <div className="alert-error">{apiError(createMutation.error)}</div>
        )}

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="btn-primary w-full"
        >
          {createMutation.isPending ? t("creating") : t("submit")}
        </button>
      </form>
    </main>
  );
}
