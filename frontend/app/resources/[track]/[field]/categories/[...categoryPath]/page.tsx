import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBreadcrumbs } from "../../../../../../components/structured-data";
import { buildContentMetadata } from "../../../../../../lib/content-seo";
import { getResourceCategories, getResourcePage, getResourceTopics, RESOURCE_TRACKS, type ResourceCategory } from "../../../../../../lib/resource-center";
import { isValidResourceTrackField } from "../../../../../../lib/routes";

export const dynamic = "force-dynamic";

type Search = { q?: string | string[]; resource_kind?: string | string[]; year?: string | string[]; stage?: string | string[]; topic_id?: string | string[]; level?: string | string[]; audience?: string | string[]; round?: string | string[]; language?: string | string[]; author?: string | string[]; publisher?: string | string[]; exam_organization?: string | string[]; page?: string | string[] };
const first = (value?: string | string[]) => Array.isArray(value) ? value[0] : value;
const kinds = ["book", "pdf", "handout", "sample_question", "problem_set", "past_exam", "past_exam_answer", "solution"];
const kindLabels: Record<string, string> = { book: "کتاب", pdf: "PDF", handout: "جزوه", sample_question: "نمونه سؤال", problem_set: "مجموعه مسئله", past_exam: "آزمون سال‌های قبل", past_exam_answer: "پاسخ‌نامه", solution: "راه‌حل تشریحی" };

async function resolveCategory(track: string, field: string, path: string[]) {
  const categories = await getResourceCategories(track, field);
  let parentId: number | null = null;
  let category: ResourceCategory | undefined;
  for (const slug of path) {
    category = categories.find((item) => item.parent_id === parentId && item.slug === slug);
    if (!category) return null;
    parentId = category.id;
  }
  return category ? { categories, category } : null;
}

export async function generateMetadata({ params, searchParams }: { params: Promise<{ track: string; field: string; categoryPath: string[] }>; searchParams: Promise<Search> }): Promise<Metadata> {
  const { track, field, categoryPath } = await params;
  if (!isValidResourceTrackField(track, field) || !categoryPath?.length) return { title: "دسته پیدا نشد", robots: { index: false, follow: false } };
  const search = await searchParams;
  const filtered = Boolean(first(search.q) || first(search.resource_kind) || first(search.year) || first(search.stage) || first(search.topic_id) || first(search.level) || first(search.audience) || first(search.round) || first(search.language) || first(search.author) || first(search.publisher) || first(search.exam_organization) || Number(first(search.page) || "1") > 1);
  const resolved = await resolveCategory(track, field, categoryPath);
  if (!resolved) return { title: "دسته پیدا نشد", robots: { index: false, follow: false } };
  const page = await getResourcePage({ track, field, categoryId: resolved.category.id, page: 1, pageSize: 1 });
  return buildContentMetadata({ record: { ...resolved.category, canonical_path: resolved.category.canonical_path || `/resources/${track}/${field}/categories/${categoryPath.join("/")}`, robots_index: Boolean(resolved.category.robots_index && (resolved.category.resource_count || page.pagination.total) > 0 && resolved.category.description.trim()) }, title: resolved.category.title, description: resolved.category.description, pathname: `/resources/${track}/${field}/categories/${categoryPath.join("/")}`, defaultIndex: !filtered && (resolved.category.resource_count || page.pagination.total) > 0 && Boolean(resolved.category.description.trim()), locale: "fa_IR" });
}

export default async function ResourceCategoryPage({ params, searchParams }: { params: Promise<{ track: string; field: string; categoryPath: string[] }>; searchParams: Promise<Search> }) {
  const { track, field, categoryPath } = await params;
  if (!isValidResourceTrackField(track, field) || !categoryPath?.length) notFound();
  const search = await searchParams;
  const q = first(search.q)?.trim() || "";
  const resourceKind = first(search.resource_kind) || "";
  const yearValue = Number(first(search.year) || "");
  const year = Number.isInteger(yearValue) && yearValue >= 1300 && yearValue <= 2200 ? yearValue : undefined;
  const stage = first(search.stage)?.trim() || "";
  const topicIdValue = Number(first(search.topic_id) || "");
  const topicId = Number.isSafeInteger(topicIdValue) && topicIdValue > 0 ? topicIdValue : undefined;
  const level = first(search.level)?.trim() || "";
  const audience = first(search.audience)?.trim() || "";
  const round = first(search.round)?.trim() || "";
  const language = first(search.language)?.trim() || "";
  const author = first(search.author)?.trim() || "";
  const publisher = first(search.publisher)?.trim() || "";
  const examOrganization = first(search.exam_organization)?.trim() || "";
  const pageNumber = Math.max(1, Math.min(10000, Number(first(search.page) || "1") || 1));
  const resolved = await resolveCategory(track, field, categoryPath);
  if (!resolved) notFound();
  const { categories, category } = resolved;
  const trackEntry = RESOURCE_TRACKS[track as keyof typeof RESOURCE_TRACKS];
  const trackTitle = trackEntry.title;
  const fieldTitle = trackEntry.fields.find((item) => item.value === field)?.title || field;
  const [topics, page, children] = await Promise.all([
    getResourceTopics(track, field),
    getResourcePage({ track, field, categoryId: category.id, q, resourceKind, year, stage, topicId, level, audience, round, language, author, publisher, examOrganization, page: pageNumber, pageSize: 20 }),
    Promise.resolve(categories.filter((item) => item.parent_id === category.id)),
  ]);
  const chain: ResourceCategory[] = [];
  let cursor: ResourceCategory | undefined = category;
  while (cursor) {
    chain.unshift(cursor);
    const parentId: number | null = cursor.parent_id;
    cursor = parentId !== null ? categories.find((item) => item.id === parentId) : undefined;
  }
  const crumbs = chain.map((item, index) => ({
    href: `/resources/${track}/${field}/categories/${chain.slice(0, index + 1).map((part) => part.slug).join("/")}`,
    label: item.title,
  }));
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (resourceKind) query.set("resource_kind", resourceKind);
  if (year) query.set("year", String(year));
  if (stage) query.set("stage", stage);
  if (topicId) query.set("topic_id", String(topicId));
  if (level) query.set("level", level);
  if (audience) query.set("audience", audience);
  if (round) query.set("round", round);
  if (language) query.set("language", language);
  if (author) query.set("author", author);
  if (publisher) query.set("publisher", publisher);
  if (examOrganization) query.set("exam_organization", examOrganization);
  const querySuffix = query.toString() ? `&${query.toString()}` : "";
  return (
    <main id="main-content" className="content-section"><div className="container content-narrow" dir="rtl">
      <PageBreadcrumbs pathname={`/resources/${track}/${field}/categories/${categoryPath.join("/")}`}
        kind="collection" record={category} description={category.description} items={[{ href: "/", label: "خانه" }, { href: "/resources", label: "مرکز منابع" }, { href: `/resources/${track}`, label: trackTitle }, { href: `/resources/${track}/${field}`, label: fieldTitle }, ...crumbs]} />
      <h1 className="section-heading">{category.title}</h1>
      {category.description && <p className="mb-7 leading-8 text-slate-600">{category.description}</p>}
      <form method="get" className="mb-7 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">جست‌وجو<input name="q" defaultValue={q} maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">نوع منبع<select name="resource_kind" defaultValue={resourceKind} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="">همه انواع</option>{kinds.map((kind) => <option key={kind} value={kind}>{kindLabels[kind]}</option>)}</select></label>
        <label className="text-sm font-semibold">سال<input name="year" type="number" min={1300} max={2200} defaultValue={year || ""} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">مرحله / نوبت<input name="stage" defaultValue={stage} maxLength={80} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">مبحث<select name="topic_id" defaultValue={topicId || ""} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="">همه مباحث</option>{topics.map((item) => <option key={item.id} value={item.id}>{item.parent_topic_id ? "↳ " : ""}{item.title}</option>)}</select></label>
        <label className="text-sm font-semibold">سطح<input name="level" defaultValue={level} maxLength={40} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" placeholder="مقدماتی، متوسط، پیشرفته" /></label>
        <label className="text-sm font-semibold">مخاطب<input name="audience" defaultValue={audience} maxLength={80} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">دور / نوبت<input name="round" defaultValue={round} maxLength={80} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">زبان<input name="language" defaultValue={language} maxLength={40} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">نویسنده<input name="author" defaultValue={author} maxLength={200} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">ناشر<input name="publisher" defaultValue={publisher} maxLength={200} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <label className="text-sm font-semibold">برگزارکننده آزمون<input name="exam_organization" defaultValue={examOrganization} maxLength={160} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
        <div className="sm:col-span-2 flex gap-2"><button className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white">اعمال فیلتر</button><Link href={`/resources/${track}/${field}/categories/${categoryPath.join("/")}`} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold">پاک‌کردن</Link></div>
      </form>
      {children.length > 0 && <section className="mb-8"><h2 className="mb-3 text-lg font-extrabold">زیر‌دسته‌ها</h2><ul className="grid gap-3 sm:grid-cols-2">{children.map((child) => <li key={child.id}><Link href={`/resources/${track}/${field}/categories/${[...categoryPath, child.slug].join("/")}`} className="block rounded-xl border border-slate-200 bg-white p-4 font-bold hover:border-blue-400">{child.title}</Link></li>)}</ul></section>}
      <section><h2 className="mb-3 text-lg font-extrabold">منابع این دسته</h2>{page.items.length ? <ul className="grid gap-3">{page.items.map((item) => <li key={item.id} className="rounded-xl border border-slate-200 bg-white p-4"><Link href={`/resources/${track}/${field}/items/${item.slug}`} className="font-bold text-slate-900 hover:text-blue-700">{item.title}</Link>{item.description && <p className="mt-2 text-sm leading-7 text-slate-600">{item.description}</p>}</li>)}</ul> : <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">در این دسته منبع منطبق با فیلترها وجود ندارد.</p>}</section>
      {page.pagination.pages > 1 && <nav aria-label="صفحه‌بندی منابع" className="mt-7 flex items-center justify-between"><span className="text-xs text-slate-500">صفحه {page.pagination.page} از {page.pagination.pages} · {page.pagination.total} منبع</span><div className="flex gap-2">{pageNumber > 1 && <Link href={`?page=${pageNumber - 1}${querySuffix}`} className="rounded-lg border px-3 py-2 text-sm font-bold">قبلی</Link>}{pageNumber < page.pagination.pages && <Link href={`?page=${pageNumber + 1}${querySuffix}`} className="rounded-lg border px-3 py-2 text-sm font-bold">بعدی</Link>}</div></nav>}
    </div></main>
  );
}
