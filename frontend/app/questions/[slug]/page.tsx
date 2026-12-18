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
  getPublicQuestion,
  getRelatedQuestions,
  questionTypeLabel,
  type PublicQuestion,
} from "../../../lib/question-bank";

export const dynamic = "force-dynamic";

function JsonLd({ value }: { value: Record<string, unknown> }) {
  const serialized = serializeJsonLd(value);
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialized }} />;
}function questionStructuredData(question: PublicQuestion) {
  const topic = question.topic_title || question.topic || question.subject_title;
  const image = question.image_url
    ? question.image_url.startsWith("https://") ? question.image_url : canonicalUrl(question.image_url)
    : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "Question",
    name: question.title,
    text: question.prompt,
    inLanguage: "fa",
    educationalLevel: difficultyLabel(question.difficulty),
    about: topic ? { "@type": "Thing", name: topic } : undefined,
    image,
    dateModified: question.seo_updated_at || undefined,
    mainEntityOfPage: canonicalUrl(question.canonical_path || "/questions/" + question.slug),
    isPartOf: {
      "@type": "CollectionPage",
      name: "بانک سؤال چکاد",
      url: canonicalUrl("/questions"),
    },
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) {
    return { title: "سؤال پیدا نشد", robots: { index: false, follow: false } };
  }
  const question = await getPublicQuestion(slug);
  if (!question) return { title: "سؤال پیدا نشد", robots: { index: false, follow: false } };
  const description = [
    question.subject_title || question.topic_title || question.topic,
    difficultyLabel(question.difficulty),
    questionTypeLabel(question.question_type),
  ].filter(Boolean).join(" · ");
  return buildContentMetadata({
    record: question,
    title: question.title,
    description,
    pathname: "/questions/" + question.slug,
    openGraphType: "article",
    locale: "fa_IR",
  });
}

export default async function QuestionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isValidContentSlug(slug, 160)) notFound();
  const question = await getPublicQuestion(slug);
  if (!question) notFound();

  let relatedQuestions: PublicQuestion[] = [];
  try {
    relatedQuestions = await getRelatedQuestions(question);
  } catch {
    // The primary question remains available when the optional related-query request fails.
  }

  return (
    <main id="main-content" className="content-section">
      <JsonLd value={questionStructuredData(question)} />
      <div className="container content-narrow" dir="rtl">
        <Breadcrumbs items={[
          { href: "/", label: "خانه" },
          { href: "/questions", label: "بانک سؤال" },
          { label: question.title },
        ]} />
        <article className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-9">
          <p className="eyebrow">{fieldLabel(question.field)} · {question.track === "olympiad" ? "المپیاد" : "کنکور"}</p>
          <h1 className="section-heading">{question.title}</h1>
          <p className="mb-6 text-sm text-slate-500">
            {[question.subject_title, question.topic_title || question.topic, difficultyLabel(question.difficulty), questionTypeLabel(question.question_type), question.year?.toLocaleString("fa-IR"), question.stage]
              .filter(Boolean).join(" · ")}
          </p>

          {question.image_url ? (
            <figure className="mb-7">
              <ResponsiveMediaImage
                src={question.image_url}
                media={question.media_assets}
                alt={question.image_alt || undefined}
                fallbackAlt={"تصویر مرتبط با سؤال " + question.title}
                width={question.image_width || undefined}
                height={question.image_height || undefined}
                className="mx-auto h-auto max-h-[34rem] w-auto max-w-full rounded-xl object-contain"
                loading="eager"
                sizes="(max-width: 780px) 100vw, 780px"
                fit="contain"
              />
              {question.image_caption ? <figcaption className="mt-2 text-center text-xs leading-6 text-slate-500">{question.image_caption}</figcaption> : null}
            </figure>
          ) : null}

          <section aria-labelledby="question-prompt">
            <h2 id="question-prompt" className="mb-3 text-lg font-extrabold text-slate-900">صورت سؤال</h2>
            <MarkdownContent source={question.prompt} />
          </section>

          {question.attachment_url ? (
            <section aria-labelledby="question-attachment" className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h2 id="question-attachment" className="mb-2 text-sm font-extrabold text-slate-800">فایل ضمیمه</h2>
              <p className="mb-3 text-xs text-slate-600">{question.attachment_name || "فایل PDF مرتبط با سؤال"}</p>
              <a
                href={question.attachment_url}
                className="inline-flex rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white"
              >
                دریافت فایل PDF
              </a>
            </section>
          ) : null}

          {question.options?.length ? (
            <section aria-labelledby="question-options" className="mt-6">
              <h2 id="question-options" className="mb-3 text-lg font-extrabold text-slate-900">گزینه‌ها</h2>
              <ol className="grid gap-2">
                {question.options.map((option, index) => (
                  <li key={index} className="rounded-xl border border-slate-200 px-4 py-3 text-sm leading-7">
                    <span className="ml-2 font-bold text-slate-500">{(index + 1).toLocaleString("fa-IR")}.</span>
                    {option}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {question.solution_explanation ? (
            <section aria-labelledby="question-solution" className="mt-8 border-t border-slate-100 pt-6">
              <h2 id="question-solution" className="mb-3 text-lg font-extrabold text-slate-900">توضیح راه‌حل</h2>
              <MarkdownContent source={question.solution_explanation} />
            </section>
          ) : null}

          <footer className="mt-8 border-t border-slate-100 pt-5 text-xs leading-7 text-slate-500">
            منبع: {question.source_owner}{question.source_reference ? " · " + question.source_reference : ""}
          </footer>
        </article>

        {relatedQuestions.length ? (
          <section aria-labelledby="related-questions" className="mt-8">
            <h2 id="related-questions" className="mb-4 text-lg font-extrabold text-slate-900">سؤال‌های مرتبط</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {relatedQuestions.map((related) => (
                <li key={related.slug} className="rounded-xl border border-slate-200 bg-white p-4">
                  <Link href={"/questions/" + related.slug} className="font-bold text-slate-800 hover:text-blue-700">{related.title}</Link>
                  <p className="mt-1 text-xs text-slate-500">{related.topic_title || related.topic || related.subject_title || fieldLabel(related.field)}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <Link href="/questions" className="mt-6 inline-flex text-sm font-bold text-blue-700">بازگشت به بانک سؤال</Link>
      </div>
    </main>
  );
}
