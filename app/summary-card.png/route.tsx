// Dataset headline card for posting on X: 1200x675 PNG, built at build time from the committed data.
import { ImageResponse } from "next/og";
import archiveSnapshot from "@/data/snapshot.json";
import { getExclusions, getPrimaryEvents } from "@/lib/events";
import { buildHeadline } from "@/lib/headline.mjs";
import { computeExactHourSensitivity } from "@/lib/sensitivity.mjs";
import { formatUtc } from "@/lib/live.mjs";
import { resolveSiteOrigin } from "@/lib/share.mjs";

export const dynamic = "force-static";

const muted = "#50617d";

function Metric({ label, value, color, exact }: { label: string; value: string; color: string; exact: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, background: "#ffffff", border: "1px solid #cbd5e7", borderRadius: 4, padding: "22px 28px" }}>
      <div style={{ display: "flex", fontSize: 20, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>{label}</div>
      <div style={{ display: "flex", fontSize: 84, fontWeight: 800, color, marginTop: 4, letterSpacing: "-0.03em" }}>{value}</div>
      {exact && <div style={{ display: "flex", fontSize: 23, color: muted, marginTop: 8 }}>{exact}</div>}
    </div>
  );
}

export function GET() {
  const events = getPrimaryEvents();
  const h = buildHeadline(events);
  const { strict } = computeExactHourSensitivity(events);
  const exact = (value: string) => strict.pairs ? `Exact 60m median · ${strict.pairs} pairs · ${value}` : "";
  const host = new URL(resolveSiteOrigin()).host;
  const tone = (text: string) => (text.startsWith("+") ? "#204aea" : text.startsWith("-") ? "#b22c1a" : "#334664");

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f2f6ff", color: "#101e3a", padding: "44px 56px 38px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ display: "flex", fontSize: 18, fontWeight: 700, letterSpacing: "0.09em", color: "#1944d2", background: "#e3ebff", border: "1px solid #9daec9", borderRadius: 4, padding: "7px 18px" }}>PRICED IN</div>
            <div style={{ display: "flex", fontSize: 20, color: muted }}>Upbit listings × Solana DEX prices</div>
          </div>
          <div style={{ display: "flex", fontSize: 18, color: muted }}>Data built {formatUtc(archiveSnapshot.built_at, { time: false })}</div>
        </div>

        <div style={{ display: "flex", fontSize: 46, fontWeight: 700, lineHeight: 1.2, letterSpacing: "-0.02em" }}>{h.claim}</div>

        <div style={{ display: "flex", gap: 20 }}>
          <Metric label="Median at the 1h cutoff before" value={h.preText} color={tone(h.preText)} exact={exact(strict.preText)} />
          <Metric label="Median at the 1h cutoff after" value={h.postText} color={tone(h.postText)} exact={exact(strict.postText)} />
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 18, color: muted }}>
          <div style={{ display: "flex" }}>
            {h.pairs} paired events of {h.events} · {h.events + getExclusions().excluded.filter((x) => !(x as { exchange?: string }).exchange).length} archived Upbit notices screened · {host}
          </div>
          <div style={{ display: "flex", color: "#1944d2", fontWeight: 600 }}>Powered by CoinGecko API</div>
        </div>
      </div>
    ),
    { width: 1200, height: 675 }
  );
}
