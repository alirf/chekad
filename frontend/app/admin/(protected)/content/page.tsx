"use client";

import Link from "next/link";
import { Fragment } from "react";
import { MarkdownContent } from "../../../../components/markdown-content";
import { QuestionTaxonomyManager } from "../../../../components/question-taxonomy-manager";
import { ResourceCategoryManager } from "../../../../components/resource-category-manager";
import { ResourceAttachmentManager } from "../../../../components/resource-attachment-manager";
import { ResourceTopicManager } from "../../../../components/resource-topic-manager";
import { MediaAssetPicker, type MediaPickerAsset } from "../../../../components/media-asset-picker";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

type Kind = "articles" | "exams" | "pages" | "mentors" | "tutors" | "questions" | "question-sets" | "resources";
type Row = { id: number; title?: string; slug?: string; status?: string; first_name?: string; last_name?: string; mentor_tracks?: unknown; mentor_track?: unknown } & Record<string, unknown>;
type Values = Record<string, string>;
type SectionType = "heading" | "text" | "image" | "features" | "cta";
type PageSection = { type: SectionType; title?: string; body?: string; image_url?: string; image_alt?: string; is_decorative?: boolean; items?: string[]; button_label?: string; url?: string };
type MediaUploadResult = { id: number; url: string; preview_url: string; width: number; height: number; variants: Array<{ url: string; width: number; height: number; mime_type: string }> };
type MediaUploadOptions = { display_name?: string; alt_text?: string; caption?: string; is_decorative?: boolean };
type MentorTrack = "entrance_exam" | "physics_olympiad" | "computer_olympiad";
type AdminQuestionTopic = { id: number; subject_id: number; parent_topic_id: number | null; title: string; slug: string; status: string };
type AdminQuestionSubject = { id: number; track: string; field: string; title: string; slug: string; status: string; topics: AdminQuestionTopic[] };
type ArticleRevision = {
  id: number;
  article_id: number;
  editor_id: number;
  snapshot: Record<string, unknown>;
  created_at: string;
};

const mentorTrackOptions: Array<{ value: MentorTrack; label: string }> = [
  { value: "entrance_exam", label: "مشاوره کنکور" },
  { value: "physics_olympiad", label: "المپیاد فیزیک" },
  { value: "computer_olympiad", label: "المپیاد کامپیوتر" },
];

const labels: Record<Kind, string> = {
  articles: "مقالات و بلاگ",
  exams: "آزمون‌ها",
  pages: "صفحات سایت",
  mentors: "مشاوران",
  tutors: "مدرسان",
  questions: "بانک سؤال",
  "question-sets": "مجموعه سؤال‌ها",
  resources: "کتاب‌ها و PDF",
};
const seoDefaults: Values = {
  seo_title: "", seo_description: "", canonical_path: "", robots_index: "false",
  robots_follow: "true", og_title: "", og_description: "", og_image_url: "",
  og_image_alt: "", og_image_decorative: "false", focus_terms: "",
};
const seoFields = ["seo_title", "seo_description", "canonical_path", "robots_index", "robots_follow", "og_title", "og_description", "og_image_url", "og_image_alt", "focus_terms"];
const defaults: Record<Kind, Values> = {
  articles: { slug: "", title: "", excerpt: "", answer_summary: "", key_takeaways: "", body: "", category: "عمومی", tags: "", track: "", field: "", author_name: "", author_verified: "false", reviewer_name: "", reviewer_verified: "false", content_owner: "", sources: "[]", reviewed_at: "", cover_image_url: "", cover_image_alt: "", cover_image_decorative: "false", ...seoDefaults, status: "draft" },
  exams: { slug: "", title: "", description: "", field: "physics", stage: "", starts_at: "", duration_minutes: "0", registration_url: "", cover_image_url: "", cover_image_alt: "", cover_image_decorative: "false", ...seoDefaults, status: "draft" },
  pages: { slug: "", title: "", description: "", content: "", sections: "[]", layout: "standard", image_url: "", image_alt: "", image_decorative: "false", ...seoDefaults, status: "draft" },
  mentors: { first_name: "", last_name: "", field: "", mentor_tracks: "[]", bio: "", achievements: "", specialties: "", experience: "", image_url: "", image_alt: "", image_decorative: "false", medals: "", education: "", credentials_verified: "false", credentials_verification_note: "", capacity: "3", ...seoDefaults, status: "active", is_public: "true" },
  tutors: { first_name: "", last_name: "", field: "physics", bio: "", specialties: "", experience: "", image_url: "", image_alt: "", image_decorative: "false", medals: "", education: "", credentials_verified: "false", credentials_verification_note: "", teaching_topics: "", teaching_method: "", sample_lesson_title: "", sample_lesson_url: "", capacity: "5", ...seoDefaults, status: "active", is_public: "true" },
  questions: { slug: "", title: "", prompt: "", track: "olympiad", field: "physics", subject_id: "", topic_id: "", topic: "", difficulty: "intermediate", question_type: "short_answer", options: "", image_url: "", image_alt: "", image_caption: "", image_width: "", image_height: "", image_decorative: "false", attachment_url: "", attachment_name: "", attachment_size_bytes: "", year: "", stage: "", source_owner: "", source_reference: "", permission_status: "unknown", permission_note: "", solution_explanation: "", solution_status: "draft", ...seoDefaults, status: "draft" },
  "question-sets": { slug: "", title: "", description: "", track: "olympiad", field: "physics", subject_id: "", topic_id: "", topic: "", difficulty: "intermediate", question_ids: "", permission_status: "unknown", permission_note: "", ...seoDefaults, status: "draft" },
  resources: { slug: "", title: "", description: "", track: "olympiad", field: "physics", topic: "", category_id: "", category_ids: "", topic_ids: "", level: "", audience: "", round: "", access_level: "public", source_reference: "", source_owner: "", license_name: "", resource_kind: "book", year: "", stage: "", exam_organization: "", translator: "", edition: "", page_count: "", cover_image_url: "", cover_image_alt: "", cover_image_decorative: "false", resource_type: "book", author: "", publisher: "", publication_year: "", isbn: "", language: "fa", publication_permission_status: "unknown", permission_reference: "", permission_note: "", ...seoDefaults, status: "draft" },
};
const endpoints: Record<Kind, string> = {
  articles: "/api/content/admin/articles",
  exams: "/api/content/admin/exams",
  pages: "/api/content/admin/pages",
  mentors: "/api/people/admin/mentors",
  tutors: "/api/people/admin/tutors",
  questions: "/api/content/admin/questions",
  "question-sets": "/api/content/admin/question-sets",
  resources: "/api/content/admin/resources",
};
const pagePaths: Record<string, string> = {
  resources: "/resources",
  "resources-olympiad": "/resources/olympiad",
  "resources-konkur": "/resources/konkur",
  "resources-olympiad-physics": "/resources/olympiad/physics",
  "resources-olympiad-computer": "/resources/olympiad/computer",
  "resources-konkur-humanities": "/resources/konkur/humanities",
  "resources-konkur-mathematics": "/resources/konkur/mathematics",
  "resources-konkur-experimental-sciences": "/resources/konkur/experimental_sciences",
  home: "/", about: "/about", contact: "/contact", mentorship: "/mentorship",
  tutoring: "/tutoring", exams: "/exams", blog: "/blog", privacy: "/privacy",
  terms: "/terms", "olympiad-physics": "/olympiads/physics",
  "olympiad-computer": "/olympiads/computer",
};
const fieldNames: Record<string, string> = {
  slug: "شناسه یکتا (انگلیسی)",
  title: "عنوان",
  excerpt: "خلاصه مقاله",
  answer_summary: "پاسخ کوتاه و مستقیم (اختیاری)",
  key_takeaways: "نکات کلیدی (هر مورد در یک خط؛ حداکثر ۸ مورد)",
  body: "متن مقاله (Markdown)",
  category: "دسته‌بندی",
  category_ids: "دسته‌بندی‌ها",
  topic_ids: "مباحث",
  level: "سطح",
  audience: "مخاطب",
  round: "نوبت / دور",
  access_level: "سطح دسترسی",

  license_name: "نام مجوز / License",
  tags: "برچسب‌ها (با کاما جدا کنید)",
  author_name: "نام نویسنده",
  author_verified: "تأیید انتساب نویسنده",
  reviewer_name: "نام بازبین علمی",
  reviewer_verified: "تأیید بازبین علمی",
  content_owner: "مسئول محتوای مقاله (داخلی)",
  sources: "منابع و ارجاعات (JSON)",
  reviewed_at: "تاریخ آخرین بازبینی علمی (ISO)",
  cover_image_url: "تصویر شاخص",
  cover_image_alt: "متن جایگزین تصویر شاخص",
  image_alt: "متن جایگزین تصویر اصلی",
  description: "توضیحات",
  field: "رشته علمی",
  mentor_tracks: "زمینه‌های مشاوره",
  stage: "مرحله",
  starts_at: "زمان برگزاری",
  duration_minutes: "مدت آزمون (دقیقه)",
  registration_url: "لینک ثبت‌نام",
  sections: "بخش‌های صفحه",
  layout: "قالب صفحه",
  image_url: "تصویر اصلی",
  seo_title: "عنوان سئو",
  seo_description: "توضیحات سئو",
  canonical_path: "مسیر Canonical داخلی",
  robots_index: "اجازه ایندکس",
  robots_follow: "اجازه دنبال‌کردن لینک‌ها",
  og_title: "عنوان Open Graph",
  og_description: "توضیح Open Graph",
  og_image_url: "تصویر شبکه اجتماعی",
  og_image_alt: "متن جایگزین تصویر شبکه اجتماعی",
  focus_terms: "عبارت‌های هدف (هر مورد در یک خط)",
  first_name: "نام",
  last_name: "نام خانوادگی",
  bio: "معرفی",
  achievements: "افتخارات",
  specialties: "تخصص‌ها",
  experience: "سابقه و تجربه",
  medals: "مدال‌ها",
  education: "تحصیلات",
  credentials_verified: "تأیید سوابق و مدارک حرفه‌ای",
  credentials_verification_note: "یادداشت مستند بررسی مدارک (داخلی)",
  teaching_topics: "مباحث قابل تدریس (هر مورد در یک خط)",
  teaching_method: "روش تدریس و رویکرد آموزشی",
  sample_lesson_title: "عنوان نمونه تدریس",
  sample_lesson_url: "پیوند نمونه تدریس (HTTPS)",
  capacity: "ظرفیت پذیرش",
  status: "وضعیت",
  is_public: "نمایش عمومی",
  prompt: "متن سؤال (از $...$ و $...$ برای فرمول استفاده کنید)",
  subject_id: "درس / پایه آموزشی",
  topic_id: "مبحث / زیربخش",
  topic: "نام مبحث (سازگاری با رکوردهای قدیمی)",
  difficulty: "سطح دشواری",
  question_type: "نوع سؤال",
  options: "گزینه‌ها (هر گزینه در یک خط؛ بدون کلید پاسخ)",
  image_caption: "زیرنویس تصویر سؤال",
  image_width: "عرض واقعی تصویر (پیکسل)",
  image_height: "ارتفاع واقعی تصویر (پیکسل)",
  year: "سال",
  source_owner: "مالک یا صاحب منبع",
  source_reference: "نشانی/شناسه منبع",
  permission_status: "وضعیت مجوز انتشار سؤال/مجموعه",
  publication_permission_status: "وضعیت مجوز انتشار کتاب/PDF",
  permission_note: "یادداشت مستند مجوز",
  solution_explanation: "توضیح راه‌حل",
  solution_status: "وضعیت انتشار راه‌حل",
  question_ids: "شناسه سؤال‌ها (با کاما جدا کنید)",
  track: "مسیر آموزشی",
  resource_type: "نوع فایل اصلی",
  resource_kind: "دسته محتوایی منبع",
  category_id: "دسته‌بندی مرکز منابع",
  exam_organization: "برگزارکننده آزمون",
  translator: "مترجم",
  edition: "ویرایش",
  page_count: "تعداد صفحه",
  author: "نویسنده",
  publisher: "ناشر",
  publication_year: "سال انتشار",
  isbn: "ISBN",
  language: "زبان",
  permission_reference: "مرجع مجوز انتشار",
};
function parseSections(value: string): PageSection[] {
  try {
    const parsed: unknown = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is PageSection => !!item && typeof item === "object" && ["heading", "text", "image", "features", "cta"].includes(String((item as PageSection).type))) : [];
  } catch { return []; }
}

function parseFocusTerms(value: string): string[] {
  return value.split(/\r?\n/).map((term) => term.trim()).filter(Boolean);
}

function parseKeyTakeaways(value: string): string[] {
  return [...new Set(value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean))];
}

function safePreviewCanonical(path: string): boolean {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") || path.includes("?") || path.includes("#")) return false;
  if (path.endsWith("/") && path !== "/") return false;
  if (path.split("/").some((part) => part === "." || part === "..")) return false;
  return path === "/" ||
    /^\/(?:about|contact|privacy|terms|olympiads\/(?:physics|computer)|mentorship(?:\/apply)?|tutoring|exams|blog)$/.test(path) ||
    /^\/(?:blog|exams|pages|questions|question-sets)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path) ||
    /^\/resources\/(?:olympiad\/(?:physics|computer)|konkur\/(?:humanities|mathematics|experimental_sciences))\/items\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path) ||
    /^\/(?:tutoring|mentorship)\/[1-9][0-9]*$/.test(path);
}

function parseMentorTracks(value: string): MentorTrack[] {
  try {
    const parsed: unknown = JSON.parse(value || "[]");
    if (!Array.isArray(parsed)) return [];
    const allowed = new Set(mentorTrackOptions.map((item) => item.value));
    return [...new Set(parsed.filter((item): item is MentorTrack => typeof item === "string" && allowed.has(item as MentorTrack)))];
  } catch { return []; }
}

export default function AdminPage() {
  const [kind, setKind] = useState<Kind>("articles");
  const [rows, setRows] = useState<Row[]>([]);
  const [values, setValues] = useState<Values>(defaults.articles);
  const [selected, setSelected] = useState<number | null>(null);
  const [savedPageSlug, setSavedPageSlug] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mediaProgress, setMediaProgress] = useState<number | null>(null);
  const [mediaPreviewUrls, setMediaPreviewUrls] = useState<Record<string, string>>({});
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [questionSubjects, setQuestionSubjects] = useState<AdminQuestionSubject[]>([]);
  const [articleRevisionResult, setArticleRevisionResult] = useState<{
    articleId: number;
    refreshKey: number;
    items: ArticleRevision[];
  } | null>(null);
  const [articleRevisionError, setArticleRevisionError] = useState<{
    articleId: number;
    refreshKey: number;
    message: string;
  } | null>(null);
  const [revisionRefresh, setRevisionRefresh] = useState(0);
  const currentRevisionResult = selected && articleRevisionResult?.articleId === selected
    && articleRevisionResult.refreshKey === revisionRefresh ? articleRevisionResult : null;
  const currentRevisionError = selected && articleRevisionError?.articleId === selected
    && articleRevisionError.refreshKey === revisionRefresh ? articleRevisionError : null;
  const articleRevisions = currentRevisionResult?.items ?? [];
  const revisionsError = currentRevisionError?.message ?? "";
  const revisionsLoading = kind === "articles" && Boolean(selected)
    && !currentRevisionResult && !currentRevisionError;
  const articleBodyRef = useRef<HTMLTextAreaElement>(null);
  const fields = useMemo(() => {
    const allFields = Object.keys(defaults[kind]).filter((field) => !field.endsWith("_decorative"));
    if (kind !== "resources") return allFields;
    const resourceKind = values.resource_kind || "book";
    const isPastExam = ["past_exam", "past_exam_answer"].includes(resourceKind);
    const isBookLike = ["book", "pdf", "handout"].includes(resourceKind);
    const isPractice = ["sample_question", "problem_set", "solution", "past_exam_answer"].includes(resourceKind);
    return allFields.filter((field) => {
      if (["year", "stage", "exam_organization", "round"].includes(field)) return isPastExam;
      if (["author", "publisher", "publication_year", "isbn", "translator", "edition", "page_count"].includes(field)) return isBookLike || isPastExam;
      if (field === "topic") return isPractice || isBookLike || isPastExam;
      return true;
    });
  }, [kind, values.resource_kind]);
  const sections = useMemo(() => parseSections(values.sections || "[]"), [values.sections]);
  const selectedMentorTracks = useMemo(() => parseMentorTracks(values.mentor_tracks || "[]"), [values.mentor_tracks]);
  const personName = [values.first_name, values.last_name].filter(Boolean).join(" ").trim();
  const previewTitle = values.seo_title.trim() || values.title.trim() || personName;
  const articleBodySummary = (values.body || "").replace(/```[\s\S]*?```/g, " ").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*_>#~-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 320);
  const previewDescription = values.seo_description.trim() || values.excerpt.trim() || values.answer_summary.trim() || values.description.trim() || values.bio.trim() || values.specialties.trim() || values.prompt.trim() || (kind === "articles" ? articleBodySummary : "");
  const routePath = kind === "articles" && values.slug ? "/blog/" + values.slug
    : kind === "exams" && values.slug ? "/exams/" + values.slug
    : kind === "pages" && values.slug ? pagePaths[values.slug] || "/pages/" + values.slug
    : kind === "tutors" && selected ? "/tutoring/" + selected
    : kind === "mentors" && selected ? "/mentorship/" + selected
    : kind === "questions" && values.slug ? "/questions/" + values.slug
    : kind === "question-sets" && values.slug ? "/question-sets/" + values.slug
    : kind === "resources" && values.slug ? "/resources/" + values.track + "/" + values.field + "/items/" + values.slug
    : null;
  const previewCanonical = values.canonical_path.trim() || routePath;
  const previewImage = values.og_image_url.trim() || values.cover_image_url?.trim() || values.image_url?.trim() || "";
  const recordIsPublic = kind === "mentors" || kind === "tutors"
    ? values.status === "active" && values.is_public === "true"
    : (kind === "questions" || kind === "question-sets")
      ? values.status === "published" && values.permission_status === "approved"
      : values.status !== "draft" && (
        kind === "resources" ? values.publication_permission_status === "approved" && values.access_level !== "restricted" : true
      );
  const seoWarnings: string[] = [];
  if (!previewTitle) seoWarnings.push("عنوان واقعی محتوا یا پروفایل ثبت نشده است.");
  if (!previewDescription) seoWarnings.push("توضیح واقعی یا خلاصه‌ای برای نتیجه جست‌وجو موجود نیست.");
  if (kind === "articles" && !values.seo_description.trim() && !values.excerpt.trim() && articleBodySummary) {
    seoWarnings.push("توضیحات جست‌وجو از ابتدای متن مقاله ساخته می‌شود؛ ثبت خلاصه یا توضیح سئوی اختصاصی نتیجه دقیق‌تری می‌دهد.");
  }
  if (!previewCanonical) seoWarnings.push(kind === "mentors" ? "ابتدا پروفایل را ذخیره کنید تا شناسه و مسیر عمومی مشخص شود." : "مسیر عمومی این رکورد هنوز مشخص نشده است.");
  if (values.canonical_path.trim() && !safePreviewCanonical(values.canonical_path.trim())) seoWarnings.push("مسیر Canonical باید مسیر داخلی عمومی معتبر باشد.");
  if (values.robots_index !== "true") seoWarnings.push("وضعیت فعلی Noindex است.");
  if (!recordIsPublic) seoWarnings.push("این رکورد در وضعیت انتشار عمومی نیست.");
  if (!previewImage) seoWarnings.push("تصویر اختصاصی ثبت نشده است؛ لوگوی چکاد در Open Graph استفاده می‌شود.");
  const hasDedicatedOgImage = Boolean(values.og_image_url.trim());
  const hasFallbackImageAlt = Boolean(values.cover_image_alt?.trim() || values.image_alt?.trim());
  if (previewImage && (hasDedicatedOgImage ? !values.og_image_alt.trim() : !hasFallbackImageAlt)) seoWarnings.push("برای تصویر انتخاب‌شده، متن جایگزین مستقل ثبت نشده است.");

  async function load(nextKind: Kind = kind) {
    setError("");
    try {
      const response = await fetch(endpoints[nextKind], { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error(response.status === 401 ? "ابتدا وارد پنل مدیریت شوید." : "دریافت اطلاعات ناموفق بود.");
      const data: unknown = await response.json();
      setRows(Array.isArray(data) ? data as Row[] : []);
    } catch (e) { setError(e instanceof Error ? e.message : "خطای ارتباط"); }
  }

  useEffect(() => {
    let active = true;
    fetch(endpoints[kind], { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(response.status === 401 ? "ابتدا وارد پنل مدیریت شوید." : "دریافت اطلاعات ناموفق بود.");
        }
        return response.json();
      })
      .then((data: unknown) => {
        if (active) setRows(Array.isArray(data) ? data as Row[] : []);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "خطای ارتباط");
      });
    return () => { active = false; };
  }, [kind]);

  useEffect(() => {
    let active = true;
    fetch("/api/content/admin/media", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return [];
        const payload = await response.json().catch(() => []);
        return Array.isArray(payload) ? payload as Array<{ url?: string; preview_url?: string }> : [];
      })
      .then((items) => {
        if (!active) return;
        const map: Record<string, string> = {};
        for (const item of items) if (item.url && item.preview_url) map[item.url] = item.preview_url;
        setMediaPreviewUrls(map);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (kind !== "questions" && kind !== "question-sets") return;
    let active = true;
    fetch("/api/content/admin/question-taxonomy", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("دریافت فهرست درس‌ها و مباحث ناموفق بود.");
        return await response.json() as { subjects?: AdminQuestionSubject[] };
      })
      .then((data) => { if (active) setQuestionSubjects(data.subjects || []); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "خطا در دریافت طبقه‌بندی"); });
    return () => { active = false; };
  }, [kind]);

  useEffect(() => {
    if (kind !== "articles" || !selected) return;
    let active = true;
    const articleId = selected;
    const refreshKey = revisionRefresh;
    fetch(endpoints.articles + "/" + articleId + "/revisions", {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const detail = payload && typeof payload === "object" && "detail" in payload
            ? String((payload as { detail?: unknown }).detail || "")
            : "";
          throw new Error(detail || "دریافت تاریخچه نسخه‌های مقاله انجام نشد.");
        }
        if (!Array.isArray(payload)) throw new Error("ساختار پاسخ تاریخچه مقاله معتبر نیست.");
        return payload as ArticleRevision[];
      })
      .then((items) => {
        if (active) {
          setArticleRevisionResult({ articleId, refreshKey, items });
          setArticleRevisionError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setArticleRevisionError({
            articleId,
            refreshKey,
            message: cause instanceof Error ? cause.message : "خطا در دریافت تاریخچه مقاله.",
          });
        }
      });
    return () => { active = false; };
  }, [kind, selected, revisionRefresh]);

  function choose(row: Row) {
    setPdfFile(null);
    setSelected(row.id);
    setSavedPageSlug(kind === "pages" && typeof row.slug === "string" ? row.slug : null);
    const next = { ...defaults[kind] };
    for (const key of fields) {
      const value = row[key];
      if (kind === "mentors" && key === "mentor_tracks") {
        const tracks = Array.isArray(row.mentor_tracks)
          ? row.mentor_tracks
          : typeof row.mentor_track === "string" ? [row.mentor_track] : [];
        next[key] = JSON.stringify(tracks);
      } else if ((key === "focus_terms" || key === "options" || key === "key_takeaways") && Array.isArray(value)) {
        next[key] = value.join("\n");
      } else if (key === "sources" && Array.isArray(value)) {
        next[key] = JSON.stringify(value, null, 2);
      } else if ((key === "category_ids" || key === "topic_ids") && Array.isArray(value)) {
        next[key] = value.join(",");
      } else {
        next[key] = value == null ? "" : key === "sections" ? JSON.stringify(value, null, 2) : String(value);
      }
    }
    setValues(next); setMessage("");
  }

  async function uploadImage(
    file: File,
    options: MediaUploadOptions,
    onUploaded: (asset: MediaUploadResult) => void,
  ) {
    setBusy(true); setError(""); setMessage(""); setMediaProgress(0);
    try {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
        throw new Error("فقط فایل JPEG، PNG یا WebP پذیرفته می‌شود.");
      }
      const form = new FormData();
      form.append("file", file);
      form.append("display_name", options.display_name || file.name.replace(/[.][^.]+$/, ""));
      form.append("alt_text", options.alt_text || "");
      form.append("caption", options.caption || "");
      form.append("is_decorative", String(options.is_decorative === true));
      const asset = await new Promise<MediaUploadResult>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/content/admin/media");
        xhr.withCredentials = true;
        xhr.setRequestHeader("Accept", "application/json");
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) setMediaProgress(Math.min(100, Math.round(event.loaded / event.total * 100)));
        };
        xhr.onerror = () => reject(new Error("ارتباط هنگام بارگذاری تصویر قطع شد."));
        xhr.onabort = () => reject(new Error("بارگذاری تصویر لغو شد."));
        xhr.onload = () => {
          let result: unknown = {};
          try { result = JSON.parse(xhr.responseText); } catch { /* handled below */ }
          const data = result as Partial<MediaUploadResult> & { detail?: string };
          if (xhr.status < 200 || xhr.status >= 300 || !data.url || !data.preview_url || !data.id || !data.width || !data.height) {
            reject(new Error(data.detail || "بارگذاری یا پردازش تصویر انجام نشد."));
            return;
          }
          resolve(data as MediaUploadResult);
        };
        xhr.send(form);
      });
      setMediaPreviewUrls((current) => ({ ...current, [asset.url]: asset.preview_url }));
      onUploaded(asset);
      setMessage("تصویر اعتبارسنجی و نسخه‌های Responsive آن ساخته شد.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در بارگذاری تصویر");
    } finally {
      setBusy(false);
      setMediaProgress(null);
    }
  }

  function mediaOwnerType(): "site_page" | "article" | "exam" | "mentor" | "tutor" | "sample_question" | "learning_resource" | null {
    const ownerTypes: Partial<Record<Kind, "site_page" | "article" | "exam" | "mentor" | "tutor" | "sample_question" | "learning_resource">> = {
      pages: "site_page", articles: "article", exams: "exam", mentors: "mentor",
      tutors: "tutor", questions: "sample_question", resources: "learning_resource",
    };
    return ownerTypes[kind] || null;
  }

  function buildMediaReferences() {
    const assets: Array<{ url: string; purpose: "cover" | "avatar" | "pdf_cover" | "question" | "cms_image" | "og_image"; alt_text: string | null; caption: string | null; is_decorative: boolean; sort_order: number }> = [];
    const add = (url: string | undefined, purpose: "cover" | "avatar" | "pdf_cover" | "question" | "cms_image" | "og_image", alt: string | undefined, caption: string | undefined, isDecorative: boolean, sortOrder = 0) => {
      const value = (url || "").trim();
      if (!value || !(value.startsWith("/api/content/media/") || value.startsWith("https://"))) return;
      if (recordIsPublic && !isDecorative && !(alt || "").trim()) {
        throw new Error("برای هر تصویر محتوایی عمومی، متن جایگزین توصیفی وارد کنید یا آن را صریحاً تزئینی علامت بزنید.");
      }
      assets.push({
        url: value, purpose, alt_text: isDecorative ? null : (alt || "").trim() || null,
        caption: (caption || "").trim() || null, is_decorative: isDecorative, sort_order: sortOrder,
      });
    };
    if (kind === "articles" || kind === "exams" || kind === "resources") {
      add(values.cover_image_url, kind === "resources" ? "pdf_cover" : "cover", values.cover_image_alt, "", values.cover_image_decorative === "true");
    } else if (kind === "mentors" || kind === "tutors") {
      add(values.image_url, "avatar", values.image_alt, "", values.image_decorative === "true");
    } else if (kind === "pages") {
      add(values.image_url, "cover", values.image_alt, "", values.image_decorative === "true");
      for (const [index, section] of sections.entries()) {
        if (section.type === "image") add(section.image_url, "cms_image", section.image_alt, section.title, section.is_decorative === true, index);
      }
    } else if (kind === "questions") {
      add(values.image_url, "question", values.image_alt, values.image_caption, values.image_decorative === "true");
    }
    add(values.og_image_url, "og_image", values.og_image_alt || values.cover_image_alt || values.image_alt, values.og_description, values.og_image_decorative === "true");
    return assets;
  }

  async function associateMedia(ownerId: number) {
    const ownerType = mediaOwnerType();
    if (!ownerType) return;
    const assets = buildMediaReferences();
    const response = await fetch("/api/content/admin/media/associate", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ owner_type: ownerType, owner_id: String(ownerId), is_public: recordIsPublic, assets }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "اتصال تصاویر به محتوا ناموفق بود.");
  }

  function updateSection(index: number, patch: Partial<PageSection>) {
    const next = sections.map((section, i) => i === index ? { ...section, ...patch } : section);
    setValues((v) => ({ ...v, sections: JSON.stringify(next, null, 2) }));
  }
  function addSection() {
    const next = [...sections, { type: "text" as const, title: "عنوان بخش", body: "متن این بخش را وارد کنید." }];
    setValues((v) => ({ ...v, sections: JSON.stringify(next, null, 2) }));
  }
  function removeSection(index: number) {
    setValues((v) => ({ ...v, sections: JSON.stringify(sections.filter((_, i) => i !== index), null, 2) }));
  }
  function moveSection(index: number, direction: -1 | 1) {
    const next = [...sections]; const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setValues((v) => ({ ...v, sections: JSON.stringify(next, null, 2) }));
  }

  function formatArticle(before: string, after = before) {
    const textarea = articleBodyRef.current;
    const start = textarea?.selectionStart ?? values.body.length;
    const end = textarea?.selectionEnd ?? values.body.length;
    const current = values.body || "";
    const selectedText = current.slice(start, end) || "متن";
    const next = current.slice(0, start) + before + selectedText + after + current.slice(end);
    setValues((v) => ({ ...v, body: next }));
  }

  function insertArticleLink() {
    const textarea = articleBodyRef.current;
    const current = values.body || "";
    const start = textarea?.selectionStart ?? current.length;
    const end = textarea?.selectionEnd ?? current.length;
    const selectedText = current.slice(start, end) || "متن لینک";
    const link = "[" + selectedText + "](https://example.com)";
    setValues((v) => ({ ...v, body: current.slice(0, start) + link + current.slice(end) }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: Record<string, unknown> = { ...values };
    payload.focus_terms = parseFocusTerms(values.focus_terms || "");
    payload.robots_index = values.robots_index === "true";
    payload.robots_follow = values.robots_follow !== "false";
    if (kind === "tutors" && !selected) payload.canonical_path = null;
    if (kind === "articles") {
      const keyTakeaways = parseKeyTakeaways(values.key_takeaways || "");
      if (keyTakeaways.length > 8 || keyTakeaways.some((item) => item.length > 240)) {
        setError("حداکثر ۸ نکته کلیدی با طول حداکثر ۲۴۰ نویسه برای هر مورد مجاز است.");
        return;
      }
      payload.track = values.track || null;
      payload.field = values.field || null;
      payload.answer_summary = values.answer_summary.trim() || null;
      payload.key_takeaways = keyTakeaways;
      payload.author_verified = values.author_verified === "true";
      payload.reviewer_verified = values.reviewer_verified === "true";
      payload.reviewed_at = values.reviewed_at.trim() || null;
      try {
        const sources = JSON.parse(values.sources || "[]");
        if (!Array.isArray(sources)) throw new Error("not-array");
        payload.sources = sources;
      } catch {
        setError("منابع باید آرایه JSON معتبر باشند؛ هر منبع شامل title و url از نوع HTTPS باشد.");
        return;
      }
    }
    if (kind === "mentors" || kind === "tutors") {
      payload.credentials_verified = values.credentials_verified === "true";
      payload.credentials_verification_note = values.credentials_verification_note.trim() || null;
      if (payload.credentials_verified && (values.credentials_verification_note.trim().length < 10)) {
        setError("برای تأیید سوابق و مدارک، یادداشت مستند حداقل ۱۰ نویسه‌ای لازم است.");
        return;
      }
    }
    if (kind === "mentors") {
      const tracks = parseMentorTracks(values.mentor_tracks || "[]");
      if (values.is_public === "true" && tracks.length === 0) {
        setError("برای انتشار مشاور، دست‌کم یک زمینه مشاوره انتخاب کنید.");
        return;
      }
      payload.mentor_tracks = tracks;
      payload.field = values.field || null;
    }
    if (kind === "pages") {
      try { payload.sections = JSON.parse(values.sections || "[]"); }
      catch { setError("ساختار بخش‌های صفحه معتبر نیست."); return; }
    }
    try {
      if (mediaOwnerType()) buildMediaReferences();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "مشخصات دسترس‌پذیری تصویر معتبر نیست.");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    if (kind === "questions" || kind === "question-sets") {
      payload.subject_id = values.subject_id.trim() ? Number(values.subject_id) : null;
      payload.topic_id = values.topic_id.trim() ? Number(values.topic_id) : null;
      const selectedSubject = questionSubjects.find((item) => item.id === Number(values.subject_id));
      const selectedTopic = selectedSubject?.topics.find((item) => item.id === Number(values.topic_id));
      if (selectedTopic) payload.topic = selectedTopic.title;
      if (kind === "questions") {
        payload.options = values.options.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
      }
    }
    if (kind === "questions") {
      delete payload.attachment_url;
      delete payload.attachment_name;
      delete payload.attachment_size_bytes;
    }
    if (kind === "question-sets") {
      const rawIds = values.question_ids.trim();
      const ids = rawIds ? rawIds.split(",").map((part) => Number(part.trim())) : [];
      if (ids.some((id) => !Number.isSafeInteger(id) || id < 1)) {
        setBusy(false); setError("شناسه سؤال‌ها باید عدد صحیح مثبت و با کاما جدا شده باشد."); return;
      }
      payload.question_ids = ids;
    }
    for (const numericField of ["category_id", "year", "publication_year", "page_count", "image_width", "image_height"]) {
      if (numericField in values) payload[numericField] = values[numericField].trim() ? Number(values[numericField]) : null;
    }
    if (kind === "resources") {
      const parseIds = (value: string) => value.trim() ? value.split(",").map((part) => Number(part.trim())).filter((id) => Number.isSafeInteger(id) && id > 0) : [];
      payload.category_ids = parseIds(values.category_ids || "");
      payload.category_id = (payload.category_ids as number[])[0] ?? null;
      payload.topic_ids = parseIds(values.topic_ids || "");
    }
    if (kind === "exams" || kind === "mentors" || kind === "tutors") payload.capacity = Number(values.capacity || (kind === "exams" ? 0 : 3));
    if (kind === "exams") payload.duration_minutes = Number(values.duration_minutes || 0);
    if (kind === "mentors" || kind === "tutors") payload.is_public = values.is_public === "true";
    try {
      const response = await fetch(selected ? endpoints[kind] + "/" + selected : endpoints[kind], {
        method: selected ? "PUT" : "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({})) as { detail?: string; id?: number; slug?: string; credentials_verification_reset?: boolean };
      if (!response.ok) throw new Error(result.detail || "ذخیره اطلاعات انجام نشد.");
      const savedId = selected ?? Number(result.id);
      if (mediaOwnerType() && Number.isSafeInteger(savedId) && savedId > 0) {
        setSelected(savedId);
        await associateMedia(savedId);
      }
      if (kind === "pages") {
        const savedSlug = typeof result.slug === "string" ? result.slug : values.slug;
        if (!Number.isSafeInteger(savedId) || savedId < 1 || !savedSlug) {
          throw new Error("شناسه یا شناسهٔ مسیر صفحهٔ ذخیره‌شده معتبر نیست.");
        }
        setSelected(savedId);
        setSavedPageSlug(savedSlug);
        setMessage("صفحه ذخیره شد. اکنون می‌توانید نسخهٔ ذخیره‌شده را در پیش‌نمایش امن بررسی کنید.");
        await load(kind);
        return;
      }
      if (kind === "resources") {
        const savedResourceId = savedId;
        if (!Number.isSafeInteger(savedResourceId) || savedResourceId < 1) throw new Error("شناسه منبع ذخیره‌شده معتبر نیست.");
        setSelected(savedResourceId);
        setMessage("اطلاعات منبع ذخیره شد. برای PDF، فایل را جداگانه بارگذاری کنید؛ انتشار تا تأیید مجوز و وجود فایل ممکن نیست.");
        await load(kind);
        return;
      }
      if (kind === "articles") {
        if (!Number.isSafeInteger(savedId) || savedId < 1) throw new Error("شناسه مقاله ذخیره‌شده معتبر نیست.");
        setSelected(savedId);
        setRevisionRefresh((current) => current + 1);
        setMessage("مقاله ذخیره شد؛ تاریخچه نسخه‌های قبلی در همین فرم قابل مشاهده است.");
        await load(kind);
        return;
      }
      if ((kind === "mentors" || kind === "tutors") && result.credentials_verification_reset) {
        setMessage("اطلاعات پروفایل ذخیره شد؛ چون سوابق یا مدارک تغییر کردند، تأیید قبلی لغو شد. پس از بررسی دوباره مستندات، تأیید را مجدداً فعال کنید.");
        setSelected(null); setValues(defaults[kind]); await load(kind);
        return;
      }
      setMessage("تغییرات با موفقیت ذخیره شد.");
      setSelected(null); setValues(defaults[kind]); await load(kind);
    } catch (e) { setError(e instanceof Error ? e.message : "خطای ارتباط"); }
    finally { setBusy(false); }
  }

  async function removeSelected() {
    if (!selected || !window.confirm("این مورد برای همیشه حذف شود؟")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(endpoints[kind] + "/" + selected, { method: "DELETE", credentials: "same-origin" });
      if (!response.ok) throw new Error("حذف مورد انجام نشد.");
      const ownerType = mediaOwnerType();
      let mediaCleanupWarning = false;
      if (ownerType) {
        const mediaCleanup = await fetch(`/api/content/admin/media/owner/${ownerType}/${selected}`, { method: "DELETE", credentials: "same-origin" });
        mediaCleanupWarning = !mediaCleanup.ok;
      }
      setPdfFile(null); setSelected(null); setSavedPageSlug(null); setValues(defaults[kind]);
      setMessage(mediaCleanupWarning ? "محتوا حذف شد؛ اتصال رسانه‌ها نیازمند پاک‌سازی دستی در کتابخانه رسانه است." : "مورد حذف شد.");
      await load(kind);
    } catch (e) { setError(e instanceof Error ? e.message : "خطای ارتباط"); }
    finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10" dir="rtl">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-sm font-bold text-blue-700">CHEKAD CMS</p><h1 className="text-3xl font-black text-slate-900">مدیریت محتوای چکاد</h1><p className="mt-2 text-sm text-slate-600">مدیریت بلاگ، آزمون‌ها، صفحات و پروفایل تیم آموزشی</p></div>
          <div className="flex flex-wrap gap-2"><Link href="/admin/media" className="rounded-xl border border-blue-200 bg-white px-4 py-2 text-sm font-bold text-blue-700">کتابخانه رسانه</Link><Link href="/admin/redirects" className="rounded-xl border border-blue-200 bg-white px-4 py-2 text-sm font-bold text-blue-700">مدیریت تغییرمسیرها</Link><Link href="/admin/login" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold">ورود مدیر</Link></div>
        </header>
        <nav className="mb-6 flex flex-wrap gap-2">
          {(Object.keys(labels) as Kind[]).map((item) => <button type="button" key={item} onClick={() => { setPdfFile(null); setValues(defaults[item]); setSelected(null); setSavedPageSlug(null); setMessage(""); setKind(item); }} className={"rounded-xl px-4 py-3 text-sm font-bold " + (kind === item ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-700")}>{labels[item]}</button>)}
        </nav>
        {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {message && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</p>}
        {mediaProgress !== null && <div role="status" aria-live="polite" className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800"><div className="mb-2 flex items-center justify-between"><span>بارگذاری و پردازش تصویر</span><strong>{mediaProgress.toLocaleString("fa-IR")}%</strong></div><div className="h-2 overflow-hidden rounded-full bg-blue-100"><div className="h-full rounded-full bg-blue-700 transition-[width]" style={{ width: `${mediaProgress}%` }} /></div></div>}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,1.3fr)]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-extrabold">محتوای ثبت‌شده</h2><button type="button" onClick={() => { setPdfFile(null); setSelected(null); setSavedPageSlug(null); setValues(defaults[kind]); setMessage(""); }} className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700">مورد جدید</button></div>
            <div className="space-y-2">
              {rows.map((row) => <button type="button" key={row.id} onClick={() => choose(row)} className={"block w-full rounded-xl border p-3 text-right transition hover:border-blue-400 " + (selected === row.id ? "border-blue-500 bg-blue-50" : "border-slate-200")}>
                <span className="block font-bold text-slate-900">{String(row.title || [row.first_name, row.last_name].filter(Boolean).join(" "))}</span><span className="mt-1 block text-xs text-slate-500">شناسه: {String(row.slug || row.id)} · {String(row.status || "ثبت‌شده")}</span>
              </button>)}
              {rows.length === 0 && <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">هنوز موردی ثبت نشده است.</p>}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-extrabold">{selected ? "ویرایش مورد انتخاب‌شده" : "ایجاد مورد جدید"}</h2>
            {(kind === "questions" || kind === "question-sets") && <QuestionTaxonomyManager />}
            {kind === "resources" && (
              <>
                <ResourceCategoryManager
                  selectedCategoryIds={(values.category_ids || "").split(",").filter(Boolean)}
                  onSelectCategories={(ids) => setValues((current) => ({ ...current, category_ids: ids.join(","), category_id: ids[0] || "" }))}
                />
                <ResourceTopicManager
                  selectedTopicIds={(values.topic_ids || "").split(",").filter(Boolean)}
                  onSelectTopics={(ids) => setValues((current) => ({ ...current, topic_ids: ids.join(",") }))}
                />
                <ResourceAttachmentManager key={selected ?? "new"} resourceId={selected} />
              </>
            )}
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><h3 className="border-b border-slate-100 pb-2 text-sm font-extrabold text-slate-800">اطلاعات اصلی</h3></div>
              {fields.map((field) => {
                if (["attachment_url", "attachment_name", "attachment_size_bytes"].includes(field)) return null;
                if (field === "seo_title") return (
                  <fieldset key="seo-fields" className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <legend className="px-2 text-sm font-extrabold text-slate-800">SEO و شبکه‌های اجتماعی</legend>
                    <p className="mb-4 text-xs leading-6 text-slate-500">مقادیر اختیاری را فقط بر اساس اطلاعات واقعی محتوا وارد کنید. فیلدهای خالی از عنوان، خلاصه و تصویر همین رکورد استفاده می‌کنند.</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {seoFields.map((seoField) => {
                        if (kind === "mentors" && seoField === "canonical_path" && !selected) return null;
                        const longField = ["seo_description", "og_description", "focus_terms"].includes(seoField);
                        const isRobots = seoField === "robots_index" || seoField === "robots_follow";
                        const disabledField = (kind === "mentors" && !selected && (seoField === "robots_index" || seoField === "canonical_path")) || (kind === "tutors" && seoField === "canonical_path" && !selected);
                        const inputId = "seo-field-" + seoField;
                        return (
                          <div key={seoField} className={"block text-sm font-semibold text-slate-700 " + (longField || seoField === "og_image_url" ? "sm:col-span-2" : "")}>
                            <label htmlFor={inputId} className="mb-1 block">{fieldNames[seoField] || seoField}</label>
                            {isRobots ? (
                              <select id={inputId} disabled={disabledField} value={values[seoField] ?? "false"} onChange={(event) => setValues((v) => ({ ...v, [seoField]: event.target.value }))} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 disabled:bg-slate-100 disabled:text-slate-400">
                                <option value="true">{seoField === "robots_index" ? "Index — مجاز به ایندکس" : "Follow — دنبال‌کردن لینک‌ها"}</option>
                                <option value="false">{seoField === "robots_index" ? "Noindex — عدم ایندکس" : "Nofollow — عدم دنبال‌کردن لینک‌ها"}</option>
                              </select>
                            ) : seoField === "focus_terms" ? (
                              <textarea id={inputId} rows={3} value={values[seoField] ?? ""} onChange={(event) => setValues((v) => ({ ...v, [seoField]: event.target.value }))} placeholder="هر عبارت در یک خط" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5" />
                            ) : longField ? (
                              <textarea id={inputId} rows={3} value={values[seoField] ?? ""} onChange={(event) => setValues((v) => ({ ...v, [seoField]: event.target.value }))} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5" />
                            ) : (
                              <input id={inputId} value={values[seoField] ?? ""} disabled={disabledField} onChange={(event) => setValues((v) => ({ ...v, [seoField]: event.target.value }))} dir={seoField === "canonical_path" || seoField === "og_image_url" ? "ltr" : "auto"} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 disabled:bg-slate-100 disabled:text-slate-400" placeholder={seoField === "canonical_path" && (kind === "tutors" || kind === "mentors") ? "پس از ذخیره و ایجاد شناسه فعال می‌شود" : ""} />
                            )}
                            {["seo_title", "seo_description", "og_title", "og_description"].includes(seoField) && <span className="mt-1 block text-[11px] font-normal text-slate-500">{(values[seoField] || "").length.toLocaleString("fa-IR")} نویسه؛ شمارنده راهنماست و محدودیت قطعی موتور جست‌وجو نیست.</span>}
                            {seoField === "canonical_path" && <span className="mt-1 block text-[11px] font-normal text-slate-500">فقط مسیر عمومی داخلی متناظر با همین رکورد پذیرفته می‌شود.</span>}
                            {seoField === "focus_terms" && <span className="mt-1 block text-[11px] font-normal text-slate-500">راهنمای داخلی ویراستار است و در پاسخ عمومی API منتشر نمی‌شود.</span>}
                            {seoField === "og_image_url" && (
                              <>
                                <label htmlFor="seo-og-image-upload" className="mt-2 block text-xs font-semibold">بارگذاری تصویر شبکه‌های اجتماعی</label>
                                <input id="seo-og-image-upload" type="file" accept="image/png,image/jpeg,image/webp" className="mt-2 block w-full text-xs" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadImage(file, { alt_text: values.og_image_alt, caption: values.og_description, is_decorative: values.og_image_decorative === "true" }, (asset) => setValues((v) => ({ ...v, og_image_url: asset.url }))); }} />
                                <MediaAssetPicker currentUrl={values.og_image_url} onSelect={(asset: MediaPickerAsset) => {
                                  setMediaPreviewUrls((current) => ({ ...current, [asset.url]: asset.preview_url }));
                                  setValues((current) => ({ ...current, og_image_url: asset.url, og_image_alt: asset.alt_text || current.og_image_alt, og_image_decorative: String(asset.is_decorative) }));
                                }} />
                                <span className="mt-1 block text-[11px] font-normal text-slate-500">JPEG، PNG یا WebP؛ حداکثر ۵ مگابایت. سپس متن جایگزین مستقل را ثبت کنید.</span>
                                {values.og_image_url && <img src={mediaPreviewUrls[values.og_image_url] || values.og_image_url} alt={values.og_image_decorative === "true" ? "" : values.og_image_alt || ""} className="mt-3 max-h-36 rounded-lg object-contain" />}
                                <label className="mt-2 flex items-center gap-2 text-xs font-normal"><input type="checkbox" checked={values.og_image_decorative === "true"} onChange={(event) => setValues((v) => ({ ...v, og_image_decorative: String(event.target.checked) }))} /> تصویر شبکه اجتماعی تزئینی است.</label>
                              </>
                            )}
                            {disabledField && <span className="mt-1 block text-[11px] font-normal text-amber-700">{kind === "mentors" ? "ابتدا پروفایل را ذخیره کنید تا شناسه و مسیر عمومی مشخص شود." : "ابتدا رکورد مدرس را ذخیره کنید تا مسیر پروفایل مشخص شود."}</span>}
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-5 grid gap-4 lg:grid-cols-2">
                      <section className="rounded-xl border border-slate-200 bg-white p-4" aria-label="پیش‌نمایش نتیجه جست‌وجو">
                        <h3 className="mb-3 text-sm font-extrabold text-slate-800">پیش‌نمایش نتیجه جست‌وجو</h3>
                        <p dir="ltr" className="break-all text-xs text-emerald-800">{previewCanonical || "نشانی پس از ایجاد صفحه مشخص می‌شود"}</p>
                        <p className="mt-2 text-lg font-semibold text-blue-800">{previewTitle || "عنوانی برای پیش‌نمایش ثبت نشده است"}</p>
                        <p className="mt-1 text-sm leading-6 text-slate-600">{previewDescription || "توضیح واقعی برای پیش‌نمایش موجود نیست."}</p>
                        <p className="mt-3 text-[11px] text-slate-400">این بخش راهنمای ویرایش است و ظاهر قطعی Google را شبیه‌سازی نمی‌کند.</p>
                      </section>
                      <section className="rounded-xl border border-slate-200 bg-white p-4" aria-label="وضعیت سئو">
                        <h3 className="mb-3 text-sm font-extrabold text-slate-800">وضعیت سئو</h3>
                        {seoWarnings.length ? <ul className="space-y-2 text-xs leading-6 text-amber-800">{seoWarnings.map((warning) => <li key={warning}>• {warning}</li>)}</ul> : <p className="text-xs text-emerald-700">هشدار قابل اصلاحی شناسایی نشد.</p>}
                      </section>
                    </div>
                    {kind === "mentors" && <p className="mt-3 text-xs leading-6 text-slate-500">برای رکورد جدید ابتدا پروفایل را ذخیره کنید؛ سپس Canonical و Index را روی شناسه قطعی همین پروفایل تنظیم کنید.</p>}
                  </fieldset>
                );
                if (seoFields.includes(field)) return null;
                if (field === "category_id" || field === "category_ids" || field === "topic_ids") return null;
                if (field === "subject_id") {
                  const scopedSubjects = questionSubjects.filter((item) =>
                    item.status === "active" && item.track === values.track && item.field === values.field
                  );
                  return <label key={field} className="block text-sm font-semibold text-slate-700"><span className="mb-1 block">{fieldNames[field]}</span>
                    <select value={values.subject_id ?? ""} onChange={(event) => setValues((v) => ({ ...v, subject_id: event.target.value, topic_id: "", topic: "" }))} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5">
                      <option value="">بدون اتصال به درس (رکورد قدیمی)</option>
                      {scopedSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.title}</option>)}
                    </select>
                    {!scopedSubjects.length && <span className="mt-1 block text-xs font-normal text-amber-700">برای این مسیر هنوز درسی تعریف نشده است؛ از بخش مدیریت طبقه‌بندی استفاده کنید.</span>}
                  </label>;
                }
                if (field === "topic_id") {
                  const selectedSubject = questionSubjects.find((item) => item.id === Number(values.subject_id));
                  const topics = selectedSubject?.topics.filter((item) => item.status === "active") || [];
                  return <label key={field} className="block text-sm font-semibold text-slate-700"><span className="mb-1 block">{fieldNames[field]}</span>
                    <select value={values.topic_id ?? ""} disabled={!selectedSubject} onChange={(event) => setValues((v) => ({ ...v, topic_id: event.target.value }))} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 disabled:bg-slate-100">
                      <option value="">بدون مبحث</option>
                      {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.parent_topic_id ? "↳ " : ""}{topic.title}</option>)}
                    </select>
                  </label>;
                }
                if (field === "status") return (
                  <Fragment key="publishing">
                    <div className="sm:col-span-2"><h3 className="border-b border-slate-100 pb-2 text-sm font-extrabold text-slate-800">انتشار و دسترسی</h3></div>
                    <label className="block text-sm font-semibold text-slate-700"><span className="mb-1 block">{fieldNames.status}</span>
                      <select value={values.status ?? ""} onChange={(event) => setValues((v) => ({ ...v, status: event.target.value }))} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5">
                        {(kind === "mentors" || kind === "tutors" ? ["active", "inactive", "paused"] : kind === "exams" ? ["draft", "published", "upcoming", "closed", "completed"] : kind === "questions" || kind === "question-sets" ? ["draft", "published", "archived"] : ["draft", "published"]).map((option) => <option key={option} value={option}>{option}</option>)}
                      </select>
                    </label>
                    {(kind === "mentors" || kind === "tutors") && <label className="block text-sm font-semibold text-slate-700"><span className="mb-1 block">{fieldNames.is_public}</span><select value={values.is_public ?? "true"} onChange={(event) => setValues((v) => ({ ...v, is_public: event.target.value }))} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5"><option value="true">نمایش عمومی</option><option value="false">پنهان</option></select></label>}
                  </Fragment>
                );
                if (field === "is_public") return null;
                if (field === "mentor_tracks") return (
                  <fieldset key={field} className="sm:col-span-2 rounded-xl border border-slate-200 p-4">
                    <legend className="px-2 text-sm font-bold text-slate-700">زمینه‌های مشاوره</legend>
                    <p className="mb-3 text-xs text-slate-500">یک مشاور می‌تواند در چند زمینه فعالیت کند.</p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {mentorTrackOptions.map((track) => (
                        <label key={track.value} className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm">
                          <input
                            type="checkbox"
                            checked={selectedMentorTracks.includes(track.value)}
                            onChange={(event) => {
                              const next = event.target.checked
                                ? [...selectedMentorTracks, track.value]
                                : selectedMentorTracks.filter((item) => item !== track.value);
                              setValues((current) => ({ ...current, mentor_tracks: JSON.stringify(next) }));
                            }}
                            className="h-4 w-4 accent-blue-700"
                          />
                          <span>{track.label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
                if (field === "sections") return (
                  <div key={field} className="sm:col-span-2 rounded-2xl border border-slate-200 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-extrabold text-slate-800">صفحه‌ساز بلوکی</h3><p className="text-xs text-slate-500">بخش‌ها را اضافه، حذف و جابه‌جا کنید؛ ترتیب آن‌ها در صفحه عمومی حفظ می‌شود.</p></div><button type="button" onClick={addSection} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white">افزودن بخش +</button></div>
                    <div className="space-y-3">
                      {sections.map((section, index) => <div key={index} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">بخش {index + 1}</strong><div className="flex gap-1"><button type="button" onClick={() => moveSection(index, -1)} className="rounded-md border bg-white px-2 py-1 text-xs" aria-label="انتقال به بالا">↑</button><button type="button" onClick={() => moveSection(index, 1)} className="rounded-md border bg-white px-2 py-1 text-xs" aria-label="انتقال به پایین">↓</button><button type="button" onClick={() => removeSection(index)} className="rounded-md border border-red-200 bg-white px-2 py-1 text-xs text-red-700">حذف</button></div></div>
                        <label className="mb-2 block text-xs font-semibold">نوع بخش<select value={section.type} onChange={(e) => updateSection(index, { type: e.target.value as SectionType })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2"><option value="heading">تیتر / معرفی</option><option value="text">متن</option><option value="image">تصویر</option><option value="features">فهرست ویژگی‌ها</option><option value="cta">دعوت به اقدام</option></select></label>
                        <label className="mb-2 block text-xs font-semibold">{section.type === "image" ? "زیرنویس تصویر (اختیاری)" : "عنوان"}<input value={section.title || ""} onChange={(e) => updateSection(index, { title: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2" /></label>
                        {["heading", "text", "cta"].includes(section.type) && <label className="mb-2 block text-xs font-semibold">متن<textarea rows={3} value={section.body || ""} onChange={(e) => updateSection(index, { body: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2" /></label>}
                        {section.type === "features" && <label className="mb-2 block text-xs font-semibold">موارد فهرست (هر مورد در یک خط)<textarea rows={3} value={(section.items || []).join("\n")} onChange={(e) => updateSection(index, { items: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2" /></label>}
                        {["image", "cta"].includes(section.type) && <div className="mb-2">
                          <label htmlFor={"section-media-location-" + index} className="block text-xs font-semibold">نشانی تصویر یا مقصد</label>
                          <input id={"section-media-location-" + index} value={section.image_url || section.url || ""} onChange={(e) => updateSection(index, section.type === "image" ? { image_url: e.target.value } : { url: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2" />
                          {section.type === "image" && <>
                            <label htmlFor={"section-image-upload-" + index} className="mt-2 block text-xs font-semibold">بارگذاری تصویر بخش</label>
                            <input id={"section-image-upload-" + index} type="file" accept="image/png,image/jpeg,image/webp" className="mt-2 block w-full text-xs" onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadImage(file, { alt_text: section.image_alt, caption: section.title, is_decorative: section.is_decorative === true }, (asset) => updateSection(index, { image_url: asset.url })); }} />
                            <MediaAssetPicker currentUrl={section.image_url} onSelect={(asset: MediaPickerAsset) => {
                              setMediaPreviewUrls((current) => ({ ...current, [asset.url]: asset.preview_url }));
                              updateSection(index, { image_url: asset.url, image_alt: asset.alt_text || section.image_alt, is_decorative: asset.is_decorative });
                            }} />
                            <label htmlFor={"section-image-alt-" + index} className="mt-3 block text-xs font-semibold">متن جایگزین تصویر</label>
                            <input id={"section-image-alt-" + index} value={section.image_alt || ""} disabled={section.is_decorative} onChange={(e) => updateSection(index, { image_alt: e.target.value })} maxLength={250} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 disabled:bg-slate-100" />
                            <label htmlFor={"section-image-decorative-" + index} className="mt-2 flex items-center gap-2 text-xs">
                              <input id={"section-image-decorative-" + index} type="checkbox" checked={section.is_decorative === true} onChange={(e) => updateSection(index, { is_decorative: e.target.checked, ...(e.target.checked ? { image_alt: "" } : {}) })} />
                              تصویر تزئینی است.
                            </label>
                          </>}
                        </div>}
                        {section.type === "cta" && <label className="block text-xs font-semibold">متن دکمه<input value={section.button_label || ""} onChange={(e) => updateSection(index, { button_label: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2" /></label>}
                        {section.image_url && <img src={mediaPreviewUrls[section.image_url] || section.image_url} alt={section.is_decorative ? "" : section.image_alt || ""} className="mt-2 max-h-36 rounded-lg object-contain" />}
                      </div>)}
                      {sections.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">هنوز بخشی اضافه نشده است.</p>}
                    </div>
                  </div>
                );
                const long = ["body", "content", "description", "bio", "achievements", "experience", "medals", "excerpt", "answer_summary", "key_takeaways", "teaching_topics", "teaching_method", "prompt", "options", "solution_explanation", "permission_note", "sources", "credentials_verification_note"].includes(field);
                const choices: Record<string, string[]> = {
                  status: kind === "mentors" || kind === "tutors" ? ["active", "inactive", "paused"] : kind === "exams" ? ["draft", "published", "upcoming", "closed", "completed"] : kind === "questions" || kind === "question-sets" ? ["draft", "published", "archived"] : ["draft", "published"],
                  field: kind === "articles"
                    ? values.track === "olympiad" ? ["", "physics", "computer"]
                      : values.track === "konkur" ? ["", "humanities", "mathematics", "experimental_sciences"] : [""]
                    : kind === "mentors" ? ["", "physics", "computer"] :
                    ["questions", "question-sets", "resources"].includes(kind)
                      ? values.track === "konkur" ? ["humanities", "mathematics", "experimental_sciences"] : ["physics", "computer"]
                      : ["physics", "computer"],
                  track: kind === "articles" ? ["", "olympiad", "konkur"] : ["olympiad", "konkur"],
                  author_verified: kind === "articles" ? ["false", "true"] : [],
                  credentials_verified: ["false", "true"],
                  difficulty: ["introductory", "intermediate", "advanced"],
                  access_level: ["public", "restricted"],
                  question_type: ["short_answer", "multiple_choice", "calculation", "proof", "other"],
                  solution_status: ["draft", "published"],
                  resource_type: ["book", "pdf"],
                  resource_kind: ["book", "pdf", "handout", "sample_question", "problem_set", "past_exam", "past_exam_answer", "solution"],
                  permission_status: ["unknown", "under_review", "approved", "rejected", "revoked"],
                  publication_permission_status: ["unknown", "under_review", "approved", "rejected", "revoked"],
                  is_public: ["true", "false"],
                  layout: ["standard", "wide", "narrow", "split"],
                };
                const choiceLabels: Record<string, Record<string, string>> = {
                  field: {
                    "": "بدون رشته علمی مستقل",
                    physics: "فیزیک",
                    computer: "کامپیوتر",
                    humanities: "علوم انسانی",
                    mathematics: "ریاضی",
                    experimental_sciences: "علوم تجربی",
                  },
                  track: { "": "بدون اتصال آموزشی", olympiad: "المپیاد", konkur: "کنکور" },
                  author_verified: { "false": "تأیید نشده", "true": "تأیید شده" },
                  credentials_verified: { "false": "تأیید نشده", "true": "تأیید شده" },
                  difficulty: { introductory: "مقدماتی", intermediate: "متوسط", advanced: "پیشرفته" },
                  question_type: {
                    short_answer: "پاسخ کوتاه",
                    multiple_choice: "چندگزینه‌ای",
                    calculation: "محاسباتی",
                    proof: "اثبات",
                    other: "سایر",
                  },
                  solution_status: { draft: "پیش‌نویس", published: "منتشرشده" },
                  resource_type: { book: "کتاب", pdf: "فایل PDF" },
                  permission_status: {
                    unknown: "نامشخص",
                    under_review: "در حال بررسی",
                    approved: "تأییدشده",
                    rejected: "ردشده",
                    revoked: "لغوشده",
                  },
                  publication_permission_status: {
                    unknown: "نامشخص",
                    under_review: "در حال بررسی",
                    approved: "تأییدشده",
                    rejected: "ردشده",
                    revoked: "لغوشده",
                  },
                };
                const options = choices[field];
                if (field.endsWith("_decorative")) return null;
                const imageField = ["cover_image_url", "image_url"].includes(field);
                const decorativeField = field === "cover_image_url" ? "cover_image_decorative" : "image_decorative";
                const fieldAlt = field === "cover_image_url" ? values.cover_image_alt : values.image_alt;
                const inputId = "content-field-" + field;
                return <div key={field} className={"block text-sm font-semibold text-slate-700 " + (long || imageField ? "sm:col-span-2" : "")}><label htmlFor={inputId} className="mb-1 block">{fieldNames[field] || field}</label>
                  {options ? <select id={inputId} value={values[field] ?? ""} onChange={(e) => setValues((v) => ({
                    ...v,
                    [field]: e.target.value,
                    ...(field === "track" && kind === "articles"
                      ? { field: e.target.value === "olympiad" ? "physics" : e.target.value === "konkur" ? "humanities" : "" }
                      : {}),
                    ...(field === "track" && ["questions", "question-sets", "resources"].includes(kind)
                      ? { field: e.target.value === "konkur" ? "humanities" : "physics" }
                      : {}),
                    ...(field === "track" && ["questions", "question-sets"].includes(kind)
                      ? { subject_id: "", topic_id: "", topic: "" }
                      : {}),
                    ...(field === "field" && ["questions", "question-sets"].includes(kind)
                      ? { subject_id: "", topic_id: "", topic: "" }
                      : {}),
                  }))} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5">{options.map((option) => <option key={option || "none"} value={option}>{choiceLabels[field]?.[option] || option}</option>)}</select> :
                  long ? <>{field === "body" && <div className="mb-2 flex flex-wrap gap-1"><button type="button" onClick={() => formatArticle("**")} className="rounded-md border px-2 py-1 text-xs">Bold</button><button type="button" onClick={() => formatArticle("*")} className="rounded-md border px-2 py-1 text-xs">Italic</button><button type="button" onClick={() => formatArticle("\n## ")} className="rounded-md border px-2 py-1 text-xs">H2</button><button type="button" onClick={() => formatArticle("\n### ")} className="rounded-md border px-2 py-1 text-xs">H3</button><button type="button" onClick={() => formatArticle("\n- ")} className="rounded-md border px-2 py-1 text-xs">فهرست</button><button type="button" onClick={() => formatArticle("\n1. ")} className="rounded-md border px-2 py-1 text-xs">مراحل</button><button type="button" onClick={insertArticleLink} className="rounded-md border px-2 py-1 text-xs">پیوند</button></div>}{field === "body" && <p className="mb-2 text-xs font-normal leading-6 text-slate-500">عنوان مقاله خودکار H1 صفحه است. برای بخش‌ها از ## (H2) و زیر‌بخش‌ها از ### (H3) استفاده کنید؛ پاسخ اصلی را در «پاسخ کوتاه» بنویسید، سپس مراحل و نکات را منظم بیاورید. لینک بیرونی باید به سند یا صفحه دقیق و مرتبط برود؛ جدول را فقط برای داده‌های واقعاً قابل‌مقایسه بسازید.</p>}{field === "key_takeaways" && <p className="mb-2 text-xs font-normal leading-6 text-slate-500">هر نکته یک گزاره مستقل و قابل فهم باشد؛ حداکثر ۸ مورد و ۲۴۰ نویسه برای هر مورد. این فیلد اختیاری است.</p>}{field === "answer_summary" && <p className="mb-2 text-xs font-normal leading-6 text-slate-500">در صورت تناسب، پاسخ اصلی مقاله را در ۱ تا ۳ جمله روشن بنویسید. این فیلد اختیاری است و جایگزین عنوان یا بدنه مقاله نیست.</p>}<textarea id={inputId} ref={field === "body" ? articleBodyRef : undefined} rows={field === "body" ? 12 : field === "sources" ? 7 : field === "key_takeaways" ? 5 : 4} value={values[field] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [field]: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2.5" /></> :
                  <input id={inputId} type={["duration_minutes", "capacity", "year", "publication_year", "image_width", "image_height"].includes(field) ? "number" : field === "starts_at" ? "datetime-local" : "text"} value={values[field] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [field]: e.target.value, ...(kind === "questions" && field === "image_url" && !e.target.value.trim() ? { image_width: "", image_height: "" } : {}) }))} className="w-full rounded-xl border border-slate-300 px-3 py-2.5" />}
                  {field === "slug" && kind === "pages" && <p className="mt-1 text-xs leading-6 text-blue-700">شناسه‌های ویژه برای ویرایش مسیرهای فعلی: home، about، contact، mentorship، tutoring، exams، blog، privacy، terms، olympiad-physics، olympiad-computer. سایر شناسه‌ها در مسیر /pages/ نمایش داده می‌شوند.</p>}
                  {field === "author_verified" && <span className="mt-1 block text-xs font-normal leading-6 text-slate-500">فقط پس از بررسی هویت و اجازه انتساب فعال شود؛ نام تأییدنشده عمومی نیست.</span>}
                  {field === "credentials_verified" && <span className="mt-1 block text-xs font-normal leading-6 text-slate-500">این گزینه فقط پس از تطبیق مستند تحصیلات، سابقه، مدال‌ها و افتخارات فعال شود. تا پیش از آن، این موارد در صفحه عمومی مخفی می‌مانند. تغییر هرکدام از این فیلدها تأیید قبلی را لغو می‌کند.</span>}
                  {field === "credentials_verification_note" && <span className="mt-1 block text-xs font-normal leading-6 text-slate-500">یادداشت داخلی برای ممیزی: نوع مدرک و نتیجه تطبیق را کوتاه ثبت کنید؛ اطلاعات هویتی یا داده حساس غیرضروری وارد نکنید. این یادداشت عمومی نیست.</span>}
                  {field === "reviewer_verified" && <span className="mt-1 block text-xs font-normal leading-6 text-slate-500">فقط پس از تأیید هویت و صلاحیت مرتبط بازبین فعال شود. تاریخ بازبینی فقط با این گزینه قابل ثبت است.</span>}
                  {field === "sources" && <span className="mt-1 block text-xs font-normal leading-6 text-slate-500">آرایه JSON؛ هر مورد: title، url (فقط HTTPS)، publisher و accessed_at. فقط منابع واقعی و دقیق را ثبت کنید.</span>}
                  {imageField && <><label htmlFor={inputId + "-upload"} className="mt-2 block text-xs font-semibold">بارگذاری تصویر</label><input id={inputId + "-upload"} type="file" accept="image/png,image/jpeg,image/webp" className="mt-2 block w-full text-xs" onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadImage(file, { alt_text: fieldAlt, caption: kind === "questions" ? values.image_caption : "", is_decorative: values[decorativeField] === "true" }, (asset) => setValues((v) => ({ ...v, [field]: asset.url, ...(kind === "questions" && field === "image_url" ? { image_width: String(asset.width), image_height: String(asset.height) } : {}) }))); }} /><MediaAssetPicker currentUrl={values[field]} onSelect={(asset: MediaPickerAsset) => {
                    setMediaPreviewUrls((current) => ({ ...current, [asset.url]: asset.preview_url }));
                    setValues((current) => ({ ...current, [field]: asset.url, [field === "cover_image_url" ? "cover_image_alt" : "image_alt"]: asset.alt_text || fieldAlt || "", [decorativeField]: String(asset.is_decorative), ...(kind === "questions" && field === "image_url" ? { image_width: String(asset.width), image_height: String(asset.height) } : {}) }));
                  }} /><p className="mt-1 text-xs text-slate-500">JPEG، PNG یا WebP؛ حداکثر ۵ مگابایت. ابعاد واقعی تصویر پس از بارگذاری ثبت می‌شود.</p></>}
                  {imageField && values[field] && <img src={mediaPreviewUrls[values[field]] || values[field]} alt={values[decorativeField] === "true" ? "" : fieldAlt || ""} className="mt-3 max-h-44 rounded-xl object-contain" />}
                  {imageField && <label className="mt-2 flex items-center gap-2 text-xs font-normal"><input type="checkbox" checked={values[decorativeField] === "true"} onChange={(event) => setValues((v) => ({ ...v, [decorativeField]: String(event.target.checked), ...(event.target.checked ? { [field === "cover_image_url" ? "cover_image_alt" : "image_alt"]: "" } : {}) }))} /> تصویر تزئینی است؛ نیازی به Alt ندارد.</label>}
                  {imageField && mediaProgress !== null && <span role="status" className="mt-2 block text-xs text-blue-700">بارگذاری تصویر: {mediaProgress.toLocaleString("fa-IR")}%</span>}
                </div>;
              })}
              {kind === "questions" && (
                <fieldset className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <legend className="px-2 text-sm font-bold text-slate-700">ضمیمه PDF سؤال</legend>
                  <p className="mb-3 text-xs leading-6 text-slate-600">
                    فایل PDF حداکثر ۲۵ مگابایت است. فایل تنها پس از انتشار سؤال و تأیید مجوز آن از مسیر دانلود محافظت‌شده در دسترس عموم قرار می‌گیرد.
                  </p>
                  {values.attachment_url ? (
                    <div className="mb-3 rounded-lg border border-slate-200 bg-white p-3 text-sm">
                      <p className="font-bold text-slate-800">{values.attachment_name || "فایل ضمیمه"}</p>
                      {values.attachment_size_bytes ? <p className="mt-1 text-xs text-slate-500">{Number(values.attachment_size_bytes).toLocaleString("fa-IR")} بایت</p> : null}
                      <a href={values.attachment_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex text-xs font-bold text-blue-700">دریافت فایل</a>
                    </div>
                  ) : <p className="mb-3 text-xs text-slate-500">برای این سؤال هنوز فایل PDF ثبت نشده است.</p>}
                  <label htmlFor="question-attachment-upload" className="mb-2 block text-sm font-semibold text-slate-700">انتخاب فایل PDF سؤال</label>
                  <input
                    id="question-attachment-upload"
                    type="file"
                    accept="application/pdf,.pdf"
                    disabled={!selected || busy}
                    onChange={(event) => setPdfFile(event.target.files?.[0] || null)}
                    className="block w-full text-sm disabled:opacity-50"
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!selected || busy || !pdfFile}
                      onClick={async () => {
                        if (!selected || !pdfFile) return;
                        setBusy(true); setError(""); setMessage("");
                        try {
                          const form = new FormData();
                          form.append("file", pdfFile);
                          const response = await fetch(endpoints.questions + "/" + selected + "/attachment", {
                            method: "PUT", credentials: "same-origin", body: form,
                          });
                          const result = await response.json().catch(() => ({})) as {
                            attachment_url?: string | null;
                            attachment_name?: string | null;
                            attachment_size_bytes?: number | null;
                            detail?: string;
                          };
                          if (!response.ok) throw new Error(result.detail || "بارگذاری فایل ضمیمه ناموفق بود.");
                          setValues((current) => ({
                            ...current,
                            attachment_url: result.attachment_url || "",
                            attachment_name: result.attachment_name || "",
                            attachment_size_bytes: result.attachment_size_bytes == null ? "" : String(result.attachment_size_bytes),
                          }));
                          setPdfFile(null);
                          setMessage("فایل PDF سؤال بارگذاری شد.");
                          await load("questions");
                        } catch (cause) {
                          setError(cause instanceof Error ? cause.message : "خطا در بارگذاری ضمیمه");
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      بارگذاری ضمیمه
                    </button>
                    {values.attachment_url ? (
                      <button
                        type="button"
                        disabled={busy || !selected}
                        onClick={async () => {
                          if (!selected || !window.confirm("فایل ضمیمه این سؤال حذف شود؟")) return;
                          setBusy(true); setError(""); setMessage("");
                          try {
                            const response = await fetch(endpoints.questions + "/" + selected + "/attachment", {
                              method: "DELETE", credentials: "same-origin",
                            });
                            const result = await response.json().catch(() => ({})) as { detail?: string };
                            if (!response.ok) throw new Error(result.detail || "حذف فایل ضمیمه ناموفق بود.");
                            setValues((current) => ({ ...current, attachment_url: "", attachment_name: "", attachment_size_bytes: "" }));
                            setMessage("فایل ضمیمه حذف شد.");
                            await load("questions");
                          } catch (cause) {
                            setError(cause instanceof Error ? cause.message : "خطا در حذف ضمیمه");
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded-lg border border-red-200 px-4 py-2 text-xs font-bold text-red-700 disabled:opacity-50"
                      >
                        حذف ضمیمه
                      </button>
                    ) : null}
                  </div>
                  {!selected ? <p className="mt-2 text-xs text-amber-700">ابتدا سؤال را ذخیره کنید تا امکان بارگذاری ضمیمه فعال شود.</p> : null}
                </fieldset>
              )}
              {kind === "resources" && values.resource_type === "pdf" && (
                <fieldset className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <legend className="px-2 text-sm font-bold text-slate-700">فایل PDF</legend>
                  <p className="mb-3 text-xs leading-6 text-slate-600">ابتدا منبع را ذخیره کنید. سپس فایل PDF را بارگذاری کنید. فایل فقط پس از تأیید مجوز و انتشار رکورد در دسترس عموم قرار می‌گیرد.</p>
                  <label htmlFor="resource-pdf-upload" className="mb-2 block text-sm font-semibold text-slate-700">انتخاب فایل PDF منبع</label>
                  <input
                    id="resource-pdf-upload"
                    type="file"
                    accept="application/pdf,.pdf"
                    disabled={!selected || busy}
                    onChange={(event) => setPdfFile(event.target.files?.[0] || null)}
                    className="block w-full text-sm disabled:opacity-50"
                  />
                  {pdfFile ? <p className="mt-2 text-xs text-slate-600">فایل انتخاب‌شده: {pdfFile.name}</p> : null}
                  {selected ? (
                    <button
                      type="button"
                      disabled={busy || !pdfFile}
                      onClick={async () => {
                        if (!selected || !pdfFile) return;
                        setBusy(true); setError(""); setMessage("");
                        try {
                          const form = new FormData();
                          form.append("file", pdfFile);
                          const response = await fetch(endpoints.resources + "/" + selected + "/pdf", {
                            method: "PUT", credentials: "same-origin", body: form,
                          });
                          const result = await response.json().catch(() => ({})) as { detail?: string };
                          if (!response.ok) throw new Error(result.detail || "بارگذاری PDF ناموفق بود.");
                          setPdfFile(null);
                          setMessage("فایل PDF بارگذاری شد. برای انتشار، وضعیت مجوز را تأیید و رکورد را ذخیره کنید.");
                          await load("resources");
                        } catch (cause) {
                          setError(cause instanceof Error ? cause.message : "خطا در بارگذاری PDF");
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="mt-3 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                    >
                      بارگذاری فایل برای این منبع
                    </button>
                  ) : <p className="mt-2 text-xs text-amber-700">برای فعال شدن بارگذاری، ابتدا رکورد منبع را ذخیره کنید.</p>}
                </fieldset>
              )}
              {kind === "articles" && <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="mb-2 text-sm font-bold text-slate-700">پیش‌نمایش نوشتار</p><div className="mb-2 text-lg font-extrabold text-slate-900">{values.title || "عنوان مقاله"}</div>{values.answer_summary.trim() && <section className="mb-3 rounded-lg border-r-4 border-blue-600 bg-white p-3"><h4 className="font-bold">پاسخ کوتاه</h4><p className="mt-1 text-sm leading-7">{values.answer_summary}</p></section>}{parseKeyTakeaways(values.key_takeaways || "").length > 0 && <section className="mb-3 rounded-lg bg-white p-3"><h4 className="font-bold">نکات کلیدی</h4><ul className="mt-2 list-disc space-y-1 pr-5 text-sm">{parseKeyTakeaways(values.key_takeaways).map((item, index) => <li key={index}>{item}</li>)}</ul></section>}{values.body ? <MarkdownContent source={values.body} /> : <p className="text-sm leading-8 text-slate-600">متن مقاله پس از نوشتن در این بخش پیش‌نمایش داده می‌شود.</p>}</div>}
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <button disabled={busy} className="rounded-xl bg-blue-700 px-5 py-3 font-bold text-white disabled:opacity-50">{busy ? "در حال انجام..." : selected ? "ذخیره تغییرات" : "ایجاد و ذخیره"}</button>
                {kind === "pages" && selected && savedPageSlug && <Link href={"/admin/content/preview/" + savedPageSlug} target="_blank" rel="noreferrer" title="نسخهٔ ذخیره‌شده را نمایش می‌دهد؛ برای دیدن آخرین تغییرات ابتدا ذخیره کنید." className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-3 font-bold text-amber-900">پیش‌نمایش نسخهٔ ذخیره‌شده</Link>}
                {(kind === "pages" && values.slug || (kind === "mentors" || kind === "tutors") && selected || kind === "questions" && values.slug || kind === "question-sets" && values.slug || kind === "resources" && selected) && <Link href={kind === "pages" ? pagePaths[values.slug] || "/pages/" + values.slug : kind === "mentors" ? "/mentorship/" + selected : kind === "tutors" ? "/tutoring/" + selected : kind === "questions" ? "/questions/" + values.slug : kind === "question-sets" ? "/question-sets/" + values.slug : "/resources/" + values.track + "/" + values.field + "/items/" + values.slug} target="_blank" rel="noreferrer" className="rounded-xl border border-slate-300 px-5 py-3 font-bold">مشاهده صفحه عمومی</Link>}
                {selected && <button type="button" disabled={busy} onClick={() => void removeSelected()} className="rounded-xl border border-red-200 px-5 py-3 font-bold text-red-700 disabled:opacity-50">حذف مورد</button>}
                <button type="button" onClick={() => { setPdfFile(null); setSelected(null); setSavedPageSlug(null); setValues(defaults[kind]); }} className="rounded-xl border border-slate-300 px-5 py-3 font-bold">پاک‌کردن فرم</button>
              </div>
            </form>
            {kind === "articles" && selected ? (
              <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4" aria-labelledby="article-revisions-heading">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 id="article-revisions-heading" className="font-extrabold text-slate-900">تاریخچه و مقایسه نسخه‌های مقاله</h3>
                    <p className="mt-1 text-xs leading-6 text-slate-600">نسخه‌های قبلی فقط برای مدیران احراز هویت‌شده قابل مشاهده‌اند. هر Snapshot محتوای پیش از یک ویرایش معنادار را نگه می‌دارد.</p>
                  </div>
                  <button type="button" disabled={revisionsLoading} onClick={() => setRevisionRefresh((current) => current + 1)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold disabled:opacity-50">بازخوانی تاریخچه</button>
                </div>
                {revisionsLoading ? <p role="status" className="mt-3 text-sm text-slate-600">در حال دریافت تاریخچه…</p> : null}
                {revisionsError ? <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{revisionsError}</p> : null}
                {!revisionsLoading && !revisionsError && articleRevisions.length === 0 ? (
                  <p className="mt-3 rounded-lg bg-white p-3 text-sm text-slate-600">برای این مقاله هنوز نسخه قبلی ثبت نشده است. تاریخچه از اولین ویرایش محتوایی پس از ایجاد رکورد ساخته می‌شود.</p>
                ) : null}
                <div className="mt-3 space-y-3">
                  {articleRevisions.map((revision) => {
                    const snapshot = revision.snapshot || {};
                    const comparedFields: Array<{ key: string; label: string; current: string }> = [
                      { key: "title", label: "عنوان", current: values.title || "" },
                      { key: "excerpt", label: "خلاصه", current: values.excerpt || "" },
                      { key: "answer_summary", label: "پاسخ کوتاه", current: values.answer_summary || "" },
                      { key: "body", label: "متن مقاله", current: values.body || "" },
                      { key: "category", label: "دسته‌بندی", current: values.category || "" },
                      { key: "author_name", label: "نویسنده", current: values.author_name || "" },
                      { key: "reviewer_name", label: "بازبین علمی", current: values.reviewer_name || "" },
                      { key: "sources", label: "منابع", current: values.sources || "[]" },
                    ];
                    const revisionDate = new Date(revision.created_at);
                    const revisionLabel = Number.isNaN(revisionDate.getTime())
                      ? revision.created_at
                      : new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Tehran" }).format(revisionDate);
                    return (
                      <details key={revision.id} className="rounded-xl border border-slate-200 bg-white p-3">
                        <summary className="cursor-pointer list-inside font-bold text-slate-800">
                          نسخه #{revision.id.toLocaleString("fa-IR")} · {revisionLabel} · مدیر با شناسه {revision.editor_id.toLocaleString("fa-IR")}
                        </summary>
                        <p className="mt-2 text-xs leading-6 text-slate-500">ستون «نسخه قبلی» از Snapshot تغییرناپذیر پایگاه داده خوانده می‌شود. ستون «مقدار فعلی فرم» ممکن است شامل ویرایش ذخیره‌نشده باشد.</p>
                        <div className="mt-3 space-y-3">
                          {comparedFields.map((field) => {
                            const previous = snapshot[field.key];
                            const previousText = previous == null ? "—" : typeof previous === "string" ? previous : JSON.stringify(previous, null, 2);
                            const currentText = field.current || "—";
                            return (
                              <div key={field.key} className="rounded-lg bg-slate-50 p-3">
                                <h4 className="mb-2 text-sm font-bold text-slate-800">{field.label}</h4>
                                <div className="grid gap-3 md:grid-cols-2">
                                  <div><span className="mb-1 block text-xs font-bold text-slate-500">نسخه قبلی</span><pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-white p-2 text-xs leading-6 text-slate-700">{previousText}</pre></div>
                                  <div><span className="mb-1 block text-xs font-bold text-slate-500">مقدار فعلی فرم</span><pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-white p-2 text-xs leading-6 text-slate-700">{currentText}</pre></div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    );
                  })}
                </div>
              </section>
            ) : null}
            <p className="mt-4 text-xs leading-6 text-slate-500">تصویرها در فضای ذخیره‌سازی ماندگار چکاد نگهداری می‌شوند. پیش از انتشار، محتوا و لینک‌ها را بازبینی کنید. فقط مدیر احراز هویت‌شده به عملیات ایجاد، ویرایش، حذف و بارگذاری دسترسی دارد.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
