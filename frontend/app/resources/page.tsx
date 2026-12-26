import { PageBreadcrumbs } from "../../components/structured-data";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CmsPageRenderer } from "../../components/cms-page-renderer";
import { buildContentMetadata } from "../../lib/content-seo";
import { getCmsPage } from "../../lib/cms-pages";
import {
  getResourcePage,
  type PublicResource,
  type ResourcePage,
} from "../../lib/resource-center";
import {
  MIN_INDEXABLE_QUESTIONS,
  difficultyLabel,
  fieldLabel,
  getPublicQuestions,
  getQuestionTaxonomy,
  parseQuestionFilters,
  questionFilterParams,
  questionTypeLabel,
  type QuestionSearchParams,
  type QuestionFilters,
  type PublicQuestion,
  type QuestionTaxonomy,
} from "../../lib/question-bank";
import { learningFieldTitle, learningTrackTitle } from "../../lib/taxonomy";

type Search = QuestionSearchParams & {
  content?: string | string[];
  resource_kind?: string | string[];
};

type ContentMode = "all" | "resources" | "questions";

const RESOURCE_KINDS = [
  { value: "book", label: "کتاب" },
  { value: "pdf", label: "فایل PDF" },
  { value: "handout", label: "جزوه و درس‌نامه" },
  { value: "sample_question", label: "نمونه سؤال" },
  { value: "problem_set", label: "مجموعه مسئله" },
  { value: "past_exam", label: "آزمون سال‌های گذشته" },
  { value: "past_exam_answer", label: "پاسخ‌نامه آزمون" },
  { value: "solution", label: "راه‌حل تشریحی" },
] as const;

const first = (value?: string | string[]) =>
  Array.isArray(value) ? value[0] || "" : value || "";

function contentMode(value: string): ContentMode {
  return value === "resources" || value === "questions" ? value : "all";
}

function resourceKindLabel(value?: string | null): string {
  return RESOURCE_KINDS.find((kind) => kind.value === value)?.label || "منبع آموزشی";
}

function buildModeHref(mode: ContentMode, filters: QuestionFilters): string {
  const params = new URLSearchParams();
  if (mode !== "all") params.set("content", mode);
  if (filters.q) params.set("q", filters.q);
  if (filters.track) params.set("track", filters.track);
  if (filters.field) params.set("field", filters.field);
  const query = params.toString();
  return query ? `/resources?${query}` : "/resources";
}

function resourcePageHref(filters: QuestionFilters, resourceKind: string, page: number): string {
  const params = new URLSearchParams();
  params.set("content", "resources");
  if (filters.q) params.set("q", filters.q);
  if (filters.track) params.set("track", filters.track);
  if (filters.field) params.set("field", filters.field);
  if (resourceKind) params.set("resource_kind", resourceKind);
  if (page > 1) params.set("page", String(page));
  return `/resources?${params.toString()}`;
}

function questionPageHref(filters: QuestionFilters, page: number): string {
  const params = questionFilterParams(filters, page);
  params.set("content", "questions");
  return `/resources?${params.toString()}`;
}

async function getLandingCounts() {
  const defaultQuestionFilters: QuestionFilters = {
    track: "", field: "", subject_id: "", topic_id: "", topic: "",
    difficulty: "", question_type: "", q: "", page: 1,
  };
  const [resources, questions] = await Promise.all([
    getResourcePage({ page: 1, pageSize: 1 }),
    getPublicQuestions(defaultQuestionFilters),
  ]);
  return { resourceTotal: resources.pagination.total, questionTotal: questions.total };
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Search>;
}): Promise<Metadata> {
  const params = await searchParams;
  const filters = parseQuestionFilters(params);
  const mode = contentMode(first(params.content));
  const cmsPage = await getCmsPage("resources").catch(() => null);
  const isDefaultView = mode === "all" &&
    !filters.q && !filters.track && !filters.field && filters.page === 1;
  const counts = isDefaultView ? await getLandingCounts() : null;
  const canIndex = isDefaultView &&
    Boolean(counts && (counts.resourceTotal > 0 || counts.questionTotal >= MIN_INDEXABLE_QUESTIONS)) &&
    cmsPage?.robots_index !== false;

  const pageTitle = "منابع آموزشی چکاد | کتاب‌ها، جزوه‌ها و بانک سؤال";
  const pageDescription = "کتابخانه یکپارچه منابع آموزشی چکاد؛ کتاب‌ها، جزوه‌ها، فایل‌های آموزشی، نمونه سؤال‌ها و پرسش‌های کنکور و المپیاد.";
  return buildContentMetadata({
    record: {
      ...(cmsPage || {}),
      seo_title: pageTitle,
      seo_description: pageDescription,
      og_title: pageTitle,
      og_description: pageDescription,
      canonical_path: "/resources",
      robots_index: canIndex,
    },
    title: pageTitle,
    description: pageDescription,
    pathname: "/resources",
    featureImageUrl: cmsPage?.image_url,
    featureImageAlt: cmsPage?.image_alt,
    locale: "fa_IR",
    defaultIndex: canIndex,
  });
}

export default async function LearningResourcesPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const params = await searchParams;
  const filters = parseQuestionFilters(params);
  const mode = contentMode(first(params.content));
  const requestedKind = first(params.resource_kind);
  const resourceKind = RESOURCE_KINDS.some((kind) => kind.value === requestedKind) ? requestedKind : "";
  const pageNumber = filters.page;

  const resourcePromise: Promise<ResourcePage | null> = mode === "questions"
    ? Promise.resolve(null)
    : getResourcePage({
        track: filters.track || undefined,
        field: filters.field || undefined,
        q: filters.q || undefined,
        resourceKind: mode === "resources" ? resourceKind || undefined : undefined,
        page: mode === "resources" ? pageNumber : 1,
        pageSize: mode === "all" ? 6 : 20,
      });

  const questionPromise: Promise<Awaited<ReturnType<typeof getPublicQuestions>> | null> = mode === "resources"
    ? Promise.resolve(null)
    : getPublicQuestions({ ...filters, page: mode === "questions" ? pageNumber : 1 });

  const taxonomyPromise: Promise<QuestionTaxonomy | null> = mode === "questions"
    ? getQuestionTaxonomy()
    : Promise.resolve(null);

  const cmsPromise = getCmsPage("resources").catch(() => null);

  const [resourceResult, questionResult, taxonomy, cmsPage] = await Promise.all([
    resourcePromise,
    questionPromise,
    taxonomyPromise,
    cmsPromise,
  ]);

  if (mode === "resources" && resourceResult && pageNumber > Math.max(1, resourceResult.pagination.pages)) notFound();
  if (mode === "questions" && questionResult && pageNumber > Math.max(1, questionResult.pages)) notFound();

  const scopedSubjects = (taxonomy?.subjects || []).filter((subject) =>
    (!filters.track || subject.track === filters.track) &&
    (!filters.field || subject.field === filters.field),
  );
  const selectedSubject = scopedSubjects.find((subject) => String(subject.id) === filters.subject_id);
  const topics = selectedSubject?.topics || [];

  const fieldOptions = filters.track === "olympiad"
    ? [{ value: "physics", label: "فیزیک" }, { value: "computer", label: "کامپیوتر" }]
    : filters.track === "konkur"
      ? [
          { value: "humanities", label: "علوم انسانی" },
          { value: "mathematics", label: "ریاضی" },
          { value: "experimental_sciences", label: "علوم تجربی" },
        ]
      : [];

  const modeHref = (nextMode: ContentMode) => buildModeHref(nextMode, filters);
  const hasSharedFilters = Boolean(filters.q || filters.track || filters.field);
  const resetHref = mode === "all" ? "/resources" : `/resources?content=${mode}`;

  const breadcrumbs = (
    <PageBreadcrumbs
      pathname="/resources"
      kind="collection"
      name="منابع آموزشی"
      description="کتابخانه یکپارچه منابع و پرسش‌های آموزشی کنکور و المپیاد"
      items={[{ href: "/", label: "خانه" }, { label: "منابع آموزشی" }]}
    />
  );

  const directory = (
    <div className="container content-narrow" dir="rtl">
      <section className="relative mb-7 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900 px-6 py-8 text-white sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -left-12 -top-16 h-56 w-56 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -left-2 -top-6 h-36 w-36 rounded-full border border-white/10" />
        <div className="relative max-w-2xl">
          <p className="text-xs font-bold tracking-[0.18em] text-blue-200">CHEKAD · LEARNING LIBRARY</p>
          <h2 className="mt-3 text-2xl font-black leading-relaxed sm:text-3xl">یادگیری را از منبع درست شروع کن</h2>
          <p className="mt-3 max-w-xl text-sm leading-8 text-slate-200">
            کتاب‌ها، جزوه‌ها، فایل‌های آموزشی و بانک سؤال کنکور و المپیاد؛ همه در یک کتابخانه، با امکان جست‌وجو و فیلتر بر اساس مسیر و رشته.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href={buildModeHref("resources", filters)} className="rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-slate-900 transition hover:bg-blue-50">مرور کتاب‌ها و جزوه‌ها</Link>
            <Link href={buildModeHref("questions", filters)} className="rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/15">رفتن به بانک سؤال</Link>
          </div>
        </div>
      </section>

      <nav aria-label="دسته‌بندی محتوای آموزشی" className="mb-5 grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-2">
        <Link
          href={modeHref("all")}
          aria-current={mode === "all" ? "page" : undefined}
          className={`rounded-xl px-2 py-3 text-center text-sm font-extrabold transition sm:px-4 ${mode === "all" ? "bg-blue-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}
        >
          همه محتوا
        </Link>
        <Link
          href={modeHref("resources")}
          aria-current={mode === "resources" ? "page" : undefined}
          className={`rounded-xl px-2 py-3 text-center text-sm font-extrabold transition sm:px-4 ${mode === "resources" ? "bg-blue-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}
        >
          کتاب و جزوه
        </Link>
        <Link
          href={modeHref("questions")}
          aria-current={mode === "questions" ? "page" : undefined}
          className={`rounded-xl px-2 py-3 text-center text-sm font-extrabold transition sm:px-4 ${mode === "questions" ? "bg-blue-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}
        >
          بانک سؤال
        </Link>
      </nav>

      <form method="get" action="/resources" className="mb-8 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        {mode !== "all" ? <input type="hidden" name="content" value={mode} /> : null}
        <label className="text-sm font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
          جست‌وجو در منابع آموزشی
          <input
            type="search"
            name="q"
            maxLength={120}
            defaultValue={filters.q}
            placeholder="عنوان کتاب، نام درس، مبحث یا متن سؤال را جست‌وجو کن"
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-normal outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
        </label>
        <label className="text-sm font-bold text-slate-700">
          مسیر آموزشی
          <select name="track" defaultValue={filters.track} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm">
            <option value="">کنکور و المپیاد</option>
            <option value="olympiad">المپیاد</option>
            <option value="konkur">کنکور</option>
          </select>
        </label>
        <label className="text-sm font-bold text-slate-700">
          رشته / گروه
          <select name="field" defaultValue={filters.field} disabled={!filters.track} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm disabled:bg-slate-100">
            <option value="">همه رشته‌ها</option>
            {fieldOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>

        {mode === "resources" ? (
          <label className="text-sm font-bold text-slate-700">
            نوع منبع
            <select name="resource_kind" defaultValue={resourceKind} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm">
              <option value="">همه منابع</option>
              {RESOURCE_KINDS.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
            </select>
          </label>
        ) : null}

        {mode === "questions" ? (
          <>
            <label className="text-sm font-bold text-slate-700">
              درس
              <select name="subject_id" defaultValue={filters.subject_id} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm">
                <option value="">همه درس‌ها</option>
                {scopedSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.title}</option>)}
              </select>
            </label>
            <label className="text-sm font-bold text-slate-700">
              مبحث / زیربخش
              <select name="topic_id" defaultValue={filters.topic_id} disabled={!selectedSubject} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm disabled:bg-slate-100">
                <option value="">همه مباحث</option>
                {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.parent_topic_id ? "↳ " : ""}{topic.title}</option>)}
              </select>
            </label>
            <label className="text-sm font-bold text-slate-700">
              سطح دشواری
              <select name="difficulty" defaultValue={filters.difficulty} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm">
                <option value="">همه سطوح</option>
                <option value="introductory">مقدماتی</option>
                <option value="intermediate">متوسط</option>
                <option value="advanced">پیشرفته</option>
              </select>
            </label>
            <label className="text-sm font-bold text-slate-700">
              نوع سؤال
              <select name="question_type" defaultValue={filters.question_type} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm">
                <option value="">همه انواع</option>
                <option value="short_answer">پاسخ کوتاه</option>
                <option value="multiple_choice">چندگزینه‌ای</option>
                <option value="calculation">محاسباتی</option>
                <option value="proof">اثبات</option>
                <option value="other">سایر</option>
              </select>
            </label>
          </>
        ) : null}

        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-3">
          <button type="submit" className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-blue-800">اعمال فیلترها</button>
          {(hasSharedFilters || resourceKind || filters.subject_id || filters.topic_id || filters.difficulty || filters.question_type) ? (
            <Link href={resetHref} className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">پاک‌کردن فیلترها</Link>
          ) : null}
        </div>
      </form>

      {mode === "all" ? (
        <div className="space-y-10">
          <section aria-labelledby="all-resource-results">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-blue-700">کتابخانه چکاد</p>
                <h2 id="all-resource-results" className="mt-1 text-xl font-black text-slate-900">کتاب‌ها، جزوه‌ها و فایل‌های آموزشی</h2>
                <p className="mt-1 text-xs text-slate-500">{(resourceResult?.pagination.total || 0).toLocaleString("fa-IR")} منبع ثبت‌شده</p>
              </div>
              <Link href={buildModeHref("resources", filters)} className="text-sm font-extrabold text-blue-700 hover:text-blue-900">مشاهده همه منابع ←</Link>
            </div>
            {resourceResult?.items.length ? (
              <ul className="grid gap-3 md:grid-cols-2">
                {resourceResult.items.map((resource) => <ResourceCard key={resource.id} resource={resource} />)}
              </ul>
            ) : (
              <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm leading-7 text-slate-600">در حال حاضر منبعی با مجوز انتشار تأییدشده در این بخش ثبت نشده است.</p>
            )}
          </section>

          <section aria-labelledby="all-question-results">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-blue-700">تمرین و ارزیابی</p>
                <h2 id="all-question-results" className="mt-1 text-xl font-black text-slate-900">بانک سؤال</h2>
                <p className="mt-1 text-xs text-slate-500">{(questionResult?.total || 0).toLocaleString("fa-IR")} سؤال منتشرشده</p>
              </div>
              <Link href={buildModeHref("questions", filters)} className="text-sm font-extrabold text-blue-700 hover:text-blue-900">مشاهده همه سؤال‌ها ←</Link>
            </div>
            {questionResult?.items.length ? (
              <ul className="grid gap-3 md:grid-cols-2">
                {questionResult.items.slice(0, 6).map((question) => <QuestionCard key={question.slug} question={question} />)}
              </ul>
            ) : (
              <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm leading-7 text-slate-600">در حال حاضر سؤال تأییدشده‌ای برای نمایش عمومی ثبت نشده است.</p>
            )}
          </section>
        </div>
      ) : null}

      {mode === "resources" ? (
        <section aria-labelledby="resource-results-title">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="resource-results-title" className="text-xl font-black text-slate-900">منابع آموزشی منتشرشده</h2>
              <p className="mt-1 text-xs text-slate-500" role="status" aria-live="polite">
                {(resourceResult?.pagination.total || 0).toLocaleString("fa-IR")} منبع · صفحه {pageNumber.toLocaleString("fa-IR")} از {Math.max(resourceResult?.pagination.pages || 0, 1).toLocaleString("fa-IR")}
              </p>
            </div>
          </div>
          {resourceResult?.items.length ? (
            <ul className="grid gap-3 md:grid-cols-2">
              {resourceResult.items.map((resource) => <ResourceCard key={resource.id} resource={resource} />)}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm leading-8 text-slate-600">
              {filters.q || resourceKind ? "منبعی مطابق فیلترهای انتخاب‌شده پیدا نشد." : "در حال حاضر منبعی با مجوز انتشار تأییدشده برای نمایش عمومی ثبت نشده است."}
            </p>
          )}
          {resourceResult && resourceResult.pagination.pages > 1 ? (
            <nav aria-label="صفحه‌بندی منابع آموزشی" className="mt-7 flex items-center justify-between">
              {pageNumber > 1 ? <Link rel="prev" href={resourcePageHref(filters, resourceKind, pageNumber - 1)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold">صفحه قبل</Link> : <span />}
              <span className="text-sm text-slate-600" aria-current="page">{pageNumber.toLocaleString("fa-IR")} / {resourceResult.pagination.pages.toLocaleString("fa-IR")}</span>
              {pageNumber < resourceResult.pagination.pages ? <Link rel="next" href={resourcePageHref(filters, resourceKind, pageNumber + 1)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold">صفحه بعد</Link> : <span />}
            </nav>
          ) : null}
        </section>
      ) : null}

      {mode === "questions" ? (
        <section aria-labelledby="question-results-title">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="question-results-title" className="text-xl font-black text-slate-900">سؤال‌های منتشرشده</h2>
              <p className="mt-1 text-xs text-slate-500" role="status" aria-live="polite" aria-atomic="true">
                {(questionResult?.total || 0).toLocaleString("fa-IR")} سؤال · صفحه {pageNumber.toLocaleString("fa-IR")} از {Math.max(questionResult?.pages || 0, 1).toLocaleString("fa-IR")}
              </p>
            </div>
          </div>
          {questionResult?.items.length ? (
            <ul className="grid gap-3 md:grid-cols-2">
              {questionResult.items.map((question) => <QuestionCard key={question.slug} question={question} />)}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm leading-8 text-slate-600">
              در حال حاضر سؤال تأییدشده‌ای با این مشخصات برای نمایش عمومی وجود ندارد.
            </p>
          )}
          {questionResult && questionResult.pages > 1 ? (
            <nav aria-label="صفحه‌بندی بانک سؤال" className="mt-7 flex items-center justify-between">
              {pageNumber > 1 ? <Link rel="prev" href={questionPageHref(filters, pageNumber - 1)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold">صفحه قبل</Link> : <span />}
              <span className="text-sm text-slate-600" aria-current="page">{pageNumber.toLocaleString("fa-IR")} / {questionResult.pages.toLocaleString("fa-IR")}</span>
              {pageNumber < questionResult.pages ? <Link rel="next" href={questionPageHref(filters, pageNumber + 1)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold">صفحه بعد</Link> : <span />}
            </nav>
          ) : null}
        </section>
      ) : null}
    </div>
  );

  if (cmsPage) {
    return (
      <CmsPageRenderer page={{ ...cmsPage, title: "منابع آموزشی" }}>
        {breadcrumbs}
        {directory}
      </CmsPageRenderer>
    );
  }

  return (
    <main id="main-content" className="content-section">
      <div className="container content-narrow" dir="rtl">
        {breadcrumbs}
        <p className="eyebrow">CHEKAD · LEARNING LIBRARY</p>
        <h1 className="section-heading">منابع آموزشی</h1>
        <p className="mb-7 leading-8 text-slate-600">
          کتابخانه یکپارچه چکاد برای دسترسی به کتاب‌ها، جزوه‌ها، فایل‌های آموزشی و پرسش‌های کنکور و المپیاد.
        </p>
      </div>
      {directory}
    </main>
  );
}

function ResourceCard({ resource }: { resource: PublicResource }) {
  const href = `/resources/${resource.track}/${resource.field}/items/${resource.slug}`;
  const trackLabel = learningTrackTitle(resource.track);
  const fieldTitle = learningFieldTitle(resource.track, resource.field);
  return (
    <li className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-extrabold text-blue-800">{resourceKindLabel(resource.resource_kind || resource.resource_type)}</span>
        <span className="text-[11px] font-semibold text-slate-500">{trackLabel} · {fieldTitle}</span>
      </div>
      <Link href={href} className="block text-base font-black leading-7 text-slate-900 transition hover:text-blue-700">{resource.title}</Link>
      {resource.description ? <p className="mt-2 line-clamp-3 text-sm leading-7 text-slate-600">{resource.description}</p> : null}
      <p className="mt-3 text-xs leading-6 text-slate-500">
        {[resource.author, resource.publisher, resource.year ? String(resource.year) : ""].filter(Boolean).join(" · ") || "جزئیات و فایل‌های قابل دریافت در صفحه منبع"}
      </p>
      <Link href={href} className="mt-4 inline-flex text-sm font-extrabold text-blue-700 hover:text-blue-900">مشاهده منبع ←</Link>
    </li>
  );
}

function QuestionCard({ question }: { question: PublicQuestion }) {
  return (
    <li className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-extrabold text-amber-800">بانک سؤال</span>
        <span className="text-[11px] font-semibold text-slate-500">{learningTrackTitle(question.track)} · {fieldLabel(question.field)}</span>
      </div>
      <Link href={`/questions/${question.slug}`} className="block text-base font-black leading-7 text-slate-900 transition hover:text-blue-700">{question.title}</Link>
      <p className="mt-2 text-xs leading-6 text-slate-500">
        {[question.subject_title, question.topic_title || question.topic, difficultyLabel(question.difficulty), questionTypeLabel(question.question_type)].filter(Boolean).join(" · ")}
      </p>
      <Link href={`/questions/${question.slug}`} className="mt-4 inline-flex text-sm font-extrabold text-blue-700 hover:text-blue-900">مشاهده و حل سؤال ←</Link>
    </li>
  );
}
