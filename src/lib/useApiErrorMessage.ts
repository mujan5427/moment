"use client";

import { useTranslations } from "next-intl";
import { apiErrorMessageKey } from "@/lib/apiErrorMessage";

/** Map API / known validation failures onto message-file strings. */
export function useApiErrorMessage() {
  const t = useTranslations("errors");

  return (err: unknown): string => t(apiErrorMessageKey(err));
}
