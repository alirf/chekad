import type { ReactNode } from "react";
import { MarkdownContent } from "./markdown-content";
import { getCmsPage, type CmsPageData } from "../lib/cms-pages";

function CmsPageView({ page }: { page: CmsPageData }) {
  const width = page.layout === "narrow" ? "max-w-3xl" : page.layout === "wide" ? "max-w-7xl" : "max-w-5xl";
  return (
    <main id="main-content" className="min-h-screen bg-white px-4 py-12" dir="rtl">
      <article className={width + " mx-auto"}>
        <header className="mb-10">
          <h1 className="text-3xl font-black leading-relaxed text-slate-900">{page.title}</h1>
          {page.description && <p className="mt-3 text-base leading-8 text-slate-600">{page.description}</p>}
          {page.image_url && <img src={page.image_url} alt={page.image_alt || ""} className="mt-7 max-h-[440px] w-full rounded-2xl object-cover" />}
        </header>
        <div className={page.layout === "split" ? "grid gap-8 md:grid-cols-2" : "space-y-9"}>
          {(page.sections || []).map((section, index) => (
            <section key={index} className="min-w-0">
              {section.type === "heading" && <>
                <h2 className="mb-3 text-2xl font-extrabold text-slate-900">{section.title}</h2>
                {section.body && <p className="whitespace-pre-wrap text-sm leading-9 text-slate-600">{section.body}</p>}
              </>}
              {section.type === "text" && <>
                {section.title && <h2 className="mb-3 text-xl font-bold text-slate-900">{section.title}</h2>}
                {section.body && <p className="whitespace-pre-wrap text-sm leading-9 text-slate-600">{section.body}</p>}
              </>}
              {section.type === "image" && section.image_url && <figure>
                <img src={section.image_url} alt={section.image_alt || ""} className="w-full rounded-2xl object-cover" />
                {section.title && <figcaption className="mt-2 text-center text-xs text-slate-500">{section.title}</figcaption>}
              </figure>}
              {section.type === "features" && <>
                {section.title && <h2 className="mb-3 text-xl font-bold text-slate-900">{section.title}</h2>}
                <ul className="grid gap-3 sm:grid-cols-2">{(section.items || []).map((item, itemIndex) => <li key={itemIndex} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-700">{item}</li>)}</ul>
              </>}
              {section.type === "cta" && <div className="rounded-2xl bg-slate-900 p-7 text-white">
                <h2 className="text-xl font-extrabold">{section.title}</h2>
                {section.body && <p className="mt-2 text-sm leading-8 text-slate-300">{section.body}</p>}
                {section.url && <a href={section.url} rel="noreferrer" className="mt-5 inline-flex rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900">{section.button_label || "ادامه"}</a>}
              </div>}
            </section>
          ))}
        </div>
        {!page.sections?.length && page.content && <MarkdownContent source={page.content} />}
      </article>
    </main>
  );
}

/** Server-render a published CMS override; retain the static route as safe fallback. */
export async function CmsPageOverride({ slug, children }: { slug: string; children: ReactNode }) {
  try {
    const page = await getCmsPage(slug);
    return page ? <CmsPageView page={page} /> : <>{children}</>;
  } catch {
    return <>{children}</>;
  }
}
