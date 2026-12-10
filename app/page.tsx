import Link from "next/link";
import { getAllEvents } from "@/lib/events";
import { formatSignedPercent, formatUtcTimestamp } from "@/lib/format";
import { Footer } from "./components/Footer";

function returnClass(value: number): string {
  if (value > 0) return "num pos";
  if (value < 0) return "num neg";
  return "num";
}

export default function HomePage() {
  const events = getAllEvents();

  return (
    <>
      <main className="main">
        <header className="site-header">
          <h1 className="site-title">Priced In</h1>
          <p className="site-subtitle">
            Solana pool price moves before vs. after official exchange listing
            notices.
          </p>
        </header>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Token</th>
                <th>Exchange</th>
                <th>Notice Time (UTC)</th>
                <th className="num">1h Before</th>
                <th className="num">1h After</th>
                <th className="num">Buys (1h Pre)</th>
                <th>Event</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.slug}>
                  <td>
                    <strong>{event.symbol}</strong>{" "}
                    <span style={{ color: "var(--muted)" }}>{event.name}</span>
                  </td>
                  <td>{event.exchange}</td>
                  <td>{formatUtcTimestamp(event.t)}</td>
                  <td className={returnClass(event.returns.pre_1h)}>
                    {formatSignedPercent(event.returns.pre_1h)}
                  </td>
                  <td className={returnClass(event.returns.post_1h)}>
                    {formatSignedPercent(event.returns.post_1h)}
                  </td>
                  <td className="num">{event.pre_hour.buys}</td>
                  <td>
                    <Link href={`/e/${event.slug}`}>View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="note">
          Buying before an announcement is not proof of prior knowledge.
        </p>
      </main>
      <Footer />
    </>
  );
}
