import type { MediaAssetMetadataMap } from "./media";
import { normalizeTaxonomyLabel } from "./taxonomy.ts";
import { normalizePublicSearchText } from "./public-seo.ts";
import { PUBLIC_CACHE_TAGS, privateNoStoreOptions, publicCacheOptions } from "./public-cache.ts";
export type QuestionSearchParams = Record<string, string | string[] | undefined>;

export type QuestionFilters = {
  track: string;
  field: string;
  subject_id: string;
  topic_id: string;
  topic: string;
  difficulty: string;
  question_type: string;
  q: string;
  page: number;
};

export type PublicQuestion = {
  id: number;
  slug: string;
  title: string;
  prompt: string;
  track: "olympiad" | "konkur";
  field: string;
  subject_id?: number | null;
  topic_id?: number | null;
  subject_title?: string | null;
  topic_title?: string | null;
  parent_topic_title?: string | null;
  topic?: string | null;
  difficulty: string;
  question_type: string;
  options?: string[] | null;
  image_url?: string | null;
  image_alt?: string | null;
  image_caption?: string | null;
  image_width?: number | null;
  image_height?: number | null;
  media_assets?: MediaAssetMetadataMap;
  attachment_url?: string | null;
  attachment_name?: string | null;
  attachment_size_bytes?: number | null;
  year?: number | null;
  stage?: string | null;
  source_owner: string;
  source_reference?: string | null;
  solution_explanation?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  canonical_path?: string | null;
  robots_index?: boolean | null;
  robots_follow?: boolean | null;
  og_title?: string | null;
  og_description?: string | null;
  og_image_url?: string | null;
  og_image_alt?: string | null;
  seo_updated_at?: string | null;
};

export type PublicQuestionSet = {
  id?: number;
  slug: string;
  title: string;
  description: string;
  track: string;
  field: string;
  subject_id?: number | null;
  topic_id?: number | null;
  subject_title?: string | null;
  topic_title?: string | null;
  topic?: string | null;
  difficulty?: string | null;
  questions?: PublicQuestion[];
  pagination?: { page: number; page_size: number; total: number; pages: number };
  seo_title?: string | null;
  seo_description?: string | null;
  canonical_path?: string | null;
  robots_index?: boolean | null;
  robots_follow?: boolean | null;
  og_title?: string | null;
  og_description?: string | null;
  og_image_url?: string | null;
  og_image_alt?: string | null;
};

export type QuestionSubject = {
  id: number;
  track: string;
  field: string;
  slug: string;
  title: string;
  status: string;
  topics: Array<{
    id: number;
    subject_id: number;
    parent_topic_id: number | null;
    slug: string;
    title: string;
    status: string;
  }>;
};

export type QuestionTaxonomy = { subjects: QuestionSubject[] };

export type PaginatedResult<T> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] || "" : value || "";
}

function positiveInteger(value: string, fallback: number, maximum = 10000): number {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 && number <= maximum ? number : fallback;
}

export function parseQuestionFilters(params: QuestionSearchParams): QuestionFilters {
  const trackValue = first(params.track);
  const fieldValue = first(params.field);
  const track = ["olympiad", "konkur"].includes(trackValue) ? trackValue : "";
  const validFields = track === "olympiad"
    ? ["physics", "computer"]
    : track === "konkur"
      ? ["humanities", "mathematics", "experimental_sciences"]
      : [];
  const field = validFields.includes(fieldValue) ? fieldValue : "";
  const difficultyValue = first(params.difficulty);
  const questionTypeValue = first(params.question_type);
  const difficulty = ["introductory", "intermediate", "advanced"].includes(difficultyValue) ? difficultyValue : "";
  const question_type = ["short_answer", "multiple_choice", "calculation", "proof", "other"].includes(questionTypeValue) ? questionTypeValue : "";
  return {
    track,
    field,
    subject_id: positiveInteger(first(params.subject_id), 0).toString().replace(/^0$/, ""),
    topic_id: positiveInteger(first(params.topic_id), 0).toString().replace(/^0$/, ""),
    topic: first(params.topic).trim().slice(0, 160),
    difficulty,
    question_type,
    q: normalizePublicSearchText(first(params.q)).slice(0, 120),
    page: positiveInteger(first(params.page), 1, 5001),
  };
}

export function questionFilterParams(filters: QuestionFilters, page = filters.page): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.track) params.set("track", filters.track);
  if (filters.field) params.set("field", filters.field);
  if (filters.subject_id) params.set("subject_id", filters.subject_id);
  if (filters.topic_id) params.set("topic_id", filters.topic_id);
  if (filters.topic) params.set("topic", filters.topic);
  if (filters.difficulty) params.set("difficulty", filters.difficulty);
  if (filters.question_type) params.set("question_type", filters.question_type);
  if (filters.q) params.set("q", filters.q);
  if (page > 1) params.set("page", String(page));
  return params;
}

export function hasQuestionFilters(filters: QuestionFilters, includePage = false): boolean {
  return Boolean(
    filters.track || filters.field || filters.subject_id || filters.topic_id || filters.topic ||
    filters.difficulty || filters.question_type || filters.q || (includePage && filters.page > 1),
  );
}

function contentOrigin(): string {
  return process.env.CONTENT_INTERNAL_URL || "http://content-service:8000";
}

async function contentJson<T>(
  path: string,
  signal?: AbortSignal,
  tags: readonly string[] = [PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.questions],
  privateResponse = false,
): Promise<T> {
  const response = await fetch(
    new URL(path, contentOrigin()),
    signal || privateResponse ? privateNoStoreOptions(signal) : publicCacheOptions(tags),
  );
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} for ${path}`);
  return await response.json() as T;
}

export const MIN_INDEXABLE_QUESTIONS = 3;
export type QuestionSitemapEntry = { url: string; last_modified?: string | null };
export type QuestionSitemapResponse = { total: number; items: QuestionSitemapEntry[] };

export async function getQuestionSitemapEntries(signal: AbortSignal): Promise<QuestionSitemapResponse> {
  return contentJson<QuestionSitemapResponse>("/questions/sitemap", signal);
}

export async function getQuestionSetSitemapEntries(signal: AbortSignal): Promise<QuestionSitemapResponse> {
  return contentJson<QuestionSitemapResponse>(`/question-sets/sitemap?min_questions=${MIN_INDEXABLE_QUESTIONS}`, signal);
}

export async function getRelatedQuestions(question: PublicQuestion, limit = 6): Promise<PublicQuestion[]> {
  const subjectId = question.subject_id ? String(question.subject_id) : "";
  const topicId = question.topic_id ? String(question.topic_id) : "";
  const filters: QuestionFilters = {
    track: question.track,
    field: question.field,
    subject_id: subjectId,
    topic_id: topicId,
    topic: !topicId ? (question.topic || "") : "",
    difficulty: "",
    question_type: "",
    q: "",
    page: 1,
  };
  const result = await getPublicQuestions(filters);
  return result.items.filter((item) => item.slug !== question.slug).slice(0, limit);
}

export async function getQuestionTaxonomy(): Promise<QuestionTaxonomy> {
  return contentJson<QuestionTaxonomy>("/question-taxonomy", undefined, [PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.questions]);
}

export async function getPublicQuestions(
  filters: QuestionFilters,
): Promise<PaginatedResult<PublicQuestion>> {
  const params = questionFilterParams(filters);
  params.set("page", String(filters.page));
  params.set("page_size", "20");
  return contentJson<PaginatedResult<PublicQuestion>>(
    "/questions?" + params.toString(),
    undefined,
    [PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.questions],
    hasQuestionFilters(filters, true),
  );
}

export async function getPublicQuestion(slug: string): Promise<PublicQuestion | null> {
  const response = await fetch(new URL("/questions/" + encodeURIComponent(slug), contentOrigin()),
    publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.questions]));
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} for question ${slug}`);
  return await response.json() as PublicQuestion;
}

export async function getPublicQuestionSets(
  filters: QuestionFilters,
): Promise<PaginatedResult<PublicQuestionSet>> {
  const params = new URLSearchParams();
  if (filters.track) params.set("track", filters.track);
  if (filters.field) params.set("field", filters.field);
  if (filters.subject_id) params.set("subject_id", filters.subject_id);
  if (filters.topic_id) params.set("topic_id", filters.topic_id);
  if (filters.difficulty) params.set("difficulty", filters.difficulty);
  if (filters.q) params.set("q", filters.q);
  params.set("page", String(filters.page));
  params.set("page_size", "20");
  return contentJson<PaginatedResult<PublicQuestionSet>>(
    "/question-sets?" + params.toString(),
    undefined,
    [PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.questionSets, PUBLIC_CACHE_TAGS.questions],
    hasQuestionFilters(filters, true),
  );
}

export async function getPublicQuestionSet(
  slug: string,
  page = 1,
  pageSize = 20,
): Promise<PublicQuestionSet | null> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  const response = await fetch(
    new URL("/question-sets/" + encodeURIComponent(slug) + "?" + params.toString(), contentOrigin()),
    page > 1
      ? privateNoStoreOptions()
      : publicCacheOptions([PUBLIC_CACHE_TAGS.content, PUBLIC_CACHE_TAGS.questionSets, PUBLIC_CACHE_TAGS.questions]),
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Content service returned HTTP ${response.status} for question set ${slug}`);
  return await response.json() as PublicQuestionSet;
}

export function fieldLabel(field: string): string {
  const labels: Record<string, string> = {
    physics: "فیزیک",
    computer: "کامپیوتر",
    humanities: "علوم انسانی",
    mathematics: "ریاضی",
    experimental_sciences: "علوم تجربی",
  };
  return labels[field] || field;
}

export function difficultyLabel(value: string): string {
  const labels: Record<string, string> = {
    introductory: "مقدماتی",
    intermediate: "متوسط",
    advanced: "پیشرفته",
  };
  return labels[value] || value;
}

export function questionTypeLabel(value: string): string {
  const labels: Record<string, string> = {
    short_answer: "پاسخ کوتاه",
    multiple_choice: "چندگزینه‌ای",
    calculation: "محاسباتی",
    proof: "اثبات",
    other: "سایر",
  };
  return labels[value] || value;
}
