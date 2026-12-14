import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "برمک | برنامه ریزی و مدیریت کارها",
  description: "اداره کل آموزش و پرورش استان همدان",
  icons: { icon: "/images/favicon-192.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
