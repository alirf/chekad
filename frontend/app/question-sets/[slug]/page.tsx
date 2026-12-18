import { ResponsiveMediaImage } from "../../../components/responsive-media-image";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "../../../components/site-ui";
import { MarkdownContent } from "../../../components/markdown-content";
import { buildContentMetadata } from "../../../lib/content-seo";
import { canonicalUrl } from "../../../lib/public-seo";
import { serializeJsonLd } from "../../../lib/json-ld";
import { isValidContentSlug } from "../../../lib/routes";
import {
  difficultyLabel,
  fieldLabel,
  getPublicQuestionSet,
  type QuestionSearchParams,
} from "../../../lib/question-bank";

export const dynamic = "force-dynamic";

function currentPage(searchParams: QuestionSearchParams): number {
  const value = Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page;
  const parsed = Number(value || 1);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function JsonLd({ value }: { value: Record<string, unknown> }) {
  const serialized = serializeJsonLd(value);
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialized }} />;
}export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<QuestionSearchParams>;
}): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  if (!isValidContentSlug(slug, 160)) {
    return { title: "مجموعه سؤال پیدا نشد", robots: { index: false, follow: false } };
  }
  const page = currentPage(query);
  const set = await getPublicQuestionSet(slug, 1, 20);
  if (!set) return { title: "مجموعه سؤال پیدا نشد", robots: { index: false, follow: false } };
  const metadata = buildContentMetadata({
    record: set,
    title: set.title,
    description: set.description,
    pathname: "/question-sets/" + set.slug,
    openGraphType: "article",
    locale: "fa_IR",
    defaultIndex: false,
  });
  const total = set.pagination?.total || 0;
  return {
    ...metadata,
    robots: {
      index: page === 1 && total >= 3 && set.robots_index === true,
      follow: set.robots_follow ?? true,
    },
  };
}

export default async function QuestionSetDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<QuestionSearchParams>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  if (!isValidContentSlug(slug, 160)) notFound();
  const page = currentPage(query);
  const set = await getPublicQuestionSet(slug, page, 20);
  if (!set) notFound();
  const pagination = set.pagination;
  const setQuestions = set.questions || [];
  const pageHref = (nextPage: number) => "/question-sets/" + set.slug + "?page=" + nextPage;

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: set.title,
    description: set.description,
    inLanguage: "fa",
    url: canonicalUrl(set.canonical_path || "/question-sets/" + set.slug),
    mainEntity: {
      "@type": "ItemList",
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      numberOfItems: pagination?.total ?? setQuestions.length,
      itemListElement: setQuestions.map((question, index) => ({
        "@type": "ListItem",
        position: (page - 1) * (pagination?.page_size || 20) + index + 1,
        url: canonicalUrl("/questions/" + question.slug),
        name: question.title,
      })),
    },
  };

  return (
    <main id="main-content" className="content-section">
      <JsonLd value={structuredData} />
      <div className="container content-narrow" dir="rtl">
        <Breadcrumbs items={[
          { href: "/", label: "خانه" },
          { href: "/question-sets", label: "مجموعه سؤال‌ها" },
          { label: set.title },
        ]} />
        <header className="mb-8">
          <p className="eyebrow">{fieldLabel(set.field)} {set.topic_title || set.topic ? "· " + (set.topic_title || set.topic) : ""}</p>
          <h1 className="section-heading">{set.title}</h1>
          {set.description ? <p className="leading-8 text-slate-600">{set.description}</p> : null}
          <p className="mt-2 text-xs text-slate-500">
            {set.subject_title ? set.subject_title + " · " : ""}
            {set.difficulty ? difficultyLabel(set.difficulty) + " · " : ""}
            {pagination?.total?.toLocaleString("fa-IR") || setQuestions.length.toLocaleString("fa-IR")} سؤال
          </p>
        </header>

        <div className="grid gap-5">
          {setQuestions.map((question, index) => (
            <article key={question.slug} className="rounded-2xl border border-slate-200 bg-white p-6">
              <p className="mb-2 text-xs font-bold text-teal-700">
                سؤال {((page - 1) * (pagination?.page_size || 20) + index + 1).toLocaleString("fa-IR")} · {question.topic_title || question.topic || ""}
              </p>
              <h2 className="mb-3 text-lg font-extrabold text-slate-900">
                <Link href={"/questions/" + question.slug}>{question.title}</Link>
              </h2>
              {question.image_url ? (
                <figure className="mb-4">
                  <ResponsiveMediaImage
                    src={question.image_url}
                    media={question.media_assets}
                    alt={question.image_alt || ("تصویر مرتبط با سؤال " + question.title)}
                    width={question.image_width || undefined}
                    height={question.image_height || undefined}
                    className="mx-auto h-auto max-h-72 w-auto max-w-full rounded-lg object-contain"
                    loading="lazy"
                    sizes="(max-width: 780px) 100vw, 780px"
                    fit="contain"
                  />
                  {question.image_caption ? <figcaption className="mt-1 text-center text-xs text-slate-500">{question.image_caption}</figcaption> : null}
                </figure>
              ) : null}
              <MarkdownContent source={question.prompt} />
              {question.attachment_url ? (
                <p className="mt-3 text-sm">
                  <a href={question.attachment_url} className="font-bold text-blue-700">دریافت فایل ضمیمه PDF</a>
                </p>
              ) : null}
              {question.options?.length ? (
                <ol className="mt-4 grid gap-2">
                  {question.options.map((option, optionIndex) => (
                    <li key={optionIndex} className="rounded-lg border border-slate-200 px-3 py-2 text-sm leading-7">
                      <span className="ml-2 font-bold text-slate-500">{(optionIndex + 1).toLocaleString("fa-IR")}.</span>
                      {option}
                    </li>
                  ))}
                </ol>
              ) : null}
              {question.solution_explanation ? (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <h3 className="mb-2 font-bold text-slate-800">توضیح راه‌حل</h3>
                  <MarkdownContent source={question.solution_explanation} />
                </div>
              ) : null}
            </article>
          ))}
        </div>

        {pagination && pagination.pages > 1 ? (
          <nav aria-label="صفحه‌بندی سؤال‌های مجموعه" className="mt-8 flex items-center justify-center gap-3">
            {pagination.page > 1 ? <Link rel="prev" href={pageHref(pagination.page - 1)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">صفحه قبل</Link> : null}
            <span className="text-sm text-slate-500">{pagination.page.toLocaleString("fa-IR")} / {pagination.pages.toLocaleString("fa-IR")}</span>
            {pagination.page < pagination.pages ? <Link rel="next" href={pageHref(pagination.page + 1)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">صفحه بعد</Link> : null}
          </nav>
        ) : null}
        <Link href="/question-sets" className="mt-7 inline-flex text-sm font-bold text-blue-700">بازگشت به مجموعه سؤال‌ها</Link>
      </div>
    </main>
  );
}
