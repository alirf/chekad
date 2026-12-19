import type { ReactNode } from "react";
import type { Crumb } from "../lib/structured-data";
import { StructuredData } from "./structured-data";
import { CmsPageRenderer } from "./cms-page-renderer";
import { getCmsPage } from "../lib/cms-pages";

/** Server-render a published CMS override; retain the static route as safe fallback. */
export async function CmsPageOverride({
  slug,
  pathname,
  children,
  appendContent,
  collectionBreadcrumbs,
}: {
  slug: string;
  pathname: string;
  children: ReactNode;
  appendContent?: ReactNode;
  collectionBreadcrumbs?: Crumb[];
}) {
  const page = await getCmsPage(slug).catch(() => null);
  return (
    <>
      {(page || collectionBreadcrumbs) && (
        <StructuredData pathname={pathname} name={page?.title} record={page} description={page?.description}
          breadcrumbs={collectionBreadcrumbs} kind={collectionBreadcrumbs ? "collection" : "page"} />
      )}
      {page ? <CmsPageRenderer page={page}>{appendContent}</CmsPageRenderer> : <>{children}{appendContent}</>}
    </>
  );
}
