import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { AppShell } from "@/components/investment-app/AppShell";
import { EventLuxuryTheme } from "@/components/investment-app/EventLuxuryTheme";
import { CustomerSurfaceTheme } from "@/components/investment-app/CustomerSurfaceTheme";
import { CustomerTableDarkTone } from "@/components/investment-app/CustomerTableDarkTone";
import { CustomerAmbientTone } from "@/components/investment-app/CustomerAmbientTone";
import { RecruitmentSurfaceTheme } from "@/components/investment-app/RecruitmentSurfaceTheme";
import { RemoteSurfaceTheme } from "@/components/investment-app/RemoteSurfaceTheme";
import { DisplayHeartbeatBridge } from "@/components/investment-app/DisplayHeartbeatBridge";
import { WinnerPersistenceBridge } from "@/components/investment-app/WinnerPersistenceBridge";
import { LuckyDrawCustomerSyncBridge } from "@/components/investment-app/LuckyDrawCustomerSyncBridge";
import { RemoteHeaderCompactFix } from "@/components/investment-app/RemoteHeaderCompactFix";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

import { Roboto_Condensed } from "next/font/google";
const robotoCondensed = Roboto_Condensed({
  variable: "--font-roboto-condensed",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "NMC – Hỗ trợ sự kiện",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Hỗ trợ sự kiện", statusBarStyle: "black-translucent" },
  description: "Ứng dụng quản lý sự kiện đầu tư và khách hàng",
  icons: {
    icon: "/icon.svg",
    apple: "/pwa/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0a1628",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${robotoCondensed.variable} antialiased`}
      >
        <AppShell>{children}</AppShell>
        <EventLuxuryTheme />
        <CustomerSurfaceTheme />
        <CustomerTableDarkTone />
        <CustomerAmbientTone />
        <RecruitmentSurfaceTheme />
        <RemoteSurfaceTheme />
        <DisplayHeartbeatBridge />
        <WinnerPersistenceBridge />
        <LuckyDrawCustomerSyncBridge />
        <RemoteHeaderCompactFix />
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
