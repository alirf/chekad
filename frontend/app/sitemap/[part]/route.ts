import { serveSitemap } from "../../../lib/sitemap";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ part: string }> }) {
  const { part } = await params;
  if (!/^[1-9]\d{0,4}$/.test(part)) return new Response(null, { status: 404 });
  return serveSitemap(Number(part));
}
