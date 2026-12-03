import type { Metadata } from "next";
import "@fontsource-variable/vazirmatn";
import "./globals.css";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "اپراتور هوشمند فروش | دموی آنلاین اینسترومنت",
  description: "طرح مفهومی غیررسمی برای تبدیل استعلام فنی به پیشنهاد، پیش‌فاکتور و پیگیری فروش.",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
  openGraph: { title: "اپراتور هوشمند فروش ابزار دقیق", description: "از استعلام مبهم تا پیشنهاد مستند و پیش‌فاکتور در چند دقیقه", images: ["/og.png"] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
