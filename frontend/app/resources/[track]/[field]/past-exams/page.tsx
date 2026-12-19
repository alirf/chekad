import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBreadcrumbs } from "../../../../../components/structured-data";
import { buildContentMetadata } from "../../../../../lib/content-seo";
import { getResourcePage, getResourceTopics, RESOURCE_TRACKS } from "../../../../../lib/resource-center";
import { isValidResourceTrackField } from "../../../../../lib/routes";

export const dynamic = "force-dynamic";

type Search = { q?: string | string[]; year?: string | string[]; stage?: string | string[]; round?: string | string[]; topic_id?: string | string[]; level?: string | string[]; audience?: string | string[]; language?: string | string[]; author?: string | string[]; publisher?: string | string[]; exam_organization?: string | string[]; page?: string | string[] };
const first = (value?: string | string[]) => Array.isArray(value) ? value[0] : value;

export async function generateMetadata({ params, searchParams }: { params: Promise<{ track: string; field: string }>; searchParams: Promise<Search> }): Promise<Metadata> {
  const { track, field } = await params;
  if (!isValidResourceTrackField(track, field)) return { title: "آرشیو پیدا نشد", robots: { index: false, follow: false } };
  const search = await searchParams;
  const filtered = Boolean(first(search.q) || first(search.year) || first(search.stage) || first(search.round) || first(search.topic_id) || first(search.level) || first(search.audience) || first(search.language) || first(search.author) || first(search.publisher) || first(search.exam_organization) || Number(first(search.page) || "1") > 1);
  const title = RESOURCE_TRACKS[track as keyof typeof RESOURCE_TRACKS].fields.find((item) => item.value === field)?.title || "منابع آموزشی";
  const page = await getResourcePage({ track, field, resourceKind: "past_exam", page: 1, pageSize: 1 });
  return buildContentMetadata({
    record: {},
    title: `آرشیو آزمون‌های سال‌های قبل ${title} | چکاد`,
    description: `دفترچه‌ها و آزمون‌های سال‌های گذشته ${title} که برای انتشار عمومی تأیید شده‌اند.`,
    pathname: `/resources/${track}/${field}/past-exams`,
    defaultIndex: !filtered && page.pagination.total > 0,
    locale: "fa_IR",
  });
}

export default async function PastExamArchivePage({ params, searchParams }: { params: Promise<{ track: string; field: string }>; searchParams: Promise<Search> }) {
  const { track, field } = await params;
  if (!isValidResourceTrackField(track, field)) notFound();
  const search = await searchParams;
  const q = first(search.q)?.trim() || "";
  const yearValue = Number(first(search.year) || "");
  const year = Number.isInteger(yearValue) && yearValue >= 1300 && yearValue <= 2200 ? yearValue : undefined;
  const stage = first(search.stage)?.trim() || "";
  const round = first(search.round)?.trim() || "";
  const topicValue = Number(first(search.topic_id) || "");
  const topicId = Number.isSafeInteger(topicValue) && topicValue > 0 ? topicValue : undefined;
  const level = first(search.level)?.trim() || "";
  const audience = first(search.audience)?.trim() || "";
  const language = first(search.language)?.trim() || "";
  const author = first(search.author)?.trim() || "";
  const publisher = first(search.publisher)?.trim() || "";
  const examOrganization = first(search.exam_organization)?.trim() || "";
  const pageNumber = Math.max(1, Math.min(10000, Number(first(search.page) || "1") || 1));
  const fieldTitle = RESOURCE_TRACKS[track as keyof typeof RESOURCE_TRACKS].fields.find((item) => item.value === field)?.title || "منابع آموزشی";
  const [topics, page] = await Promise.all([
    getResourceTopics(track, field),
    getResourcePage({ track, field, resourceKind: "past_exam", q, year, stage, round, topicId, level, audience, language, author, publisher, examOrganization, page: pageNumber, pageSize: 20 }),
  ]);
  if (pageNumber > Math.max(1, page.pagination.pages)) notFound();
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (year) query.set("year", String(year));
  if (stage) query.set("stage", stage);
  if (round) query.set("round", round);
  if (topicId) query.set("topic_id", String(topicId));
  if (level) query.set("level", level);
  if (audience) query.set("audience", audience);
  if (language) query.set("language", language);
  if (author) query.set("author", author);
  if (publisher) query.set("publisher", publisher);
  if (examOrganization) query.set("exam_organization", examOrganization);
  const suffix = query.toString() ? `&${query.toString()}` : "";
  return (
    <main id="main-content" className="content-section"><div className="container content-narrow" dir="rtl">
      <PageBreadcrumbs pathname={`/resources/${track}/${field}/past-exams`} kind="collection"
        name={`آرشیو آزمون‌های سال‌های قبل · ${fieldTitle}`} items={[{ href: "/", label: "خانه" }, { href: "/resources", label: "مرکز منابع" }, { href: `/resources/${track}`, label: track === "olympiad" ? "المپیاد" : "کنکور" }, { href: `/resources/${track}/${field}`, label: fieldTitle }, { label: "آرشیو آزمون‌ها" }]} />
      <h1 className="section-heading">آرشیو آزمون‌های سال‌های قبل · {fieldTitle}</h1>
      <p className="mb-7 leading-8 text-slate-600">فقط دفترچه‌ها و فایل‌هایی نمایش داده می‌شوند که وضعیت انتشار و مجوز آن‌ها تأیید شده باشد.</p>
      <form method="get" className="mb-7 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <label className="text-sm font-semibold">جست‌وجو<input name="q" defaultValue={q} maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">سال آزمون<input name="year" type="number" min={1300} max={2200} defaultValue={year || ""} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">مرحله<input name="stage" defaultValue={stage} maxLength={80} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">دور / نوبت<input name="round" defaultValue={round} maxLength={80} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">مبحث<select name="topic_id" defaultValue={topicId || ""} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="">همه مباحث</option>{topics.map((item) => <option key={item.id} value={item.id}>{item.parent_topic_id ? "↳ " : ""}{item.title}</option>)}</select></label>
        <label className="text-sm font-semibold">سطح<input name="level" defaultValue={level} maxLength={40} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">مخاطب<input name="audience" defaultValue={audience} maxLength={80} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">زبان<input name="language" defaultValue={language} maxLength={40} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">نویسنده<input name="author" defaultValue={author} maxLength={200} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">ناشر<input name="publisher" defaultValue={publisher} maxLength={200} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">برگزارکننده آزمون<input name="exam_organization" defaultValue={examOrganization} maxLength={160} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <div className="sm:col-span-3 flex gap-2"><button className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white">اعمال فیلتر</button><Link href={`/resources/${track}/${field}/past-exams`} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold">پاک‌کردن</Link></div>
      </form>
      {page.items.length ? <ul className="grid gap-3">{page.items.map((item) => <li key={item.id} className="rounded-xl border border-slate-200 bg-white p-4"><Link href={`/resources/${track}/${field}/items/${item.slug}`} className="font-bold text-slate-900 hover:text-blue-700">{item.title}</Link><p className="mt-2 text-xs text-slate-500">{item.year || "سال نامشخص"}{item.stage ? ` · ${item.stage}` : ""}</p>{item.description && <p className="mt-2 text-sm leading-7 text-slate-600">{item.description}</p>}</li>)}</ul> : <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">در این آرشیو هنوز آزمون عمومی و مجاز منتشر نشده است.</p>}
      {page.pagination.pages > 1 && <nav aria-label="صفحه‌بندی آرشیو آزمون‌ها" className="mt-7 flex items-center justify-between"><span className="text-xs text-slate-500">صفحه {page.pagination.page} از {page.pagination.pages} · {page.pagination.total} آزمون</span><div className="flex gap-2">{pageNumber > 1 && <Link href={`?page=${pageNumber - 1}${suffix}`} className="rounded-lg border px-3 py-2 text-sm font-bold">قبلی</Link>}{pageNumber < page.pagination.pages && <Link href={`?page=${pageNumber + 1}${suffix}`} className="rounded-lg border px-3 py-2 text-sm font-bold">بعدی</Link>}</div></nav>}
    </div></main>
  );
}
