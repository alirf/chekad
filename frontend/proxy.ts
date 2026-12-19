import { NextRequest, NextResponse } from "next/server";
import { canonicalUrl, indexingHeader, isRootCanonicalPath, normalizeCanonicalPath, normalizePublicListQuery, removeTrackingParameters } from "./lib/public-seo";

const redirectablePath = /^\/(?:blog|exams|pages)\/[a-z0-9]+(?:-[a-z0-9]+)*\/?$|^\/resources\/(?:physics|computer)\/?$/;
const cmsPreviewPath = /^\/admin\/content\/preview\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

function continueRequest(request: NextRequest, url: URL, mustNormalizeUrl: boolean, originalUrl: URL) {
  const robots = indexingHeader(originalUrl);
  if (mustNormalizeUrl) {
    const redirect = NextResponse.redirect(url, 308);
    if (robots) redirect.headers.set("X-Robots-Tag", robots);
    return redirect;
  }

  const requestHeaders = new Headers(request.headers);
  // Never trust a client-supplied internal metadata header.
  requestHeaders.delete("x-chekad-canonical-url");

  if (isRootCanonicalPath(url.pathname)) {
    requestHeaders.set("x-chekad-canonical-url", canonicalUrl(url.pathname));
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (robots) response.headers.set("X-Robots-Tag", robots);
  if (cmsPreviewPath.test(url.pathname)) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    response.headers.set("Referrer-Policy", "no-referrer");
  }
  return response;
}

export async function proxy(request: NextRequest) {
  // Use a standard WHATWG URL, not NextURL, so Next's slash policy cannot re-apply during serialization.
  const canonicalRequestUrl = new URL(request.url);
  const originalUrl = new URL(canonicalRequestUrl);
  const originalPathname = canonicalRequestUrl.pathname;
  canonicalRequestUrl.pathname = normalizeCanonicalPath(originalPathname);
  const hadNonCanonicalPath = canonicalRequestUrl.pathname !== originalPathname;
  const hadTrackingParameters = removeTrackingParameters(canonicalRequestUrl);
  const hadNonCanonicalListQuery = normalizePublicListQuery(canonicalRequestUrl);
  const mustNormalizeUrl = hadNonCanonicalPath || hadTrackingParameters || hadNonCanonicalListQuery;
  const pathname = canonicalRequestUrl.pathname;

  if (!redirectablePath.test(pathname)) {
    return continueRequest(request, canonicalRequestUrl, mustNormalizeUrl, originalUrl);
  }

  const contentOrigin = process.env.CONTENT_INTERNAL_URL;
  if (!contentOrigin) return continueRequest(request, canonicalRequestUrl, mustNormalizeUrl, originalUrl);

  const sourcePath = pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  try {
    const endpoint = new URL("/redirects/resolve", contentOrigin);
    endpoint.searchParams.set("path", sourcePath);
    const response = await fetch(endpoint, { cache: "no-store", headers: { Accept: "application/json" } });
    if (response.ok) {
      const result: unknown = await response.json();
      if (
        result && typeof result === "object" &&
        "target_path" in result && typeof result.target_path === "string" &&
        result.target_path.startsWith("/") && !result.target_path.startsWith("//") &&
        !result.target_path.includes("?") && !result.target_path.includes("#") &&
        !result.target_path.includes("\\")
      ) {
        canonicalRequestUrl.pathname = result.target_path;
        return NextResponse.redirect(canonicalRequestUrl, 301);
      }
    }
  } catch {
    // A redirect lookup outage must not take down the public page.
  }

  return continueRequest(request, canonicalRequestUrl, mustNormalizeUrl, originalUrl);
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};
