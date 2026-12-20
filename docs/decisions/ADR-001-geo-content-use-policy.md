# ADR-001 — سیاست استفاده از محتوای عمومی چکاد در Search و آموزش مدل‌ها

- تاریخ: 2026-12-21
- وضعیت: **PROPOSED / BLOCKED — تصمیم مالک دریافت نشده**
- حوزه: GEO، robots.txt و سیاست استفاده از محتوای عمومی
- سند مرجع: [GEO_CRAWLER_POLICY.md](../GEO_CRAWLER_POLICY.md)

## زمینه

قابل‌کشف بودن محتوای عمومی چکاد در AI Search با مجاز بودن استفاده از همان محتوا برای آموزش مدل‌ها یک تصمیم واحد نیست. ارائه‌دهندگان برای Search، واکشی کاربرمحور و Training عامل‌ها یا کنترل‌های جداگانه دارند. اجازه یک Search crawler نباید به‌عنوان اجازه Training تعبیر شود.

## تصمیم

**تصمیم نهایی به تعویق افتاده است؛ این ADR هیچ مجوز یا ممنوعیت تازه‌ای صادر نمی‌کند.**

تا زمان تأیید صریح مالک:
- `GPTBot`، `ClaudeBot` و `Google-Extended` هرکدام به‌صورت مستقل نیازمند انتخاب ALLOW یا DISALLOW هستند.
- پیشنهاد ALLOW برای `OAI-SearchBot`، `PerplexityBot` و `Claude-SearchBot` فقط توصیه است و هنوز سیاست مصوب نیست.
- `ChatGPT-User`، `Perplexity-User` و `Claude-User` به‌عنوان واکشی‌های User-triggered از Search خودکار و Training تفکیک می‌شوند.
- سیاست عمومی فعلی در `frontend/app/robots.ts` تغییر نمی‌کند.
- تنظیمات WAF/CDN، Nginx، Search Console و Bing Webmaster Tools در این ADR تغییر داده نمی‌شوند.

## پیامدها

- از تصمیم‌گیری ضمنی درباره مالکیت و استفاده آموزشی از محتوای سایت جلوگیری می‌شود.
- چون سیاست فعلی `User-agent: *` صفحات عمومی را مجاز می‌کند، وضعیت فعلی opt-out آموزشی نیست؛ این موضوع باید هنگام تصمیم‌گیری مالک در نظر گرفته شود.
- اجرای مرحله 02 تا زمان رفع این وابستگی آغاز نمی‌شود.

## گزینه‌های نیازمند تأیید مالک

| عامل/کنترل | گزینه تصمیم |
|---|---|
| `GPTBot` | ALLOW / DISALLOW |
| `ClaudeBot` | ALLOW / DISALLOW |
| `Google-Extended` | ALLOW / DISALLOW |
| خزنده‌های AI Search | تأیید/رد پیشنهاد ALLOW برای هر عامل |
| واکشی کاربرمحور | تأیید/رد سیاست پیشنهادی به‌صورت مستقل |
| دامنه‌ها و زیردامنه‌ها | فهرست Hostهای مشمول |

## منابع رسمی
- [OpenAI Crawlers](https://developers.openai.com/api/docs/bots)
- [Perplexity Crawlers](https://docs.perplexity.ai/docs/resources/perplexity-crawlers)
- [Anthropic crawler policy](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)
- [Google-Extended](https://developers.google.com/crawling/docs/google-extended)
- [Google Search generative AI controls](https://developers.google.com/search/docs/fundamentals/gen-ai-controls)
