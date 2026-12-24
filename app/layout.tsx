import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Without the Arial it would add for the letters Inter lacks: those are the system's own, as in Arabic.
const inter = localFont({ src: "./fonts/inter-latin-wght-normal.woff2", weight: "400 700", variable: "--inter", adjustFontFallback: false });

export const metadata: Metadata = { title: "noguess" };

// Before anything is drawn, or a dark page starts with a white flash. ui/theme.ts goes on from there.
const THEME = `try { const t = localStorage.getItem("noguess-theme"); document.documentElement.classList.toggle("dark", t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches) } catch {}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>{children}</body>
    </html>
  );
}
