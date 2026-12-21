# راهنمای پایش GEO، خزنده‌ها، Citation و ترافیک ارجاعی چکاد

- تاریخ: 2026-12-21
- مرحله نقشه‌راه: 10 — پایش خزنده‌ها، Citation و ترافیک ارجاعی
- وضعیت: IN_PROGRESS؛ ابزار ثبت درخواست و گزارش‌ساز آماده است، اما داده رسمی Search Console/Bing و خط مبنای Production هنوز وارد نشده است.
- دامنه قراردادی سایت: https://chekadschool.ir

## 1. تعریف شاخص‌ها؛ هیچ‌کدام جای دیگری را نمی‌گیرد

| شاخص | منبع معتبر | آنچه واقعاً اندازه می‌گیرد | چیزی که اثبات نمی‌کند |
|---|---|---|---|
| درخواست خزنده با UA claim | Nginx Gateway JSON logs | درخواست HTML عمومی با User-Agent ادعایی مشخص | هویت واقعی خزنده یا Index شدن |
| موفقیت واکشی صفحه عمومی | Nginx Gateway JSON logs | پاسخ‌های HTTP 2xx در میان درخواست‌های HTML عمومی ثبت‌شده | کیفیت محتوا یا حضور در پاسخ AI |
| وضعیت Indexing | Google Search Console / Bing Webmaster Tools | وضعیت URL در ابزار همان موتور، مطابق گزارش آن | Citation در سایر محصولات |
| AI Search impressions/clicks | Search Console Generative AI Performance | متریک‌های گزارش‌شده برای AI Overviews و AI Mode | Citation در ChatGPT یا Gemini App |
| Citation و Grounding Query | Bing Webmaster Tools AI Performance | URLهای قابل استناد و عبارت‌های Grounding تجمیعی | Click، Session، Ranking یا Conversion |
| AI referral page hits | Nginx Gateway JSON logs | درخواست صفحه‌ای که Referrer آن با یکی از دامنه‌های AI شناخته‌شده تطبیق کرده | Session، شخص، Citation یا Conversion |
| Session / Conversion | Analytics دارای Consent و تنظیمات معتبر | فقط در صورت اتصال قانونی و فنی یک سامانه Analytics/CRM | از روی لاگ Gateway قابل استنتاج نیست |
| Prompt coverage | ثبت دستی در CSV | تعداد اجراهایی که در آن‌ها نام یا URL چکاد طبق قواعد ثبت‌شده دیده شده | نتیجه پایدار یا جامع همه کاربران |

## 2. پایش رسمی Google و Microsoft/Bing

### Google Search Console

- دامنه باید توسط مالک در Search Console به‌صورت Domain Property ثبت و با روش رسمی DNS یا روش مجاز دیگر تأیید شود.
- Sitemap اصلی https://chekadschool.ir/sitemap.xml بعد از در دسترس قرار گرفتن Production ثبت و وضعیت آن بررسی شود.
- گزارش رسمی *Generative AI performance* در Search Console، عملکرد سایت را در AI Overviews و AI Mode نمایش می‌دهد؛ متریک‌های اصلی آن Click و Impression هستند. طبق مستند رسمی، این گزارش از 31 اوت 2026 برای Propertyهای واجد شرایط در سراسر جهان عرضه شده است. ممکن است برای Property فاقد حجم کافی نمایش داده نشود و شامل Gemini App یا محصولات غیر Search گوگل نیست.
- اعداد این گزارش به‌عنوان AI Search impressions/clicks ثبت شوند، نه Citation یا ترافیک مستقیم.

منبع رسمی: https://support.google.com/webmasters/answer/16984139

### Bing Webmaster Tools

- مالک باید سایت را به Bing Webmaster Tools اضافه و مالکیت آن را تأیید کند؛ Import از Search Console در صورت دسترس بودن می‌تواند فرایند را ساده کند، اما نتیجه باید در خود Bing بررسی شود.
- پس از ایندکس‌پذیر شدن صفحات، گزارش AI Performance را بازبینی و در صورت وجود داده، CSV/XLSX مربوط به Pages، Grounding Queries و Timeline را با تاریخ استخراج بایگانی کنید.
- مستند رسمی گزارش، Total Citations، صفحات استنادشده و Grounding Queries را توضیح می‌دهد. داده‌ها تجمیعی/نمونه‌ای و با تأخیر به‌روزرسانی می‌شوند؛ نه تمام Citationها را پوشش می‌دهند و نه به‌معنی Ranking، Click یا Traffic هستند.
- قابلیت Intents/Topics/Citation Share در صورت نمایش در حساب و دوره انتخابی، به‌عنوان فیلدهای Preview جداگانه ثبت شوند؛ نبود آن‌ها نباید با صفر اشتباه گرفته شود.

منبع رسمی: https://www.bing.com/webmasters/help/ai-performance-9f8e7d6c

## 3. لاگ Gateway و حداقل‌سازی داده

هر دو پیکربندی gateway/nginx.conf و gateway/nginx.production.conf یک JSON access log یکسان دارند. فقط درخواست‌های GET/HEAD با پاسخ HTML در Routeهای عمومی whitelist‌شده وارد Log می‌شوند.

فیلدهای مجاز:
- زمان درخواست با timezone، مسیر عمومی بدون Query، Status، حجم پاسخ و مدت پاسخ.
- دسته User-Agent ادعایی؛ فقط یکی از شناسه‌های محدود مانند openai_search، perplexity_search یا google_search.
- برچسب دامنه Referrer، مانند chatgpt یا perplexity؛ URL کامل Referrer ذخیره نمی‌شود.

عمداً ثبت نمی‌شوند:
- IP یا Forwarded-IP، User-Agent خام، Referrer خام، Query String، Cookie، Authorization Header، Body درخواست، شناسه کاربر یا شناسه نشست.
- مسیر API، Dashboard، Login/Registration، صفحات خصوصی مدرس/منتور/مدیر و فایل‌های رسانه در Whitelist نیستند.

**هشدار اعتبارسنجی خزنده:** رشته User-Agent قابل جعل است. گزارش ua_claim فقط نشانه اولیه است و هیچ شمارشی با برچسب Verified ارائه نمی‌کند. برای اعتبارسنجی قطعی‌تر باید IP درخواست در یک فرایند امنیتی جداگانه با فهرست رسمی و جاری همان ارائه‌دهنده بررسی شود؛ این پیاده‌سازی عمداً IP را در Log نگه نمی‌دارد و IPهای ثابت را در سورس کد Pin نمی‌کند.

Log در Docker با سه فایل حداکثر 10MB برای Gateway محدود می‌شود؛ بنابراین بازه موجود ممکن است با افزایش ترافیک کوتاه‌تر از تعداد مشخصی روز باشد.

## 4. تولید گزارش مشاهده‌شده از Gateway

در پوشه ریشه پروژه، پس از شروع Gateway:

~~~bash
docker compose logs --since 30d --no-log-prefix --no-color gateway | node frontend/scripts/geo-log-report.mjs > geo-monitoring-report.json
~~~

برای گزارش تمام Logهای باقی‌مانده:

~~~bash
docker compose logs --no-log-prefix --no-color gateway | node frontend/scripts/geo-log-report.mjs > geo-monitoring-report.json
~~~

گزارش JSON این موارد را ارائه می‌کند:
- تعداد پاسخ‌های HTML عمومی و نرخ HTTP 2xx؛
- ادعاهای User-Agent به تفکیک ارائه‌دهنده و نوع Search/User Fetch/Training؛
- AI referral page hits به تفکیک سطح ارجاع؛
- مسیرهای عمومی پرتکرار و روند روزانه؛
- وضعیت صریح not_imported برای داده‌های Search Console و Bing تا زمانی که Export واقعی اضافه شود.

این خروجی «گزارش درخواست صفحه» است. از آن نباید Unique Visitor، Session، Citation، Conversion یا نرخ استناد استخراج کرد. خطوط غیرمرتبط یا نامعتبر نیز جداگانه شمرده می‌شوند. اگر هنوز Production یا ترافیکی وجود نداشته باشد، گزارش Baseline خالی با Null metrics تولید می‌کند؛ صفر ساختگی برای Search Console یا Bing ثبت نمی‌شود.

## 5. مجموعه پرسش‌های ثابت پایش دستی

این پرسش‌ها با توجه به خدمات واقعی معرفی‌شده در سایت (المپیاد فیزیک و کامپیوتر، منتورینگ و تدریس خصوصی) تنظیم شده‌اند. هر نوبت، متن هر پرسش را ثابت نگه دارید؛ فقط تغییر نسخه یا پلتفرم را در CSV ثبت کنید.

| شناسه | پرسش فارسی |
|---|---|
| P01 | برای دانش‌آموز متوسطه دوم که می‌خواهد در المپیاد فیزیک شرکت کند، از چه سرفصل‌ها و منابع رسمی باید شروع کند؟ |
| P02 | تفاوت مسیر آمادگی مرحله اول و دوم المپیاد فیزیک چیست و منابع معتبر هر مرحله کدام‌اند؟ |
| P03 | برای تقویت حل مسئله‌های مکانیک در مسیر المپیاد فیزیک چه برنامه تمرین منظمی مناسب است؟ |
| P04 | منتورینگ المپیاد فیزیک چه کمکی به برنامه‌ریزی، پیگیری و بررسی پیشرفت می‌کند و چه کاری را جایگزین تدریس خصوصی نمی‌کند؟ |
| P05 | برای انتخاب بین منتورینگ و کلاس خصوصی فیزیک چه معیارهایی باید بررسی شود؟ |
| P06 | برای شروع آمادگی المپیاد کامپیوتر، ترتیب یادگیری برنامه‌نویسی، الگوریتم و ساختمان داده چگونه باشد؟ |
| P07 | چه منابع معتبر و تمرین‌هایی برای الگوریتم و حل مسئله در المپیاد کامپیوتر پیشنهاد می‌شود؟ |
| P08 | تفاوت منتورینگ المپیاد کامپیوتر با تدریس خصوصی الگوریتم چیست؟ |
| P09 | برای پیگیری پیشرفت دانش‌آموز المپیاد کامپیوتر، چه شاخص‌هایی در برنامه هفتگی مفید هستند؟ |
| P10 | چگونه می‌توان کیفیت و تناسب یک خدمت منتورینگ المپیاد را پیش از شروع همکاری ارزیابی کرد؟ |
| P11 | برای رفع اشکال عمیق در فیزیک المپیاد، چه زمانی کلاس خصوصی از منتورینگ مناسب‌تر است؟ |
| P12 | وب‌سایت چکاد چه خدماتی ارائه می‌کند و تمرکز آموزشی آن روی کدام المپیادها است؟ |

### روش ثبت هر اجرا

- همان پرسش را در پلتفرم‌ها و سطح‌های جست‌وجوی مجاز اجرا کنید؛ نام و نسخه مدل را فقط وقتی محصول نمایش می‌دهد ثبت کنید.
- تاریخ/ساعت UTC، زبان، منطقه فقط اگر صریحاً در محصول نمایش داده می‌شود، وضعیت ورود، نام سطح/مدل در صورت نمایش، اشاره برند، صحت توصیف، URLهای واقعاً استنادشده و دامنه‌های دیگر را ثبت کنید.
- «نام بردن از برند»، «لینک مستقیم به سایت»، «Citation به یک URL»، «Referral visit» و «Impression» فیلدهای جدا هستند.
- نتیجه یک اجرا را به تمام کاربران یا تمام زمان‌ها تعمیم ندهید. برای مقایسه روند، حداقل چند دوره با همین متن و روش لازم است.
- Promptها نباید شامل نام، شماره تماس، مشخصات، وضعیت آموزشی یا هر داده شخصی دانش‌آموز باشند.

قالب ثبت خالی: docs/templates/GEO_PROMPT_TRACKING_TEMPLATE.csv

## 6. گزارش دوره‌ای و محدودیت‌ها

حداقل در هر دوره گزارش:
1. تاریخ و بازه زمانی، نسخه/Commit سایت و وضعیت دسترسی Production را ثبت کنید.
2. Log Gateway را با اسکریپت گزارش‌ساز خروجی بگیرید.
3. Export رسمی Search Console و Bing را با نام منبع، تاریخ استخراج و بازه زمانی ضمیمه کنید.
4. CSV پایش دستی را تکمیل و مشاهده‌های دستی را از داده رسمی جدا نگه دارید.
5. محدودیت‌ها، عدم نمایش گزارش، کمبود داده، روزهای بدون Log و هر تغییر در روش اندازه‌گیری را بنویسید.
6. هیچ نتیجه علّی درباره اثر یک Commit یا تغییر محتوا از تغییر Citationها استنباط نکنید.

فعلاً Analytics سمت کاربر یا Cookie جدید اضافه نشده است؛ چون وابستگی تأییدشده و جریان Consent متناسب در کد Frontend شناسایی نشد. در نتیجه Gateway Session و Conversion گزارش نمی‌کند. هر اتصال آتی Analytics باید پیش از فعال‌شدن، با سیاست حریم خصوصی، Consent و الزامات مخاطب دانش‌آموز هماهنگ شود.

## 7. مراجع رسمی و تعریف داده

- Bing AI Performance: https://www.bing.com/webmasters/help/ai-performance-9f8e7d6c
- Google Search Console Generative AI Performance: https://support.google.com/webmasters/answer/16984139
- OpenAI crawler overview: https://developers.openai.com/api/docs/bots
- Perplexity crawler guidance: https://docs.perplexity.ai/docs/resources/perplexity-crawlers

