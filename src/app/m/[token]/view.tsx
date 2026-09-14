"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DayDetailDrawer } from "@/components/DayDetailDrawer";
import { HeatmapCalendar } from "@/components/HeatmapCalendar";
import { MonthCalendar } from "@/components/MonthCalendar";
import { UnanimousChips } from "@/components/UnanimousChips";
import { api, qk } from "@/lib/api";
import { formatShortDate, monthOf } from "@/lib/calendar";
import {
  getLocalParticipant,
  setLocalParticipant,
  type LocalParticipant,
} from "@/lib/localParticipant";
import type { SubmitAvailabilityInput } from "@/lib/validators/moment";
import { useUiStore } from "@/lib/uiStore";

interface MomentViewProps {
  token: string;
}

type Mode = "loading" | "submit" | "results";

export function MomentView({ token }: MomentViewProps) {
  const queryClient = useQueryClient();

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

  // Local form state.
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [dates, setDates] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  // Whenever the persisted local submission changes, seed the form with it.
  useEffect(() => {
    if (local) {
      setName(local.displayName);
      setDates(local.dates);
    }
  }, [local]);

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
      setEditing(false);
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
    return <FullPageState title="Loading…" />;
  }
  if (momentQuery.isError || !momentQuery.data) {
    return (
      <FullPageState
        title="Moment not found"
        description="This invite link doesn't seem to work. Double-check the URL or ask whoever shared it."
      />
    );
  }

  const moment = momentQuery.data;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError("Enter your name so people know it's you.");
      return;
    }
    if (dates.length === 0) {
      setFormError("Pick at least one day you're available.");
      return;
    }
    submitMutation.mutate({
      display_name: trimmed,
      dates,
    });
  }

  // Derived heatmap stats. The backend returns one entry per calendar day
  // in [date_start, date_end] even when nobody has voted, so `total`
  // (participants with SUBMITTED status) is consistent across every entry.
  const intersectionDates = intersectionQuery.data?.dates ?? [];
  const total = intersectionDates[0]?.total ?? 0;
  const unanimous = intersectionDates.filter((e) => e.isUnanimous);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-5 py-8 sm:py-12">
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-indigo-600">
            Moment
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {moment.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {formatShortDate(moment.date_start)} — {formatShortDate(moment.date_end)}
          </p>
        </div>
        <Link
          href="/"
          className="text-xs text-slate-500 hover:text-slate-700"
          aria-label="New moment"
        >
          New moment
        </Link>
      </header>

      {mode === "submit" && (
        <form
          onSubmit={onSubmit}
          className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="name" className="text-sm font-medium text-slate-800">
              Your display name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Alex"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              maxLength={80}
              required
            />
            {local && (
              <p className="text-xs text-slate-500">
                Keep the same name to update your existing submission.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-slate-800">
              Tap the days you&apos;re available
            </label>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <MonthCalendar
                minDate={moment.date_start}
                maxDate={moment.date_end}
                value={dates}
                onChange={setDates}
                initialMonth={monthOf(moment.date_start)}
              />
            </div>
            <div className="text-xs text-slate-500">
              {dates.length === 0
                ? "No days selected yet."
                : `${dates.length} day${dates.length === 1 ? "" : "s"} selected.`}
            </div>
          </div>

          {(formError || submitMutation.error) && (
            <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
              {formError ?? (submitMutation.error as Error).message}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            {local && (
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setFormError(null);
                  setName(local.displayName);
                  setDates(local.dates);
                }}
                className="flex-1 rounded-xl bg-slate-100 py-3 text-sm font-medium text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={submitMutation.isPending}
              className="flex-1 rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-indigo-400"
            >
              {submitMutation.isPending
                ? "Saving…"
                : local
                  ? "Save changes"
                  : "Submit availability"}
            </button>
          </div>
        </form>
      )}

      {mode === "results" && intersectionQuery.data && (
        <>
          <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <ResultsHeader
              total={total}
              unanimousCount={unanimous.length}
            />
            <UnanimousChips
              dates={unanimous.map((e) => e.date)}
              onSelect={(d) => openDate(d)}
            />
            <HeatmapCalendar
              minDate={moment.date_start}
              maxDate={moment.date_end}
              entries={intersectionDates}
              total={total}
              onSelectDate={(d) => openDate(d)}
            />
          </section>

          <section className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Your submission
              </div>
              <div className="text-sm text-slate-800">
                {local?.displayName} — {local?.dates.length ?? 0} day
                {(local?.dates.length ?? 0) === 1 ? "" : "s"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Edit my dates
            </button>
          </section>
        </>
      )}

      <DayDetailDrawer
        entry={activeEntry}
        onClose={closeDate}
        onEdit={() => {
          closeDate();
          setEditing(true);
        }}
      />
    </main>
  );
}

function ResultsHeader({
  total,
  unanimousCount,
}: {
  total: number;
  unanimousCount: number;
}) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Overlap
      </div>
      <div className="text-sm text-slate-800">
        {total === 0
          ? "Waiting for the first submission."
          : `${total} ${total === 1 ? "person has" : "people have"} submitted. ${
              unanimousCount > 0
                ? `${unanimousCount} day${
                    unanimousCount === 1 ? " works" : "s work"
                  } for everyone.`
                : "No day works for everyone yet."
            }`}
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
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-2 px-6 py-24 text-center">
      <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
      {description && <p className="text-sm text-slate-600">{description}</p>}
      <Link
        href="/"
        className="mt-4 text-sm font-medium text-indigo-600 hover:text-indigo-500"
      >
        Create a new moment
      </Link>
    </main>
  );
}
