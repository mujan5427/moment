"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { api } from "@/lib/api";
import { useCreateDraft } from "@/lib/drafts";
import { addLocalCreated } from "@/lib/localCreated";
import { useApiErrorMessage } from "@/lib/useApiErrorMessage";
import { createMomentSchema } from "@/lib/validators/moment";
import { Link } from "@/i18n/navigation";

export default function HomePage() {
  const t = useTranslations("create");
  const te = useTranslations("errors");
  const apiError = useApiErrorMessage();
  const {
    title,
    dateStart,
    dateEnd,
    created,
    copyState,
    setTitle,
    setDateStart,
    setDateEnd,
    setCreated,
    setCopyState,
    resetCreated,
  } = useCreateDraft();
  const [formError, setFormError] = useState<string | null>(null);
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
    mutationFn: (input: Parameters<typeof api.createMoment>[0]) =>
      api.createMoment(input),
    onSuccess: async (moment, variables) => {
      addLocalCreated({
        momentId: moment.id,
        inviteToken: moment.invite_token,
        title: variables.title,
        createdAt: new Date().toISOString(),
      });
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
      const issue = parsed.error.issues[0];
      if (issue?.path[0] === "title") {
        setFormError(te("titleRequired"));
        return;
      }
      if (issue?.path[0] === "date_end" || issue?.path[0] === "date_start") {
        setFormError(te("dateRange"));
        return;
      }
      setFormError(te("invalidInput"));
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
              {created.date_start} → {created.date_end}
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
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("placeholder")}
            className="field"
            maxLength={200}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="start" className="label">
              {t("voteFrom")}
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
              {t("voteTo")}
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
            {formError ?? apiError(createMutation.error)}
          </div>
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
