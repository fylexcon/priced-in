import type { Metadata } from "next";
import { resolveSiteOrigin } from "@/lib/share.mjs";
import { Footer } from "./components/Footer";
import "./globals.css";

const siteOrigin = resolveSiteOrigin();

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: "Priced In — Upbit Solana Listing Moves",
  description:
    "Did Solana DEX prices move before or after Upbit's official listing notices?",
  openGraph: {
    siteName: "Priced In",
    type: "website",
    title: "Priced In — Upbit Solana Listing Moves",
    description:
      "Did Solana DEX prices move before or after Upbit's official listing notices?",
  },
  twitter: {
    card: "summary_large_image",
    title: "Priced In — Upbit Solana Listing Moves",
    description:
      "Did Solana DEX prices move before or after Upbit's official listing notices?",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <div className="container">
          <div className="main-wrap">{children}</div>
          <Footer />
        </div>
      </body>
    </html>
  );
}
