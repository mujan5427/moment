"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, type CreateMomentResponse } from "@/lib/api";
import { addDaysIso, todayIso } from "@/lib/calendar";
import {
  createMomentSchema,
  type CreateMomentInput,
} from "@/lib/validators/moment";

export default function HomePage() {
  const [title, setTitle] = useState("");
  const [dateStart, setDateStart] = useState(() => todayIso());
  const [dateEnd, setDateEnd] = useState(() => addDaysIso(todayIso(), 13));
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<
    (CreateMomentResponse & { title: string; date_start: string; date_end: string }) | null
  >(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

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
    mutationFn: (input: CreateMomentInput) => api.createMoment(input),
    onSuccess: async (moment, variables) => {
      setCreated({
        ...moment,
        title: variables.title,
        date_start: variables.date_start,
        date_end: variables.date_end,
      });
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

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = createMomentSchema.safeParse({
      title,
      date_start: dateStart,
      date_end: dateEnd,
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
        <div
          aria-live="polite"
          aria-atomic="true"
          className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4 sm:top-6"
        >
          <div
            role="status"
            className={`rounded-full bg-slate-900/90 px-4 py-2 text-sm font-medium text-white shadow-lg ring-1 ring-black/5 transition-all duration-200 ease-out ${
              toastVisible
                ? "translate-y-0 opacity-100"
                : "pointer-events-none -translate-y-2 opacity-0"
            }`}
          >
            已複製連結
          </div>
        </div>
        <header>
          <div className="text-sm font-medium text-indigo-600">Moment created</div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            {created.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {created.date_start} → {created.date_end}
          </p>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Share this link
          </label>
          <div className="mt-2 flex items-center gap-2">
            <input
              readOnly
              value={created.invite_url}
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
            href={`/m/${created.invite_token}`}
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
            maxLength={200}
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
      </form>
    </main>
  );
}
