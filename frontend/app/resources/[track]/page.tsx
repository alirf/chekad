import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getResourceTrackPage, RESOURCE_TRACKS, isResourceTrack } from "../../../lib/resource-center";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ track: string }> }): Promise<Metadata> {
  const { track } = await params;
  if (!isResourceTrack(track)) return { title: "مسیر منابع پیدا نشد", robots: { index: false, follow: false } };
  const entry = RESOURCE_TRACKS[track];
  const page = await getResourceTrackPage(track, 1, 1);
  return { title: `منابع آموزشی ${entry.title} | چکاد`, description: `دسته‌بندی منابع آموزشی مسیر ${entry.title} در مرکز منابع چکاد.`, alternates: { canonical: `/resources/${track}` }, robots: { index: page.pagination.total > 0, follow: true } };
}

export default async function ResourceTrackPage({ params }: { params: Promise<{ track: string }> }) {
  const { track } = await params;
  if (!isResourceTrack(track)) notFound();
  const entry = RESOURCE_TRACKS[track];
  return (
    <main id="main-content" className="content-section"><div className="container content-narrow" dir="rtl">
      <p className="eyebrow">مرکز منابع چکاد</p><h1 className="section-heading">منابع آموزشی {entry.title}</h1>
      <p className="mb-7 leading-8 text-slate-600">گروه آموزشی موردنظر را انتخاب کنید تا منابع و دسته‌بندی‌های مرتبط نمایش داده شوند.</p>
      <ul className="grid gap-3 sm:grid-cols-2">{entry.fields.map((item) => <li key={item.value}><Link href={`/resources/${track}/${item.value}`} className="block rounded-2xl border border-slate-200 bg-white p-5 font-extrabold text-slate-900 hover:border-blue-400">{item.title}</Link></li>)}</ul>
      <Link href="/resources" className="mt-6 inline-flex text-sm font-bold text-blue-700">بازگشت به مرکز منابع</Link>
    </div></main>
  );
}
