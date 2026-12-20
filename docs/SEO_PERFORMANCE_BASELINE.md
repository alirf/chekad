# گزارش مبنا، بودجه و سنجش عملکرد — مرحله ۱۵

**تاریخ:** ۲۰ دسامبر ۲۰۲۶  
**وضعیت:** **DONE** — پیاده‌سازی فنی، بودجهٔ تولیدی، تست Cache و Baseline آزمایشگاهی تکمیل و در CI تأیید شده‌اند.  
**مرجع CI نهایی:** [CHEKAD quality checks — Run 50557080890](https://github.com/alirf/chekad/actions/runs/50557080890)

> این گزارش، تکمیل فنی مرحله و سنجش آزمایشگاهی را ثبت می‌کند؛ به معنی تأیید Core Web Vitals میدانی یا تحقق LCP موبایل در تمام مسیرها نیست. در CI به دادهٔ CrUX/RUM سایت Production و دستگاه فیزیکی دسترسی وجود نداشت.

## ۱. اندازه‌گیری‌های قطعی Build تولیدی

مقادیر از خروجی واقعی next build در اجرای CI نهایی اندازه‌گیری شده‌اند. تمام بودجه‌ها پاس شده‌اند.

| شاخص | اندازه‌گیری | بودجه | نتیجه |
|---|---:|---:|---|
| مجموع JavaScript فشرده‌شده با gzip | 438,739 B | 4,000,000 B | PASS |
| بزرگ‌ترین Chunk جاوااسکریپت gzip | 97,842 B | 350,000 B | PASS |
| مجموع CSS فشرده‌شده با gzip | 80,442 B | 500,000 B | PASS |
| فونت رابط WOFF2 (Vazirmatn) | 102,512 B | 125,000 B | PASS |
| فونت ریاضی WOFF2 (KaTeX) | 259,792 B | 275,000 B | PASS |
| کل فونت‌های WOFF2 | 362,304 B | 400,000 B | PASS |
| تصویر Hero صفحهٔ خانه | 70,612 B | 100,000 B | PASS |

فایل‌های جایگزین WOFF/TTF در Build مجموعاً 816,780 بایت‌اند؛ این مقدار به‌عنوان دانلود هم‌زمان به بودجه افزوده نشده، زیرا مرورگرهای پشتیبان WOFF2 از فرمت WOFF2 انتخاب‌شده استفاده می‌کنند. اسکریپت بودجه این اندازه را جداگانه گزارش می‌دهد.

تصویر Hero از JPEG به WebP تبدیل شده است: **179,412 B به 70,612 B**؛ کاهش 60.6٪ با حفظ ابعاد تصویر 2000×1125.

## ۲. Baseline آزمایشگاهی Lighthouse

تست‌ها در CI با Production Build، سرور محلی Next.js و Mockهای کنترل‌شدهٔ Content/People اجرا شده‌اند. حالت موبایل Lighthouse و حالت Desktop برای صفحهٔ خانه سنجیده شده‌اند؛ این نتایج، آزمون فیزیکی روی موبایل میان‌رده یا دادهٔ کاربران Production نیستند.

| صفحه | حالت | امتیاز Performance | LCP | CLS | TBT | عنصر LCP |
|---|---|---:|---:|---:|---:|---|
| خانه | Mobile | 74 | 3.599 s | 0.000 | 645 ms | تصویر Hero |
| مقاله | Mobile | 96 | 2.735 s | 0.000 | 22 ms | تصویر شاخص مقاله |
| آزمون | Mobile | 97 | 2.668 s | 0.000 | 49 ms | تصویر کاور آزمون |
| پروفایل مشاور | Mobile | 96 | 2.723 s | 0.000 | 42 ms | تصویر پروفایل |
| سؤال | Mobile | 94 | 2.978 s | 0.000 | 31 ms | تصویر سؤال |
| منبع PDF | Mobile | 97 | 2.674 s | 0.000 | 28 ms | توضیح SSR منبع |
| خانه | Desktop | 98 | 1.058 s | 0.000 | 0 ms | تصویر Hero |

**تفسیر نتایج:**

- CLS در تمام هفت سنجش برابر صفر بوده و داخل آستانهٔ ≤ 0.1 است.
- LCP صفحهٔ خانه در Desktop زیر 2.5s است؛ تمام مسیرهای موبایل در این نمونه بین 2.668s تا 3.599s بوده‌اند و هنوز از هدف ≤ 2.5s عبور می‌کنند.
- TBT صفحات غیر از خانه در اجرای نهایی بین 22 تا 49ms بوده است. TBT معیار آزمایشگاهی است و **معادل INP نیست**.
- صفحهٔ خانه در یک اجرای آزمایشگاهی قبلی با همان کد تحویل مستقیم تصویر، LCP برابر 3.206s و TBT برابر 65ms ثبت کرده بود؛ بنابراین سنجش خانه در CI نوسان دارد. مقدار 3.599s اجرای مرجع نهایی است و نباید از یک اجرای بهتر به‌عنوان تضمین عملکرد استفاده شود.
- در آزمایش نهایی، عنصر LCP صفحهٔ خانه صریحاً .home-hero-image شناسایی شد. تحویل مستقیم فایل WebP به‌جای عبور از Image Optimizer در اولین درخواست، در اجرای قبلی LCP موبایل را از حدود 5.3s به حدود 3.2s کاهش داده بود؛ تغییر priority منسوخ در Next.js 16 به preload و fetchPriority="high" نیز در نسخهٔ نهایی اعمال شده است.

گزارش JSON تمام صفحات به‌عنوان Artifact با نام phase-15-lighthouse-reports در Run نهایی CI نگهداری شده است.

## ۳. تغییرات عملکردی و زیرساختی

### تصاویر، فونت و Frontend

- تصویر Hero خانه WebP شده، با منبع مستقیم و unoptimized عرضه می‌شود تا در اولین درخواست دوباره resize/encode نشود؛ برای LCP با preload و fetchPriority="high" علامت‌گذاری شده است.
- سه تصویر تزئینی پایین صفحه از CSS background فوری به Imageهای lazy تبدیل شده‌اند؛ URL، crop و ظاهر بصری حفظ شده است.
- درخواست فهرست عمومی منتورها تا نزدیک‌شدن کاربر به بخش مربوطه (۴۰۰ پیکسل مانده به viewport) به تعویق می‌افتد.
- Vazirmatn از مسیر واحد next/font با subsetهای Arabic/Latin، preload و display: swap بارگیری می‌شود؛ بارگیری تکراری Fontsource حذف شده است.
- CSS مربوط به KaTeX از Root Layout به MarkdownContent منتقل شده تا در صفحات فاقد ریاضی بارگیری نشود.
- صفحات محتوایی تا حد امکان Server-rendered باقی مانده‌اند و تعاملات به Client Componentهای لازم محدود شده‌اند.

### Cache، امنیت و Revalidation

- درخواست‌های Server-side محتوای عمومی از Data Cache شصت‌ثانیه‌ای همراه Tagهای موضوعی استفاده می‌کنند.
- پاسخ‌های عمومی API از s-maxage=60 و stale-while-revalidate=30 استفاده می‌کنند.
- جست‌وجوهای آزاد، پارامترهای با cardinality بالا و صفحه‌های بعدی Cache عمومی نمی‌شوند.
- Draft، Preview، Admin، Student، Auth، Session و داده‌های شخصی با private, no-store مستثنا هستند.
- Endpoint داخلی Revalidation با Secret حداقل ۳۲ کاراکتری، مقایسهٔ constant-time، سقف اندازهٔ درخواست و Allowlist Tag محافظت شده است.
- تغییر موفق داده در Content و People، پس از پاسخ نوشتن Admin، Tagهای مرتبط را فوراً منقضی می‌کند؛ TTL محدود ۶۰ ثانیه fallback زمان ازکارافتادن Frontend است.
- Timeout درخواست‌های عمومی Server-side پنج ثانیه و Timeout درخواست Revalidation دو ثانیه است.

### Database، API و Gateway

- Indexهای مرکب خواندن عمومی برای Sample Questions، Question Sets، Learning Resources، Mentors و Tutors اضافه شده‌اند؛ Migrationها داده‌ای حذف یا بازسازی نمی‌کنند.
- Queryهای N+1 شناسایی‌شده در آرشیو سؤال، مجموعه سؤال، منابع، مقاله، آزمون، Taxonomy و Metadata رسانه با بارگذاری گروهی کاهش یافته‌اند.
- Nginx در Development و Production دارای Gzip، Rate Limit برای APIهای عمومی و Timeout محدود است؛ Cache یک‌ساله فقط برای فایل‌های Hash‌شدهٔ /_next/static/ اعمال می‌شود.
- رسانه به علت امکان لغو دسترسی مالک عمومی، عمداً immutable یک‌ساله Cache نمی‌شود.

## ۴. تست و شواهد

- آخرین اجرای CHEKAD quality checks با Run ID **50557080890** و نتیجهٔ **Success**:
  - Frontend: Site Config، Route Registry، Taxonomy، Internal Links، Canonical/SEO، Public Cache، Question Filters، Media contract، ESLint، TypeScript، Production Build، Performance Budget، SEO HTTP smoke و Lighthouse.
  - Authentication API tests and migrations: موفق.
  - Application API tests and migrations: موفق.
  - PostgreSQL concurrency و Mentorship end-to-end: موفق.
  - Production TLS Gateway configuration و nginx -t: موفق.
- SEO HTTP smoke و Internal Discovery Crawl موفق شدند؛ ۲۹ URL ایندکس‌پذیر Sitemap از ۳۰ صفحهٔ مرتبط بررسی شدند.
- تست‌های مستقل Content و People در Run **50551262723** موفق بودند: Content با 68 تست و People با 29 تست؛ شامل Cache Policy، no-store، invalidation، شمارش Query و Migration.
- چرخهٔ Downgrade/Upgrade دو Migration جدید روی SQLite آزمایشی موفق بوده است.

## ۵. محدودیت‌های باقی‌مانده و اقدام پس از انتشار

1. **LCP موبایل هنوز به هدف 2.5s نرسیده است.** در سنجش فعلی 2.668s تا 3.599s بوده؛ به‌ویژه صفحهٔ خانه نوسان دارد و باید روی داده و ترافیک واقعی دوباره بررسی شود.
2. **INP میدانی اندازه‌گیری نشده است.** TBT گزارش‌شده جایگزین INP نیست. برای تأیید CWV میدانی باید دادهٔ CrUX یا Real User Monitoring پس از انتشار جمع‌آوری شود.
3. سنجش Lighthouse با Mobile emulation و Desktop emulation انجام شده؛ آزمایش روی دستگاه فیزیکی میان‌رده و Desktop واقعی در این محیط انجام نشده است.
4. زمان‌های صدک API و تأخیر Queryهای Production در این محیط اندازه‌گیری نشده‌اند؛ تست‌ها سیاست Cache، Timeout و تعداد Query را بررسی می‌کنند.
5. Viewer مستقلی برای PDF در سورس فعلی یافت نشد؛ مسیرهای PDF به‌صورت دانلود/ضمیمه‌اند و Viewer جدیدی خارج از محدوده اضافه نشده است.
6. Bundle Analyzer اضافه نشده، چون بودجهٔ عددی و اندازه‌گیری Build برای شناسایی اندازهٔ Bundle در این مرحله کافی بوده است.

**جمع‌بندی:** پیاده‌سازی عملکردی و زیرساخت Cache، Baseline آزمایشگاهی، بودجهٔ Build و CI کامل شده‌اند؛ وضعیت مهندسی مرحله DONE است. این وضعیت به معنی سبزشدن همهٔ LCPهای موبایل یا تأیید CWV میدانی نیست. بررسی LCP/INP واقعی پس از انتشار و با دادهٔ کاربران، اقدام پیگیری‌شدهٔ بعد از این مرحله است.
