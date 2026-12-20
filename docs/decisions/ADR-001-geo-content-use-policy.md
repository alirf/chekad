# ADR-001 — سیاست استفاده از محتوای عمومی چکاد در Search و آموزش مدل‌ها

- تاریخ: 2026-12-21
- وضعیت: **ACCEPTED — تصمیم مالک در 2026-12-21 ثبت شد**
- حوزه: GEO، robots.txt و سیاست استفاده از محتوای عمومی
- سند مرجع: [GEO_CRAWLER_POLICY.md](../GEO_CRAWLER_POLICY.md)

## زمینه

قابل‌کشف بودن محتوای عمومی چکاد در AI Search با مجاز بودن استفاده از همان محتوا برای آموزش مدل‌ها یک تصمیم واحد نیست. ارائه‌دهندگان برای Search، واکشی کاربرمحور و Training عامل‌ها یا کنترل‌های جداگانه دارند. اجازه یک Search crawler نباید به‌عنوان اجازه Training تعبیر شود.

## تصمیم

مالک پروژه در تاریخ **2026-12-21** تصمیم گرفت استفاده از محتوای عمومی و منتشرشده Host رسمی `chekadschool.ir` برای هر سه مورد زیر **ALLOW** باشد:
- `GPTBot` برای استفاده احتمالی در آموزش مدل‌های OpenAI.
- `ClaudeBot` برای استفاده احتمالی در توسعه و آموزش مدل‌های Anthropic.
- `Google-Extended` برای آموزش و grounding محصولات AI گوگل خارج از Search.

این مجوز به مسیرهای خصوصی، داده‌های شخصی، Draftها، Previewها، APIهای محافظت‌شده یا فایل‌های فاقد مجوز انتشار تعلق ندارد. پیشنهاد فعلی برای Search crawlerها مطابق Rule عمومی موجود نگه داشته می‌شود؛ User-triggered fetcherها همچنان دسته مستقل‌اند. تغییر کد robots و Gateway به مرحله 02 موکول می‌شود.

## پیامدها

- اجازه استفاده آموزشی/غیر Search به‌صورت آگاهانه و با دامنه روشن ثبت شده است.
- چون سیاست فعلی `User-agent: *` صفحات عمومی را مجاز می‌کند، رفتار فعلی با تصمیم ALLOW سازگار است؛ Ruleهای اختصاصی و محافظت از مسیرهای حساس باید در مرحله 02 پیاده شوند.
- مرحله 02 پس از تکمیل این ADR می‌تواند آغاز شود.

## وضعیت تصمیم‌ها و موارد خارج از مصوبه

| عامل/کنترل | وضعیت ثبت‌شده |
|---|---|
| `GPTBot` | **ALLOW** برای محتوای عمومی منتشرشده روی Host رسمی |
| `ClaudeBot` | **ALLOW** برای محتوای عمومی منتشرشده روی Host رسمی |
| `Google-Extended` | **ALLOW** برای محتوای عمومی منتشرشده روی Host رسمی، در محدوده کاربردهای مستندشده |
| `OAI-SearchBot`، `PerplexityBot` و `Claude-SearchBot` | Rule عمومی فعلی صفحات عمومی را مجاز می‌کند؛ گروه اختصاصی اضافه نشده است |
| User-triggered fetcherها | رفتار ارائه‌دهنده متفاوت است؛ هیچ Rule اختصاصی جدیدی در این مرحله تعریف نشده است |
| دامنه‌های مشمول | Host رسمی `chekadschool.ir`؛ هیچ Host عمومی دیگر در مستندات فعلی ثبت نشده است |

Search Console و Bing Webmaster Tools در این مرحله از طریق حساب مالک پیکربندی نشده‌اند؛ این کار به مرحله انتشار/اتصال ابزارها و دسترسی مالک وابسته است.

## منابع رسمی
- [OpenAI Crawlers](https://developers.openai.com/api/docs/bots)
- [Perplexity Crawlers](https://docs.perplexity.ai/docs/resources/perplexity-crawlers)
- [Anthropic crawler policy](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)
- [Google-Extended](https://developers.google.com/crawling/docs/google-extended)
- [Google Search generative AI controls](https://developers.google.com/search/docs/fundamentals/gen-ai-controls)


## دامنه مصوبه

مصوبه فعلی فقط Host رسمی Canonical یعنی `https://chekadschool.ir` و محتوای عمومی و منتشرشده دارای مجوز را پوشش می‌دهد. Host یا زیردامنه عمومی دیگری در مستندات بررسی‌شده تأیید نشده است؛ هر Host تازه باید پیش از انتشار در فهرست دامنه‌ها ثبت و سیاست آن بررسی شود.
