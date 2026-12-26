export type RouteAccess = "public" | "student" | "mentor" | "teacher" | "admin";
export type RouteDefinition = { path: string; access: RouteAccess; description: string };

export const ROUTE_REGISTRY = [
  { path: "/", access: "public", description: "صفحه اصلی" },
  { path: "/about", access: "public", description: "درباره چکاد" },
  { path: "/contact", access: "public", description: "ارتباط با ما" },
  { path: "/privacy", access: "public", description: "حریم خصوصی" },
  { path: "/terms", access: "public", description: "شرایط استفاده" },
  { path: "/olympiads/physics", access: "public", description: "المپیاد فیزیک" },
  { path: "/olympiads/computer", access: "public", description: "المپیاد کامپیوتر" },
  { path: "/mentorship", access: "public", description: "منتورینگ" },
  { path: "/mentorship/apply", access: "public", description: "درخواست منتورینگ" },
  { path: "/mentorship/[id]", access: "public", description: "پروفایل مشاور" },
  { path: "/questions", access: "public", description: "تغییرمسیر قدیمی بانک سؤال به منابع آموزشی" },
  { path: "/question-sets", access: "public", description: "فهرست مجموعه سؤال‌ها" },
  { path: "/questions/[slug]", access: "public", description: "سؤال" },
  { path: "/question-sets/[slug]", access: "public", description: "مجموعه سؤال" },
  { path: "/resources", access: "public", description: "منابع آموزشی یکپارچه" },
  { path: "/resources/[track]", access: "public", description: "مسیر آموزشی منابع" },
  { path: "/resources/[track]/[field]", access: "public", description: "گروه یا رشته منابع" },
  { path: "/resources/[track]/[field]/past-exams", access: "public", description: "آرشیو آزمون‌های سال‌های قبل" },
  { path: "/resources/[track]/[field]/categories/[...categoryPath]", access: "public", description: "دسته و زیردسته منابع" },
  { path: "/resources/[track]/[field]/items/[slug]", access: "public", description: "جزئیات منبع" },
  { path: "/tutoring", access: "public", description: "کلاس خصوصی" },
  { path: "/tutoring/[id]", access: "public", description: "پروفایل مدرس" },
  { path: "/exams", access: "public", description: "فهرست آزمون‌ها" },
  { path: "/exams/[slug]", access: "public", description: "جزئیات آزمون عمومی" },
  { path: "/blog", access: "public", description: "مجله" },
  { path: "/blog/[slug]", access: "public", description: "مقاله" },
  { path: "/pages/[slug]", access: "public", description: "صفحه CMS" },
  { path: "/register", access: "public", description: "ثبت‌نام دانش‌آموز" },
  { path: "/login", access: "public", description: "ورود دانش‌آموز" },
  { path: "/verify", access: "public", description: "تأیید حساب" },
  { path: "/dashboard", access: "student", description: "پنل دانش‌آموز" },
  { path: "/dashboard/weekly-plan", access: "student", description: "برنامه هفتگی" },
  { path: "/dashboard/calendar", access: "student", description: "تقویم" },
  { path: "/dashboard/classes", access: "student", description: "کلاس‌ها" },
  { path: "/dashboard/exams", access: "student", description: "آزمون‌های دانش‌آموز" },
  { path: "/dashboard/exams/[examId]", access: "student", description: "شرکت در آزمون" },
  { path: "/dashboard/messages", access: "student", description: "پیام‌ها" },
  { path: "/dashboard/notifications", access: "student", description: "اعلان‌ها" },
  { path: "/dashboard/reports", access: "student", description: "گزارش مطالعه" },
  { path: "/dashboard/requests", access: "student", description: "درخواست‌ها" },
  { path: "/dashboard/invoices", access: "student", description: "فاکتورها" },
  { path: "/mentor/login", access: "public", description: "ورود منتور" },
  { path: "/mentor", access: "mentor", description: "پنل منتور" },
  { path: "/mentor/weekly-plan", access: "mentor", description: "برنامه شاگردان" },
  { path: "/mentor/messages", access: "mentor", description: "پیام‌های منتور" },
  { path: "/mentor/reports", access: "mentor", description: "گزارش‌های منتور" },
  { path: "/teacher/login", access: "public", description: "ورود مدرس" },
  { path: "/teacher", access: "teacher", description: "پنل مدرس" },
  { path: "/teacher/weekly-plan", access: "teacher", description: "برنامه شاگردان" },
  { path: "/teacher/messages", access: "teacher", description: "پیام‌های مدرس" },
  { path: "/admin/login", access: "public", description: "ورود مدیریت" },
  { path: "/admin", access: "admin", description: "پنل مدیریت" },
  { path: "/admin/assignments", access: "admin", description: "تخصیص‌ها" },
  { path: "/admin/messages", access: "admin", description: "پیام‌های مدیریت" },
  { path: "/admin/reports", access: "admin", description: "گزارش‌های مدیریت" },
  { path: "/admin/retention", access: "admin", description: "نگهداشت داده" },
  { path: "/admin/mentor-accounts", access: "admin", description: "حساب منتورها" },
  { path: "/admin/teacher-accounts", access: "admin", description: "حساب مدرسان" },
  { path: "/admin/profiles", access: "admin", description: "مدیریت پروفایل مشاوران و مدرسان" },
  { path: "/admin/exams", access: "admin", description: "مدیریت آزمون" },
  { path: "/admin/exam-registrations", access: "admin", description: "ثبت‌نام آزمون" },
  { path: "/admin/invoices", access: "admin", description: "فاکتورها" },
  { path: "/admin/content", access: "admin", description: "مدیریت محتوا" },
  { path: "/admin/media", access: "admin", description: "کتابخانه رسانه" },
  { path: "/admin/redirects", access: "admin", description: "مدیریت تغییرمسیرهای دائمی" },
  { path: "/admin/content/resources/[resourceId]/preview", access: "admin", description: "پیش‌نمایش خصوصی منبع" },
  { path: "/admin/content/preview/[slug]", access: "admin", description: "پیش‌نمایش امن صفحه CMS" },
] as const satisfies readonly RouteDefinition[];

const CONTENT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidContentSlug(value: string, maxLength = 160): boolean {
  return value.length > 0 && value.length <= maxLength && CONTENT_SLUG_PATTERN.test(value);
}

export const sitePaths = {
  article: (slug: string) => `/blog/${slug}`,
  exam: (slug: string) => `/exams/${slug}`,
  page: (slug: string) => `/pages/${slug}`,
  tutor: (id: number) => `/tutoring/${id}`,
  mentor: (id: number) => `/mentorship/${id}`,
} as const;


// Planned public URL families for the Resource Center (pages are implemented in Stage 09).
export type ResourceTrack = "olympiad" | "konkur";
export type ResourceField =
  | "physics"
  | "computer"
  | "humanities"
  | "mathematics"
  | "experimental_sciences";

export const RESOURCE_ROUTE_PATTERNS = [
  { path: "/resources", access: "public", description: "منابع آموزشی یکپارچه" },
  { path: "/resources/[track]", access: "public", description: "مسیر آموزشی منابع" },
  { path: "/resources/[track]/[field]", access: "public", description: "گروه یا رشته منابع" },
  { path: "/resources/[track]/[field]/past-exams", access: "public", description: "آرشیو آزمون‌های سال‌های قبل" },
  { path: "/resources/[track]/[field]/categories/[...categoryPath]", access: "public", description: "دسته و زیردسته منابع" },
  { path: "/resources/[track]/[field]/items/[slug]", access: "public", description: "جزئیات منبع آموزشی" },
] as const satisfies readonly RouteDefinition[];

const RESOURCE_FIELDS_BY_TRACK: Record<ResourceTrack, readonly ResourceField[]> = {
  olympiad: ["physics", "computer"],
  konkur: ["humanities", "mathematics", "experimental_sciences"],
};

export function isValidResourceTrack(value: string): value is ResourceTrack {
  return value === "olympiad" || value === "konkur";
}

export function isValidResourceTrackField(track: string, field: string): boolean {
  return isValidResourceTrack(track) &&
    RESOURCE_FIELDS_BY_TRACK[track].includes(field as ResourceField);
}

function assertResourceTrackField(track: ResourceTrack, field: ResourceField): void {
  if (!isValidResourceTrackField(track, field)) {
    throw new RangeError(`Invalid Resource Center track/field combination: ${track}/${field}`);
  }
}

export const resourcePaths = {
  center: () => "/resources",
  track: (track: ResourceTrack) => `/resources/${track}`,
  field: (track: ResourceTrack, field: ResourceField) => {
    assertResourceTrackField(track, field);
    return `/resources/${track}/${field}`;
  },
  category: (track: ResourceTrack, field: ResourceField, categoryPath: string[]) => {
    assertResourceTrackField(track, field);
    if (!categoryPath.length || categoryPath.some((slug) => !isValidContentSlug(slug, 120))) {
      throw new RangeError("Resource category path must contain valid non-empty slugs");
    }
    return `/resources/${track}/${field}/categories/${categoryPath.join("/")}`;
  },
  item: (track: ResourceTrack, field: ResourceField, slug: string) => {
    assertResourceTrackField(track, field);
    if (!isValidContentSlug(slug, 160)) {
      throw new RangeError("Resource item slug is invalid");
    }
    return `/resources/${track}/${field}/items/${slug}`;
  },
} as const;
