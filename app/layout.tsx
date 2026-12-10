import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Priced In",
  description:
    "Solana pool price moves before and after official exchange listing notices.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <div className="container">{children}</div>
      </body>
    </html>
  );
}
