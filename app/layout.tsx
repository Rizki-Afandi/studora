import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus_Jakarta_Sans, Literata, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/src/ui/layout/AppShell";
import { AssistantPanel } from "@/components/assistant/AssistantPanel";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const literata = Literata({
  variable: "--font-serif",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "AI Study Partner — LMS Cerdas Mahasiswa",
  description:
    "Platform belajar pintar dengan Asisten AI untuk mahasiswa Indonesia",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      data-theme="light"
      data-theme-preference="light"
      lang="id"
      className={`${plusJakartaSans.variable} ${literata.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--kertas)] text-[var(--tinta)]">
        <Suspense
          fallback={<div className="min-h-screen bg-[var(--kertas)]" />}
        >
          <AppShell>{children}</AppShell>
          <AssistantPanel />
        </Suspense>
      </body>
    </html>
  );
}
