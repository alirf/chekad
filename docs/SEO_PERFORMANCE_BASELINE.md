# گزارش مبنا و بودجه عملکرد — مرحله ۱۵

**تاریخ بررسی سورس:** ۲۰ دسامبر ۲۰۲۶
**وضعیت:** `IN_PROGRESS` — تغییرات فنی پیاده‌سازی شده‌اند، اما Build تولیدی و سنجش آزمایشگاهی مرورگر در محیط فعلی قابل اجرا نبود.

## اندازه‌گیری‌های قطعی از فایل‌های موجود

| مورد | مقدار پیش از تغییر | مقدار پس از تغییر | نتیجه |
|---|---:|---:|---:|
| تصویر Hero صفحه اصلی (`mountain-climber`) | JPEG: 179,412 بایت | WebP: 70,612 بایت | کاهش 60.6٪، با حفظ ابعاد 2000×1125 |
| بارگذاری Vazirmatn | دو مسیر بارگذاری (Fontsource و `next/font/google`) | فقط `next/font/google` با subsetهای `arabic` و `latin` | حذف بارگذاری تکراری؛ `preload` و `display: swap` فعال |
| CSS مربوط به KaTeX | واردشده در Root Layout | واردشده در `MarkdownContent` | محدود شدن CSS ریاضی به مسیرهایی که واقعاً محتوای Markdown دارند |

اندازه‌های فایل Hero از فایل‌های واقعی ZIP ورودی و خروجی تبدیل‌شده محاسبه شده‌اند. هیچ داده عملکردی یا محتوای Production ساخته نشده است.

## تغییرات عملکردی اعمال‌شده

- Hero صفحه اصلی با `next/image`، اولویت بالا، ابعاد/اندازه پاسخ‌گو و WebP بارگیری می‌شود.
- تصویر اولین کارت آزمون و تصویر شاخص آرشیو مقاله اولویت بارگیری بالاتری دارند؛ تصاویر دیگر Lazy باقی می‌مانند.
- تصاویر اصلی صفحات سؤال، مقاله، آزمون، منبع و پروفایل در مواردی که بالای صفحه هستند با اولویت مناسب بارگیری می‌شوند.
- درخواست‌های Server-side محتوای عمومی با Data Cache شصت‌ثانیه‌ای و Tagهای موضوعی Next.js استفاده می‌کنند. جست‌وجوهای آزاد، offset/pageهای بعدی و فیلترهای متنی با cardinality بالا `no-store` باقی می‌مانند.
- تغییرات موفق Admin در Content و People پس از ارسال پاسخ، Tagهای مرتبط را از طریق endpoint داخلی احراز‌شده منقضی می‌کنند. اگر Frontend در دسترس نباشد، TTL محدود Cache همچنان از ماندگاری نامحدود داده کهنه جلوگیری می‌کند.
- Draft، Preview، Admin، Student، Auth، داده‌های شخصی و Sitemapها از Cache عمومی مستثنا هستند.
- پاسخ‌های عمومی API دارای `s-maxage=60` و `stale-while-revalidate=30` هستند؛ پاسخ‌های غیرعمومی `private, no-store` هستند. رسانه به دلیل امکان لغو دسترسی مالک عمومی، عمداً immutable یک‌ساله Cache نمی‌شود.
- برای فهرست سؤال، مجموعه سؤال، منابع، مقاله، آزمون، Taxonomy سؤال و Metadata رسانه، Queryهای N+1 شناسایی‌شده با بارگذاری گروهی کاهش یافته‌اند.
- ساختار Media Asset/Variant/Reference موجود در ZIP فقط برای بهینه‌سازی Query و بارگذاری تصاویر مصرف شده است؛ هیچ Migration یا قابلیت جدیدی از محدوده مرحله ۱۰ اجرا نشده است.
- Migrationهای جدید فقط Indexهای مرکب خواندن عمومی را اضافه می‌کنند؛ داده یا جدول موجود حذف یا بازسازی نمی‌شود.
- Nginx در هر دو پیکربندی Development و Production دارای Gzip، محدودیت نرخ برای APIهای عمومی، Timeoutهای محدود و Cache یک‌ساله فقط برای فایل‌های Hash‌شده `/_next/static/` است.

## بودجه عملکرد تعریف‌شده برای Build تولیدی

اسکریپت `frontend/scripts/performance-budget.mjs` پس از `next build` این سقف‌ها را بررسی می‌کند:

| شاخص | سقف |
|---|---:|
| مجموع JavaScript فشرده‌شده با gzip | 4,000,000 بایت |
| بزرگ‌ترین Chunk جاوااسکریپت فشرده‌شده | 350,000 بایت |
| مجموع CSS فشرده‌شده با gzip | 500,000 بایت |
| مجموع فایل‌های Font تولیدشده | 250,000 بایت |
| تصویر Hero صفحه اصلی | 100,000 بایت |

`frontend/scripts/performance-contract.mjs` نیز قراردادهای منبع برای Subset/Preload فونت، CSS ریاضی، اولویت Hero و Cache Tag/Revalidation را بررسی می‌کند.

## تست‌های انجام‌شده

- Content Service: **68 passed**؛ شامل تست Cache Policy، no-store، Cache Invalidation، شمارش Queryهای آرشیو و تست Migration Indexها.
- People Service: **29 passed**؛ شامل Cache Policy و تست Migration Indexها.
- چرخه Downgrade/Upgrade دو Migration جدید روی SQLite آزمایشی موفق بود.
- تست‌های Node مربوط به Site Config، Route Registry، Public SEO، Public Cache، Taxonomy و Question Filters اجرا و موفق شدند.
- قراردادهای Internal Links، Responsive Media و Performance Source Contract موفق شدند.
- هر دو فایل Nginx با جایگزینی نام سرویس‌ها و مسیر گواهی آزمایشی برای بررسی Syntax با `nginx -t` تأیید شدند.
- فایل‌های Compose و Workflow با YAML parser معتبر شناخته شدند.

## سنجش‌هایی که هنوز انجام نشده‌اند

1. `npm ci` به علت نبود دسترسی موفق به Registry و خالی بودن npm cache کامل نشد. محیط اجرایی Node.js نسخه 22.16.0 دارد، درحالی‌که پروژه Node.js نسخه 26 یا بالاتر را الزام کرده است.
2. بنابراین `next build`، ESLint، TypeScript Check، HTTP smoke test و اجرای کامل `test:performance` روی خروجی Build انجام نشده‌اند.
3. Lighthouse آزمایشگاهی برای صفحات اصلی، مقاله، آزمون، پروفایل، سؤال و منبع PDF اجرا نشده است؛ در نتیجه LCP/INP/CLS آزمایشگاهی این صفحات در این گزارش عددگذاری نشده‌اند.
4. آزمون واقعی روی موبایل میان‌رده و Desktop با شبکه شبیه‌سازی‌شده در این محیط انجام نشده است.
5. داده میدانی CrUX یا داده کاربران واقعی Production در فایل ZIP موجود نبود؛ آستانه‌های Core Web Vitals در Production قابل تأیید نیستند.
6. در سورس فعلی مؤلفه PDF Viewer مستقلی پیدا نشد؛ مسیرهای PDF به‌صورت دانلود/ضمیمه بررسی شدند و Viewer جدیدی اضافه نشد.

برای تکمیل مرحله، CI با Node.js 26 باید Install، Lint، TypeScript، Build، Performance Budget و HTTP Smoke Test را اجرا کند؛ سپس Lighthouse موبایل/دسکتاپ و داده میدانی Production در صورت وجود ثبت شوند.
