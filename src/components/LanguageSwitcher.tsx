"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";

const LABEL_KEY: Record<AppLocale, "zhTw" | "enUs"> = {
  "zh-tw": "zhTw",
  "en-us": "enUs",
};

/**
 * Compact top-right locale control: current `中文` / `EN`, opens to pick either.
 * Muted ink + thin border so it does not compete with the orange primary CTA.
 */
export function LanguageSwitcher() {
  const t = useTranslations("language");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function select(next: AppLocale) {
    setOpen(false);
    if (next === locale) return;
    router.replace(pathname, { locale: next, scroll: false });
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink-75 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={t("label")}
        onClick={() => setOpen((v) => !v)}
      >
        {t(LABEL_KEY[locale])}
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label={t("label")}
          className="absolute right-0 z-30 mt-1 min-w-[4.5rem] overflow-hidden rounded-xl border border-border bg-surface py-1 shadow-sm"
        >
          {routing.locales.map((item) => (
            <li key={item} role="option" aria-selected={item === locale}>
              <button
                type="button"
                className={`block w-full px-3 py-1.5 text-left text-xs font-medium focus-visible:outline-none focus-visible:bg-subtle ${
                  item === locale
                    ? "text-ink"
                    : "text-ink-75 hover:bg-subtle"
                }`}
                onClick={() => select(item)}
              >
                {t(LABEL_KEY[item])}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
