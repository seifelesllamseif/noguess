import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const inter = localFont({ src: "./fonts/inter-latin-wght-normal.woff2", weight: "400 700", variable: "--inter" });

export const metadata: Metadata = { title: "noguess" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={inter.variable}><body>{children}</body></html>;
}
