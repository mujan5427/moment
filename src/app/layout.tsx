import type { Viewport } from "next";
import { getLocale } from "next-intl/server";
import { Providers } from "@/components/Providers";
import { toBcp47 } from "@/i18n/routing";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FF850E",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();

  return (
    <html lang={toBcp47(locale)} suppressHydrationWarning>
      <body className="min-h-screen bg-surface text-ink antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
