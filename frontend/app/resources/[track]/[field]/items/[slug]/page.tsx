import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "../../../../../../components/site-ui";
import { buildContentMetadata, type SEORecord } from "../../../../../../lib/content-seo";
import { isValidContentSlug, isValidResourceTrackField } from "../../../../../../lib/routes";

export const dynamic = "force-dynamic";

type PublicResource = {
  id: number;
  slug: string;
  title: string;
  description: string;
  track: string;
  field: string;
  resource_type: "book" | "pdf";
  author?: string | null;
  publisher?: string | null;
  publication_year?: number | null;
  isbn?: string | null;
  language?: string | null;
  download_url?: string | null;
} & SEORecord;

async function getResource(track: string, field: string, slug: string): Promise<PublicResource | null> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const path = `/resources/${track}/${field}/items/${encodeURIComponent(slug)}`;
  const response = await fetch(new URL(path, origin), { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} for resource ${slug}`);
  return await response.json() as PublicResource;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ track: string; field: string; slug: string }>;
}): Promise<Metadata> {
  const { track, field, slug } = await params;
  if (!isValidResourceTrackField(track, field) || !isValidContentSlug(slug, 160)) {
    return { title: "منبع پیدا نشد", robots: { index: false, follow: false } };
  }
  const resource = await getResource(track, field, slug);
  if (!resource) return { title: "منبع پیدا نشد", robots: { index: false, follow: false } };
  return buildContentMetadata({
    record: resource,
    title: resource.title,
    description: resource.description,
    pathname: `/resources/${track}/${field}/items/${resource.slug}`,
    locale: "fa_IR",
  });
}

export default async function ResourceDetailPage({
  params,
}: {
  params: Promise<{ track: string; field: string; slug: string }>;
}) {
  const { track, field, slug } = await params;
  if (!isValidResourceTrackField(track, field) || !isValidContentSlug(slug, 160)) notFound();
  const resource = await getResource(track, field, slug);
  if (!resource) notFound();
  return (
    <main id="main-content" className="content-section">
      <div className="container content-narrow" dir="rtl">
        <Breadcrumbs items={[
          { href: "/", label: "خانه" },
          { href: "/resources", label: "مرکز منابع" },
          { label: resource.title },
        ]} />
        <article className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-9">
          <p className="eyebrow">{resource.resource_type === "pdf" ? "فایل PDF" : "کتاب"} · {resource.field}</p>
          <h1 className="section-heading">{resource.title}</h1>
          {resource.description ? <p className="whitespace-pre-line leading-8 text-slate-700">{resource.description}</p> : null}
          <dl className="mt-7 grid gap-3 sm:grid-cols-2">
            {resource.author ? <div><dt className="text-xs text-slate-500">نویسنده</dt><dd className="mt-1 font-bold">{resource.author}</dd></div> : null}
            {resource.publisher ? <div><dt className="text-xs text-slate-500">ناشر</dt><dd className="mt-1 font-bold">{resource.publisher}</dd></div> : null}
            {resource.publication_year ? <div><dt className="text-xs text-slate-500">سال انتشار</dt><dd className="mt-1 font-bold">{resource.publication_year}</dd></div> : null}
            {resource.isbn ? <div><dt className="text-xs text-slate-500">ISBN</dt><dd className="mt-1 font-bold" dir="ltr">{resource.isbn}</dd></div> : null}
            {resource.language ? <div><dt className="text-xs text-slate-500">زبان</dt><dd className="mt-1 font-bold">{resource.language}</dd></div> : null}
          </dl>
          {resource.download_url ? (
            <a href={resource.download_url} rel="noreferrer" className="mt-8 inline-flex rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white">دریافت فایل PDF</a>
          ) : null}
        </article>
        <Link href="/resources" className="mt-6 inline-flex text-sm font-bold text-blue-700">بازگشت به مرکز منابع</Link>
      </div>
    </main>
  );
}
