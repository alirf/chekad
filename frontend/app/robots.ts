import type { MetadataRoute } from "next";
import { PORTAL_PATHS } from "../lib/public-seo";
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
    rules: {
      userAgent: "*",
      allow: ["/", ...PORTAL_PATHS.filter((path) => path !== "/dashboard").map((path) => path + "/login")],
      disallow: [
        ...PORTAL_PATHS.flatMap((path) => [path + "$", path + "?", path + "/"]),
        "/api/auth/", "/api/application/", "/api/people/admin/", "/api/content/admin/", "/api/content/student/",
      ],
    },
    sitemap: new URL("/sitemap.xml", origin).href,
  };
}
