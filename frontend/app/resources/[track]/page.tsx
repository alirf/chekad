import { PageBreadcrumbs } from "../../../components/structured-data";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CmsPageRenderer } from "../../../components/cms-page-renderer";
import { buildContentMetadata } from "../../../lib/content-seo";
import { getCmsPage } from "../../../lib/cms-pages";
import { getResourcePage, RESOURCE_TRACKS, isResourceTrack } from "../../../lib/resource-center";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ track: string }> }): Promise<Metadata> {
  const { track } = await params;
  if (!isResourceTrack(track)) return { title: "مسیر منابع پیدا نشد", robots: { index: false, follow: false } };
  const entry = RESOURCE_TRACKS[track];
  const [pages, cmsPage] = await Promise.all([
    Promise.all(entry.fields.map((field) => getResourcePage({ track, field: field.value, page: 1, pageSize: 1 }))),
    getCmsPage(`resources-${track}`).catch(() => null),
  ]);
  const count = pages.reduce((sum, page) => sum + page.pagination.total, 0);
  const canIndex = count > 0 && cmsPage?.robots_index !== false;
  return buildContentMetadata({
    record: { ...(cmsPage || {}), canonical_path: `/resources/${track}`, robots_index: canIndex },
    title: cmsPage?.title || `منابع آموزشی ${entry.title} | چکاد`,
    description: cmsPage?.description || `دسته‌بندی منابع آموزشی مسیر ${entry.title} در مرکز منابع چکاد.`,
    pathname: `/resources/${track}`,
    featureImageUrl: cmsPage?.image_url,
    featureImageAlt: cmsPage?.image_alt,
    locale: "fa_IR",
    defaultIndex: canIndex,
  });
}

export default async function ResourceTrackPage({ params }: { params: Promise<{ track: string }> }) {
  const { track } = await params;
  if (!isResourceTrack(track)) notFound();
  const entry = RESOURCE_TRACKS[track];
  const [pages, cmsPage] = await Promise.all([
    Promise.all(entry.fields.map((field) => getResourcePage({ track, field: field.value, page: 1, pageSize: 1 }))),
    getCmsPage(`resources-${track}`).catch(() => null),
  ]);
  const content = (
    <div className="container content-narrow" dir="rtl">
      <PageBreadcrumbs pathname={`/resources/${track}`} kind="collection" record={cmsPage}
        name={cmsPage?.title || `منابع آموزشی ${entry.title}`} description={cmsPage?.description}
        items={[{ href: "/", label: "خانه" }, { href: "/resources", label: "مرکز منابع" }, { label: entry.title }]} />
      <ul className="grid gap-3 sm:grid-cols-2">{entry.fields.map((item, index) => <li key={item.value}><Link href={`/resources/${track}/${item.value}`} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-400"><span className="font-extrabold text-slate-900">{item.title}</span><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold tabular-nums">{pages[index].pagination.total}</span></Link></li>)}</ul>
      <Link href="/resources" className="mt-6 inline-flex text-sm font-bold text-blue-700">بازگشت به مرکز منابع</Link>
    </div>
  );
  if (cmsPage) return <CmsPageRenderer page={cmsPage}>{content}</CmsPageRenderer>;
  return <main id="main-content" className="content-section"><div className="container content-narrow" dir="rtl"><p className="eyebrow">مرکز منابع چکاد</p><h1 className="section-heading">منابع آموزشی {entry.title}</h1><p className="mb-7 leading-8 text-slate-600">گروه آموزشی موردنظر را انتخاب کنید تا منابع و دسته‌بندی‌های مرتبط نمایش داده شوند.</p>{content}</div></main>;
}
