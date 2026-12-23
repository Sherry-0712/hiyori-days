import type { Metadata, Viewport } from "next";
import { Shell } from "@/components/layout/shell";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "日和町 Hiyori Days", template: "%s｜日和町" },
  description: "把平凡的每一天，過成喜歡的模樣。",
  applicationName: "日和町",
  appleWebApp: { capable: true, title: "日和町", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#F8F5EC", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="zh-Hant-TW"><body><Shell>{children}</Shell></body></html>;
}
