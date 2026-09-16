import type messages from "../../messages/en-us.json";

declare module "next-intl" {
  interface AppConfig {
    Locale: "zh-tw" | "en-us";
    Messages: typeof messages;
  }
}
