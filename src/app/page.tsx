"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { api, USE_MOCK } from "@/lib/api";
import { addDaysIso, todayIso } from "@/lib/date";
import type { CreateMomentInput, Moment } from "@/lib/schemas";
import { createMomentInputSchema } from "@/lib/schemas";

export default function HomePage() {
  const [title, setTitle] = useState("");
  const [dateStart, setDateStart] = useState(() => todayIso());
  const [dateEnd, setDateEnd] = useState(() => addDaysIso(todayIso(), 13));
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<Moment | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  const inviteUrl = useMemo(() => {
    if (!created) return "";
    if (typeof window !== "undefined") {
      return `${window.location.origin}/m/${created.token}`;
    }
    return `/m/${created.token}`;
  }, [created]);

  const createMutation = useMutation({
    mutationFn: (input: CreateMomentInput) => api.createMoment(input),
    onSuccess: async (moment) => {
      setCreated(moment);
      try {
        const url = `${window.location.origin}/m/${moment.token}`;
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url);
          setCopyState("copied");
        }
      } catch {
        setCopyState("error");
      }
    },
  });

  async function copyLink() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = createMomentInputSchema.safeParse({
      title,
      dateStart,
      dateEnd,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    createMutation.mutate(parsed.data);
  }

  if (created) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-5 py-10 sm:py-16">
        <header>
          <div className="text-sm font-medium text-indigo-600">Moment created</div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            {created.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {created.dateStart} → {created.dateEnd}
          </p>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Share this link
          </label>
          <div className="mt-2 flex items-center gap-2">
            <input
              readOnly
              value={inviteUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 truncate rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"
            />
            <button
              type="button"
              onClick={copyLink}
              className="rounded-xl bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              {copyState === "copied" ? "Copied!" : "Copy"}
            </button>
          </div>
          {copyState === "error" && (
            <p className="mt-2 text-xs text-rose-600">
              Couldn&apos;t copy automatically. Select the link above and copy it.
            </p>
          )}
          <p className="mt-3 text-xs text-slate-500">
            There&apos;s no login. Anyone with the link can vote — keep the link
            so you can come back to check the results.
          </p>
        </section>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href={`/m/${created.token}`}
            className="flex-1 rounded-xl bg-slate-900 py-3 text-center text-sm font-medium text-white hover:bg-slate-800"
          >
            Open the moment
          </Link>
          <button
            type="button"
            onClick={() => {
              setCreated(null);
              setTitle("");
              setCopyState("idle");
            }}
            className="flex-1 rounded-xl bg-white py-3 text-center text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
          >
            Create another
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-5 py-10 sm:py-16">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Moment
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Find a date that works for everyone. No login — just create a moment,
          share the link, and see the overlap.
        </p>
        {USE_MOCK && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
            Running in mock mode — data lives in this browser only.
          </p>
        )}
      </header>

      <form
        onSubmit={onSubmit}
        className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="title" className="text-sm font-medium text-slate-800">
            What are we planning?
          </label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Team offsite, Sunday brunch, board game night…"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            maxLength={120}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="start" className="text-sm font-medium text-slate-800">
              Vote from
            </label>
            <input
              id="start"
              type="date"
              value={dateStart}
              onChange={(e) => setDateStart(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="end" className="text-sm font-medium text-slate-800">
              Vote to
            </label>
            <input
              id="end"
              type="date"
              value={dateEnd}
              min={dateStart}
              onChange={(e) => setDateEnd(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              required
            />
          </div>
        </div>

        {(formError || createMutation.error) && (
          <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
            {formError ?? (createMutation.error as Error).message}
          </div>
        )}

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-indigo-400"
        >
          {createMutation.isPending
            ? "Creating…"
            : "Create moment & copy link"}
        </button>

        <p className="text-xs text-slate-500">
          Only calendar days — no time slots or durations.
        </p>
      </form>
    </main>
  );
}
