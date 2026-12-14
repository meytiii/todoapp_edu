import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "سامانه مدیریت کارها و وظایف سازمانی",
  description: "اداره کل آموزش و پرورش استان همدان",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
