# گزارش ممیزی پایه GEO چکاد

- تاریخ ممیزی: 2026-12-21
- مخزن: https://github.com/alirf/chekad
- شاخه بررسی‌شده: main
- Commit مبنا: 1fbd7c4a76f93832521f336fb705627e27997182
- نقشه‌راه: GEO_IMPLEMENTATION_ROADMAP.md
- نقشه‌راه SEO مرجع: SEO_IMPLEMENTATION_ROADMAP.md
- نتیجه: ممیزی کد، معماری، مسیرها، خروجی‌های SEO موجود، تست‌ها و وابستگی‌ها انجام شد. هیچ تنظیم خزنده، تنظیم Production، داده، Migration یا Volume تغییر داده نشد.

> این گزارش ممیزی مخزن و شواهد قابل مشاهده در GitHub است؛ گواهی استقرار یا Crawl زنده Production نیست. سه سطح «تأییدشده در کد»، «گزارش‌شده/مستندشده» و «نیازمند بررسی زنده» در ادامه از هم جدا شده‌اند.

## 1. خلاصه اجرایی

چکاد در شاخه main زیرساخت قابل توجهی برای کشف و درک صفحات عمومی دارد: Route Registry، رندر سمت سرور برای انواع محتوای اصلی، Metadata و Canonical مرکزی، JSON-LD، Sitemap پویا و چندبخشی، robots.txt پویا، کنترل noindex، و تست‌های HTTP/SEO در CI.

با این حال، وجود این قابلیت‌ها در مخزن به‌تنهایی اثبات نمی‌کند که دامنه عمومی از اینترنت قابل دسترس است، TLS و DNS صحیح‌اند، CDN/WAF مانع خزنده‌ها نمی‌شود، صفحات واقعی منتشرشده پاسخ 200 می‌دهند یا Search Console و Bing Webmaster Tools داده‌ای ثبت کرده‌اند. این موارد از محیط Production و حساب‌های مالک قابل سنجش‌اند.

### وضعیت کلی حوزه‌ها

| حوزه | نتیجه ممیزی |
|---|---|
| شاخه و Commit | تأییدشده در GitHub؛ main روی Commit مبنا |
| ساختار چندسرویسی | تأییدشده در مخزن |
| Routeهای عمومی و خصوصی | از Route Registry و فایل‌های app استخراج شد |
| SSR و HTML اولیه | برای انواع محتوای اصلی در کد پیاده‌سازی شده؛ تست CI موجود است |
| Metadata و Canonical | قرارداد مرکزی و Metadata صفحه‌ای موجود است |
| JSON-LD | سازنده Graph مرکزی و اعتبارسنجی HTML موجود است |
| Sitemap | پویا، تجمیعی، uncached و fail-closed در کد موجود است |
| robots.txt | پویا و مبتنی بر Origin معتبر؛ قواعد فعلی عمومی‌اند و سیاست اختصاصی AI ندارند |
| امنیت محتوای خصوصی | مرزبندی API عمومی/مدیریتی و noindex در کد مشاهده شد؛ آزمون زنده Production انجام نشد |
| سیاست اختصاصی خزنده‌های AI | هنوز تصمیم مصوب و قواعد اختصاصی ثبت‌شده در robots دیده نشد |
| DNS، TLS و پاسخ زنده Production | نیازمند بررسی زنده؛ از ابزار عمومی قابل دریافت نبود |
| Search Console و Bing Webmaster Tools | مالکیت و داده حساب‌ها قابل مشاهده نبود |
| لاگ خزنده‌ها، Citation و Referral | داده عملیاتی در دسترس ممیزی نبود |

## 2. روش ممیزی و محدودیت‌ها

موارد زیر از نسخه ثبت‌شده در Commit مبنا بررسی شدند:

- اطلاعات مخزن، شاخه main، آخرین Commitها، Workflowهای CI و درخت فایل‌ها.
- Route Registry و خانواده مسیرهای پیاده‌سازی‌شده در frontend/app.
- فایل‌های robots، Sitemap، Canonical، Metadata، JSON-LD، Cache و Proxy در Frontend.
- Endpointها و قواعد انتشار در Content Service و People Service.
- پیکربندی Nginx توسعه و Production، Compose و متغیر Origin.
- تست‌های Route، SEO، Sitemap، Structured Data، SSR و Crawl و Workflowهای مرتبط.
- نقشه‌راه SEO و گزارش Baseline قبلی برای جلوگیری از تکرار یا تناقض با کارهای انجام‌شده.
- مستندات رسمی جاری OpenAI، Anthropic، Perplexity، Google و Bing برای تفکیک نوع خزنده‌ها و کنترل‌های موجود.

محدودیت‌های ممیزی:

1. GitHub API وضعیت Working Tree محلی کاربر، فایل‌های Untracked یا تغییرات Commit‌نشده روی رایانه را نشان نمی‌دهد؛ بنابراین فقط Snapshot شاخه main بررسی شده است.
2. تلاش برای دریافت https://chekadschool.ir، مسیر /robots.txt و /sitemap.xml از ابزار عمومی نتیجه قابل استفاده نداد. از این خطا نمی‌توان نتیجه گرفت که دامنه حتماً خراب یا خاموش است؛ فقط پاسخ زنده از این محیط تأیید نشد.
3. به DNS Provider، سرور، فایل محرمانه Production، گواهی TLS، تنظیمات CDN/WAF، لاگ‌های سرور، Search Console و Bing Webmaster Tools دسترسی مشاهده‌ای ارائه نشده است.
4. به دیتابیس‌ها و Volumeهای Production دسترسی گرفته نشد؛ تعداد صفحات و محتوای واقعاً Published قابل تأیید نیست.
5. این ممیزی هیچ درخواست خزیدن انبوه، تغییر robots، تغییر WAF، ثبت Property یا ارسال URL برای ایندکس انجام نداده است.

## 3. وضعیت Git، معماری و CI

### Git و شاخه

- شاخه پیش‌فرض مخزن main است.
- Commit مبنا: 1fbd7c4a76f93832521f336fb705627e27997182 با پیام GEO و تاریخ 2026-12-20.
- شاخه main در GitHub در زمان بررسی Protected نبود.
- مجوز اتصال GitHub امکان Push به مخزن را نشان می‌داد.
- وضعیت محلی Working Tree خارج از دسترس این ممیزی بود.

### معماری مشاهده‌شده

| بخش | مسیر | مسئولیت |
|---|---|---|
| Frontend | frontend/app و frontend/lib | Next.js App Router، صفحات عمومی و پنل‌ها، Metadata، SSR و مصرف API |
| Gateway | gateway/nginx.conf و gateway/nginx.production.conf | Reverse Proxy، TLS، Headerهای امنیتی و Rate Limit |
| Content Service | services/content | صفحات CMS، مقالات، آزمون‌ها، بانک سؤال، مجموعه سؤال‌ها، منابع و رسانه |
| People Service | services/people | پروفایل عمومی منتورها و مدرسان |
| Application Service | services/application | درخواست‌ها، تخصیص‌ها، پیام‌ها، برنامه‌ها، گزارش‌ها، فاکتورها و داده دانش‌آموز |
| Auth Service | services/auth | هویت، نشست و احراز هویت |
| داده | PostgreSQL و Volume رسانه | مالکیت داده تفکیک‌شده بین سرویس‌ها |

نسخه‌های ثبت‌شده در frontend/package.json شامل Next.js 16.4.6، React 19.3.1، TypeScript 6.0.3 و الزام Node.js حداقل 26 است. ساختار کلی با نقشه‌راه SEO و مستندات Compose همخوان است.

### CI

Workflow کیفیت اصلی برای Commit مبنا با نتیجه Success اجرا شده است:

- CHEKAD quality checks — Run #721: https://github.com/alirf/chekad/actions/runs/50670899019
- Jobهای موفق: Frontend lint/types/build و تست‌های SEO HTTP، پیکربندی TLS Gateway، تست‌های Authentication، تست‌های Application و PostgreSQL concurrency/mentorship.
- Workflow مجزای Content and People فقط در تغییرات مسیرهای services/content، services/people یا فایل Workflow خودش اجرا می‌شود؛ Commit مبنا مستنداتی بود و این Workflow در اجرای #721 جزو Jobهای آن نبود.
- تست محلی در این محیط اجرا نشده است؛ موفقیت CI به‌عنوان شواهد اجرای CI گزارش می‌شود، نه اجرای محلی.

## 4. Origin، دامنه و Production

### قرارداد موجود در کد

- دامنه معرفی‌شده در README به‌عنوان Host اصلی Production، chek adschool.ir نیست؛ نام دقیق ثبت‌شده chekadschool.ir و بدون www است.
- README و نمونه تنظیمات، PUBLIC_SITE_ORIGIN=https://chekadschool.ir را برای استقرار عمومی مستند می‌کنند.
- .env.example در حالت توسعه از http://localhost:8080 استفاده می‌کند.
- پروفایل Production محلی به Loopback محدود است و نباید به‌عنوان استقرار عمومی استفاده شود.
- frontend/lib/site-config.ts در Production، Origin عمومی HTTPS را الزام می‌کند و localhost، IP literal و دامنه‌های نمونه را نمی‌پذیرد.
- getSitemapOrigin برای Origin نامعتبر خطا می‌دهد؛ robots در این حالت کل سایت را برای خزیدن می‌بندد و Sitemap به‌جای XML ناقص پاسخ خطا می‌دهد.
- پیکربندی Nginx Production فقط Host اصلی chekadschool.ir را می‌پذیرد؛ HTTP را به HTTPS همان Host هدایت می‌کند، TLS 1.2/1.3 دارد و Host ناشناخته را رد می‌کند.
- alias مربوط به www در پیکربندی فعلی فعال نیست و مستندات نیز فعال‌سازی آن را منوط به DNS و گواهی متناظر می‌دانند.

### وضعیت مشاهده‌پذیری

| مورد | وضعیت |
|---|---|
| دامنه مرجع در مستندات | تأییدشده |
| Origin عمومی در کد و Compose | قرارداد و اعتبارسنجی تأییدشده |
| DNS زنده | نیازمند بررسی مالک/Production |
| وجود گواهی و TLS زنده | نیازمند بررسی مالک/Production |
| Redirect واقعی HTTP به HTTPS | فقط تنظیم کد مشاهده شد؛ پاسخ زنده تأیید نشد |
| robots.txt زنده | پاسخ قابل دریافت نبود |
| sitemap.xml زنده | پاسخ قابل دریافت نبود |
| HTML اولیه روی دامنه عمومی | نیازمند Crawl زنده |
| www و Redirect آن | در پیکربندی فعلی فعال نیست؛ رفتار DNS بیرونی تأیید نشد |

## 5. موجودی Routeها و انواع محتوای عمومی

منبع اصلی مسیرها frontend/lib/routes.ts و ساختار واقعی frontend/app است. Route Registry مسیرهای عمومی را از مسیرهای احراز هویت و پنل جدا می‌کند.

### Routeهای عمومی ثابت و خدمات

- /، /about، /contact، /privacy، /terms
- /olympiads/physics و /olympiads/computer
- /mentorship و /mentorship/apply
- /tutoring
- /blog و /exams
- /questions و /question-sets
- /resources

### خانواده Routeهای محتوایی

- مقاله: /blog/[slug]
- آزمون: /exams/[slug]
- صفحه CMS: /pages/[slug]
- پروفایل منتور: /mentorship/[id]
- پروفایل مدرس: /tutoring/[id]
- سؤال عمومی: /questions/[slug]
- مجموعه سؤال: /question-sets/[slug]
- مسیر منابع: /resources/[track] و /resources/[track]/[field]
- دسته منابع: /resources/[track]/[field]/categories/[...categoryPath]
- جزئیات منبع: /resources/[track]/[field]/items/[slug]
- آرشیو آزمون‌های سال‌های قبل: /resources/[track]/[field]/past-exams

ترکیب مسیرهای آموزشی در کد محدود شده است:
- olympiad فقط با physics یا computer.
- konkur فقط با humanities، mathematics یا experimental_sciences.

وجود Route به معنی وجود رکورد واقعی و Published در دیتابیس نیست؛ شمار رکوردهای عمومی هر نوع در این ممیزی قابل مشاهده نبود.

### Routeهای ورود و مسیرهای خصوصی

مسیرهای ورود، ثبت‌نام و تأیید شامل /login، /register، /verify و مسیرهای ورود admin، mentor و teacher هستند. این صفحات از محتوای عمومی قابل ایندکس تفکیک شده‌اند.

مسیرهای خصوصی شامل خانواده‌های /dashboard، /admin، /mentor و /teacher هستند؛ به‌جز مسیرهای ورود مستقل آن‌ها. APIهای مدیریتی و داده‌های Application/Auth نیز نباید به محتوای عمومی یا Sitemap راه پیدا کنند.

## 6. ماتریس نوع محتوا، رندر و کشف

| نوع محتوا و Route | منبع داده/رندر مشاهده‌شده | Metadata و Canonical | Sitemap و Schema |
|---|---|---|---|
| صفحات ثابت | صفحات App Router؛ Root Layout با lang=fa و dir=rtl | Origin و عنوان/توضیح مرکزی؛ Canonical از Proxy و Layout | صفحات ثابت از Route Registry؛ WebPage و Breadcrumb در مسیرهای مربوط |
| مقاله و آرشیو | Content API؛ صفحه جزئیات و آرشیو به‌صورت Server-rendered | generateMetadata بر اساس رکورد مقاله و قرارداد مرکزی | ورودی‌های Content Sitemap؛ BlogPosting و Graph صفحه |
| صفحات CMS | getCmsPage در Server Component؛ فقط رکورد قابل دریافت عمومی | Title، Description، Canonical، Robots و OG از رکورد CMS با Fallback | Published و Indexable از سرویس محتوا؛ Draft در مسیر عمومی 404 |
| آزمون و آرشیو | Content API؛ صفحه فهرست و جزئیات SSR | Metadata واقعی، Canonical و Robots وابسته به رکورد | Sitemap از Content Service؛ Schema فقط مطابق داده قابل نمایش |
| منتور و مدرس | People API؛ صفحه جزئیات SSR | Metadata و Canonical بر اساس پروفایل عمومی | پروفایل عمومی، فعال، Indexable و Canonical سازگار؛ Person در Graph مطابق فیلدهای مجاز |
| سؤال و مجموعه سؤال | Content API؛ صفحات فهرست و جزئیات SSR | Canonical، noindex برای فیلترها/محتوای ناکافی | Sitemap مشروط به انتشار، مجوز و حداقل محتوا؛ Question و ItemList در موارد واجد شرایط |
| منابع، دسته و PDF | Content API؛ صفحات مسیر، گروه، دسته و جزئیات SSR | Metadata و Canonical وابسته به مسیر و فیلتر | فقط محتوای Published، عمومی، دارای مجوز و Indexable؛ Book یا LearningResource فقط در صورت کفایت داده |
| پنل، Preview و داده دانش‌آموز | مسیرهای احراز هویت/خصوصی و APIهای دارای کنترل دسترسی | noindex و Headerهای خصوصی در مسیرهای مناسب | خارج از Sitemap و JSON-LD عمومی |

### SSR و قابلیت استخراج محتوا

- صفحات Blog، جزئیات Article، CMS، Exam، Question، Question Set، Resource و پروفایل‌های افراد در مسیرهای مورد بررسی از Server Component و Fetch سمت سرور استفاده می‌کنند.
- Root Layout، lang=fa، dir=rtl و فونت Vazirmatn را تنظیم می‌کند.
- لینک‌های داخلی در صفحات محتوایی از Linkهای استاندارد Next.js ساخته می‌شوند.
- صفحه‌های نبود محتوا یا Slug نامعتبر برای مسیرهای محتوایی به notFound متکی هستند؛ تست HTTP موجود پاسخ‌های 404 و حذف Metadata/Schema ناموجود را بررسی می‌کند.
- فهرست‌های پویا و فیلترها سیاست Canonical پایه و noindex, follow دارند تا Queryهای کم‌ارزش وارد Index و Sitemap نشوند.

## 7. Metadata، Canonical و Structured Data

### Metadata و URL

- frontend/lib/content-seo.ts قرارداد Metadata محتوا را می‌سازد.
- frontend/lib/public-seo.ts مسیر Canonical، نرمال‌سازی Slash، حذف Tracking Parameter، مسیرهای خصوصی و قواعد noindex را مدیریت می‌کند.
- frontend/proxy.ts هدر Canonical داخلی را از ورودی کاربر پاک می‌کند؛ برای مسیرهای مجاز Canonical مرکزی می‌سازد و URLهای نیازمند نرمال‌سازی را Redirect می‌کند.
- صفحات دارای Query فیلتر/جست‌وجو/صفحه‌بندی، Canonical پایه و noindex, follow دارند.
- صفحات خصوصی و Preview باید noindex باشند و Canonical عمومی نداشته باشند.

### JSON-LD

- frontend/lib/structured-data.ts یک Graph متصل بر اساس فیلدهای عمومی و قابل نمایش می‌سازد؛ DTO سرویس به‌صورت خام وارد Schema نمی‌شود.
- انواع مشاهده‌شده شامل WebPage، CollectionPage، ProfilePage، Organization، WebSite، BreadcrumbList و Entityهای متناسب مانند BlogPosting، Person، Question، ItemList، Book و LearningResource هستند.
- فیلدهای حساس از Schema حذف می‌شوند؛ اطلاعاتی مانند پاسخ آزمون آنلاین، پیام‌ها، ظرفیت داخلی، اطلاعات تماس خصوصی، امتیاز/نظر تأییدنشده و لینک دانلود خصوصی نباید منتشر شوند.
- تست structured-data-contract.mjs JSON-LD را از HTML واقعی تست می‌خواند، Canonical و هویت سازمان را تطبیق می‌دهد و فیلدهای ممنوع را رد می‌کند.
- Schema برای FAQ، Quiz، QAPage، Event یا Review نباید بدون داده و شرایط واقعی اضافه شود؛ زیاد کردن Schema به‌خودی‌خود مزیت GEO را تضمین نمی‌کند.

## 8. Robots، Sitemap و سیاست فعلی خزیدن

### Robots

- مسیر frontend/app/robots.ts پویا است.
- در Origin عمومی معتبر، گروه عمومی User-agent=* مسیر ریشه را مجاز می‌کند و مسیرهای پنل و بخشی از APIهای خصوصی را Disallow می‌کند.
- مسیرهای ورود برای دریافت صفحه قابل دسترس‌اند، اما سیاست noindex آن‌ها مستقل از robots اعمال می‌شود.
- در Origin نامعتبر یا پروفایل محلی، robots به‌جای تبلیغ localhost کل سایت را Disallow می‌کند.
- Sitemap مطلق با Origin معتبر در robots معرفی می‌شود.
- در نسخه فعلی، گروه‌های اختصاصی برای OAI-SearchBot، GPTBot، ChatGPT-User، PerplexityBot، Perplexity-User، ClaudeBot، Claude-SearchBot، Claude-User، Google-Extended یا Bingbot مشاهده نشدند. بنابراین هنوز سیاست مجزای مالک برای جست‌وجو، واکشی کاربرمحور و آموزش مدل ثبت نشده است.

### Sitemap

- /sitemap.xml از Route Handler و سازنده مشترک frontend/lib/sitemap.ts سرو می‌شود.
- /sitemap-[part].xml به Route فرعی بازنویسی می‌شود؛ Sitemap در صورت نیاز به چند بخش تقسیم می‌شود.
- داده‌ها از صفحات ثابت Route Registry، Content Sitemap، People و Sitemap سؤال/مجموعه سؤال تجمیع می‌شوند.
- URLهای خصوصی یا Canonical نامعتبر رد می‌شوند؛ موارد noindex یا فاقد شرایط انتشار وارد خروجی نمی‌شوند.
- درخواست به منابع داخلی بدون Cache است؛ در صورت شکست منبع، XML ناقص منتشر نمی‌شود و پاسخ 503 با Retry-After برمی‌گردد.
- سازنده XML سقف 50,000 URL و سقف 52,428,800 بایت برای هر سند را کنترل می‌کند.
- تغییر وضعیت انتشار و Revalidation باید در API/Cache و Sitemap منعکس شود؛ تست‌های HTTP چرخه انتشار/لغو انتشار را پوشش می‌دهند.
- در این ممیزی هیچ فایل llms.txt در فهرست frontend/public مشاهده نشد. llms.txt در نقشه‌راه GEO نیز قابلیت اختیاری است و نبود آن نقص پذیرش محسوب نمی‌شود.

## 9. مرزهای امنیت، حریم خصوصی و Gateway

- Content Service برای صفحات و مقالات عمومی فقط رکوردهای Published را ارائه می‌کند؛ Draft از مسیر عمومی نباید قابل مشاهده باشد.
- People Service فقط پروفایل‌های عمومی و فعال را در APIهای عمومی ارائه می‌کند؛ سیاست Index نیز از is_public و status تفکیک شده است.
- Application و Auth منبع داده‌های دانش‌آموز، پیام، برنامه، گزارش، فاکتور، نشست و احراز هویت‌اند؛ این داده‌ها محتوای عمومی نیستند.
- Preview صفحه CMS مسیر مدیریتی و نیازمند احراز هویت است؛ noindex، عدم Cache عمومی و نبود Canonical عمومی برای آن در تست‌ها بررسی می‌شود.
- Nginx برای مسیرهای عمومی Content و People Rate Limit مستقل تعریف کرده است؛ در پیکربندی مشاهده‌شده سقف‌های پایه به‌ترتیب 20 درخواست در ثانیه و 10 درخواست در ثانیه به‌ازای IP هستند.
- Nginx Headerهای امنیتی و X-Robots-Tag را اعمال می‌کند؛ JSON فاقد سیاست قبلی noindex, nofollow می‌گیرد.
- در فایل‌های Gateway بررسی‌شده، یکپارچه‌سازی اختصاصی WAF/CDN یا Rule اختصاصی مبتنی بر IP خزنده‌های AI مشاهده نشد.
- User-Agent به‌تنهایی اعتبار درخواست را ثابت نمی‌کند؛ هیچ کنترل دسترسی خصوصی نباید صرفاً بر مبنای User-Agent اجازه داده شود.
- به‌روزرسانی و اعتبارسنجی IPهای خزنده‌ها باید بر اساس فهرست رسمی و جاری همان ارائه‌دهنده انجام شود، نه IPهای Hard-code شده در کد.

این موارد تأیید کد هستند؛ آزمون واقعی دسترسی ناشناس به سرویس در Production، رفتار CDN/WAF و صحت Headerهای لبه شبکه در این محیط انجام نشده است.

## 10. بررسی مستندات رسمی خزنده‌ها در تاریخ ممیزی

تفکیک User-Agentها لازم است؛ مجاز بودن خزنده جست‌وجو به معنی مجاز بودن آموزش مدل نیست و واکشی ناشی از درخواست کاربر نیز با خزیدن خودکار یکی نیست.

| ارائه‌دهنده | عامل | کاربرد طبق مستندات جاری | ملاحظه برای تصمیم مرحله 01 |
|---|---|---|---|
| OpenAI | OAI-SearchBot | کشف/نمایش محتوا در ChatGPT Search | مستقل از GPTBot کنترل شود |
| OpenAI | GPTBot | خزیدن محتوا برای آموزش مدل‌های پایه | نیازمند تصمیم مستقل مالک |
| OpenAI | ChatGPT-User | واکشی در برخی درخواست‌های کاربر و Custom GPT | خزنده خودکار جست‌وجو نیست؛ ممکن است قواعد robots.txt بر واکشی کاربرمحور اعمال نشوند |
| Perplexity | PerplexityBot | کشف و لینک محتوا در Search؛ نه برای آموزش مدل پایه | با Perplexity-User اشتباه نشود |
| Perplexity | Perplexity-User | واکشی ناشی از درخواست کاربر | طبق مستندات ممکن است robots.txt را نادیده بگیرد |
| Anthropic | Claude-SearchBot | جست‌وجو و بهبود نتایج Search | از ClaudeBot جدا بماند |
| Anthropic | Claude-User | واکشی ناشی از پرسش کاربر | از خزنده Search و Training جدا بماند |
| Anthropic | ClaudeBot | جمع‌آوری احتمالی محتوا برای آموزش مدل | نیازمند تصمیم مستقل مالک |
| Google | Googlebot | خزش و ایندکس Search؛ زیربنای ویژگی‌های مولد Search نیز به دسترسی Search وابسته است | نباید ناخواسته مسدود شود |
| Google | Google-Extended | کنترل استفاده از محتوا برای برخی محصولات AI غیر Search و آموزش/grounding | Disallow آن معادل حذف از Google Search یا AI Overviews/AI Mode نیست |
| Google | Search generative AI control | کنترل جداگانه Search Console برای نمایش/grounding در AI Overviews و AI Mode و تجربه‌های مشخص Search | در Search Console مدیریت می‌شود؛ با Google-Extended ادغام نشود |
| Microsoft/Bing | Bingbot | خزنده اصلی Bing Search | User-Agent قابل جعل است؛ اعتبار با روش رسمی IP/DNS بررسی شود |
| Microsoft/Bing | AI Performance | گزارش تجمیعی Citation در تجربه‌های پشتیبانی‌شده | Citation برابر Ranking، Click یا Referral نیست |

### تغییرات و نکات تازه نسبت به متن اولیه نقشه‌راه

1. OpenAI مستند می‌کند که OAI-SearchBot و GPTBot مستقل‌اند. ChatGPT-User برای خزش خودکار وب یا تعیین حضور در Search استفاده نمی‌شود و چون واکشی کاربرمحور است، robots.txt ممکن است برای آن اعمال نشود.
2. Perplexity مستند می‌کند که PerplexityBot برای Search است و Perplexity-User برای واکشی ناشی از درخواست کاربر؛ واکشی Perplexity-User عموماً از قواعد robots.txt پیروی نمی‌کند. تغییر robots ممکن است تا 24 ساعت زمان ببرد.
3. Anthropic در سند مورخ 2026-11-04 سه عامل ClaudeBot، Claude-User و Claude-SearchBot را جدا کرده است. از 2026-10-30 نیز اعلام کرده سیگنال ماشین‌خوان ترجیح عدم استفاده برای آموزش را به‌تدریج می‌پذیرد؛ اما در صورت وجود قاعده صریح ClaudeBot، همان قاعده اولویت دارد. مرورگر Agentic با توکن Claude-Agent نیز با این سه Robot یکی نیست.
4. Google اکنون دو کنترل مجزا را توضیح می‌دهد: کنترل Search generative AI در Search Console و توکن Google-Extended در robots.txt. Google-Extended سیگنال رتبه Search نیست و بر حضور عادی سایت در Google Search اثر نمی‌گذارد.
5. Bing توضیح می‌دهد AI Performance داده Citation تجمیعی و نمونه‌ای ارائه می‌کند؛ همه Citationها لزوماً گزارش نمی‌شوند و این متریک رتبه، Click، ترافیک یا رابطه علت‌ومعلولی را نشان نمی‌دهد.

### منابع رسمی بررسی‌شده

- OpenAI — Overview of OpenAI Crawlers: https://developers.openai.com/api/docs/bots
- Perplexity — Perplexity Crawlers: https://docs.perplexity.ai/docs/resources/perplexity-crawlers
- Anthropic — Crawlers and site-owner controls، 2026-11-04: https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler
- Anthropic — Hosted browser agent identification: https://support.claude.com/en/articles/18234133-how-do-anthropic-hosted-browsers-identify-themselves-when-they-browse-the-web-on-a-user-s-behalf
- Google — Generative AI controls: https://developers.google.com/search/docs/fundamentals/gen-ai-controls
- Bing — AI Performance: https://www.bing.com/webmasters/help/ai-performance-9f8e7d6c
- Bing — Crawlers and user agents: https://www.bing.com/webmasters/help/help/which-crawlers-does-bing-use-8c184ec0
- Bing — Verify Bingbot: https://www.bing.com/webmasters/help/how-to-verify-bingbot-3905dc26

## 11. پرسش‌های هدف و وضعیت شواهد تقاضا

از روی Routeها و انواع داده موجود می‌توان حوزه‌های موضوعی واقعی سایت را شناسایی کرد: المپیاد فیزیک، المپیاد کامپیوتر، منتورینگ، تدریس خصوصی، آزمون، بانک سؤال و منابع آموزشی.

در ساختار منابع، مسیرهای کنکور انسانی، ریاضی و تجربی نیز تعریف شده‌اند؛ این صرفاً اثبات وجود Taxonomy/Route در کد است و به معنی تأیید خدمت فعال، محتوای منتشرشده یا تقاضای واقعی برای آن‌ها نیست.

این ممیزی هیچ داده‌ای از Search Console، Analytics، CRM، جست‌وجوی داخلی Production یا تحقیقات کاربران دریافت نکرده است. بنابراین حجم جست‌وجو، تعداد مخاطب، محبوبیت پرسش‌ها، نرخ تبدیل و میزان تقاضا گزارش نمی‌شود و نباید از روی ساختار URL تخمین زده شود.

## 12. شکاف‌ها و وابستگی‌های ثبت‌شده

### تأییدشده در کد یا نبود مدرک در مخزن

1. robots فعلی سیاست عمومی دارد و هنوز گروه‌های مستقل AI Search، User-triggered fetch و Training در آن تعریف نشده‌اند.
2. تصمیم مالک درباره مجاز بودن استفاده آموزشی از محتوا برای ارائه‌دهندگان مختلف در مخزن ثبت نشده است.
3. در Gateway بررسی‌شده Rule اختصاصی WAF/CDN برای خزنده‌های AI یا فرایند خودکار به‌روزرسانی IP crawler دیده نشد.
4. جریان لاگ و Dashboard اختصاصی برای AI crawler request، Citation، Referral و Conversion در کد بررسی‌شده قابل اثبات نبود.
5. هیچ Property یا داده حساب Search Console/Bing Webmaster Tools در مخزن وجود ندارد؛ این اطلاعات اصولاً نباید در Git یا فایل کد نگهداری شوند.
6. وضعیت واقعی تعداد رکوردهای Published، Indexable و مجاز در دیتابیس Production از روی کد قابل استنتاج نیست.
7. Working Tree محلی و تغییرات Commit‌نشده بررسی نشدند.

### نیازمند دسترسی یا آزمون زنده

1. DNS و مقصد میزبانی دامنه chekadschool.ir.
2. اعتبار Certificate و پاسخ TLS، HTTP→HTTPS و Host canonical از اینترنت عمومی.
3. پاسخ واقعی robots.txt و sitemap.xml و تمام Sitemapهای فرعی.
4. HTML اولیه، Status Code، Canonical، JSON-LD، Redirect و Headerهای صفحات نمونه در Production.
5. رفتار واقعی CDN/WAF، Rate Limit و Bot Protection برای خزنده‌های معتبر.
6. لاگ واقعی درخواست‌ها و صحت‌سنجی IP/User-Agent خزنده‌ها.
7. مالکیت، Indexing و گزارش‌های Search Console و Bing Webmaster Tools.
8. Analytics/Referral و هرگونه گزارش Citation واقعی.
9. فهرست محتواهای واقعاً منتشرشده، مجوز انتشار رسانه/سؤال و اعتبار اطلاعات پروفایل‌ها.

## 13. تصمیم مرحله و وابستگی بعدی

### نتیجه مرحله 00

معیارهای قابل انجام مرحله ممیزی پایه تکمیل شدند:

- [x] شاخه پیش‌فرض، Commit، CI و ساختار مخزن بررسی شد.
- [x] نقشه‌راه SEO و گزارش Baseline قبلی مطالعه شد.
- [x] Origin قراردادی و پیکربندی Production از README، Compose، .env.example و site-config استخراج شد.
- [x] Routeهای عمومی، خصوصی و ورود از Route Registry و ساختار App Router استخراج شدند.
- [x] انواع محتوای عمومی و مالکیت داده Content/People/Application/Auth تفکیک شدند.
- [x] وضعیت SSR، Metadata، Canonical، JSON-LD، Robots و Sitemap بر اساس کد ثبت شد.
- [x] Gateway، TLS configuration، Rate Limit و محدودیت‌های امنیتی بررسی شدند.
- [x] مستندات رسمی جاری خزنده‌های اصلی AI و Bing/Google بررسی شد.
- [x] موارد قابل تأیید، موارد نامعلوم و وابستگی‌های Production از هم جدا شدند.
- [x] هیچ سیاست خزنده، تنظیم Production، Migration، داده یا Volume تغییر نکرد.

**وضعیت مرحله 00: DONE.** معیارهای ممیزی و مستندسازی پایه تکمیل شده‌اند. نبود شواهد زنده Production در بخش وابستگی‌ها ثبت شده و به مرحله انتشار/پایش منتقل می‌شود؛ این محدودیت مانع تکمیل ممیزی کد نیست.

### مرحله بعد

مرحله 01 — سیاست مالکیت محتوا و تصمیم‌گیری خزنده‌ها.

پیش از هر تغییر اجرایی در robots.txt باید مالک سایت درباره استفاده احتمالی محتوای عمومی برای آموزش مدل‌ها تصمیم بگیرد. تصمیم برای GPTBot، ClaudeBot و Google-Extended باید مستقل از خزنده‌های Search باشد. تا زمان این تصمیم، هیچ Allow/Disallow تازه‌ای برای خزنده آموزش مدل اعمال نشود. بررسی این تصمیم در مرحله 01 انجام می‌شود؛ مرحله بعدی در این ممیزی شروع نشده است.
