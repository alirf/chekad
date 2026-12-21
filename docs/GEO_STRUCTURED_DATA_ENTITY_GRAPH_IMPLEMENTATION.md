# گزارش مرحله 05 — داده‌های ساختاریافته و Entity Graph

- تاریخ اجرا: 2026-12-21
- مخزن: alirf/chekad
- وضعیت: **DONE — پیاده‌سازی، تست‌ها و تمام Jobهای CI موفق شدند**
- Commit نهایی کد: `1549872f08e5c982c00f4efa8d1b14d826c7a606`
- CI جامع: [Workflow #743 — success](https://github.com/alirf/chekad/actions/runs/50756048762)
- فایل گراف: frontend/lib/structured-data.ts
- مولد JSON-LD: frontend/components/structured-data.tsx
- قرارداد اعتبارسنجی: frontend/scripts/structured-data-contract.mjs
- تست مستقل: frontend/scripts/structured-data-contract.test.mjs
- آزمون SSR/Crawl: frontend/scripts/seo-http-smoke.mjs

## 1. ممیزی گراف فعلی و هویت مشترک

گراف موجود بازاستفاده شده است؛ یک JSON-LD graph برای هر صفحه عمومی تولید می‌شود و Schema موازی یا script تکراری اضافه نشده است.

- Organization: شناسه ثابت {origin}#organization، نام «چکاد»، لوگوی رسمی و مرجع ContactPoint.
- WebSite: شناسه ثابت {origin}#website و publisher متصل به Organization.
- ContactPoint: شناسه ثابت {origin}#contact-point و URL صفحه تماس.
- sameAs فقط از متغیر صریح `VERIFIED_BRAND_PROFILE_URLS` و پس از تأیید مالک وارد گراف می‌شود؛ شناسه تماس/پشتیبانی Telegram به‌تنهایی هویت رسمی سازمان نیست. با خالی بودن متغیر، ویژگی sameAs حذف می‌شود.
- صفحه، Breadcrumb و Entity اصلی از طریق @id به هم وصل می‌شوند؛ ارجاع شکسته یا ID تکراری در تست رد می‌شود.

## 2. Schemaهای متناسب با داده واقعی

- مقاله: BlogPosting با headline، publisher، mainEntityOfPage و تاریخ‌های واقعی.
- آزمون: Event با organizer و startDate فقط در صورت وجود تاریخ معتبر؛ تاریخ محتوایی صفحه نیز از content_updated_at می‌آید.
- صفحه خدمات مشاوره و تدریس خصوصی: Service با provider مشترک چکاد و serviceType منطبق با متن قابل مشاهده.
- پروفایل عمومی مدرس/مشاور: Person با jobTitle، knowsAbout، نام و تصویر عمومی منتشرشده.
- سؤال: Question فقط با prompt عمومی؛ پاسخ، گزینه‌ها و راه‌حل وارد Schema نمی‌شوند.
- مجموعه سؤال: ItemList با ترتیب و URL آیتم‌های واقعی و قابل‌مشاهده.
- منبع آموزشی: Book فقط با شواهد کتاب‌شناختی معتبر؛ در غیر این صورت نوع عمومی‌تر LearningResource یا عدم تولید Entity.
- BreadcrumbList با همان ترتیب و مقصد لینک‌های Breadcrumb قابل مشاهده ساخته می‌شود.

## 3. کنترل هویت نویسنده و شناسه‌ها

- سرویس محتوا author_name را فقط وقتی به پاسخ عمومی می‌دهد که author_verified درست باشد؛ آزمون API موجود این مرز را بررسی می‌کند.
- برای نویسندهٔ تأییدشده، Schema از Person استفاده می‌کند.
- چون سرویس محتوا برای این credit متنی شناسه پروفایل یا URL عمومی مجزا ارائه نمی‌کند، شناسهٔ آن به همان مقاله محدود می‌شود و URL صفحه پروفایل ساختگی درج نمی‌شود. به همین دلیل، دو فرد هم‌نام نیز بدون شناسه معتبر به یک Person مشترک ادغام نمی‌شوند.
- پروفایل‌های واقعی مدرس و مشاور شناسه‌ای مبتنی بر مسیر پایدار پروفایل خود دارند.
- اعتباردهی نویسنده/ناشر منابع کتاب نیز به همان صفحه محدود است؛ وجود نام متنی به معنی ادعای URL یا حساب رسمی ناشر نیست.

## 4. Schemaهای عمداً حذف‌شده

- Course: در مدل فعلی مخزن، سامانه دوره‌ای با اطلاعات لازم و قابل‌نمایش (نام دوره، ارائه‌دهنده، مدرس، شرح، زمان یا وضعیت ثبت‌نام) وجود ندارد.
- FAQPage: سؤال و جواب‌های نمایشی وجود دارند، اما FAQ Schema/Rich Result به‌عنوان راهکار رشد اضافه نشده است.
- Review، AggregateRating، Offer، قیمت، جایزه و مدرک: داده معتبر و ساختار‌یافته برای این ادعاها وجود ندارد؛ تولید آن‌ها ممنوع باقی می‌ماند.
- شماره تماس و ایمیل خصوصی در JSON-LD قرار نمی‌گیرند؛ راه تماس از URL عمومی ContactPoint ارائه می‌شود.
- ظرفیت، میزان بار فعلی مدرس/مشاور، پاسخ‌های آزمون، گزینه‌ها، کلید پاسخ، یادداشت مجوز و لینک دانلود خصوصی از Schema خارج می‌مانند.

## 5. تست‌های اضافه‌شده

- تست مستقل test:structured-data برای یکپارچگی graph، IDهای پایدار، author، sameAs اختیاری و امن، Breadcrumb و رد Schemaهای نامعتبر.
- فهرست مجاز @typeها در قرارداد اجرا می‌شود؛ نوع‌های تأییدنشده مانند Course، FAQPage، Review، AggregateRating و Offer رد می‌شوند.
- شناسه‌های شکسته، duplicate ID، JSON-LD تکراری، داده‌های حساس، URLهای ناامن و تاریخ‌های ناسازگار رد می‌شوند.
- آزمون SSR، نوع صفحات سرویس/پروفایل/آزمون/سؤال/مجموعه سؤال/کتاب/منبع را با داده Fixture کنترل می‌کند.

**نتیجه پذیرش: DONE.** Workflow شماره 743 برای Commit نهایی این مرحله با نتیجه `success` پایان یافت. ESLint، TypeScript، تست مستقل JSON-LD، Build تولیدی Next.js، Performance Budget، SSR SEO/Sitemap Crawl/Visual Regression و تمام Jobهای Backend، Migration، PostgreSQL و TLS موفق شدند.

## 6. محدودیت‌ها

- آزمون‌ها روی Fixtureهای CI و داده‌های فعلی سرویس‌ها انجام می‌شوند؛ نتیجه به معنی تأیید Rich Result یا تضمین Citation در موتورهای جست‌وجو نیست.
- اجرای آنلاین ابزار Rich Results/Test از Production و مشاهده Graph زنده به دامنه و سرور منتشرشده وابسته است.
- برای ادغام یک نویسندهٔ مقاله با پروفایل مدرس/مشاور، در آینده به شناسه رابطه‌ای معتبر بین Article و People Service نیاز است؛ تطبیق صرفاً بر اساس نام انجام نمی‌شود.
