import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const ALLOWED_TAGS = new Set([
  "chekad:content:public",
  "chekad:content:articles",
  "chekad:content:exams",
  "chekad:content:questions",
  "chekad:content:question-sets",
  "chekad:content:resources",
  "chekad:content:cms-pages",
  "chekad:content:media",
  "chekad:people:public",
]);

function unauthorized() {
  return NextResponse.json(
    { error: "unauthorized" },
    { status: 401, headers: { "Cache-Control": "private, no-store, max-age=0" } },
  );
}

export async function POST(request: Request) {
  const expectedSecret = (process.env.CACHE_REVALIDATION_SECRET || "").trim();
  if (expectedSecret.length < 32) {
    return NextResponse.json(
      { error: "cache revalidation is not configured" },
      { status: 503, headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  }

  const authorization = request.headers.get("authorization") || "";
  const suppliedSecret = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const expected = Buffer.from(expectedSecret, "utf8");
  const supplied = Buffer.from(suppliedSecret, "utf8");
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return unauthorized();

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > 4096) {
    return NextResponse.json(
      { error: "payload too large" },
      { status: 413, headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  }

  let payload: unknown;
  try {
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > 4096) {
      return NextResponse.json(
        { error: "payload too large" },
        { status: 413, headers: { "Cache-Control": "private, no-store, max-age=0" } },
      );
    }
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "invalid JSON" },
      { status: 400, headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  }

  const tags = payload && typeof payload === "object" && "tags" in payload
    ? (payload as { tags?: unknown }).tags
    : null;
  if (!Array.isArray(tags) || tags.length < 1 || tags.length > ALLOWED_TAGS.size
    || !tags.every((tag): tag is string => typeof tag === "string" && ALLOWED_TAGS.has(tag))) {
    return NextResponse.json(
      { error: "invalid cache tags" },
      { status: 400, headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  }

  for (const tag of new Set(tags)) revalidateTag(tag, { expire: 0 });
  return NextResponse.json(
    { revalidated: [...new Set(tags)] },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } },
  );
}
