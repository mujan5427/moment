import { getApiErrorCode } from "./api.ts";

/** Message-file keys under `errors` for a failed API or form validation. */
export type ApiErrorMessageKey =
  | "displayNameTaken"
  | "momentNotFound"
  | "participantNotFound"
  | "invalidInput"
  | "titleRequired"
  | "dateRange"
  | "requestFailed";

export function apiErrorMessageKey(err: unknown): ApiErrorMessageKey {
  const code = getApiErrorCode(err);
  switch (code) {
    case "display_name_taken":
      return "displayNameTaken";
    case "moment_not_found":
      return "momentNotFound";
    case "participant_not_found":
      return "participantNotFound";
    case "invalid_request":
      return "invalidInput";
    default:
      break;
  }

  if (err instanceof Error) {
    switch (err.message) {
      case "title is required":
        return "titleRequired";
      case "date_start must be on or before date_end":
        return "dateRange";
      default:
        break;
    }
  }

  return "requestFailed";
}
