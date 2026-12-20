# سیاست خزنده‌ها و استفاده از محتوای عمومی چکاد (GEO)

- تاریخ بازبینی منابع رسمی: 2026-12-21
- مخزن: `alirf/chekad`
- شاخه: `main`
- دامنه Canonical مستندشده: `https://chekadschool.ir`
- وضعیت: **پیش‌نویس؛ تصمیم نهایی مالک دریافت نشده**
- مرحله: GEO Stage 01 — `BLOCKED`

> پیشنهاد ALLOW در این سند به معنی مجوز مصوب نیست. تا زمان تأیید مالک، هیچ Rule اختصاصی جدیدی به robots.txt، Gateway، CDN یا WAF اضافه نمی‌شود.

## 1. تفکیک مفاهیم

- **Search crawler:** برای کشف/بازیابی محتوا و نمایش آن در نتایج جست‌وجو.
- **User-triggered fetcher:** صفحه را در پاسخ به درخواست کاربر واکشی می‌کند؛ لزوماً Crawl خودکار یا آموزش مدل نیست.
- **Training crawler / preference:** استفاده احتمالی از محتوای عمومی برای آموزش مدل یا بهبود مدل.
- **Web search crawler:** عامل موتور جست‌وجوی عمومی مانند Googlebot و Bingbot.

User-Agent قابل جعل است. robots.txt کنترل دسترسی یا احراز هویت نیست؛ هیچ مسیر خصوصی نباید با تشخیص User-Agent محافظت شود.

## 2. ماتریس سیاست‌ها

«پیشنهاد»ها صرفاً گزینه پیشنهادی برای تصمیم مالک هستند و هنوز مصوب نشده‌اند. وضعیت فنی از `frontend/app/robots.ts` استخراج شده است.

| عامل/کنترل | کاربرد مستندشده | وضعیت فعلی کد چکاد | پیشنهاد برای تصمیم | تأیید مالک |
|---|---|---|---|---|
| `OAI-SearchBot` | جست‌وجوی ChatGPT | گروه مستقل ندارد؛ Rule عمومی `*` اعمال می‌شود | ALLOW برای صفحات عمومی | در انتظار تأیید |
| `GPTBot` | Crawl برای استفاده احتمالی در آموزش مدل‌های OpenAI | گروه مستقل ندارد؛ Rule عمومی `*` اعمال می‌شود | انتخاب مستقل ALLOW یا DISALLOW | **بدون تصمیم؛ مانع مرحله** |
| `ChatGPT-User` | واکشی ناشی از درخواست کاربر؛ نه Crawl خودکار Search؛ ممکن است robots.txt بر آن اعمال نشود | robots.txt کنترل قابل اتکا برای این واکشی تضمین نمی‌کند | سیاست کاربرمحور جداگانه تعیین شود | در انتظار تأیید |
| `PerplexityBot` | جست‌وجوی Perplexity؛ طبق مستندات برای آموزش مدل‌های پایه استفاده نمی‌شود | گروه مستقل ندارد؛ Rule عمومی `*` اعمال می‌شود | ALLOW برای صفحات عمومی | در انتظار تأیید |
| `Perplexity-User` | واکشی به درخواست کاربر؛ برای آموزش استفاده نمی‌شود؛ عموماً robots.txt را نادیده می‌گیرد | robots.txt کنترل قابل اتکایی نیست | تصمیم کاربرمحور مستقل؛ هر کنترل زیرساختی در مرحله 02 بررسی شود | در انتظار تأیید |
| `Claude-SearchBot` | جست‌وجوی وب Claude | گروه مستقل ندارد؛ Rule عمومی `*` اعمال می‌شود | ALLOW برای صفحات عمومی | در انتظار تأیید |
| `Claude-User` | واکشی به درخواست کاربر | گروه مستقل ندارد؛ Rule عمومی `*` اعمال می‌شود | ALLOW/DISALLOW مستقل از Search و Training | در انتظار تأیید |
| `ClaudeBot` | جمع‌آوری محتوا برای استفاده احتمالی در آموزش مدل Anthropic | گروه مستقل ندارد؛ Rule عمومی `*` اعمال می‌شود | انتخاب مستقل ALLOW یا DISALLOW | **بدون تصمیم؛ مانع مرحله** |
| `Googlebot` | Crawl جست‌وجوی عادی Google | تحت Rule عمومی فعلی | سیاست موجود SEO حفظ شود | حفظ وضعیت |
| `Google-Extended` | Product Token برای کنترل آموزش و grounding برخی محصولات AI غیر Search؛ crawler مستقل نیست | Token اختصاصی تعریف نشده؛ Rule عمومی فعلی وجود دارد | تصمیم مستقل برای Training و non-Search grounding | **بدون تصمیم؛ مانع مرحله** |
| کنترل Search generative AI در Search Console | کنترل AI Overviews، AI Mode و تجربه‌های Search | از robots.ts کنترل نمی‌شود | مستقل از Google-Extended و فقط در حساب Search Console بررسی شود | دسترسی/تصمیم مالک لازم است |
| `Bingbot` | Crawl جست‌وجوی عمومی Bing | تحت Rule عمومی فعلی | سیاست موجود SEO حفظ شود | حفظ وضعیت |

## 3. نکات کلیدی مستندات ارائه‌دهندگان

### OpenAI

`OAI-SearchBot` برای Search و `GPTBot` برای جمع‌آوری احتمالی داده آموزش، دو عامل مستقل‌اند. اجازه Search به‌تنهایی اجازه Training نیست. OpenAI می‌گوید اگر هر دو عامل مجاز باشند، ممکن است نتیجه یک Crawl را برای هر دو هدف استفاده کند. `ChatGPT-User` واکشی آغازشده توسط کاربر است، نه عامل تعیین حضور در Search؛ ممکن است robots.txt برای آن اعمال نشود.

### Perplexity

`PerplexityBot` برای نمایش/پیوند سایت در Search است و طبق مستندات رسمی برای Crawl داده جهت آموزش مدل‌های پایه استفاده نمی‌شود. `Perplexity-User` برای واکشی ناشی از درخواست کاربر است، برای آموزش استفاده نمی‌شود و مستندات می‌گویند عموماً robots.txt را نادیده می‌گیرد.

### Anthropic

`ClaudeBot` برای Training، `Claude-SearchBot` برای Search و `Claude-User` برای واکشی کاربرمحور است. صفحه رسمی مورخ 2026-11-04 می‌گوید سیگنال ماشین‌خوان عمومی «عدم استفاده برای آموزش» از 2026-10-30 به‌تدریج در حال پذیرش است؛ قاعده صریحی که مستقیماً `ClaudeBot` را نام ببرد بر سیگنال عمومی اولویت دارد. مرورگر میزبانی‌شده `Claude-Agent` نیز عامل جداگانه‌ای است.

### Google

`Google-Extended` یک Product Token است، نه User-Agent crawler مستقل. بر آموزش و grounding برخی محصولات AI غیر Search اثر دارد و حضور سایت در Google Search یا رتبه‌بندی عادی Search را تغییر نمی‌دهد. کنترل Search generative AI در Search Console جداست. گوگل پشتیبانی از سیگنال ترجیح آموزشی مشترک را برای اوایل 2027 اعلام کرده است؛ چون پشتیبانی آن هنوز در زمان این ممیزی قطعی و فراگیر نیست، در این مرحله پیاده‌سازی نمی‌شود.

### Bing

سیاست `Bingbot` برای Search عمومی حفظ می‌شود. AI Performance در Bing Webmaster Tools معیار جداگانه‌ای برای Citation است، نه معادل Crawl، Ranking، Click یا Referral. صفحه رسمی فهرست Crawlerها در بازبینی فعلی از این محیط متن قابل استخراجی ارائه نکرد؛ بنابراین این سند سیاست جدیدی فراتر از حفظ وضعیت موجود درباره Bing تعیین نمی‌کند.

## 4. رفتار فعلی robots چکاد

فایل مرجع: `frontend/app/robots.ts`

- در حالت Origin معتبر، خروجی یک گروه عمومی `User-agent: *` می‌سازد.
- صفحات عمومی مجازند؛ مسیرهای Portal و APIهای خصوصی مشخص‌شده در کد Disallow می‌شوند.
- برای AI Search، Training یا User-triggered fetcherها گروه مستقل تعریف نشده است.
- در نتیجه عامل‌هایی که از گروه عمومی robots.txt پیروی می‌کنند، Rule عمومی مجازکننده صفحات عمومی را به ارث می‌برند. **این رفتار فعلی نه تأیید آگاهانه مالک برای استفاده آموزشی است و نه opt-out آموزشی.**
- اگر Origin معتبر نباشد، کد برای جلوگیری از انتشار آدرس محلی، Crawl را با `Disallow: /` می‌بندد.
- در ممیزی پایه Rule اختصاصی AI در Nginx/CDN/WAF مشاهده نشد؛ وضعیت Production زنده همچنان نیازمند بررسی است.

### دامنه‌های مشمول

Host اصلی قراردادی مستندشده `chekadschool.ir` بدون `www` است. این سند فعلاً همین Host را Canonical می‌داند. فهرست DNS و تمام زیردامنه‌هایی که محتوای عمومی منتشر می‌کنند از مخزن قابل اثبات نیست. پیش از پیاده‌سازی باید Host inventory واقعی Production تأیید شود؛ robots.txt هر Host در ریشه همان Host ارائه می‌شود.

## 5. ADR-001 — تصمیم آموزش در برابر جست‌وجو

**وضعیت:** PROPOSED / BLOCKED — تأیید مالک دریافت نشده است.

### زمینه

قابل‌کشف بودن محتوای چکاد در AI Search با مجاز بودن استفاده از آن برای آموزش مدل‌ها یک تصمیم واحد نیست. ارائه‌دهندگان برای این کاربردها Agent/Tokenهای جداگانه دارند.

### تصمیم ثبت‌شده

**تصمیم نهایی اتخاذ نشده است.** تا زمان تأیید مالک:
1. برای `GPTBot`، `ClaudeBot` و `Google-Extended` هیچ تصمیم ALLOW/DISALLOW جدیدی ثبت یا پیاده‌سازی نمی‌شود.
2. پیشنهاد ALLOW برای Search crawlerها صرفاً توصیه است.
3. واکشی کاربرمحور از Crawl خودکار و Training تفکیک می‌شود.
4. Rule عمومی فعلی robots بدون تغییر باقی می‌ماند.
5. Rule زیرساختی مبتنی بر User-Agent خام برای دسترسی خصوصی ایجاد نمی‌شود.

### گزینه‌های نیازمند تأیید مالک

- `GPTBot`: ALLOW یا DISALLOW برای استفاده احتمالی محتوای عمومی در آموزش OpenAI.
- `ClaudeBot`: ALLOW یا DISALLOW برای استفاده احتمالی محتوای عمومی در آموزش Anthropic.
- `Google-Extended`: ALLOW یا DISALLOW برای آموزش و grounding محصولات AI غیر Search گوگل.
- Search crawlerها و واکشی‌های کاربرمحور: تأیید یا رد پیشنهادهای جدول بخش 2.
- دامنه‌ها و زیردامنه‌ها: تأیید فهرست تمام Hostهای دارای محتوای عمومی.

### پیامدها

- از تصمیم‌گیری ضمنی درباره مالکیت محتوا جلوگیری می‌شود.
- مرحله 01 تا دریافت تصمیم مالک BLOCKED می‌ماند و مرحله 02 شروع نمی‌شود.
- باقی‌ماندن Rule عمومی فعلی به معنی مسدودشدن Training نیست؛ عامل‌های منطبق با robots.txt همچنان می‌توانند صفحات عمومی را Crawl کنند.

## 6. منابع رسمی بازبینی‌شده — 2026-12-21

- OpenAI — [Overview of OpenAI Crawlers](https://developers.openai.com/api/docs/bots)
- Perplexity — [Perplexity Crawlers](https://docs.perplexity.ai/docs/resources/perplexity-crawlers)
- Anthropic — [Does Anthropic crawl data from the web, and how can site owners block the crawler?](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler) (صفحه مورخ 2026-11-04)
- Google — [Overview of the Google-Extended token](https://developers.google.com/crawling/docs/google-extended)
- Google Search Central — [Control how your content is used for generative AI at Google](https://developers.google.com/search/docs/fundamentals/gen-ai-controls)
- Microsoft Bing — [Which crawlers does Bing use?](https://www.bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0) (در بازبینی فعلی متن صفحه از این محیط قابل استخراج نبود.)

---

**نتیجه:** مستندسازی مرحله انجام شده؛ مرحله 01 تا ثبت تصمیم مالک و تأیید Hostهای مشمول **BLOCKED** است. مرحله 02 آغاز نشده است.
