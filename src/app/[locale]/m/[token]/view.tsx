"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { DayDetailDrawer } from "@/components/DayDetailDrawer";
import { HeatmapCalendar } from "@/components/HeatmapCalendar";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { MonthCalendar } from "@/components/MonthCalendar";
import { UnanimousChips } from "@/components/UnanimousChips";
import { api, qk } from "@/lib/api";
import { formatShortDate, monthOf } from "@/lib/calendar";
import { candidateDateSpanParts } from "@/lib/dateSummary";
import { useCreateDraft, useVoteDrafts } from "@/lib/drafts";
import {
  getLocalParticipant,
  setLocalParticipant,
  type LocalParticipant,
} from "@/lib/localParticipant";
import { useApiErrorMessage } from "@/lib/useApiErrorMessage";
import type { SubmitAvailabilityInput } from "@/lib/validators/moment";
import { useUiStore } from "@/lib/uiStore";
import { Link } from "@/i18n/navigation";
import { useLocale } from "next-intl";

interface MomentViewProps {
  token: string;
}

type Mode = "loading" | "submit" | "results";

export function MomentView({ token }: MomentViewProps) {
  const t = useTranslations("moment");
  const apiError = useApiErrorMessage();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const drafts = useVoteDrafts();
  const resetCreate = useCreateDraft().resetCreated;
  const draft = drafts.get(token);

  const momentQuery = useQuery({
    queryKey: qk.moment(token),
    queryFn: () => api.getMoment(token),
    retry: false,
  });

  // Local (returning-visitor) submission. Hydrated after mount so SSR and
  // client agree; `hydrated` guards against the "no submission yet" flash.
  const [local, setLocal] = useState<LocalParticipant | null>(null);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setLocal(getLocalParticipant(token));
    setHydrated(true);
  }, [token]);

  const intersectionQuery = useQuery({
    queryKey: qk.intersection(token),
    queryFn: () => api.getIntersection(token),
    enabled: momentQuery.isSuccess,
  });

  const name = draft?.name ?? "";
  const dates = draft?.dates ?? [];
  const editing = draft?.editing ?? false;
  const [formError, setFormError] = useState<string | null>(null);

  // Whenever the persisted local submission changes, seed the form with it
  // if this tab has no in-memory draft yet (locale switch keeps the draft).
  const seedIfAbsent = drafts.seedIfAbsent;
  useEffect(() => {
    if (local) {
      seedIfAbsent(token, {
        name: local.displayName,
        dates: local.dates,
        editing: false,
      });
    }
  }, [local, token, seedIfAbsent]);

  const submitMutation = useMutation({
    mutationFn: (input: SubmitAvailabilityInput) =>
      api.submitAvailability(token, input),
    onSuccess: (resp, variables) => {
      const record: LocalParticipant = {
        participantId: resp.participant_id,
        displayName: variables.display_name,
        dates: variables.dates,
      };
      setLocalParticipant(token, record);
      setLocal(record);
      drafts.patch(token, {
        name: record.displayName,
        dates: record.dates,
        editing: false,
      });
      queryClient.invalidateQueries({ queryKey: qk.intersection(token) });
    },
  });

  const mode: Mode = useMemo(() => {
    if (!hydrated || momentQuery.isLoading || !momentQuery.data) return "loading";
    if (!local) return "submit";
    return editing ? "submit" : "results";
  }, [hydrated, momentQuery.isLoading, momentQuery.data, local, editing]);

  const openDate = useUiStore((s) => s.openDate);
  const closeDate = useUiStore((s) => s.closeDate);
  const selectedDate = useUiStore((s) => s.selectedDate);

  const activeEntry = useMemo(() => {
    if (!selectedDate || !intersectionQuery.data) return null;
    return (
      intersectionQuery.data.dates.find((e) => e.date === selectedDate) ??
      null
    );
  }, [selectedDate, intersectionQuery.data]);

  // Loading / not found gates.
  if (momentQuery.isLoading || !hydrated) {
    return <FullPageState title={t("loading")} />;
  }
  if (momentQuery.isError || !momentQuery.data) {
    return (
      <FullPageState
        title={t("notFoundTitle")}
        description={t("notFoundDescription")}
      />
    );
  }

  const moment = momentQuery.data;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError(t("nameRequired"));
      return;
    }
    if (dates.length === 0) {
      setFormError(t("datesRequired"));
      return;
    }
    submitMutation.mutate({
      display_name: trimmed,
      dates,
      ...(local?.participantId
        ? { participant_id: local.participantId }
        : {}),
    });
  }

  // Range mode returns one row per day in the span, including zero votes.
  // Dates mode returns only candidate days, so gaps are not zero-vote cells.
  const intersectionDates = intersectionQuery.data?.dates ?? [];
  const candidateDates =
    moment.date_mode === "dates" ? (moment.dates ?? []) : undefined;
  const total = intersectionDates[0]?.total ?? 0;
  const unanimous = intersectionDates.filter((e) => e.isUnanimous);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-5 py-8 sm:py-12">
      <header className="flex flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="eyebrow">{t("eyebrow")}</div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              {moment.title}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/"
              onClick={() => resetCreate()}
              className="text-xs text-ink-60 hover:text-ink-75"
              aria-label={t("newMoment")}
            >
              {t("newMoment")}
            </Link>
            <LanguageSwitcher />
          </div>
        </div>
        <p className="mt-1 w-full text-sm text-ink-60">
          {moment.date_mode === "dates" ? (
            <DatesModeSummary dates={candidateDates ?? []} locale={locale} />
          ) : (
            <>
              {formatShortDate(moment.date_start, locale)} —{" "}
              {formatShortDate(moment.date_end, locale)}
            </>
          )}
        </p>
      </header>

      {mode === "submit" && (
        <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="name" className="label">
              {t("displayName")}
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => drafts.setName(token, e.target.value)}
              placeholder={t("displayNamePlaceholder")}
              className="field"
              maxLength={80}
              required
            />
            {local && <p className="hint">{t("keepSameName")}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <label className="label">{t("tapDays")}</label>
            <div className="rounded-xl border border-border bg-surface p-3">
              <MonthCalendar
                minDate={moment.date_start}
                maxDate={moment.date_end}
                candidateDates={candidateDates}
                value={dates}
                onChange={(next) => drafts.setDates(token, next)}
                initialMonth={monthOf(moment.date_start)}
              />
            </div>
            <div className="hint">{t("daysSelected", { count: dates.length })}</div>
          </div>

          {(formError || submitMutation.error) && (
            <div className="alert-error">
              {formError ?? apiError(submitMutation.error)}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            {local && (
              <button
                type="button"
                onClick={() => {
                  drafts.patch(token, {
                    editing: false,
                    name: local.displayName,
                    dates: local.dates,
                  });
                  setFormError(null);
                }}
                className="btn-secondary flex-1"
              >
                {t("cancel")}
              </button>
            )}
            <button
              type="submit"
              disabled={submitMutation.isPending}
              className="btn-primary flex-1"
            >
              {submitMutation.isPending
                ? t("saving")
                : local
                  ? t("saveChanges")
                  : t("submit")}
            </button>
          </div>
        </form>
      )}

      {mode === "results" && intersectionQuery.data && (
        <>
          <section className="card flex flex-col gap-3 p-4">
            <ResultsHeader total={total} unanimousCount={unanimous.length} />
            <UnanimousChips
              dates={unanimous.map((e) => e.date)}
              onSelect={(d) => openDate(d)}
            />
            <HeatmapCalendar
              minDate={moment.date_start}
              maxDate={moment.date_end}
              entries={intersectionDates}
              candidateDates={candidateDates}
              total={total}
              onSelectDate={(d) => openDate(d)}
            />
          </section>

          <section className="card flex items-center justify-between p-4">
            <div>
              <div className="eyebrow">{t("yourSubmission")}</div>
              <div className="text-sm text-ink-75">
                {t("yourDays", {
                  name: local?.displayName ?? "",
                  count: local?.dates.length ?? 0,
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={() => drafts.setEditing(token, true)}
              className="btn-primary px-4 py-2"
            >
              {t("editMyDates")}
            </button>
          </section>
        </>
      )}

      <DayDetailDrawer
        entry={activeEntry}
        onClose={closeDate}
        onEdit={() => {
          closeDate();
          drafts.setEditing(token, true);
        }}
      />
    </main>
  );
}

function DatesModeSummary({
  dates,
  locale,
}: {
  dates: readonly string[];
  locale: string;
}) {
  const t = useTranslations("moment");
  const parts = candidateDateSpanParts(dates, locale, new Date());
  const endpoints =
    parts.end === undefined ? (
      <span className={parts.endpointClassName}>{parts.start}</span>
    ) : (
      <>
        <span className={parts.endpointClassName}>{parts.start}</span>
        {parts.separator}
        <span className={parts.endpointClassName}>{parts.end}</span>
      </>
    );
  return (
    <>
      {t("datesSummary", { count: dates.length, span: "" })}
      {endpoints}
    </>
  );
}

function ResultsHeader({
  total,
  unanimousCount,
}: {
  total: number;
  unanimousCount: number;
}) {
  const t = useTranslations("moment");
  return (
    <div>
      <div className="eyebrow">{t("overlap")}</div>
      <div className="text-sm text-ink-75">
        {total === 0
          ? t("waiting")
          : `${t("submitted", { total })} ${t("unanimous", { count: unanimousCount })}`}
      </div>
    </div>
  );
}

function FullPageState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  const t = useTranslations("moment");
  const resetCreate = useCreateDraft().resetCreated;
  return (
    <main className="relative mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-2 px-6 py-24 text-center">
      <div className="absolute right-5 top-8 sm:right-0">
        <LanguageSwitcher />
      </div>
      <h1 className="text-xl font-semibold text-ink">{title}</h1>
      {description && <p className="text-sm text-ink-60">{description}</p>}
      <Link
        href="/"
        onClick={() => resetCreate()}
        className="mt-4 text-sm font-medium text-primary hover:text-primary-dark"
      >
        {t("createNew")}
      </Link>
    </main>
  );
}
