"use client";

import { useEffect } from "react";
import { formatLongDate } from "@/lib/calendar";
import type { IntersectionDate } from "@/lib/intersection";

interface DayDetailDrawerProps {
  entry: IntersectionDate | null;
  onClose: () => void;
  onEdit: () => void;
}

/**
 * Bottom sheet showing which named participants voted for a given day and
 * which submitted participants didn't. On desktop it renders as a centered
 * modal via the same overlay.
 */
export function DayDetailDrawer({ entry, onClose, onEdit }: DayDetailDrawerProps) {
  const open = Boolean(entry);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!entry) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Details for ${entry.date}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-sm text-slate-500">
              {entry.isUnanimous ? "Everyone can make it" : "Availability"}
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              {formatLongDate(entry.date)}
            </h2>
            <div className="mt-1 text-sm text-slate-600">
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                  entry.isUnanimous
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {entry.count} of {entry.total} available
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <NameList
            title="Available"
            emptyLabel="Nobody yet"
            names={entry.voters}
            tone="positive"
          />
          <NameList
            title="Unavailable"
            emptyLabel={entry.total === 0 ? "No submissions yet" : "Everyone is in"}
            names={entry.nonVoters}
            tone="muted"
          />
        </div>

        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl bg-slate-100 py-3 text-sm font-medium text-slate-800 hover:bg-slate-200"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="flex-1 rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Edit my dates
          </button>
        </div>
      </div>
    </div>
  );
}

function NameList({
  title,
  names,
  emptyLabel,
  tone,
}: {
  title: string;
  names: string[];
  emptyLabel: string;
  tone: "positive" | "muted";
}) {
  return (
    <div>
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title} ({names.length})
      </div>
      {names.length === 0 ? (
        <div className="text-sm text-slate-400">{emptyLabel}</div>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {names.map((n) => (
            <li
              key={n}
              className={
                tone === "positive"
                  ? "rounded-full bg-emerald-50 px-2.5 py-1 text-sm text-emerald-800"
                  : "rounded-full bg-slate-100 px-2.5 py-1 text-sm text-slate-600"
              }
            >
              {n}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
