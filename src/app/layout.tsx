import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { BottomNav } from "@/components/BottomNav";
import { PiProvider } from "@/components/Providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PiGigs — Micro-tasks paid in π",
  description:
    "Mobile-first micro-tasks & local services marketplace paid in Pi. Built for Pi Next Hackathon 2026.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <PiProvider>
          <div className="pg-shell">
            {children}
            <Suspense fallback={null}>
              <BottomNav />
            </Suspense>
          </div>
        </PiProvider>
      </body>
    </html>
  );
}
