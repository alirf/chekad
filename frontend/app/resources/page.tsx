import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

type PublicResource = {
  id: number;
  slug: string;
  title: string;
  description: string;
  track: string;
  field: string;
  resource_type: "book" | "pdf";
  resource_kind?: string;
  author?: string | null;
  publisher?: string | null;
  publication_year?: number | null;
  year?: number | null;
  stage?: string | null;
};

type ResourceList = {
  items: PublicResource[];
  pagination: { page: number; page_size: number; total: number; pages: number };
};

async function getArchiveCount(): Promise<number> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(new URL("/resources", origin), { cache: "no-store" });
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while loading /resources`);
  const records = await response.json() as unknown;
  return Array.isArray(records) ? records.length : 0;
}

async function getResources(q: string, page: number): Promise<ResourceList> {
  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const query = new URLSearchParams({ page: String(page), page_size: "20" });
  if (q) query.set("q", q);
  const response = await fetch(new URL(`/resources?${query.toString()}`, origin), { cache: "no-store" });
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while listing public resources`);
  return await response.json() as ResourceList;
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string | string[]; page?: string | string[] }> }): Promise<Metadata> {
  const search = await searchParams;
  const q = (Array.isArray(search.q) ? search.q[0] : search.q)?.trim() || "";
  const page = Number(Array.isArray(search.page) ? search.page[0] : search.page || "1") || 1;
  const count = await getArchiveCount();
  return {
    title: "مرکز منابع چکاد | کتاب‌ها، جزوه‌ها و آرشیو آزمون",
    description: "فهرست منابع آموزشی و آرشیو آزمون‌های منتشرشده با مجوز معتبر در چکاد.",
    alternates: { canonical: "/resources" },
    robots: { index: !q && page <= 1 && count > 0, follow: true },
  };
}

export default async function ResourcesPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; page?: string | string[] }> }) {
  const search = await searchParams;
  const q = (Array.isArray(search.q) ? search.q[0] : search.q)?.trim().slice(0, 120) || "";
  const requestedPage = Number(Array.isArray(search.page) ? search.page[0] : search.page || "1") || 1;
  const pageNumber = Math.max(1, Math.min(10000, requestedPage));
  const result = await getResources(q, pageNumber);
  const kindLabels: Record<string, string> = {
    book: "کتاب", pdf: "PDF", handout: "جزوه", sample_question: "نمونه سؤال",
    problem_set: "مجموعه مسئله", past_exam: "آزمون سال‌های قبل",
    past_exam_answer: "پاسخ‌نامه", solution: "راه‌حل تشریحی",
  };
  return (
    <main id="main-content" className="content-section">
      <div className="container content-narrow" dir="rtl">
        <p className="eyebrow">CHEKAD · RESOURCE CENTER</p>
        <h1 className="section-heading">مرکز منابع آموزشی</h1>
        <p className="mb-8 leading-8 text-slate-600">کتاب‌ها، جزوه‌ها، نمونه‌سؤال‌ها و آرشیو آزمون‌های منتشرشده با مجوز معتبر. مسیر آموزشی و گروه موردنظر را انتخاب کنید.</p>
        <div className="mb-8 grid gap-4 sm:grid-cols-2">
          <Link href="/resources/olympiad" className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-400"><span className="block font-extrabold text-slate-900">منابع المپیاد</span><span className="mt-1 block text-sm text-slate-600">فیزیک و کامپیوتر</span></Link>
          <Link href="/resources/konkur" className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-400"><span className="block font-extrabold text-slate-900">منابع کنکور</span><span className="mt-1 block text-sm text-slate-600">علوم انسانی، ریاضی و تجربی</span></Link>
        </div>
        <form method="get" className="mb-7 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4">
          <label className="min-w-0 flex-1 text-sm font-semibold">جست‌وجوی سراسری منابع
            <input name="q" defaultValue={q} maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" placeholder="عنوان، توضیح یا مبحث" />
          </label>
          <button className="self-end rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-bold text-white">جست‌وجو</button>
          {q && <Link href="/resources" className="self-end rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold">پاک‌کردن</Link>}
        </form>
        {result.items.length ? (
          <ul className="grid gap-4">
            {result.items.map((resource) => (
              <li key={resource.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="mb-2 text-xs text-slate-500">{kindLabels[resource.resource_kind || resource.resource_type] || "منبع آموزشی"} · {resource.track === "olympiad" ? "المپیاد" : "کنکور"} · {resource.field}</p>
                <Link href={`/resources/${resource.track}/${resource.field}/items/${resource.slug}`} className="text-lg font-extrabold text-slate-900 hover:text-blue-700">{resource.title}</Link>
                {resource.description ? <p className="mt-2 text-sm leading-7 text-slate-600">{resource.description}</p> : null}
                <p className="mt-2 text-xs text-slate-500">
                  {resource.author ? resource.author : ""}{resource.publisher ? " · " + resource.publisher : ""}{resource.publication_year ? " · " + resource.publication_year : ""}{resource.year ? " · " + resource.year : ""}{resource.stage ? " · " + resource.stage : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-8 text-slate-600">{q ? "منبعی مطابق عبارت جست‌وجو پیدا نشد." : "در حال حاضر منبعی با مجوز انتشار تأییدشده برای نمایش عمومی ثبت نشده است."}</p>}
        {result.pagination.pages > 1 && <nav aria-label="صفحه‌بندی منابع" className="mt-7 flex items-center justify-between"><span className="text-xs text-slate-500">صفحه {result.pagination.page} از {result.pagination.pages} · {result.pagination.total} منبع</span><div className="flex gap-2">{pageNumber > 1 && <Link href={`?page=${pageNumber - 1}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className="rounded-lg border px-3 py-2 text-sm font-bold">قبلی</Link>}{pageNumber < result.pagination.pages && <Link href={`?page=${pageNumber + 1}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className="rounded-lg border px-3 py-2 text-sm font-bold">بعدی</Link>}</div></nav>}
      </div>
    </main>
  );
}
