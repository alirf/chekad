import { ResponsiveMediaImage } from "./responsive-media-image";
import type { ReactNode } from "react";
import { EmptyState } from "./site-ui";
import { MarkdownContent } from "./markdown-content";
import type { CmsPageData } from "../lib/cms-pages";

export function CmsPageRenderer({
  page,
  preview = false,
  hideHeader = false,
  mainClassName,
  children,
}: {
  page: CmsPageData;
  preview?: boolean;
  hideHeader?: boolean;
  mainClassName?: string;
  children?: ReactNode;
}) {
  const layoutClass = page.layout === "narrow"
    ? "max-w-3xl"
    : page.layout === "wide"
      ? "max-w-7xl"
      : "max-w-5xl";

  return (
    <main id="main-content" className={mainClassName || "min-h-screen bg-white px-4 py-12"} dir="rtl">
      {preview && (
        <div
          role="status"
          className="mx-auto mb-6 max-w-5xl rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-7 text-amber-950"
        >
          <strong>پیش‌نمایش مدیریتی</strong>
          <span className="mr-2">این نسخهٔ ذخیره‌شده فقط برای مدیر قابل مشاهده است و از مسیر عمومی منتشر نشده است.</span>
        </div>
      )}
      <article className={layoutClass + " mx-auto"}>
        {!hideHeader ? (
          <header className="mb-10">
            <h1 className="text-3xl font-black leading-relaxed text-slate-900">{page.title}</h1>
            {page.description && <p className="mt-3 text-base leading-8 text-slate-600">{page.description}</p>}
            {page.image_url && <ResponsiveMediaImage src={page.image_url} media={page.media_assets} alt={page.image_alt ?? undefined} fallbackAlt={page.title} className="mt-7 max-h-[440px] w-full rounded-2xl object-cover" width={1200} height={675} sizes="(max-width: 780px) 100vw, 1024px" priority fit="cover" />}
          </header>
        ) : null}
        <div className={page.layout === "split" ? "grid gap-8 md:grid-cols-2" : "space-y-9"}>
          {(page.sections || []).map((section, index) => (
            <section key={index} className="min-w-0">
              {section.type === "heading" && (section.title || section.body) && (
                <>
                  {section.title && <h2 className="mb-3 text-2xl font-extrabold text-slate-900">{section.title}</h2>}
                  {section.body && <p className="whitespace-pre-wrap text-sm leading-9 text-slate-600">{section.body}</p>}
                </>
              )}
              {section.type === "text" && (section.title || section.body) && (
                <>
                  {section.title && <h2 className="mb-3 text-xl font-bold text-slate-900">{section.title}</h2>}
                  {section.body && <p className="whitespace-pre-wrap text-sm leading-9 text-slate-600">{section.body}</p>}
                </>
              )}
              {section.type === "image" && section.image_url && (
                <ResponsiveMediaImage src={section.image_url} media={page.media_assets} alt={section.image_alt ?? undefined} fallbackAlt={section.title} caption={section.title} isDecorative={section.is_decorative} className="w-full rounded-2xl object-cover" width={1200} height={675} sizes="(max-width: 780px) 100vw, 1024px" />
              )}
              {section.type === "features" && (
                <>
                  {section.title && <h2 className="mb-3 text-xl font-bold text-slate-900">{section.title}</h2>}
                  {!!section.items?.length && <ul className="grid gap-3 sm:grid-cols-2">{section.items.map((item, itemIndex) => <li key={itemIndex} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-700">{item}</li>)}</ul>}
                </>
              )}
              {section.type === "cta" && (section.title || section.body || section.url) && (
                <div className="rounded-2xl bg-slate-900 p-7 text-white">
                  {section.title && <h2 className="text-xl font-extrabold">{section.title}</h2>}
                  {section.body && <p className="mt-2 text-sm leading-8 text-slate-300">{section.body}</p>}
                  {section.url && <a href={section.url} rel="noreferrer" className="mt-5 inline-flex rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900">{section.button_label || "ادامه"}</a>}
                </div>
              )}
            </section>
          ))}
        </div>
        {!page.sections?.length && page.content && <MarkdownContent source={page.content} />}
        {!page.sections?.length && !page.content && <EmptyState title="محتوایی برای نمایش ثبت نشده است" description="این صفحه منتشر شده، اما محتوای قابل‌نمایشی ندارد." />}
      </article>
      {children ? <div className="cms-page-appended-content">{children}</div> : null}
    </main>
  );
}
