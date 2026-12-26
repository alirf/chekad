import { PageBreadcrumbs } from "../../components/structured-data";
import type { Metadata } from "next";
import { buildPageMetadata } from "../../lib/content-seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  MIN_INDEXABLE_QUESTIONS,
  difficultyLabel,
  fieldLabel,
  getPublicQuestionSets,
  getQuestionTaxonomy,
  hasQuestionFilters,
  parseQuestionFilters,
  questionFilterParams,
  type QuestionSearchParams,
} from "../../lib/question-bank";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<QuestionSearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const filters = parseQuestionFilters(params);
  const result = await getPublicQuestionSets(filters);
  return buildPageMetadata({
    title: "مجموعه سؤال‌ها",
    description: "مجموعه‌های موضوعی بانک سؤال چکاد؛ فقط مجموعه‌های دارای مجوز و سؤال‌های تأییدشده نمایش داده می‌شوند.",
    pathname: "/question-sets",
    robots: { index: !hasQuestionFilters(filters, true) && result.total >= MIN_INDEXABLE_QUESTIONS, follow: true },
  });
}

export default async function QuestionSetsPage({
  searchParams,
}: {
  searchParams: Promise<QuestionSearchParams>;
}) {
  const params = await searchParams;
  const filters = parseQuestionFilters(params);
  const [result, taxonomy] = await Promise.all([
    getPublicQuestionSets(filters),
    getQuestionTaxonomy(),
  ]);
  const subjects = taxonomy.subjects.filter((subject) =>
    (!filters.track || subject.track === filters.track) &&
    (!filters.field || subject.field === filters.field),
  );
  const selectedSubject = subjects.find((subject) => String(subject.id) === filters.subject_id);
  const topics = selectedSubject?.topics || [];
  if (filters.page > Math.max(1, result.pages)) notFound();
  const pageHref = (page: number) => "/question-sets?" + questionFilterParams(filters, page).toString();
  const fieldOptions = filters.track === "olympiad"
    ? [{ value: "physics", label: "فیزیک" }, { value: "computer", label: "کامپیوتر" }]
    : filters.track === "konkur"
      ? [
          { value: "humanities", label: "علوم انسانی" },
          { value: "mathematics", label: "ریاضی" },
          { value: "experimental_sciences", label: "علوم تجربی" },
        ]
      : [];

  return (
    <main id="main-content" className="content-section">
      <PageBreadcrumbs pathname="/question-sets" kind="collection" name="مجموعه سؤال‌ها" items={[{ href: "/", label: "خانه" }, { href: "/resources?content=questions", label: "منابع آموزشی" }, { label: "مجموعه سؤال‌ها" }]} />
      <div className="container content-narrow" dir="rtl">
        <p className="eyebrow">CHEKAD · QUESTION SETS</p>
        <h1 className="section-heading">مجموعه سؤال‌ها</h1>
        <p className="mb-7 leading-8 text-slate-600">
          مجموعه‌های موضوعی از سؤال‌های منتشرشده و دارای مجوز؛ وضعیت انتشار مجموعه با وضعیت تک‌تک سؤال‌های عضو آن کنترل می‌شود.
        </p>

        <form method="get" action="/question-sets" className="mb-8 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-semibold text-slate-700">جست‌وجو در مجموعه سؤال‌ها
            <input type="search" name="q" maxLength={120} defaultValue={filters.q} placeholder="عنوان، متن یا مبحث" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="text-sm font-semibold text-slate-700">مسیر آموزشی
            <select name="track" defaultValue={filters.track} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
              <option value="">همه مسیرها</option>
              <option value="olympiad">المپیاد</option>
              <option value="konkur">کنکور</option>
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">گروه / رشته
            <select name="field" defaultValue={filters.field} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
              <option value="">همه گروه‌ها</option>
              {fieldOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">درس
            <select name="subject_id" defaultValue={filters.subject_id} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
              <option value="">همه درس‌ها</option>
              {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.title}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">مبحث / زیربخش
            <select name="topic_id" defaultValue={filters.topic_id} disabled={!selectedSubject} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 disabled:bg-slate-100">
              <option value="">همه مباحث</option>
              {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.parent_topic_id ? "↳ " : ""}{topic.title}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">سطح دشواری
            <select name="difficulty" defaultValue={filters.difficulty} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
              <option value="">همه سطوح</option>
              <option value="introductory">مقدماتی</option>
              <option value="intermediate">متوسط</option>
              <option value="advanced">پیشرفته</option>
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-3">
            <button type="submit" className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-bold text-white">اعمال فیلترها</button>
            <Link href="/question-sets" className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700">حذف فیلترها</Link>
          </div>
        </form>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">مجموعه‌های منتشرشده</h2>
          <p className="text-xs text-slate-500">{result.total.toLocaleString("fa-IR")} مجموعه · صفحه {result.page.toLocaleString("fa-IR")} از {Math.max(result.pages, 1).toLocaleString("fa-IR")}</p>
        </div>
        {result.items.length ? (
          <ul className="grid gap-4">
            {result.items.map((set) => (
              <li key={set.slug} className="rounded-2xl border border-slate-200 bg-white p-5">
                <Link href={"/question-sets/" + set.slug} className="text-lg font-extrabold text-slate-900 hover:text-blue-700">{set.title}</Link>
                {set.description ? <p className="mt-2 text-sm leading-7 text-slate-600">{set.description}</p> : null}
                <p className="mt-2 text-xs text-slate-500">
                  {fieldLabel(set.field)}
                  {set.subject_title ? " · " + set.subject_title : ""}
                  {set.topic_title ? " · " + set.topic_title : set.topic ? " · " + set.topic : ""}
                  {set.difficulty ? " · " + difficultyLabel(set.difficulty) : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-8 text-slate-600">
            در حال حاضر مجموعهٔ تأییدشده‌ای با این مشخصات برای نمایش عمومی وجود ندارد.
          </p>
        )}

        {result.pages > 1 ? (
          <nav aria-label="صفحه‌بندی مجموعه سؤال‌ها" className="mt-8 flex items-center justify-center gap-3">
            {result.page > 1 ? <Link rel="prev" href={pageHref(result.page - 1)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">صفحه قبل</Link> : null}
            <span className="text-sm text-slate-600" aria-current="page">{result.page.toLocaleString("fa-IR")} / {result.pages.toLocaleString("fa-IR")}</span>
            {result.page < result.pages ? <Link rel="next" href={pageHref(result.page + 1)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">صفحه بعد</Link> : null}
          </nav>
        ) : null}
      </div>
    </main>
  );
}
