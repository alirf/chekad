import { isValidResourceTrackField, type ResourceField, type ResourceTrack } from "./routes";

export type ResourceCategory = {
  id: number; parent_id: number | null; track_scope: ResourceTrack | null; field_scope: ResourceField | null;
  slug: string; title: string; description: string; status: "active" | "inactive"; sort_order: number;
  seo_title?: string | null; seo_description?: string | null; canonical_path?: string | null;
  robots_index?: boolean | null; robots_follow?: boolean | null; og_title?: string | null;
  og_description?: string | null; og_image_url?: string | null; og_image_alt?: string | null;
};

export type PublicResource = {
  id: number; slug: string; title: string; description: string; track: ResourceTrack; field: ResourceField;
  topic?: string | null; category_id?: number | null; resource_kind?: string; resource_type: "book" | "pdf";
  year?: number | null; stage?: string | null; author?: string | null; publisher?: string | null;
  publication_year?: number | null; isbn?: string | null; language?: string | null; download_url?: string | null;
};

export type ResourcePage = {
  items: PublicResource[];
  pagination: { page: number; page_size: number; total: number; pages: number };
};

const origin = () => process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";

export const RESOURCE_TRACKS: Record<ResourceTrack, { title: string; fields: Array<{ value: ResourceField; title: string }> }> = {
  olympiad: { title: "المپیاد", fields: [{ value: "physics", title: "المپیاد فیزیک" }, { value: "computer", title: "المپیاد کامپیوتر" }] },
  konkur: { title: "کنکور", fields: [
    { value: "humanities", title: "کنکور علوم انسانی" },
    { value: "mathematics", title: "کنکور ریاضی" },
    { value: "experimental_sciences", title: "کنکور علوم تجربی" },
  ] },
};

export function isResourceTrack(value: string): value is ResourceTrack {
  return value === "olympiad" || value === "konkur";
}

export async function getResourceCategories(track: string, field: string): Promise<ResourceCategory[]> {
  if (!isValidResourceTrackField(track, field)) return [];
  const response = await fetch(new URL(`/resource-categories?track=${track}&field=${field}`, origin()), { cache: "no-store" });
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while loading resource categories`);
  return await response.json() as ResourceCategory[];
}

export async function getResourcePage(params: { track: string; field: string; categoryId?: number; page?: number; pageSize?: number }): Promise<ResourcePage> {
  if (!isValidResourceTrackField(params.track, params.field)) return { items: [], pagination: { page: 1, page_size: 20, total: 0, pages: 0 } };
  const query = new URLSearchParams({ track: params.track, field: params.field, page: String(params.page || 1), page_size: String(params.pageSize || 20) });
  if (params.categoryId) query.set("category_id", String(params.categoryId));
  const response = await fetch(new URL(`/resources?${query.toString()}`, origin()), { cache: "no-store" });
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while listing resources`);
  return await response.json() as ResourcePage;
}
