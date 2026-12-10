import type { MetadataRoute } from "next";
import { getAllEvents } from "@/lib/events";
import { resolveSiteOrigin } from "@/lib/share.mjs";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = resolveSiteOrigin();
  const events = getAllEvents();
  return [
    { url: `${origin}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${origin}/app`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${origin}/methodology`, changeFrequency: "monthly", priority: 0.7 },
    ...events.map((e) => ({ url: `${origin}/e/${e.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
