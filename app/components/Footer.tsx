import Image from "next/image";
import Link from "next/link";

export function CoinGeckoBadge() {
  return (
    <a className="gecko-badge" href="https://www.coingecko.com/en/api">
      <span>Powered by</span>
      <Image src="/brand/coingecko-logo-white.svg" alt="CoinGecko" width={94} height={21} />
    </a>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <Link href="/" className="wordmark">Priced In</Link>
      <nav aria-label="Footer">
        <Link href="/app">Listing events</Link>
        <Link href="/#data">Data sources</Link>
      </nav>
      <CoinGeckoBadge />
    </footer>
  );
}
