import type { MetadataRoute } from "next";
import { resolveSiteOrigin } from "@/lib/share.mjs";

export default function robots(): MetadataRoute.Robots {
  const origin = resolveSiteOrigin();
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
