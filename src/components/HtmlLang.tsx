"use client";

import { useEffect } from "react";
import { toBcp47 } from "@/i18n/routing";

/** Keep `<html lang>` in sync when the locale segment changes. */
export function HtmlLang({ locale }: { locale: string }) {
  useEffect(() => {
    document.documentElement.lang = toBcp47(locale);
  }, [locale]);
  return null;
}
