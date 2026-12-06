import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CampusAssist — Parul University Student Helpdesk",
  description:
    "AI-powered student helpdesk frontend prototype for Parul University.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-slate-50 font-sans text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
