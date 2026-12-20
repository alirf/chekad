# پیاده‌سازی سیاست دسترسی خزنده‌ها و Robots چکاد

- تاریخ: 2026-12-21
- مرحله: GEO 02 — Robots، دسترسی خزنده‌ها، CDN و WAF
- مخزن: `alirf/chekad`
- دامنه Canonical: `https://chekadschool.ir`
- وضعیت: **پیاده‌سازی مخزن انجام شده؛ تأیید زنده Production/CDN/WAF مسدودکننده باقی است**

## 1. تغییر پیاده‌سازی robots.txt

فایل‌های مرجع:
- `frontend/app/robots.ts`
- `frontend/lib/public-seo.ts`

اکنون `robots.ts` از `createRobotsRules()` استفاده می‌کند و چهار گروه کامل تولید می‌کند:

1. `User-agent: *`
2. `User-agent: GPTBot`
3. `User-agent: ClaudeBot`
4. `User-agent: Google-Extended`

سه گروه اختصاصی فقط سیاست مصوب مرحله 01 را منعکس می‌کنند: Crawl محتوای عمومی برای استفاده آموزشی/محصولات AI غیر Search مجاز است. برای جلوگیری از نشت مسیرهای خصوصی، هر گروه اختصاصی تمام قواعد محدودکننده گروه wildcard را تکرار می‌کند. گروه‌های specific از گروه `*` قواعد را به ارث نمی‌برند؛ به همین دلیل تکرار Disallowها الزامی و در تست‌ها بررسی می‌شود.

### مسیرهای مجاز

- ریشه و صفحات عمومی: `Allow: /`
- صفحه‌های ورود مدیر، منتور و مدرس برای خواندن Metadata و noindex: `/admin/login`، `/mentor/login` و `/teacher/login`
- صفحات ورود عمومی `/login`، `/register` و `/verify` تحت Allow عمومی باقی می‌مانند؛ Metadata فعلی آن‌ها noindex است.

### مسیرهای محدودشده در تمام گروه‌ها

- مسیرهای دقیق، query و زیرمسیرهای Portal: `/dashboard`، `/admin`، `/mentor`، `/teacher`
- API احراز هویت: `/api/auth/`
- API درخواست‌ها/پرونده‌ها: `/api/application/`
- API مدیریتی افراد: `/api/people/admin/`
- API مدیریتی محتوا: `/api/content/admin/`
- API خصوصی دانش‌آموزان محتوا: `/api/content/student/`

برای هر خانواده Portal الگوهای دقیق، Query و زیرمسیر حفظ شده‌اند. مسیرهای ورود استثنای Allow مشخص دارند تا خزنده بتواند صفحه noindex را بخواند؛ `/dashboard/login` عمداً استثنا نیست.

### عامل‌های Search و واکشی کاربرمحور

- `OAI-SearchBot`، `PerplexityBot` و `Claude-SearchBot` گروه اختصاصی جدید نگرفته‌اند؛ رفتار فعلی عمومی `User-agent: *` آن‌ها را برای محتوای عمومی مجاز می‌کند. این تصمیم را به‌عنوان تغییر جدید یا سیاست آموزشی تعبیر نکنید.
- `ChatGPT-User`، `Perplexity-User` و `Claude-User` عامل‌های واکشی کاربرمحورند؛ رفتارشان در ارائه‌دهنده‌ها متفاوت است و نباید robots.txt را کنترل دسترسی یا تضمین عدم واکشی فرض کرد.
- `Google-Extended` یک Product Token در robots.txt است و User-Agent مستقل HTTP ندارد. این گروه صرفاً وضعیت استفاده downstream را کنترل می‌کند؛ درخواست Crawl با User-Agentهای واقعی گوگل انجام می‌شود.

اگر `PUBLIC_SITE_ORIGIN` نامعتبر/لوکال باشد، رفتار Fail-Closed فعلی حفظ شده و robots به‌جای انتشار Sitemap محلی، کل Crawl را با `Disallow: /` می‌بندد.

## 2. Nginx، Rate Limit، CDN و WAF

- در مخزن فقط Gateway مبتنی بر Nginx دیده می‌شود: `gateway/nginx.conf` و `gateway/nginx.production.conf`.
- هر دو پیکربندی مسیرهای ناشناخته را طبق الگوی موجود مدیریت می‌کنند و `/robots.txt` و Sitemap از Proxy عمومی Frontend عبور می‌کنند؛ Rule یا Rewrite متعارضی برای robots وجود ندارد.
- Rate Limit فعلی APIهای عمومی حفظ شده است: Content حدود `20r/s` با `burst=60` و People حدود `10r/s` با `burst=30`. APIهای مدیریتی و Application محدودیت‌های مجزای سخت‌گیرانه‌تر دارند.
- برای صفحات HTML عمومی، Rate Limit اختصاصی User-Agent تعریف نشده است. هیچ bypass مبتنی بر User-Agent خام اضافه نشده؛ User-Agent قابل جعل است و نباید مرز امنیتی باشد.
- در مخزن پیکربندی Cloudflare، CloudFront، Fastly، سایر CDNها یا WAF ثالث وجود ندارد؛ در نتیجه هیچ قانون vendor-specific، IP allowlist یا Skip/Challenge Rule قابل اعمال و آزمون از روی مخزن نیست.
- IPهای خزنده‌ها hardcode نشده‌اند. فعلاً محدودسازی IP ویژه لازم تشخیص داده نشد، چون WAF یا CDN ثبت‌شده‌ای برای پیکربندی وجود ندارد و Nginx باید قواعد Rate Limit عمومی خود را حفظ کند. اگر WAF/CDN در Production اضافه شود، فقط Endpoint رسمی جاری ارائه‌دهنده باید منبع IP باشد و Rule باید User-Agent و IP منتشرشده همان عامل را با هم تطبیق دهد؛ فهرست IP ثابت در کد یا Rule صرفاً مبتنی بر User-Agent ایجاد نشود.
- اگر Gateway در آینده پشت Proxy/CDN قرار گرفت، آدرس Client فقط از Proxyهای مورداعتماد و با Real-IP configuration محدودشده استخراج شود؛ هدرهای Forwarded دلخواه Client نباید برای دورزدن Rate Limit پذیرفته شوند.

## 3. حفاظت از محتوای خصوصی، Draft و PDF

Robots صرفاً درخواست Crawl را راهنمایی می‌کند و ابزار Authentication/Authorization نیست.

- دسترسی داده‌های Portal و API همچنان به نشست و مجوز سمت سرور وابسته است؛ ممنوعیت robots هیچ مسیر خصوصی را عمومی یا مجاز نمی‌کند.
- صفحات خصوصی و هویت noindex می‌مانند؛ Preview مدیریتی هدر `X-Robots-Tag: noindex, nofollow, noarchive`، Cache خصوصی و احراز هویت دارد.
- Draftها از Route عمومی پاسخ 404 می‌گیرند و نباید وارد Sitemap شوند.
- PDFهای دارای مجوز انتشار فقط از مسیر مجاز ارائه می‌شوند و به‌صورت attachment با `X-Robots-Tag: noindex, nofollow` باقی می‌مانند؛ فایل خصوصی یا فاقد مجوز صرفاً با Disallow محافظت نمی‌شود و کنترل آن در Content Service/Storage است.
- رسانه تصویری عمومی Crawlable باقی می‌ماند؛ `/api/content/media` به‌صورت کورکورانه Disallow نشده است.

## 4. آزمون‌های اضافه/توسعه‌یافته

- Unit test در `frontend/lib/public-seo.test.ts`: وجود چهار گروه، یکسان بودن allow/disallow در wildcard و سه گروه اختصاصی، تمام Portal/API disallowها، استثناهای Login و عدم ساخت گروه مستقل برای Search bots.
- HTTP smoke test در `frontend/scripts/seo-http-smoke.mjs`: `GET /robots.txt` با `redirect: manual` باید مستقیماً `200`، با `text/plain` برگردد؛ Sitemap canonical یگانه و تمام Ruleهای هر چهار گروه را بررسی می‌کند؛ هدر Host جعلی نباید Origin را عوض کند.
- تست‌های موجود Content و Frontend برای Draft، Preview، عدم افشای داده خصوصی، PDF attachment/permission و noindex حفظ شده‌اند.
- Workflow کیفیت شامل lint، TypeScript، build، تست‌های HTTP/SEO و اعتبارسنجی پیکربندی TLS/Nginx است.

## 5. وابستگی‌های باقیمانده / محدودیت شواهد

- دامنه `https://chekadschool.ir/robots.txt` و `/sitemap.xml` در زمان این اجرا از محیط بیرونی قابل دریافت نبودند؛ پاسخ زنده 200، Content-Type، Redirect و TLS ادعا نمی‌شود.
- هیچ دسترسی به DNS/سرور، حساب CDN/WAF یا پنل ارائه‌دهنده در این اجرا وجود نداشت. نبود پیکربندی این سرویس‌ها در GitHub به‌تنهایی اثبات نمی‌کند که لایه خارجی Production وجود ندارد.
- بنابراین پیاده‌سازی و آزمون کد تا سطح CI انجام شده، اما تأیید بدون Challenge از لایه WAF/CDN و پاسخ زنده Production هنوز باید در همان محیط انجام شود. این وابستگی مانع اعلام DONE نهایی مرحله 02 است.

---

**نتیجه:** کد robots و تست‌های مخزن آماده‌اند؛ وضعیت کلی مرحله 02 تا زمان آزمون زنده دامنه و تأیید لایه WAF/CDN **BLOCKED** ثبت می‌شود. مرحله 03 آغاز نشده است.
