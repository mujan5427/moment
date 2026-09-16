"use client";

import { useTranslations } from "next-intl";
import { getApiErrorCode } from "@/lib/api";

/** Map API / known validation failures onto message-file strings. */
export function useApiErrorMessage() {
  const t = useTranslations("errors");

  return (err: unknown): string => {
    const code = getApiErrorCode(err);
    switch (code) {
      case "display_name_taken":
        return t("displayNameTaken");
      case "moment_not_found":
        return t("momentNotFound");
      case "participant_not_found":
        return t("participantNotFound");
      case "invalid_request":
        return t("invalidInput");
      default:
        break;
    }

    if (err instanceof Error) {
      switch (err.message) {
        case "title is required":
          return t("titleRequired");
        case "date_start must be on or before date_end":
          return t("dateRange");
        default:
          break;
      }
    }

    return t("requestFailed");
  };
}
