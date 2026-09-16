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
            className={`rounded-full bg-success px-4 py-2 text-sm font-medium text-ink shadow-lg ring-1 ring-success-ink/10 transition-all duration-200 ease-out ${
              toastVisible
                ? "translate-y-0 opacity-100"
                : "pointer-events-none -translate-y-2 opacity-0"
            }`}
          >
            已複製連結
          </div>
        </div>
        <header>
          <div className="text-sm font-medium text-success">Moment created</div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            {created.title}
          </h1>
          <p className="mt-1 text-sm text-ink-60">
            {created.date_start} → {created.date_end}
          </p>
        </header>

        <section className="card p-4">
          <label className="eyebrow">
            Share this link
          </label>
          <div className="mt-2 flex items-center gap-2">
            <input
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
              {copyState === "copied" ? "Copied!" : "Copy"}
            </button>
          </div>
          {copyState === "error" && (
            <p className="mt-2 text-xs text-error">
              Couldn&apos;t copy automatically. Select the link above and copy it.
            </p>
          )}
          <p className="hint mt-3">
            There&apos;s no login. Anyone with the link can vote — keep the link
            so you can come back to check the results.
          </p>
        </section>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href={`/m/${created.invite_token}`}
            className="btn-primary flex-1"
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
            className="btn-outline flex-1"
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
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Moment
        </h1>
        <p className="mt-1 text-sm text-ink-60">
          Find a date that works for everyone. No login — just create a moment,
          share the link, and see the overlap.
        </p>
      </header>

      <form
        onSubmit={onSubmit}
        className="card flex flex-col gap-4 p-5"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="title" className="label">
            What are we planning?
          </label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Team offsite, Sunday brunch, board game night…"
            className="field"
            maxLength={200}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="start" className="label">
              Vote from
            </label>
            <input
              id="start"
              type="date"
              value={dateStart}
              onChange={(e) => setDateStart(e.target.value)}
              className="field"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="end" className="label">
              Vote to
            </label>
            <input
              id="end"
              type="date"
              value={dateEnd}
              min={dateStart}
              onChange={(e) => setDateEnd(e.target.value)}
              className="field"
              required
            />
          </div>
        </div>

        {(formError || createMutation.error) && (
          <div className="alert-error">
            {formError ?? (createMutation.error as Error).message}
          </div>
        )}

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="btn-primary w-full"
        >
          {createMutation.isPending
            ? "Creating…"
            : "Create moment & copy link"}
        </button>
      </form>
    </main>
  );
}
