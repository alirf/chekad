import type { MediaAssetMetadataMap } from "./media";
import { STUDENT_SESSION_INVALID_EVENT } from "./student-auth";

export type OlympiadField = "physics" | "computer";
export type MentorTrack = "entrance_exam" | "physics_olympiad" | "computer_olympiad";
export type PeopleKind = "mentors" | "tutors";
export interface PublicPerson {
  id: number;
  first_name: string;
  last_name: string;
  field: OlympiadField | null;
  mentor_track?: MentorTrack | null;
  mentor_tracks?: MentorTrack[];
  bio?: string | null;
  achievements?: string | null;
  specialties?: string | null;
  experience?: string | null;
  image_url?: string | null;
  image_alt?: string | null;
  media_assets?: MediaAssetMetadataMap;
  medals?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  canonical_path?: string | null;
  robots_index?: boolean;
  robots_follow?: boolean;
  og_title?: string | null;
  og_description?: string | null;
  og_image_url?: string | null;
  og_image_alt?: string | null;
  seo_updated_at?: string | null;
  education?: string | null;
  credentials_verified?: boolean;
  credentials_verified_at?: string | null;
  teaching_topics?: string | null;
  teaching_method?: string | null;
  sample_lesson_title?: string | null;
  sample_lesson_url?: string | null;
}
export interface MentorSearchResult {
  items: PublicPerson[];
  total: number;
  facets: Record<"all" | MentorTrack, number>;
  offset: number;
  limit: number;
  page?: number;
  page_size?: number;
  pages?: number;
}
export interface PublicApplicationPayload {
  first_name: string;
  last_name: string;
  grade: string;
  field: OlympiadField;
  guardian_phone: string;
  guardian_consent: true;
  privacy_accepted: true;
  goal?: string;
  notes?: string;
  level?: string;
  topic?: string;
}

export interface PublicApplicationResult {
  request_id: number;
  status: "received";
  message: string;
}

export type ApiFailureKind = "http" | "network" | "invalid-response";
export class ApiError extends Error {
  readonly kind: ApiFailureKind;
  readonly status?: number;

  constructor(message: string, kind: ApiFailureKind, status?: number) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE || "/api").replace(/\/$/, "");

const pendingApplicationKeys = new Map<string, string>();

async function attachPeopleMediaAssets(items: PublicPerson[], kind: PeopleKind): Promise<PublicPerson[]> {
  const ownerType = kind === "mentors" ? "mentor" : "tutor";
  const metadataByOwner = new Map<number, MediaAssetMetadataMap>();
  const batches: PublicPerson[][] = [];
  for (let offset = 0; offset < items.length; offset += 20) batches.push(items.slice(offset, offset + 20));

  await Promise.all(batches.map(async (batch) => {
    const urls = [...new Set(batch.flatMap((person) => [person.image_url, person.og_image_url]).filter((url): url is string => Boolean(url)))];
    if (!urls.length) {
      for (const person of batch) metadataByOwner.set(person.id, {});
      return;
    }
    try {
      const params = new URLSearchParams({ owner_type: ownerType });
      for (const person of batch) params.append("owner_id", String(person.id));
      for (const url of urls) params.append("url", url);
      const response = await fetch(API_BASE + "/content/media/metadata/owners?" + params.toString(), {
        headers: { Accept: "application/json" }, credentials: "same-origin", cache: "no-store",
      });
      if (!response.ok) return;
      const metadata = await response.json() as Record<string, MediaAssetMetadataMap>;
      for (const person of batch) metadataByOwner.set(person.id, metadata[String(person.id)] || {});
    } catch {
      // Keep profile rendering available without optional responsive metadata.
    }
  }));

  return items.map((person) => ({ ...person, media_assets: metadataByOwner.get(person.id) || {} }));
}
async function applicationIdempotencyKey(kind: "mentorship" | "tutoring", payload: PublicApplicationPayload) {
  const canonical = JSON.stringify({ kind, payload });
  let fingerprint: string;
  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
    fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  } catch {
    let hash = 2166136261;
    for (let index = 0; index < canonical.length; index += 1) {
      hash = Math.imul(hash ^ canonical.charCodeAt(index), 16777619);
    }
    fingerprint = "fallback-" + (hash >>> 0).toString(16);
  }
  const storageKey = "chekad:application-idempotency:" + fingerprint;
  let key = pendingApplicationKeys.get(storageKey);
  try { key = key || window.sessionStorage.getItem(storageKey) || undefined; } catch { /* storage disabled */ }
  if (!key) {
    key = typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : "idem-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 16);
    pendingApplicationKeys.set(storageKey, key);
    try { window.sessionStorage.setItem(storageKey, key); } catch { /* in-memory fallback */ }
  }
  return { key, storageKey };
}

function isPublicPerson(item: unknown, kind: PeopleKind): item is PublicPerson {
  if (typeof item !== "object" || item === null) return false;
  const person = item as Partial<PublicPerson>;
  const validField = person.field === "physics" || person.field === "computer";
  const validMentorField = kind === "mentors" && (person.field === null || person.field === undefined);
  return typeof person.id === "number"
    && typeof person.first_name === "string"
    && typeof person.last_name === "string"
    && (validField || validMentorField);
}

export async function fetchPublicPeople(
  kind: PeopleKind,
  field?: OlympiadField,
): Promise<PublicPerson[]> {
  const params = new URLSearchParams();
  if (field) params.set("field", field);
  const query = params.toString();
  const url = API_BASE + "/people/" + kind + (query ? "?" + query : "");
  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError("ارتباط شبکه‌ای با درگاه اطلاعات افراد برقرار نشد یا درخواست بیش از حد طول کشید.", "network");
  }
  if (!response.ok) {
    if (response.status === 404) {
      throw new ApiError("مسیر فهرست مشاوران در درگاه پیدا نشد؛ پیکربندی Gateway را بررسی کنید.", "http", 404);
    }
    if ([502, 503, 504].includes(response.status)) {
      throw new ApiError("درگاه سایت به سرویس اطلاعات مشاوران دسترسی ندارد. وضعیت people-service و اجرای Migration آن باید بررسی شود.", "http", response.status);
    }
    if (response.status >= 500) {
      throw new ApiError("سرویس اطلاعات مشاوران هنگام خواندن اطلاعات خطای داخلی داد. احتمالاً ساختار پایگاه داده با نسخه سرویس هماهنگ نیست.", "http", response.status);
    }
    throw new ApiError("درخواست فهرست مشاوران با کد HTTP " + response.status + " رد شد.", "http", response.status);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError("پاسخ سرویس قابل خواندن نیست.", "invalid-response", response.status);
  }
  if (!Array.isArray(payload)) {
    throw new ApiError("ساختار پاسخ سرویس با قرارداد مورد انتظار سازگار نیست.", "invalid-response");
  }
  const people = payload.filter((item): item is PublicPerson => isPublicPerson(item, kind));
  return attachPeopleMediaAssets(people, kind);
}


export async function fetchPublicTutor(id: number): Promise<PublicPerson> {
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new ApiError("شناسه مدرس معتبر نیست.", "invalid-response");
  }
  let response: Response;
  try {
    response = await fetch(API_BASE + "/people/tutors/" + id, {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError("ارتباط با سرویس اطلاعات مدرس برقرار نشد.", "network");
  }
  if (response.status === 404) {
    throw new ApiError("این پروفایل مدرس منتشر نشده یا در دسترس نیست.", "http", 404);
  }
  if (!response.ok) {
    throw new ApiError("دریافت پروفایل مدرس با کد HTTP " + response.status + " ناموفق بود.", "http", response.status);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError("پاسخ پروفایل مدرس قابل خواندن نیست.", "invalid-response", response.status);
  }
  if (!isPublicPerson(payload, "tutors")) {
    throw new ApiError("ساختار پروفایل مدرس معتبر نیست.", "invalid-response");
  }
  return (await attachPeopleMediaAssets([payload], "tutors"))[0];
}

export async function searchPublicMentors(input: {
  track?: MentorTrack;
  query?: string;
  offset?: number;
  limit?: number;
} = {}): Promise<MentorSearchResult> {
  const params = new URLSearchParams();
  if (input.track) params.append("mentor_tracks", input.track);
  if (input.query?.trim()) params.set("q", input.query.trim());
  params.set("offset", String(input.offset ?? 0));
  params.set("limit", String(input.limit ?? 12));

  let response: Response;
  try {
    response = await fetch(API_BASE + "/people/mentors/search?" + params.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError("ارتباط شبکه‌ای با سرویس مشاوران برقرار نشد.", "network");
  }
  if (!response.ok) {
    if ([502, 503, 504].includes(response.status)) {
      throw new ApiError("سرویس مشاوران موقتاً در دسترس نیست؛ وضعیت people-service و Migrationها را بررسی کنید.", "http", response.status);
    }
    throw new ApiError("جست‌وجوی مشاوران با کد HTTP " + response.status + " ناموفق بود.", "http", response.status);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError("پاسخ جست‌وجوی مشاوران قابل خواندن نیست.", "invalid-response", response.status);
  }
  if (typeof payload !== "object" || payload === null || !Array.isArray((payload as MentorSearchResult).items)) {
    throw new ApiError("ساختار پاسخ جست‌وجوی مشاوران معتبر نیست.", "invalid-response");
  }
  const result = payload as MentorSearchResult;
  if (typeof result.total !== "number" || typeof result.facets !== "object" || result.facets === null) {
    throw new ApiError("اطلاعات صفحه‌بندی و شمارنده‌های مشاوران معتبر نیست.", "invalid-response");
  }
  return {
    ...result,
    items: await attachPeopleMediaAssets(result.items.filter((item) => isPublicPerson(item, "mentors")), "mentors"),
  };
}

export async function submitPublicApplication(
  kind: "mentorship" | "tutoring",
  payload: PublicApplicationPayload,
): Promise<PublicApplicationResult> {
  const endpoint =
    kind === "mentorship"
      ? "/application/mentorship-applications"
      : "/application/tutoring-applications";
  const idempotency = await applicationIdempotencyKey(kind, payload);
  let response: Response;
  try {
    response = await fetch(API_BASE + endpoint, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "Idempotency-Key": idempotency.key,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiError("پاسخ سرور دریافت نشد و وضعیت ثبت درخواست نامشخص است. پیش از ارسال دوباره، با چکاد پیگیری کنید.", "network");
  }
  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") {
      window.dispatchEvent(new Event(STUDENT_SESSION_INVALID_EVENT));
    }
    if (response.status === 422) {
      throw new ApiError("برخی اطلاعات واردشده معتبر نیستند. فرم را بررسی کنید.", "http", 422);
    }
    if (response.status === 403) {
      throw new ApiError("درخواست از مبدأ معتبر ارسال نشده است. صفحه را تازه‌سازی کنید.", "http", 403);
    }
    if (response.status === 429) {
      throw new ApiError("تعداد درخواست‌ها بیش از حد مجاز است. چند دقیقه دیگر دوباره تلاش کنید.", "http", 429);
    }
    if (response.status === 503) {
      throw new ApiError(
        "ثبت درخواست موقتاً غیرفعال است. لطفاً از طریق راه ارتباطی رسمی چکاد پیگیری کنید.",
        "http",
        503,
      );
    }
    throw new ApiError("ثبت درخواست انجام نشد. اطلاعات شما ثبت‌شده تلقی نمی‌شود.", "http", response.status);
  }
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new ApiError("پاسخ سرور قابل خواندن نیست؛ وضعیت ثبت درخواست را از چکاد پیگیری کنید.", "invalid-response");
  }
  if (
    typeof result !== "object" ||
    result === null ||
    typeof (result as PublicApplicationResult).request_id !== "number" ||
    (result as PublicApplicationResult).status !== "received" ||
    typeof (result as PublicApplicationResult).message !== "string"
  ) {
    throw new ApiError("ساختار پاسخ سرور معتبر نیست؛ وضعیت ثبت درخواست را پیگیری کنید.", "invalid-response");
  }
  pendingApplicationKeys.delete(idempotency.storageKey);
  try { window.sessionStorage.removeItem(idempotency.storageKey); } catch { /* storage disabled */ }
  return result as PublicApplicationResult;
}

export async function fetchPublicSiteContent(): Promise<Record<string, string>> {
  let response: Response;
  try {
    response = await fetch(API_BASE + "/content/", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    throw new ApiError("ارتباط با سرویس محتوا برقرار نشد.", "network");
  }
  if (!response.ok) {
    throw new ApiError("دریافت محتوای سایت با خطا روبه‌رو شد.", "http", response.status);
  }
  const payload: unknown = await response.json();
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw new ApiError("ساختار محتوای دریافتی معتبر نیست.", "invalid-response");
  }
  return Object.fromEntries(
    Object.entries(payload).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
}
