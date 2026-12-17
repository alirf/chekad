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
  { path: "/admin/exams", access: "admin", description: "مدیریت آزمون" },
  { path: "/admin/exam-registrations", access: "admin", description: "ثبت‌نام آزمون" },
  { path: "/admin/invoices", access: "admin", description: "فاکتورها" },
  { path: "/admin/content", access: "admin", description: "مدیریت محتوا" },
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
} as const;
