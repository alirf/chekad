import type { ReactNode } from "react";
import { CmsPageRenderer } from "./cms-page-renderer";
import { getCmsPage } from "../lib/cms-pages";

/** Server-render a published CMS override; retain the static route as safe fallback. */
export async function CmsPageOverride({ slug, children }: { slug: string; children: ReactNode }) {
  const page = await getCmsPage(slug).catch(() => null);
  if (!page) return children;
  return <CmsPageRenderer page={page} />;
}
