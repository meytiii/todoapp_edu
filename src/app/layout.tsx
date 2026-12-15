import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "برمک | برنامه ریزی و مدیریت کارها",
  description: "اداره کل آموزش و پرورش استان همدان",
  icons: { icon: "/icons/icon-192x192.png" },
  other: { "text-scale": "scale" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
