import { PageBreadcrumbs } from "../../components/structured-data";
import { ResourcesHero } from "../../components/resources-hero";
import { ResponsiveMediaImage } from "../../components/responsive-media-image";
import "./resources-hero.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildContentMetadata } from "../../lib/content-seo";
import { getCmsPage } from "../../lib/cms-pages";
import {
  getResourcePage,
  type PublicResource,
} from "../../lib/resource-center";
import {
  MIN_INDEXABLE_QUESTIONS,
  difficultyLabel,
  fieldLabel,
  getPublicQuestions,
  getPublicQuestionSets,
  getQuestionTaxonomy,
  parseQuestionFilters,
  questionTypeLabel,
  type QuestionSearchParams,
  type QuestionFilters,
  type PublicQuestion,
  type PublicQuestionSet,
} from "../../lib/question-bank";
import { learningFieldTitle, learningTrackTitle } from "../../lib/taxonomy";

type Search = QuestionSearchParams & {
  content?: string | string[];
  resource_kind?: string | string[];
  kind?: string | string[];
};

type DirectoryKind = "all" | "book" | "handout" | "question_set" | "lesson" | "question";

const DIRECTORY_KINDS: Array<{ value: DirectoryKind; label: string }> = [
  { value: "all", label: "همه منابع" },
  { value: "book", label: "کتاب" },
  { value: "handout", label: "جزوه" },
  { value: "question_set", label: "مجموعه سوالات" },
  { value: "lesson", label: "درس‌نامه" },
  { value: "question", label: "سؤال تکی" },
];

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

function directoryKind(value: string, legacyContent: string, legacyResourceKind = ""): DirectoryKind {
  const legacyKind = legacyResourceKind === "book" ? "book"
    : legacyResourceKind === "handout" ? "handout"
      : legacyResourceKind === "pdf" ? "lesson" : "";
  const candidate = value || (legacyContent === "questions" ? "question" : legacyKind || "all");
  return DIRECTORY_KINDS.some((item) => item.value === candidate) ? candidate as DirectoryKind : "all";
}

function resourceKindLabel(value?: string | null): string {
  return RESOURCE_KINDS.find((kind) => kind.value === value)?.label || "منبع آموزشی";
}

function directoryHref({
  filters,
  kind,
  track = filters.track,
  field = filters.field,
  page = 1,
}: {
  filters: QuestionFilters;
  kind: DirectoryKind;
  track?: string;
  field?: string;
  page?: number;
}): string {
  const params = new URLSearchParams();
  if (track) params.set("track", track);
  if (field) params.set("field", field);
  if (filters.q) params.set("q", filters.q);
  if (filters.topic) params.set("topic", filters.topic);
  const sameLearningPath = track === filters.track && field === filters.field;
  if (sameLearningPath && filters.subject_id) params.set("subject_id", filters.subject_id);
  if (sameLearningPath && filters.topic_id) params.set("topic_id", filters.topic_id);
  if (filters.difficulty) params.set("difficulty", filters.difficulty);
  if (filters.question_type) params.set("question_type", filters.question_type);
  if (kind !== "all") params.set("kind", kind);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/resources?${query}` : "/resources";
}

async function getLandingCounts() {
  const defaultQuestionFilters: QuestionFilters = {
    track: "", field: "", subject_id: "", topic_id: "", topic: "",
    difficulty: "", question_type: "", q: "", page: 1,
  };
  const [resources, questions, questionSets] = await Promise.all([
    getResourcePage({ page: 1, pageSize: 1 }),
    getPublicQuestions(defaultQuestionFilters),
    getPublicQuestionSets(defaultQuestionFilters),
  ]);
  return {
    resourceTotal: resources.pagination.total,
    questionTotal: questions.total + questionSets.total,
  };
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Search>;
}): Promise<Metadata> {
  const params = await searchParams;
  const filters = parseQuestionFilters(params);
  const mode = directoryKind(first(params.kind), first(params.content), first(params.resource_kind));
  const cmsPage = await getCmsPage("resources").catch(() => null);
  const isDefaultView = mode === "all" &&
    !filters.q && !filters.track && !filters.field && !filters.subject_id && !filters.topic_id &&
    !filters.difficulty && !filters.question_type && filters.page === 1;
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
  const legacyResourceKind = first(params.resource_kind);
  const kind = directoryKind(first(params.kind), first(params.content), legacyResourceKind);
  const resourceKind = kind === "book" ? "book"
    : kind === "handout" ? "handout"
      : kind === "lesson" ? "pdf"
        : kind === "all" && RESOURCE_KINDS.some((item) => item.value === legacyResourceKind) ? legacyResourceKind
          : "";
  const hasQuestionOnlyFilters = Boolean(filters.subject_id || filters.topic_id || filters.difficulty || filters.question_type);
  const showResources = !["question_set", "question"].includes(kind) &&
    !(kind === "all" && hasQuestionOnlyFilters);
  const showQuestionSets = kind === "all" || kind === "question_set";
  const showQuestions = kind === "all" || kind === "question";

  const [resourceResult, questionSetResult, questionResult, taxonomy] = await Promise.all([
    showResources
      ? getResourcePage({
          track: filters.track || undefined,
          field: filters.field || undefined,
          q: filters.q || undefined,
          resourceKind: resourceKind || undefined,
          page: filters.page,
          pageSize: 20,
        })
      : Promise.resolve(null),
    showQuestionSets ? getPublicQuestionSets(filters) : Promise.resolve(null),
    showQuestions ? getPublicQuestions(filters) : Promise.resolve(null),
    getQuestionTaxonomy(),
  ]);

  const maxPages = Math.max(
    resourceResult?.pagination.pages || 0,
    questionSetResult?.pages || 0,
    questionResult?.pages || 0,
    1,
  );
  if (filters.page > maxPages) notFound();

  const scopedSubjects = taxonomy.subjects.filter((subject) =>
    (!filters.track || subject.track === filters.track) &&
    (!filters.field || subject.field === filters.field),
  );
  const selectedSubject = scopedSubjects.find((subject) => String(subject.id) === filters.subject_id);
  const topics = selectedSubject?.topics || [];

  const fieldOptions = filters.track === "olympiad"
    ? [{ value: "physics", label: "فیزیک" }, { value: "computer", label: "کامپیوتر" }]
    : filters.track === "konkur"
      ? [
          { value: "mathematics", label: "ریاضی" },
          { value: "experimental_sciences", label: "تجربی" },
          { value: "humanities", label: "انسانی" },
        ]
      : [
          { value: "mathematics", label: "ریاضی" },
          { value: "experimental_sciences", label: "تجربی" },
          { value: "humanities", label: "انسانی" },
          { value: "physics", label: "المپیاد فیزیک" },
          { value: "computer", label: "المپیاد کامپیوتر" },
        ];

  const topCategories = [
    { track: "konkur", field: "mathematics", label: "ریاضی", image: "/images/resources-track-mathematics.webp" },
    { track: "konkur", field: "experimental_sciences", label: "تجربی", image: "/images/resources-track-experimental.webp" },
    { track: "konkur", field: "humanities", label: "انسانی", image: "/images/resources-track-humanities.webp" },
    { track: "olympiad", field: "physics", label: "المپیاد فیزیک", image: "/images/resources-track-physics.webp" },
    { track: "olympiad", field: "computer", label: "المپیاد کامپیوتر", image: "/images/resources-track-computer.webp" },
  ];

  const totalCount =
    (resourceResult?.pagination.total || 0) +
    (questionSetResult?.total || 0) +
    (questionResult?.total || 0);

  const breadcrumbs = (
    <PageBreadcrumbs
      pathname="/resources"
      kind="collection"
      name="منابع آموزشی"
      description="کتابخانه یکپارچه منابع و پرسش‌های آموزشی کنکور و المپیاد"
      items={[{ href: "/", label: "خانه" }, { label: "منابع آموزشی" }]}
    />
  );

  return (
    <main id="main-content" className="resources-page-shell">
      <div className="container resources-directory" dir="rtl">
        <ResourcesHero breadcrumbs={breadcrumbs} />

        <section className="resources-catalog" aria-label="جست‌وجو و فهرست منابع آموزشی">
          <nav className="resources-track-picker" aria-label="انتخاب رشته یا مسیر آموزشی">
            {topCategories.map((category) => {
              const selected = filters.track === category.track && filters.field === category.field;
              const href = selected
                ? directoryHref({ filters, kind, track: "", field: "" })
                : directoryHref({ filters, kind, track: category.track, field: category.field });
              return (
                <Link
                  key={`${category.track}-${category.field}`}
                  href={href}
                  aria-current={selected ? "page" : undefined}
                  className={`resources-track-option${selected ? " is-active" : ""}`}
                  style={{ backgroundImage: `url("${category.image}")` }}
                >
                  <span className="resources-track-label">{category.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="resources-results-toolbar">
            <form method="get" action="/resources" className="resources-search-form" role="search">
              {filters.track ? <input type="hidden" name="track" value={filters.track} /> : null}
              {filters.field ? <input type="hidden" name="field" value={filters.field} /> : null}
              {kind !== "all" ? <input type="hidden" name="kind" value={kind} /> : null}
              {filters.subject_id ? <input type="hidden" name="subject_id" value={filters.subject_id} /> : null}
              {filters.topic_id ? <input type="hidden" name="topic_id" value={filters.topic_id} /> : null}
              {filters.topic ? <input type="hidden" name="topic" value={filters.topic} /> : null}
              {filters.difficulty ? <input type="hidden" name="difficulty" value={filters.difficulty} /> : null}
              {filters.question_type ? <input type="hidden" name="question_type" value={filters.question_type} /> : null}
              <label className="sr-only" htmlFor="resources-search">جست‌وجو در منابع آموزشی</label>
              <input
                id="resources-search"
                type="search"
                name="q"
                maxLength={120}
                defaultValue={filters.q}
                placeholder="جست‌وجو در منابع..."
              />
              <span aria-hidden="true" className="resources-search-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
              </span>
              <button type="submit">جست‌وجو</button>
            </form>
            <p className="resources-results-count" role="status" aria-live="polite">
              <span className="resources-count-icon" aria-hidden="true">▤</span>
              {totalCount.toLocaleString("fa-IR")} منبع یافت شد
            </p>
          </div>

          <div className="resources-catalog-layout">
            <aside className="resources-filter-panel" aria-label="فیلتر منابع آموزشی">
              <div className="resources-filter-heading">
                <span>فیلتر منابع</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 5h16l-6.2 7.2v5.3l-3.6 1.8v-7.1L4 5Z" /></svg>
              </div>
              <form method="get" action="/resources" className="resources-filter-form">
                {filters.q ? <input type="hidden" name="q" value={filters.q} /> : null}

                <fieldset className="resources-filter-group">
                  <legend>نوع منبع</legend>
                  {DIRECTORY_KINDS.filter((item) => item.value !== "all").map((item) => (
                    <label key={item.value} className="resources-filter-choice">
                      <input type="radio" name="kind" value={item.value} defaultChecked={kind === item.value} />
                      <span>{item.label}</span>
                    </label>
                  ))}
                  <label className="resources-filter-choice">
                    <input type="radio" name="kind" value="all" defaultChecked={kind === "all"} />
                    <span>همه موارد</span>
                  </label>
                </fieldset>

                <fieldset className="resources-filter-group">
                  <legend>مقطع / هدف</legend>
                  <label className="resources-filter-choice">
                    <input type="radio" name="track" value="konkur" defaultChecked={filters.track === "konkur"} />
                    <span>کنکور سراسری</span>
                  </label>
                  <label className="resources-filter-choice">
                    <input type="radio" name="track" value="olympiad" defaultChecked={filters.track === "olympiad"} />
                    <span>المپیاد علمی</span>
                  </label>
                  <label className="resources-filter-choice">
                    <input type="radio" name="track" value="" defaultChecked={!filters.track} />
                    <span>همه مسیرها</span>
                  </label>
                </fieldset>

                <fieldset className="resources-filter-group">
                  <legend>رشته / گروه آموزشی</legend>
                  <select name="field" defaultValue={filters.field} aria-label="رشته یا گروه آموزشی">
                    <option value="">همه رشته‌ها</option>
                    {fieldOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </fieldset>

                <fieldset className="resources-filter-group">
                  <legend>درس</legend>
                  <select name="subject_id" defaultValue={filters.subject_id}>
                    <option value="">همه درس‌ها</option>
                    {scopedSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.title}</option>)}
                  </select>
                  <select name="topic_id" defaultValue={filters.topic_id} disabled={!selectedSubject}>
                    <option value="">همه مباحث</option>
                    {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.parent_topic_id ? "↳ " : ""}{topic.title}</option>)}
                  </select>
                </fieldset>

                <fieldset className="resources-filter-group">
                  <legend>سطح دشواری</legend>
                  <select name="difficulty" defaultValue={filters.difficulty}>
                    <option value="">همه سطوح</option>
                    <option value="introductory">مقدماتی</option>
                    <option value="intermediate">متوسط</option>
                    <option value="advanced">پیشرفته</option>
                  </select>
                </fieldset>

                <div className="resources-filter-actions">
                  <button type="submit">اعمال فیلترها</button>
                  <Link href="/resources">پاک‌کردن فیلترها</Link>
                </div>
              </form>
            </aside>

            <section className="resources-results-panel" aria-label="نتایج منابع آموزشی">
              <div className="resources-card-grid">
                {resourceResult?.items.map((resource) => (
                  <ResourceCard key={`resource-${resource.id}`} resource={resource} />
                ))}
                {questionSetResult?.items.map((set) => (
                  <QuestionSetCard key={`set-${set.slug}`} set={set} />
                ))}
                {questionResult?.items.map((question) => (
                  <QuestionCard key={`question-${question.slug}`} question={question} />
                ))}
              </div>

              {!totalCount ? (
                <div className="resources-empty-state">
                  <span aria-hidden="true">⌕</span>
                  <h2>موردی پیدا نشد</h2>
                  <p>با تغییر رشته، نوع منبع یا عبارت جست‌وجو دوباره امتحان کن.</p>
                  <Link href="/resources">نمایش همه منابع</Link>
                </div>
              ) : null}

              {maxPages > 1 ? (
                <nav className="resources-pagination" aria-label="صفحه‌بندی منابع آموزشی">
                  {filters.page > 1 ? <Link rel="prev" href={directoryHref({ filters, kind, page: filters.page - 1 })}>صفحه قبل</Link> : <span />}
                  <span aria-current="page">{filters.page.toLocaleString("fa-IR")} / {maxPages.toLocaleString("fa-IR")}</span>
                  {filters.page < maxPages ? <Link rel="next" href={directoryHref({ filters, kind, page: filters.page + 1 })}>صفحه بعد</Link> : <span />}
                </nav>
              ) : null}
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}

function ResourceCard({ resource }: { resource: PublicResource }) {
  const href = `/resources/${resource.track}/${resource.field}/items/${resource.slug}`;
  const trackLabel = learningTrackTitle(resource.track);
  const fieldTitle = learningFieldTitle(resource.track, resource.field);
  const kindLabel = resourceKindLabel(resource.resource_kind || resource.resource_type);
  return (
    <article className="resources-item-card">
      <Link href={href} className="resources-card-cover-link" aria-label={`مشاهده ${resource.title}`}>
        <div className="resources-card-cover">
          {resource.cover_image_url ? (
            <ResponsiveMediaImage
              src={resource.cover_image_url}
              alt={resource.title}
              fallbackAlt={resource.title}
              width={480}
              height={620}
              sizes="(max-width: 700px) 45vw, (max-width: 1100px) 30vw, 220px"
              className="resources-card-cover-image"
              fit="contain"
            />
          ) : (
            <div className="resources-card-cover-placeholder" aria-hidden="true">
              <span className="resources-placeholder-mark">PDF</span>
              <span className="resources-placeholder-lines"><i /><i /><i /></span>
              <span className="resources-placeholder-label">{kindLabel}</span>
            </div>
          )}
          <span className={`resources-card-badge${resource.track === "olympiad" ? " is-olympiad" : ""}`}>{trackLabel}</span>
        </div>
      </Link>
      <div className="resources-card-body">
        <p className="resources-card-eyebrow">{fieldTitle} · {kindLabel}</p>
        <Link href={href} className="resources-card-title">{resource.title}</Link>
        <div className="resources-card-meta">
          <span>{resource.page_count ? `${resource.page_count.toLocaleString("fa-IR")} صفحه` : "فایل آموزشی"}</span>
          <span>PDF</span>
        </div>
        <div className="resources-card-actions">
          <Link href={href} className="resources-download-link">
            <span>مشاهده و دریافت فایل</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v12m0 0 5-5m-5 5-5-5M4 19v2h16v-2" /></svg>
          </Link>
          <Link href={href} className="resources-save-link" aria-label={`جزئیات ${resource.title}`} title="مشاهده جزئیات منبع">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 3h12v18l-6-4-6 4V3Z" /></svg>
          </Link>
        </div>
      </div>
    </article>
  );
}

function QuestionSetCard({ set }: { set: PublicQuestionSet }) {
  return (
    <article className="resources-item-card">
      <Link href={`/question-sets/${set.slug}`} className="resources-card-cover-link" aria-label={`مشاهده ${set.title}`}>
        <div className="resources-card-cover resources-card-cover-question">
          <div className="resources-question-cover-mark" aria-hidden="true">
            <span>؟</span><span>∑</span><span>✓</span>
          </div>
          <span className="resources-card-badge is-konkur">مجموعه سؤال</span>
        </div>
      </Link>
      <div className="resources-card-body">
        <p className="resources-card-eyebrow">{fieldLabel(set.field)}{set.subject_title ? ` · ${set.subject_title}` : ""}</p>
        <Link href={`/question-sets/${set.slug}`} className="resources-card-title">{set.title}</Link>
        <div className="resources-card-meta">
          <span>{set.difficulty ? difficultyLabel(set.difficulty) : "مجموعه آموزشی"}</span>
          <span>سؤال</span>
        </div>
        <div className="resources-card-actions">
          <Link href={`/question-sets/${set.slug}`} className="resources-download-link">
            <span>مشاهده مجموعه</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 5h16v14H4zM8 9h8M8 13h5" /></svg>
          </Link>
          <span className="resources-save-link" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 3h12v18l-6-4-6 4V3Z" /></svg>
          </span>
        </div>
      </div>
    </article>
  );
}

function QuestionCard({ question }: { question: PublicQuestion }) {
  const href = `/questions/${question.slug}`;
  return (
    <article className="resources-item-card">
      <Link href={href} className="resources-card-cover-link" aria-label={`مشاهده ${question.title}`}>
        <div className="resources-card-cover resources-card-cover-question">
          <div className="resources-question-cover-mark" aria-hidden="true">
            <span>؟</span><span>+</span><span>✓</span>
          </div>
          <span className="resources-card-badge is-konkur">سؤال</span>
        </div>
      </Link>
      <div className="resources-card-body">
        <p className="resources-card-eyebrow">{fieldLabel(question.field)}{question.subject_title ? ` · ${question.subject_title}` : ""}</p>
        <Link href={href} className="resources-card-title">{question.title}</Link>
        <div className="resources-card-meta">
          <span>{difficultyLabel(question.difficulty)}</span>
          <span>{questionTypeLabel(question.question_type)}</span>
        </div>
        <div className="resources-card-actions">
          <Link href={href} className="resources-download-link">
            <span>مشاهده سؤال</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 5h16v14H4zM8 9h8M8 13h5" /></svg>
          </Link>
          <span className="resources-save-link" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 3h12v18l-6-4-6 4V3Z" /></svg>
          </span>
        </div>
      </div>
    </article>
  );
}
