import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import { resolveSiteOrigin } from "@/lib/share.mjs";
import { Footer } from "./components/Footer";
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
              <Link href="/#methodology">Methodology</Link>
              <Link href="/app">Explore events <span aria-hidden="true">↗</span></Link>
            </nav>
          </header>
          <div className="main-wrap">{children}</div>
          <Footer />
        </div>
      </body>
    </html>
  );
}
