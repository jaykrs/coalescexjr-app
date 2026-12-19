import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CookieBanner } from "@/components/consent/CookieBanner";
import { OptionalScripts } from "@/components/consent/OptionalScripts";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://coalescexjr.com";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: "CoalesceX Jr | Live classes for curious kids", template: "%s | CoalesceX Jr" },
  description: "Small live classes, friendly instructors and progress parents can see. Coding, maths, English and science for Grades 1 to 10.",
  icons: { icon: "/icon.svg" },
  openGraph: { siteName: "CoalesceX Jr", type: "website", url: appUrl },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#1E2A78", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap" />
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">Skip to content</a>
        {children}
        <CookieBanner />
        <OptionalScripts />
      </body>
    </html>
  );
}
