import { NextRequest, NextResponse } from "next/server";
import { removeTrackingParameters } from "./lib/public-seo";

const redirectablePath = /^\/(?:blog|exams|pages)\/[a-z0-9]+(?:-[a-z0-9]+)*\/?$|^\/resources\/(?:physics|computer)\/?$/;

export async function proxy(request: NextRequest) {
  const canonicalRequestUrl = request.nextUrl.clone();
  const hadTrackingParameters = removeTrackingParameters(canonicalRequestUrl);

  const pathname = canonicalRequestUrl.pathname;
  if (!redirectablePath.test(pathname)) {
    return hadTrackingParameters
      ? NextResponse.redirect(canonicalRequestUrl, 308)
      : NextResponse.next();
  }

  const contentOrigin = process.env.CONTENT_INTERNAL_URL;
  if (!contentOrigin) {
    return hadTrackingParameters
      ? NextResponse.redirect(canonicalRequestUrl, 308)
      : NextResponse.next();
  }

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

  return hadTrackingParameters
    ? NextResponse.redirect(canonicalRequestUrl, 308)
    : NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};
