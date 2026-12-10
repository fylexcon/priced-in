import type { Metadata } from "next";
import { Footer } from "./components/Footer";
import "./globals.css";

export const metadata: Metadata = {
  title: "Priced In — Upbit Solana Listing Moves",
  description:
    "Did Solana DEX prices move before or after Upbit's official listing notices?",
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
