import type { Metadata, Viewport } from "next";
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
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#090B12",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200 selection:bg-[var(--accent-amber-soft)] selection:text-[var(--text-primary)]">
        {children}
      </body>
    </html>
  );
}
