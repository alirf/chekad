import { NextRequest, NextResponse } from "next/server";

const redirectablePath = /^\/(?:blog|exams|pages)\/[a-z0-9]+(?:-[a-z0-9]+)*\/?$|^\/resources\/(?:physics|computer)\/?$/;

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (!redirectablePath.test(pathname)) return NextResponse.next();

  const contentOrigin = process.env.CONTENT_INTERNAL_URL;
  if (!contentOrigin) return NextResponse.next();

  const sourcePath = pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  try {
    const endpoint = new URL("/redirects/resolve", contentOrigin);
    endpoint.searchParams.set("path", sourcePath);
    const response = await fetch(endpoint, { cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok) return NextResponse.next();

    const result: unknown = await response.json();
    if (
      !result || typeof result !== "object" ||
      !("target_path" in result) || typeof result.target_path !== "string" ||
      !result.target_path.startsWith("/") || result.target_path.startsWith("//") ||
      result.target_path.includes("?") || result.target_path.includes("#") ||
      result.target_path.includes("\\")
    ) return NextResponse.next();

    const destination = request.nextUrl.clone();
    destination.pathname = result.target_path;
    return NextResponse.redirect(destination, 301);
  } catch {
    return NextResponse.next();
  }
}

export const config = {
  matcher: ["/blog/:slug", "/exams/:slug", "/pages/:slug", "/resources/:path*"],
};
