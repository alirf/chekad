import { PageBreadcrumbs } from "../../components/structured-data";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CmsPageRenderer } from "../../components/cms-page-renderer";
import { buildContentMetadata } from "../../lib/content-seo";
import { getCmsPage } from "../../lib/cms-pages";
import { getResourcePage, type PublicResource } from "../../lib/resource-center";
import { PUBLIC_CACHE_TAGS, privateNoStoreOptions, publicCacheOptions } from "../../lib/public-cache";

type ResourceList = {
  items: PublicResource[];
  pagination: { page: number; page_size: number; total: number; pages: number };
};
type Search = { q?: string | string[]; resource_kind?: string | string[]; page?: string | string[] };
const first = (value?: string | string[]) => Array.isArray(value) ? value[0] : value;

async function getArchiveCount(): Promise<number> {
  const result = await getResourcePage({ page: 1, pageSize: 1 });
  return result.pagination.total;
}

async function getResources(q: string, page: number, resourceKind: string): Promise<ResourceList> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const query = new URLSearchParams({ page: String(page), page_size: "20" });
  if (q) query.set("q", q);
  if (resourceKind) query.set("resource_kind", resourceKind);
  const response = await fetch(new URL(`/resources?${query.toString()}`, origin), q || resourceKind || page > 1
    ? privateNoStoreOptions()
    : publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.resources, PUBLIC_CACHE_TAGS.media]));
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while listing public resources`);
  return await response.json() as ResourceList;
}

const kinds = [
  { value: "book", label: "کتاب", description: "کتاب‌ها و منابع مرجع" },
  { value: "pdf", label: "فایل PDF", description: "فایل‌های آموزشی و اسناد PDF" },
  { value: "handout", label: "جزوه و درس‌نامه", description: "جزوه‌ها و محتوای آموزشی" },
  { value: "sample_question", label: "نمونه سؤال", description: "سؤال‌های آموزشی مستقل" },
  { value: "problem_set", label: "مجموعه مسئله", description: "مجموعه‌های تمرینی و مسئله" },
  { value: "past_exam", label: "آرشیو آزمون", description: "دفترچه‌های آزمون‌های سال‌های قبل" },
  { value: "past_exam_answer", label: "پاسخ‌نامه آزمون", description: "پاسخ‌نامه‌ها و کلیدهای آزمون" },
  { value: "solution", label: "راه‌حل تشریحی", description: "حل‌ها و پاسخ‌های تشریحی" },
];

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  const search = await searchParams;
  const q = first(search.q)?.trim() || "";
  const kind = first(search.resource_kind)?.trim() || "";
  const rawPage = Number(first(search.page) || "1");
  const page = Number.isSafeInteger(rawPage) && rawPage >= 1 && rawPage <= 10000 ? rawPage : 1;
  const [count, cmsPage] = await Promise.all([getArchiveCount(), getCmsPage("resources").catch(() => null)]);
  const canIndex = !q && !kind && page === 1 && count > 0 && cmsPage?.robots_index !== false;
  return buildContentMetadata({
    record: { ...(cmsPage || {}), robots_index: canIndex },
    title: cmsPage?.title || "مرکز منابع چکاد | کتاب‌ها، جزوه‌ها و آرشیو آزمون",
    description: cmsPage?.description || "فهرست منابع آموزشی و آرشیو آزمون‌های منتشرشده با مجوز معتبر در چکاد.",
    pathname: "/resources",
    featureImageUrl: cmsPage?.image_url,
    featureImageAlt: cmsPage?.image_alt,
    locale: "fa_IR",
    defaultIndex: canIndex,
  });
}

export default async function ResourcesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const q = first(search.q)?.trim().slice(0, 120) || "";
  const resourceKind = first(search.resource_kind)?.trim() || "";
  const requestedPage = Number(first(search.page) || "1");
  const pageNumber = Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 10000 ? requestedPage : 1;
  const [result, counts, cmsPage] = await Promise.all([
    getResources(q, pageNumber, resourceKind),
    Promise.all(kinds.map(async (kind) => {
      const page = await getResourcePage({ resourceKind: kind.value, page: 1, pageSize: 1 });
      return [kind.value, page.pagination.total] as const;
    })),
    getCmsPage("resources").catch(() => null),
  ]);
  if (pageNumber > Math.max(1, result.pagination.pages)) notFound();
  const countMap = Object.fromEntries(counts) as Record<string, number>;
  const kindLabels: Record<string, string> = Object.fromEntries(kinds.map((kind) => [kind.value, kind.label]));
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (resourceKind) query.set("resource_kind", resourceKind);
  const suffix = query.toString() ? `&${query.toString()}` : "";
  const directory = (
    <div className="container content-narrow" dir="rtl">
      <PageBreadcrumbs pathname="/resources" kind="collection" record={cmsPage}
        name={cmsPage?.title || "مرکز منابع آموزشی"} description={cmsPage?.description}
        items={[{ href: "/", label: "خانه" }, { label: "مرکز منابع" }]} />
      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <Link href="/resources/olympiad" className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-400"><span className="block font-extrabold text-slate-900">منابع المپیاد</span><span className="mt-1 block text-sm text-slate-600">فیزیک و کامپیوتر</span></Link>
        <Link href="/resources/konkur" className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-400"><span className="block font-extrabold text-slate-900">منابع کنکور</span><span className="mt-1 block text-sm text-slate-600">علوم انسانی، ریاضی و تجربی</span></Link>
      </div>
      <section aria-labelledby="resource-kinds-title" className="mb-8">
        <h2 id="resource-kinds-title" className="mb-3 text-lg font-extrabold text-slate-900">دسته‌های منابع</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {kinds.map((kind) => <Link key={kind.value} href={`/resources?resource_kind=${kind.value}`} className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-400"><span className="flex items-center justify-between gap-3"><strong className="text-sm text-slate-900">{kind.label}</strong><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold tabular-nums">{countMap[kind.value] || 0}</span></span><span className="mt-2 block text-xs text-slate-500">{kind.description}</span></Link>)}
        </div>
      </section>
      <form method="get" className="mb-7 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4">
        <label className="min-w-0 flex-1 text-sm font-semibold">جست‌وجوی سراسری منابع
          <input name="q" defaultValue={q} maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" placeholder="عنوان، توضیح یا مبحث" />
        </label>
        <label className="min-w-44 text-sm font-semibold">نوع منبع<select name="resource_kind" defaultValue={resourceKind} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="">همه انواع</option>{kinds.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}</select></label>
        <button className="self-end rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-bold text-white">جست‌وجو</button>
        {(q || resourceKind) && <Link href="/resources" className="self-end rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold">پاک‌کردن</Link>}
      </form>
      {result.items.length ? (
        <section aria-labelledby="resource-results-title">
          <h2 id="resource-results-title" className="mb-3 text-lg font-extrabold text-slate-900">{q || resourceKind ? "نتایج جست‌وجو" : "آخرین منابع ثبت‌شده"}</h2>
          <ul className="grid gap-4">
            {result.items.map((resource) => (
              <li key={resource.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="mb-2 text-xs text-slate-500">{kindLabels[resource.resource_kind || resource.resource_type] || "منبع آموزشی"} · {resource.track === "olympiad" ? "المپیاد" : "کنکور"} · {resource.field}</p>
                <Link href={`/resources/${resource.track}/${resource.field}/items/${resource.slug}`} className="text-lg font-extrabold text-slate-900 hover:text-blue-700">{resource.title}</Link>
                {resource.description ? <p className="mt-2 text-sm leading-7 text-slate-600">{resource.description}</p> : null}
                <p className="mt-2 text-xs text-slate-500">{resource.author || ""}{resource.publisher ? " · " + resource.publisher : ""}{resource.year ? " · " + resource.year : ""}{resource.stage ? " · " + resource.stage : ""}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-8 text-slate-600">{q || resourceKind ? "منبعی مطابق فیلترهای انتخاب‌شده پیدا نشد." : "در حال حاضر منبعی با مجوز انتشار تأییدشده برای نمایش عمومی ثبت نشده است."}</p>}
      {result.pagination.pages > 1 && <nav aria-label="صفحه‌بندی منابع" className="mt-7 flex items-center justify-between"><span className="text-xs text-slate-600" aria-current="page">صفحه {result.pagination.page} از {result.pagination.pages} · {result.pagination.total} منبع</span><div className="flex gap-2">{pageNumber > 1 && <Link href={`?page=${pageNumber - 1}${suffix}`} className="rounded-lg border px-3 py-2 text-sm font-bold">قبلی</Link>}{pageNumber < result.pagination.pages && <Link href={`?page=${pageNumber + 1}${suffix}`} className="rounded-lg border px-3 py-2 text-sm font-bold">بعدی</Link>}</div></nav>}
    </div>
  );
  if (cmsPage) return <CmsPageRenderer page={cmsPage}>{directory}</CmsPageRenderer>;
  return <main id="main-content" className="content-section"><div className="container content-narrow" dir="rtl"><p className="eyebrow">CHEKAD · RESOURCE CENTER</p><h1 className="section-heading">مرکز منابع آموزشی</h1><p className="mb-8 leading-8 text-slate-600">کتاب‌ها، جزوه‌ها، نمونه‌سؤال‌ها و آرشیو آزمون‌های منتشرشده با مجوز معتبر. مسیر آموزشی و گروه موردنظر را انتخاب کنید.</p>{directory}</div></main>;
}
