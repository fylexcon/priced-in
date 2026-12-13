import Image from "next/image";
import Link from "next/link";
import { COINGECKO_API_URL, REPO_URL } from "@/lib/site";
import { getAllEvents } from "@/lib/events";
import { Contours } from "./Art";

export function CoinGeckoBadge() {
  return (
    <a className="gecko-badge" href={COINGECKO_API_URL} target="_blank" rel="noopener noreferrer">
      <span>Powered by</span>
      <Image loading="eager" src="/brand/coingecko-logo-white.svg" alt="CoinGecko" width={94} height={21} />
    </a>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <Contours events={getAllEvents()} lines={7} className="footer-contours" />
      <div className="footer-top">
        <div className="footer-brand">
          <Link href="/" className="wordmark">Priced In</Link>
          <p>Solana DEX moves around Upbit spot listing notices, measured from the CryptoListing.ws notice archive.</p>
          <CoinGeckoBadge />
        </div>
        <nav aria-label="Footer" className="footer-cols">
          <div>
            <p className="footer-head">Product</p>
            <Link href="/app">Listing events</Link>
            <Link href="/#how-it-works">How it works</Link>
            <Link href="/#faq">FAQ</Link>
            <Link href="/#feedback">Feedback</Link>
          </div>
          <div>
            <p className="footer-head">Trust</p>
            <Link href="/methodology">Methodology</Link>
            <Link href="/methodology#data-sources">Data sources</Link>
            <Link href="/methodology#status">Status &amp; changelog</Link>
            {REPO_URL && <a href={REPO_URL} target="_blank" rel="noopener noreferrer">GitHub <span aria-hidden="true">↗</span></a>}
          </div>
        </nav>
      </div>
      <p className="footer-disclaimer">
        Not financial advice. Priced In describes the timing of past price moves and trades; it does not predict
        prices or recommend trades. Buying before an announcement is not proof of prior knowledge. Market data by{" "}
        <a href={COINGECKO_API_URL} target="_blank" rel="noopener noreferrer">CoinGecko API</a>.
      </p>
    </footer>
  );
}
