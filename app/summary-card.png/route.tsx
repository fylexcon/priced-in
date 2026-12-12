// Dataset headline card for posting on X: 1200x675 PNG, built at build time from the committed data.
import { ImageResponse } from "next/og";
import archiveSnapshot from "@/data/snapshot.json";
import { getAllEvents } from "@/lib/events";
import { buildHeadline } from "@/lib/headline.mjs";
import { formatUtc } from "@/lib/live.mjs";
import { getDatasetStatus } from "../components/DatasetStatus";
import { resolveSiteOrigin } from "@/lib/share.mjs";

export const dynamic = "force-static";

const muted = "#ada2ba";

function Metric({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, background: "#15111f", border: "1px solid #302640", borderRadius: 16, padding: "22px 28px" }}>
      <div style={{ display: "flex", fontSize: 20, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>{label}</div>
      <div style={{ display: "flex", fontSize: 84, fontWeight: 800, color, marginTop: 4, letterSpacing: "-0.03em" }}>{value}</div>
    </div>
  );
}

export function GET() {
  const h = buildHeadline(getAllEvents());
  const host = new URL(resolveSiteOrigin()).host;
  const tone = (text: string) => (text.startsWith("+") ? "#78eeb9" : text.startsWith("-") ? "#ff8d9f" : "#dcd3e7");

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0b0911", color: "#f8f5ff", padding: "44px 56px 38px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ display: "flex", fontSize: 18, fontWeight: 700, letterSpacing: "0.09em", color: "#d7c4ff", background: "#201830", border: "1px solid #433653", borderRadius: 999, padding: "7px 18px" }}>PRICED IN</div>
            <div style={{ display: "flex", fontSize: 20, color: muted }}>Upbit listings × Solana DEX prices</div>
          </div>
          <div style={{ display: "flex", fontSize: 18, color: muted }}>Data built {formatUtc(archiveSnapshot.built_at, { time: false })}</div>
        </div>

        <div style={{ display: "flex", fontSize: 46, fontWeight: 700, lineHeight: 1.2, letterSpacing: "-0.02em" }}>{h.claim}</div>

        <div style={{ display: "flex", gap: 20 }}>
          <Metric label="Median at the 1h cutoff before" value={h.preText} color={tone(h.preText)} />
          <Metric label="Median at the 1h cutoff after" value={h.postText} color={tone(h.postText)} />
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 18, color: muted }}>
          <div style={{ display: "flex" }}>
            {h.pairs} paired events of {h.events} · {getDatasetStatus().screened} archived notices screened · {host}
          </div>
          <div style={{ display: "flex", color: "#d7c4ff", fontWeight: 600 }}>Powered by CoinGecko API</div>
        </div>
      </div>
    ),
    { width: 1200, height: 675 }
  );
}
