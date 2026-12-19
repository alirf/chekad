import { isValidResourceTrackField, type ResourceField, type ResourceTrack } from "./routes";
import { LEARNING_PATHS } from "./taxonomy";
import { PUBLIC_CACHE_TAGS, privateNoStoreOptions, publicCacheOptions } from "./public-cache";

export type ResourceCategory = {
  id: number; parent_id: number | null; track_scope: ResourceTrack | null; field_scope: ResourceField | null;
  slug: string; title: string; description: string; status: "active" | "inactive"; sort_order: number;
  seo_title?: string | null; seo_description?: string | null; canonical_path?: string | null;
  robots_index?: boolean | null; robots_follow?: boolean | null; og_title?: string | null;
  og_description?: string | null; og_image_url?: string | null; og_image_alt?: string | null;
  resource_count?: number;
};

export type PublicResource = {
  id: number; slug: string; title: string; description: string; track: ResourceTrack; field: ResourceField;
  topic?: string | null; category_id?: number | null; category_ids?: number[]; topic_ids?: number[];
  topics?: Array<{ id: number; slug: string; title: string }>;
  resource_kind?: string; resource_type: "book" | "pdf";
  year?: number | null; stage?: string | null; level?: string | null; audience?: string | null;
  round?: string | null; access_level?: "public" | "restricted"; source_reference?: string | null;
  source_owner?: string | null; license_name?: string | null; author?: string | null; publisher?: string | null;
  publication_year?: number | null; isbn?: string | null; language?: string | null; translator?: string | null;
  edition?: string | null; page_count?: number | null; exam_organization?: string | null;
  cover_image_url?: string | null; cover_image_alt?: string | null; download_url?: string | null;
  canonical_path?: string | null; robots_index?: boolean | null; seo_updated_at?: string | null;
};

export type ResourcePage = {
  items: PublicResource[];
  pagination: { page: number; page_size: number; total: number; pages: number };
};

const origin = () => process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";

export const RESOURCE_TRACKS = LEARNING_PATHS;

export function isResourceTrack(value: string): value is ResourceTrack {
  return value === "olympiad" || value === "konkur";
}

export async function getResourceCategories(track: string, field: string): Promise<ResourceCategory[]> {
  if (!isValidResourceTrackField(track, field)) return [];
  const response = await fetch(new URL(`/resource-categories?track=${track}&field=${field}`, origin()),
    publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.resources]));
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while loading resource categories`);
  return await response.json() as ResourceCategory[];
}

export type ResourceTopic = {
  id: number; parent_topic_id: number | null; track_scope: ResourceTrack | null; field_scope: ResourceField | null;
  slug: string; title: string; description: string; status: "active" | "inactive"; sort_order: number; resource_count?: number;
};

export async function getResourceTopics(track: string, field: string): Promise<ResourceTopic[]> {
  if (!isValidResourceTrackField(track, field)) return [];
  const response = await fetch(new URL(`/resource-topics?track=${track}&field=${field}`, origin()),
    publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.resources]));
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while loading resource topics`);
  return await response.json() as ResourceTopic[];
}

export async function getResourcePage(params: {
  track?: string; field?: string; categoryId?: number; page?: number; pageSize?: number;
  q?: string; resourceKind?: string; year?: number; stage?: string; topicId?: number;
  level?: string; audience?: string; round?: string; language?: string; author?: string; publisher?: string; examOrganization?: string;
}): Promise<ResourcePage> {
  if ((params.track && !isResourceTrack(params.track)) || (params.field && (!params.track || !isValidResourceTrackField(params.track, params.field)))) {
    return { items: [], pagination: { page: 1, page_size: 20, total: 0, pages: 0 } };
  }
  const query = new URLSearchParams({ page: String(params.page || 1), page_size: String(params.pageSize || 20) });
  if (params.track) query.set("track", params.track);
  if (params.field) query.set("field", params.field);
  if (params.categoryId) query.set("category_id", String(params.categoryId));
  if (params.q) query.set("q", params.q);
  if (params.resourceKind) query.set("resource_kind", params.resourceKind);
  if (params.year) query.set("year", String(params.year));
  if (params.stage) query.set("stage", params.stage);
  if (params.topicId) query.set("topic_id", String(params.topicId));
  if (params.level) query.set("level", params.level);
  if (params.audience) query.set("audience", params.audience);
  if (params.round) query.set("round", params.round);
  if (params.language) query.set("language", params.language);
  if (params.author) query.set("author", params.author);
  if (params.publisher) query.set("publisher", params.publisher);
  if (params.examOrganization) query.set("exam_organization", params.examOrganization);
  const hasVolatileFilters = Boolean(
    params.q || params.resourceKind || params.year || params.stage || params.topicId || params.level
    || params.audience || params.round || params.language || params.author || params.publisher
    || params.examOrganization || (params.page || 1) > 1,
  );
  const response = await fetch(
    new URL(`/resources?${query.toString()}`, origin()),
    hasVolatileFilters
      ? privateNoStoreOptions()
      : publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.resources]),
  );
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while listing resources`);
  return await response.json() as ResourcePage;
}



export async function getResourceTrackPage(track: string, page = 1, pageSize = 1): Promise<ResourcePage> {
  if (!isResourceTrack(track)) return { items: [], pagination: { page: 1, page_size: pageSize, total: 0, pages: 0 } };
  const query = new URLSearchParams({ track, page: String(page), page_size: String(pageSize) });
  const response = await fetch(new URL(`/resources?${query.toString()}`, origin()), page > 1
    ? privateNoStoreOptions()
    : publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.resources]));
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} while listing track resources`);
  return await response.json() as ResourcePage;
}
