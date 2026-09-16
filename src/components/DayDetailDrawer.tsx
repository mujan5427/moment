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
      className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Details for ${entry.date}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl bg-surface p-5 shadow-xl sm:rounded-2xl"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-divider sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-sm text-ink-60">
              {entry.isUnanimous ? "Everyone can make it" : "Availability"}
            </div>
            <h2 className="text-lg font-semibold text-ink">
              {formatLongDate(entry.date)}
            </h2>
            <div className="mt-1 text-sm text-ink-60">
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                  entry.isUnanimous
                    ? "bg-success text-ink"
                    : "bg-success-wash text-success-ink"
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
            className="rounded-full p-2 text-ink-60 hover:bg-subtle"
          >
            ✕
          </button>
        </div>

        <div className="mt-5 space-y-4 border-t border-divider pt-4">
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
            className="btn-secondary flex-1"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="btn-primary flex-1"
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
      <div className="eyebrow mb-2">
        {title} ({names.length})
      </div>
      {names.length === 0 ? (
        <div className="text-sm text-ink-45">{emptyLabel}</div>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {names.map((n) => (
            <li
              key={n}
              className={
                tone === "positive"
                  ? "rounded-full bg-success-wash px-2.5 py-1 text-sm text-success-ink"
                  : "rounded-full bg-subtle px-2.5 py-1 text-sm text-ink-60"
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
