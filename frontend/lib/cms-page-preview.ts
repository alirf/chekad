import "server-only";

import { cookies } from "next/headers";
import type { CmsPageData } from "./cms-pages";

export class CmsPagePreviewAccessError extends Error {
  readonly status: number;

  constructor(status = 401) {
    super("CMS page preview requires an authenticated administrator.");
    this.name = "CmsPagePreviewAccessError";
    this.status = status;
  }
}

/**
 * Read a CMS page through the authenticated admin API.
 * Only the administrator session cookie is forwarded to the Content Service.
 */
export async function getCmsPagePreview(slug: string): Promise<CmsPageData | null> {
  const sessionToken = (await cookies()).get("chekad_access_token")?.value;
  if (!sessionToken) throw new CmsPagePreviewAccessError(401);

  const origin = process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
  const response = await fetch(
    new URL("/admin/pages/by-slug/" + encodeURIComponent(slug) + "/preview", origin),
    {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Cookie: "chekad_access_token=" + sessionToken,
      },
    },
  );

  if (response.status === 401 || response.status === 403) {
    throw new CmsPagePreviewAccessError(response.status);
  }
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Content Service returned HTTP ${response.status} for CMS page preview`);
  }

  return await response.json() as CmsPageData;
}
