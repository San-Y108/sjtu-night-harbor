import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import {
  LOCALE_COOKIE_NAME,
  THEME_COOKIE_NAME,
  normalizeLocale,
  normalizeTheme,
} from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "夜泊 Night Harbor · 交大睡眠支持",
  description:
    "把今晚安全停靠，不内疚、不清零。面向交大同学的昼夜节律洞察、睡前缓冲与晨间精力校准伙伴。",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "夜泊",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
  other: {
    google: "notranslate",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#090B12",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
  const theme = normalizeTheme(cookieStore.get(THEME_COOKIE_NAME)?.value);

  return (
    <html
      lang={locale === "en" ? "en" : "zh-CN"}
      translate="no"
      data-theme={theme}
      className="h-full antialiased notranslate"
    >
      <body className="min-h-full notranslate bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200 selection:bg-[var(--accent-amber-soft)] selection:text-[var(--text-primary)]">
        {children}
      </body>
    </html>
  );
}
