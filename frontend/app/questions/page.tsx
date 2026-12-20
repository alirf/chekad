import { PageBreadcrumbs } from "../../components/structured-data";
import type { Metadata } from "next";
import { buildPageMetadata } from "../../lib/content-seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  MIN_INDEXABLE_QUESTIONS,
  difficultyLabel,
  fieldLabel,
  getPublicQuestions,
  getQuestionTaxonomy,
  hasQuestionFilters,
  parseQuestionFilters,
  questionFilterParams,
  questionTypeLabel,
  type QuestionSearchParams,
} from "../../lib/question-bank";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<QuestionSearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const filters = parseQuestionFilters(params);
  const result = await getPublicQuestions(filters);
  const indexableArchive = !hasQuestionFilters(filters, true) && result.total >= MIN_INDEXABLE_QUESTIONS;
  return buildPageMetadata({
    title: "بانک سؤال چکاد | پرسش‌های آموزشی",
    description: "بانک سؤال آموزشی چکاد با تفکیک مسیر، رشته، درس، مبحث و سطح دشواری؛ فقط سؤال‌های دارای مجوز انتشار نمایش داده می‌شوند.",
    pathname: "/questions",
    robots: { index: indexableArchive, follow: true },
  });
}

export default async function QuestionsPage({
  searchParams,
}: {
  searchParams: Promise<QuestionSearchParams>;
}) {
  const params = await searchParams;
  const filters = parseQuestionFilters(params);
  const [result, taxonomy] = await Promise.all([
    getPublicQuestions(filters),
    getQuestionTaxonomy(),
  ]);
  const scopedSubjects = taxonomy.subjects.filter((subject) =>
    (!filters.track || subject.track === filters.track) &&
    (!filters.field || subject.field === filters.field),
  );
  const selectedSubject = scopedSubjects.find((subject) => String(subject.id) === filters.subject_id);
  const topics = selectedSubject?.topics || [];
  if (filters.page > Math.max(1, result.pages)) notFound();
  const pageHref = (page: number) => "/questions?" + questionFilterParams(filters, page).toString();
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
      <PageBreadcrumbs pathname="/questions" kind="collection" name="بانک سؤال چکاد" items={[{ href: "/", label: "خانه" }, { label: "بانک سؤال" }]} />
      <div className="container content-narrow" dir="rtl">
        <p className="eyebrow">CHEKAD · QUESTION BANK</p>
        <h1 className="section-heading">بانک سؤال چکاد</h1>
        <p className="mb-7 leading-8 text-slate-600">
          سؤال‌های آموزشی منتشرشده، با تفکیک مسیر المپیاد و کنکور، درس و مبحث. دسترسی عمومی تنها برای محتوای دارای مجوز انتشار فعال است.
        </p>

        <form method="get" action="/questions" className="mb-8 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-semibold text-slate-700">جست‌وجو در سؤال‌ها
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
              {scopedSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.title}</option>)}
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
          <label className="text-sm font-semibold text-slate-700">نوع سؤال
            <select name="question_type" defaultValue={filters.question_type} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
              <option value="">همه انواع</option>
              <option value="short_answer">پاسخ کوتاه</option>
              <option value="multiple_choice">چندگزینه‌ای</option>
              <option value="calculation">محاسباتی</option>
              <option value="proof">اثبات</option>
              <option value="other">سایر</option>
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-3">
            <button type="submit" className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-bold text-white">اعمال فیلترها</button>
            <Link href="/questions" className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700">حذف فیلترها</Link>
          </div>
        </form>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">سؤال‌های منتشرشده</h2>
          <p className="text-xs text-slate-600" role="status" aria-live="polite" aria-atomic="true">{result.total.toLocaleString("fa-IR")} سؤال · صفحه {result.page.toLocaleString("fa-IR")} از {Math.max(result.pages, 1).toLocaleString("fa-IR")}</p>
        </div>

        {result.items.length ? (
          <ul className="grid gap-4">
            {result.items.map((question) => (
              <li key={question.slug} className="rounded-2xl border border-slate-200 bg-white p-5">
                <Link href={"/questions/" + question.slug} className="text-lg font-extrabold text-slate-900 hover:text-blue-700">{question.title}</Link>
                <p className="mt-2 text-sm text-slate-500">
                  {fieldLabel(question.field)}
                  {question.subject_title ? " · " + question.subject_title : ""}
                  {question.topic_title ? " · " + question.topic_title : question.topic ? " · " + question.topic : ""}
                  {" · " + difficultyLabel(question.difficulty)}
                  {" · " + questionTypeLabel(question.question_type)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-8 text-slate-600">
            در حال حاضر سؤالِ تأییدشده‌ای با این مشخصات برای نمایش عمومی وجود ندارد.
          </p>
        )}

        {result.pages > 1 ? (
          <nav aria-label="صفحه‌بندی بانک سؤال" className="mt-8 flex items-center justify-center gap-3">
            {result.page > 1 ? <Link rel="prev" href={pageHref(result.page - 1)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">صفحه قبل</Link> : null}
            <span className="text-sm text-slate-600" aria-current="page">{result.page.toLocaleString("fa-IR")} / {result.pages.toLocaleString("fa-IR")}</span>
            {result.page < result.pages ? <Link rel="next" href={pageHref(result.page + 1)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">صفحه بعد</Link> : null}
          </nav>
        ) : null}
      </div>
    </main>
  );
}
