# گزارش مرحله 03 — قابلیت کشف، رندر HTML و واکشی صفحات عمومی

- تاریخ: 2026-12-21
- مخزن: `alirf/chekad`
- دامنه Canonical قراردادی: `https://chekadschool.ir`
- وضعیت: **DONE — همه Jobهای CI موفق شدند**
- Commit: `c9dbecc52ca0d96694939b1835ed11e5618d1a0c`
- CI: [Workflow #731](https://github.com/alirf/chekad/actions/runs/50684772650) — `success`
- آزمون اصلی: `frontend/scripts/seo-http-smoke.mjs`
- قرارداد HTML: `frontend/scripts/seo-html-contract.mjs`

## 1. روش

از آنجا که مخزن یک HTTP smoke test و Crawl گراف لینک دارد، ابزار موازی ساخته نشد. آزمون موجود پس از اجرای Next.js Production Build به HTML خام از طریق Node `fetch` درخواست می‌زند. این درخواست‌ها مرورگر نیستند و JavaScript صفحه اجرا نمی‌شود؛ بنابراین محتوا و لینک‌هایی که فقط پس از Hydration ظاهر شوند در آزمون پذیرفته نخواهند شد.

## 2. قرارداد HTML اولیه

برای هر URL قابل ایندکس که از Sitemap بازیابی می‌شود، قرارداد مشترک موارد زیر را کنترل می‌کند:

- دقیقاً یک عنصر `html` با `lang="fa"` و `dir="rtl"`.
- دقیقاً یک Title غیرخالی و یکتا در محدوده Crawl.
- دقیقاً یک H1 غیرخالی و دقیقاً یک عنصر `main`.
- متن قابل مشاهده و Server-rendered داخل `main` با حداقل 40 نویسه؛ محتویات Script، Style، SVG، Template، Noscript و Comment برای این سنجش شمرده نمی‌شوند.
- H1 داخل محتوای اصلی قابل مشاهده باشد.
- حداقل یک Anchor واقعی در HTML و وجود `href` غیرخالی برای تمام عناصر `a`؛ URL جاوااسکریپتی مانند `javascript:` ممنوع است.
- Meta Description، Open Graph Title/Description/Image معتبر و HTTPS بودن تصویر OG.
- تمام تصاویر دارای Alt باشند.

## 3. پوشش مسیرها و انواع محتوا

آزمون HTTP و Fixtureهای مرتبط پوشش می‌دهند:

| نوع | نمونه Route / Assertion |
|---|---|
| صفحه اصلی و صفحات ثابت | `/`، `/about`، `/contact`، `/privacy`، `/terms`؛ محتوای SSR، عنوان، H1، زبان و مسیرهای داخلی |
| مقاله و آرشیو | `/blog` و `/blog/[slug]`؛ متن مقاله، نویسنده، تاریخ، تصویر، مطالب مرتبط، Pagination و Canonical |
| صفحات CMS | `/pages/[slug]`؛ محتوای Published، چرخه انتشار/لغو انتشار، 404 برای Draft و Preview فقط با نشست مدیر |
| آزمون | `/exams` و `/exams/[slug]`؛ محتوای آزمون، اطلاعات زمان/نوع، لینک‌های مسیر و مقاله‌های مرتبط |
| منتور/مدرس | `/mentorship`، `/tutoring` و صفحات جزئیات؛ اطلاعات قابل نمایش، لینک تخصص و عدم انتشار فیلدهای داخلی |
| بانک سؤال | `/questions` و `/questions/[slug]`؛ متن صورت سؤال، KaTeX/MathML، رسانه، فایل ضمیمه و سؤال مرتبط |
| مجموعه سؤال | `/question-sets` و `/question-sets/[slug]`؛ محتوای مجموعه، سؤال‌ها، لینک جزئیات و Pagination |
| مرکز منابع | مسیرهای Track/Field، دسته‌بندی و `/items/[slug]`؛ توضیح منبع، دسته‌ها، نویسنده/ناشر و لینک دریافت فایل |
| صفحات خصوصی و خطا | Portal noindex، Draft/Preview غیرعمومی، Slug ناموجود 404 و خطای سرویس با Status خطای واقعی |

وجود Route در مخزن به معنی وجود رکورد واقعی و Published در Production نیست. تست‌ها از Fixtureهای کنترل‌شده استفاده می‌کنند و محتوای آزمایشی را داده واقعی چکاد معرفی نمی‌کنند.

## 4. گراف لینک و قابلیت کشف

Crawl از HTML صفحه اصلی آغاز می‌شود و عناصر `<a href>` را دنبال می‌کند. سپس:

1. لینک‌های داخلی هم‌Origin را استخراج می‌کند.
2. URLهای لازم برای رسیدن به صفحات indexable را دنبال می‌کند.
3. پاسخ مقصدهای داخلی را از نظر Status و Redirect بررسی می‌کند.
4. تأیید می‌کند هر URL ایندکس‌پذیر Sitemap از لینک‌های واقعی HTML قابل کشف باشد؛ هیچ URL indexable orphan باقی نماند.
5. مقصد API و Query/Fragment را به‌عنوان صفحه مستقل Crawl نمی‌کند.

این تست جایگزین Crawl زنده موتور جست‌وجو نیست؛ یک Regression Crawl روی HTML تولیدی و Fixtureهاست.

## 5. Status و امنیت محتوا

- Slug ناموجود و Draft CMS، مقاله، آزمون، سؤال و منبع باید 404 واقعی داشته باشند و noindex باشند.
- خطای وابستگی سرویس به 404 جعلی تبدیل نمی‌شود؛ برای نمونه خطای Content Service در مسیر مقاله 500 آزمون می‌شود.
- Preview مدیریتی بدون نشست معتبر به Login هدایت می‌شود؛ Preview پاسخ private/no-store و noindex دارد و Schema عمومی ندارد.
- مسیرهای Portal/API خصوصی و داده‌های دانش‌آموزان در Crawl و Sitemap عمومی قرار نمی‌گیرند.
- Canonical، Redirectهای دائمی، noindex فیلترها و Sitemap در آزمون‌های موجود حفظ شده‌اند.

---

**نتیجه مرحله 03: DONE.** Workflow شماره 731 برای Commit بالا با نتیجه `success` پایان یافت؛ تمام Jobها، از جمله Frontend SSR SEO/Crawl، موفق شدند. اجرای زنده روی Production و CDN/WAF در این تأیید انجام نشده است و وابستگی آن در مرحله 02 باقی می‌ماند.
