export type SitemapPath = { url: string; last_modified?: string | null };

const MAX_ENTRIES = 50_000;
const MAX_BYTES = 52_428_800;
const XML = '<?xml version="1.0" encoding="UTF-8"?>\n';
const NS = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
const OPEN = XML + `<urlset ${NS}>\n`;
const CLOSE = "</urlset>\n";

function timestamp(value?: string | null) {
  if (typeof value !== "string" ||
      !/^[1-9]\d{3}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)?$/.test(value)) return "";
  // SQLite may omit the UTC suffix of timestamps written by the services.
  const date = new Date(/[Z+-]/.test(value.slice(19)) ? value : value + "Z");
  const day = value.slice(0, 10);
  if (!Number.isFinite(date.getTime()) || new Date(day).toISOString().slice(0, 10) !== day) return "";
  return `<lastmod>${date.toISOString()}</lastmod>`;
}

function loc(origin: URL, path: string) {
  const url = new URL(path, origin);
  if (!path.startsWith("/") || url.origin !== origin.origin || url.pathname !== path ||
      url.search || url.hash || url.href.length >= 2048) throw new Error("Invalid sitemap URL");
  // Next.js renders the bare origin as the homepage canonical.
  const href = path === "/" ? url.origin : url.href;
  return "<loc>" + href.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&apos;") + "</loc>";
}

/** Count uncompressed UTF-8 bytes including tags. Retain only the requested part. */
export function sitemapDocument(origin: URL, entries: Iterable<SitemapPath>, part?: number): string | null {
  const overhead = Buffer.byteLength(OPEN + CLOSE);
  const lines: string[] = [];
  let current = 1;
  let count = 0;
  let bytes = overhead;
  for (const { url, last_modified } of entries) {
    const line = `<url>${loc(origin, url)}${timestamp(last_modified)}</url>\n`;
    const size = Buffer.byteLength(line);
    if (size + overhead > MAX_BYTES) throw new Error("Oversized sitemap entry");
    if (count === MAX_ENTRIES || bytes + size > MAX_BYTES) {
      if (++current > MAX_ENTRIES) throw new Error("Too many sitemaps");
      if (part === undefined) lines.length = 0;
      count = 0;
      bytes = overhead;
    }
    if ((part ?? 1) === current) lines.push(line);
    count++;
    bytes += size;
  }
  if (!count) throw new Error("Empty sitemap");
  if (part !== undefined && (current === 1 || part < 1 || part > current)) return null;
  if (current === 1 || part !== undefined) return OPEN + lines.join("") + CLOSE;

  const links = Array.from({ length: current }, (_, i) =>
    `<sitemap>${loc(origin, "/sitemap-" + (i + 1) + ".xml")}</sitemap>\n`);
  const index = XML + `<sitemapindex ${NS}>\n` + links.join("") + "</sitemapindex>\n";
  if (Buffer.byteLength(index) > MAX_BYTES) throw new Error("Oversized sitemap index");
  return index;
}
