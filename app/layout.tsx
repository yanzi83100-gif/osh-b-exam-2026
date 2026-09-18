import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "2026 職安乙級必考取訓練系統",
  description: "職業安全衛生管理乙級非官方模擬測驗、法規解析與術科計算訓練。",
  other: { "codex-preview": "development" },
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-Hant-TW"><body>{children}</body></html>;
}
