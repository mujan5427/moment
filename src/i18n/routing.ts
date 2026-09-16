import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["zh-tw", "en-us"],
  defaultLocale: "en-us",
  localePrefix: "always",
  localeDetection: true,
});

export type AppLocale = (typeof routing.locales)[number];

/** BCP 47 tags for `lang` / `Intl` (path segments stay `zh-tw` / `en-us`). */
export function toBcp47(locale: string): string {
  return locale === "zh-tw" ? "zh-TW" : "en-US";
}
