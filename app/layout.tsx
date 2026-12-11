import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import { ViewTransition } from "react";
import { resolveSiteOrigin } from "@/lib/share.mjs";
import { Footer } from "./components/Footer";
import { MotionRoot } from "./components/MotionRoot";
import "./globals.css";

const inter = localFont({ src: "./fonts/inter.woff2", weight: "100 900", variable: "--font-inter" });
const mono = localFont({ src: "./fonts/roboto-mono.woff2", weight: "100 700", variable: "--font-roboto-mono" });

const siteOrigin = resolveSiteOrigin();

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: "Priced In — Upbit Solana Listing Moves",
  description:
    "Did Solana DEX prices move before or after Upbit spot listing archive detection?",
  openGraph: {
    siteName: "Priced In",
    type: "website",
    title: "Priced In — Upbit Solana Listing Moves",
    description:
      "Did Solana DEX prices move before or after Upbit spot listing archive detection?",
  },
  twitter: {
    card: "summary_large_image",
    title: "Priced In — Upbit Solana Listing Moves",
    description:
      "Did Solana DEX prices move before or after Upbit spot listing archive detection?",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${mono.variable}`}>
        <div className="container">
          <a className="skip-link" href="#main">Skip to content</a>
          <header className="topbar">
            <Link href="/" className="wordmark">Priced In</Link>
            <nav aria-label="Site">
              <Link href="/#how-it-works" className="nav-optional">How it works</Link>
              <Link href="/methodology">Methodology</Link>
              <Link href="/#faq" className="nav-optional">FAQ</Link>
              <Link href="/app" className="nav-cta">Events <span aria-hidden="true">→</span></Link>
            </nav>
          </header>
          <ViewTransition default="page-fade">
            <div className="main-wrap">{children}</div>
          </ViewTransition>
          <Footer />
          <MotionRoot />
        </div>
      </body>
    </html>
  );
}
