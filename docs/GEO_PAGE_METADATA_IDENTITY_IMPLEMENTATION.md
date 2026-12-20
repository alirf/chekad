# گزارش مرحله 04 — قرارداد هویت، Metadata و اطلاعات صفحه

- تاریخ اجرا: 2026-12-21
- مخزن: `alirf/chekad`
- دامنه رسمی قراردادی: `https://chekadschool.ir`
- وضعیت: **DONE — پیاده‌سازی، تست‌ها و تمام Jobهای CI موفق شدند**
- Commit نهایی کد مرحله: `0c35d0235fed5993d732ba0b6e1b83bd2ba8660d`
- CI جامع: [Workflow #738 — success](https://github.com/alirf/chekad/actions/runs/50689416346)
- فایل قرارداد اصلی: `frontend/lib/content-seo.ts`
- منبع هویت و تماس: `frontend/lib/site-config.ts`
- داده ساختاریافته: `frontend/lib/structured-data.ts`

## 1. قرارداد Metadata یکپارچه

تابع‌های `buildPageMetadata` و `buildContentMetadata` منبع مشترک Title، Description، Canonical، Open Graph و Twitter هستند. صفحات آرشیو مقاله و آزمون، بانک سؤال، مجموعه سؤال، صفحات منتورینگ و تدریس خصوصی، صفحات CMS و جزئیات محتوایی از همین قرارداد استفاده می‌کنند.

- Title قبل از افزودن پسوند برند نرمال می‌شود؛ عبارت «چکاد» در ابتدا/انتهای بخش‌های عنوان تکرار نمی‌شود.
- Meta Description و Open Graph Description هرکدام از متن معتبر و حداکثر 320 نویسه ساخته می‌شوند. در صورت ثبت OG اختصاصی توسط سردبیر، همان مقدار مستقل حفظ می‌شود؛ در غیر این صورت به توضیح اصلی برمی‌گردد.
- Open Graph Title از عنوان اختصاصی OG در صورت وجود و در غیر این صورت از عنوان اصلی ساخته می‌شود؛ بخش برند نرمال و فقط یک بار درج می‌شود. Title صفحه نیز پسوند واحد قالب ریشه را می‌گیرد.
- Canonical و `og:url` از Origin تنظیم‌شده سایت و مسیر Canonical امن تولید می‌شوند.
- تصویر OG به URL مطلق با HTTPS در Production یا URL هم‌Origin در محیط محلی تبدیل می‌شود؛ ورودی نامعتبر به لوگوی رسمی برمی‌گردد.
- زبان Open Graph به‌صورت `fa_IR` حفظ می‌شود. `lang="fa"` و `dir="rtl"` سند از Root Layout فعلی حفظ شده‌اند.
- تاریخ `modifiedTime` فقط وقتی خروجی می‌شود که از تاریخ انتشار متأخر باشد.

## 2. تاریخ معتبر محتوایی

فیلد مستقل `content_updated_at` برای Article و Exam اضافه و با Migration `content_0019_public_dates` ایجاد شد.

- برای رکوردهای قدیمی، تنها `published_at` موجود به‌عنوان خط مبنای قابل‌اثبات استفاده می‌شود.
- رکورد قدیمی فاقد `published_at` با تاریخ حدسی پر نمی‌شود؛ مقدار آن NULL می‌ماند تا اولین ویرایش محتوایی معنادار.
- ایجاد محتوای Published/Upcoming تاریخ انتشار و زمان محتوایی یکسان ثبت می‌کند؛ در نتیجه به‌روزرسانی کاذب در لحظه انتشار تولید نمی‌شود.
- در PUT مقاله و آزمون، فیلدهای محتوایی مشخص‌شده مقایسه می‌شوند. تغییر فقط SEO، Canonical، Robots یا Open Graph به‌روزرسانی محتوایی محسوب نمی‌شود.
- فیلد قدیمی `updated_at` و `seo_updated_at` برای سازگاری API حفظ شده‌اند؛ فراداده و JSON-LD برای `dateModified` از `content_updated_at` استفاده می‌کنند.
- صفحه مقاله/آزمون نیز تاریخ «آخرین به‌روزرسانی محتوا» را فقط در صورت وجود داده معتبر و تفاوت با تاریخ انتشار نشان می‌دهد.

## 3. هویت سازمان و نوع صفحه

- گره Organization شامل نام فارسی برند، URL رسمی، مسیر لوگو، ارجاع به ContactPoint و حساب Telegram است. ContactPoint فقط URL صفحه تماس و زبان پشتیبانی را منتشر می‌کند؛ تلفن و ایمیل خصوصی در JSON-LD تکرار نمی‌شوند.
- تماس صفحه Contact و صفحه Privacy و نیز حساب Telegram در Organization از تابع واحد `getSiteContactDetails` تأمین می‌شوند؛ مقادیر fallback همان اطلاعات موجود پیشین در صفحه Contact هستند.
- مقاله با `BlogPosting`، آزمون با `Event`، صفحات منتورینگ و تدریس با `Service` و پروفایل‌های تأییدشده با `Person` نمایش داده می‌شوند. انواع Question، QuestionSet و LearningResource/Book موجود حفظ شده‌اند.
- نویسنده مقاله فقط وقتی نمایش داده می‌شود که سرویس محتوا `author_verified` را تأیید کرده باشد. داده تأییدشده‌ای برای بازبین علمی در مدل فعلی وجود ندارد و `reviewedBy` ساخته نشده است.
- نشانی پستی معتبر در داده فعلی یافت نشد؛ بنابراین `PostalAddress` حدسی تولید نشده است. حساب اجتماعی قابل‌تأیید در صفحه تماس موجود Telegram است؛ حساب دیگری فرض نشده است.

## 4. تست‌ها و پذیرش

تغییرات تستی افزوده‌شده:
- `frontend/lib/content-seo.test.ts`: نرمال‌سازی عنوان، عدم تکرار برند، Canonical امن، حفظ OG اختصاصی، سقف طول عنوان/توضیح و حذف تاریخ ویرایش نامعتبر.
- `frontend/lib/site-config.test.ts`: یکپارچگی و اعتبارسنجی تلفن، Telegram و Email.
- `frontend/scripts/seo-html-contract.mjs`: وجود و سقف طول Title/Description و OG Title/Description، وجود یک Canonical و برابری دقیق `og:url` با Canonical در HTML خام.
- `services/content/tests/test_editorial_api.py`: عدم تغییر `content_updated_at` در ویرایش صرفاً SEO و تغییر آن پس از تغییر واقعی مقاله/آزمون.
- `services/content/tests/test_seo_migrations.py`: مهاجرت و مقداردهی محافظه‌کارانه زمان محتوایی.

**نتیجه پذیرش: DONE.** Workflow شماره 738 برای Commit نهایی این مرحله با نتیجه `success` پایان یافت. ESLint، TypeScript، Build تولیدی Next.js، Performance Budget، SSR SEO/Sitemap Crawl/Visual Regression، آزمون‌های Metadata و Contact، APIهای محتوا و آزمون، Migration دیتابیس، Authentication، PostgreSQL concurrency/mentorship و TLS همگی موفق شدند.

## 5. محدودیت‌ها

- تست‌های مخزن روی Fixture و محیط CI هستند؛ واکشی زنده صفحات Production، CDN/WAF و اطلاعات نهایی حساب‌های رسمی/آدرس در دسترس نبود.
- فیلد تأیید بازبین علمی و آدرس رسمی سازمان در مدل داده موجود نیست؛ این دو ویژگی عمداً حدس زده نشده‌اند.
- تاریخچه ویرایش‌های قدیمی‌تر از Migration قابل بازسازی دقیق نیست؛ برای جلوگیری از جعل تاریخ، Migration فقط تاریخ انتشار ثبت‌شده را خط مبنا می‌کند و بقیه را NULL نگه می‌دارد.
