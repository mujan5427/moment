import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("moment");
  return (
    <main className="relative mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-2 px-6 py-24 text-center">
      <div className="absolute right-5 top-8 sm:right-0">
        <LanguageSwitcher />
      </div>
      <h1 className="text-xl font-semibold text-ink">{t("notFoundTitle")}</h1>
      <p className="text-sm text-ink-60">{t("notFoundDescription")}</p>
      <Link
        href="/"
        className="mt-4 text-sm font-medium text-primary hover:text-primary-dark"
      >
        {t("createNew")}
      </Link>
    </main>
  );
}
