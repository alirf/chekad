import type { MetadataRoute } from "next";
import { createRobotsRules } from "../lib/public-seo";
import { getSitemapOrigin } from "../lib/site-config";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  let origin: URL;
  try {
    origin = getSitemapOrigin();
  } catch {
    // Includes the explicitly local production preview. Never advertise localhost.
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: createRobotsRules(),
    sitemap: new URL("/sitemap.xml", origin).href,
  };
}
