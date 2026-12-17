# گزارش ممیزی پایه سئوی فنی چکاد

- تاریخ ممیزی: 2026-12-18
- مخزن: [alirf/chekad](https://github.com/alirf/chekad)
- شاخه: `main`
- Commit مبنا: [`53e88c3e87cc7d710ab5eed04a1961301296db55`](https://github.com/alirf/chekad/commit/53e88c3e87cc7d710ab5eed04a1961301296db55)
- نقشه‌راه مبنا: [`docs/SEO_IMPLEMENTATION_ROADMAP.md`](../SEO_IMPLEMENTATION_ROADMAP.md)
- نتیجه: ممیزی مرحله 00 تکمیل شد. این سند فقط وضعیت موجود را ثبت می‌کند؛ هیچ کد اجرایی، Migration، داده یا تنظیم Production در این مرحله تغییر نکرده است.

## 1. روش و دامنه ممیزی

- نسخه کامل نقشه‌راه از `main` خوانده شد؛ جدول وضعیت و شرح/خروجی/معیار پذیرش مرحله 00 مبنا قرار گرفت.
- شاخه، Commit جاری، Commitهای اخیر، درخت کامل Git (316 ورودی، بدون truncation)، ساختار Routeهای Next.js، فایل‌های کلیدی Frontend، Gateway، سرویس‌های FastAPI، مدل‌ها، Endpointها، Migrationها، تست‌ها و Workflowهای GitHub Actions بررسی شدند.
- بررسی کد از روی فایل‌های ثبت‌شده در Commit مبنا انجام شد؛ وضعیت HTML واقعی روی دامنه Production قابل سنجش نبود، چون در مخزن دامنه Production قابل اتکا/مستقرشده معرفی نشده و `PUBLIC_SITE_ORIGIN` پیش‌فرض محلی است.
- این ممیزی جایگزین Crawl زنده، تست مرورگر روی Production یا بررسی دیتابیس/Volume واقعی نیست.

## 2. وضعیت Git و CI در زمان ممیزی

- شاخه پیش‌فرض و شاخه بررسی‌شده: `main`.
- HEAD: `53e88c3e87cc7d710ab5eed04a1961301296db55`.
- آخرین Commit: `docs(seo): include Konkur tracks and three exam groups`، ثبت‌شده در 2026-12-17T22:41:45Z.
- سه Commit اخیر پیش از ممیزی، افزودن نقشه‌راه، گسترش مرکز منابع و اضافه‌کردن مسیر آموزشی کنکور/سه گروه آزمایشی به نقشه‌راه بوده‌اند.
- Branch protection برای `main` فعال نیست (فیلد `protected=false` در پاسخ GitHub).
- Workflow اجراشده برای HEAD بالا: [CHEKAD quality checks، run #317](https://github.com/alirf/chekad/actions/runs/50175481731)، رویداد push، نتیجه نهایی `success`.
- پنج Job این Run همگی موفق بودند:
  - Frontend lint, types and production build
  - Production TLS gateway configuration
  - PostgreSQL concurrency and mentorship end-to-end tests
  - Authentication API tests and migrations
  - Application API tests and migrations
- Combined commit statuses آرایه خالی بود؛ نتیجه CI از خود Workflow Run و Jobها تأیید شد.
- Workflow مستقل Content and People API در تغییرات مستنداتی این Commit اجرا نشده است؛ Trigger آن فقط تغییرات `services/content/**`، `services/people/**` یا فایل Workflow خودش است. بنابراین موفقیت تست‌های Content/People را از Run فوق نتیجه نمی‌گیریم.

## 3. معماری و مالکیت داده

| بخش | مسیرهای اصلی | مالک داده و مسئولیت |
|---|---|---|
| Frontend | `frontend/app`, `frontend/components`, `frontend/lib` | Next.js App Router؛ صفحات عمومی، پنل‌ها و مصرف API |
| Gateway | `gateway/nginx.conf`, `gateway/nginx.production.conf` | Nginx؛ Reverse proxy، مسیرهای API و پیکربندی TLS |
| Auth Service | `services/auth` | هویت، نشست و احراز هویت مدیر/دانش‌آموز/منتور/مدرس |
| Application Service | `services/application` | درخواست‌های منتورینگ/تدریس، تخصیص، پیام، گزارش، برنامه، فاکتور و داده دانش‌آموز |
| People Service | `services/people` | پروفایل Mentor، Tutor و طبقه‌بندی مسیر مشاوره |
| Content Service | `services/content` | SitePage، Article، Exam، آزمون آنلاین و رسانه |
| Database | PostgreSQL 16، چهار DB منطقی | داده‌های هر سرویس در مالکیت همان سرویس |
| Media | Volume با نام `chekad_media`، مسیر `/data/media` در Content Service | فایل‌های رسانه‌ای Content؛ مستقل از Volume دیتابیس |

Gateway پیشوندهای `/api/auth`، `/api/application`، `/api/people` و `/api/content` را به سرویس متناظر هدایت می‌کند. در Production، ترافیک API باید از Nginx عبور کند؛ Rewriteهای داخلی Next.js برای Production غیرفعال می‌شوند.

**قاعده حفظ داده:** این ممیزی هیچ فرمان Docker، Migration، عملیات دیتابیس، حذف فایل، پاک‌سازی Volume یا Backup/Restore اجرا نکرد. هیچ داده‌ای به Production اضافه یا حذف نشد.

## 4. موجودی Routeهای Frontend

### 4.1. صفحات عمومی

| Route | مسیر آموزشی/گروه | داده/منبع | رندر اولیه و وضعیت SEO مشاهده‌شده |
|---|---|---|---|
| `/` | صفحه عمومی؛ معرفی المپیاد | محتوای ثابت Frontend؛ افراد از People | Server Component؛ Metadata ثابت؛ بخش افراد Client-fetch |
| `/about` | عمومی | محتوای ثابت و امکان CMS override | پوسته Server؛ CMS override پس از Hydration |
| `/contact` | عمومی | محتوای ثابت | صفحه Server |
| `/privacy` | عمومی | محتوای ثابت | صفحه Server |
| `/terms` | عمومی | محتوای ثابت | صفحه Server |
| `/olympiads/physics` | olympiad / physics | محتوای ثابت؛ فهرست Mentor از People | Server؛ فهرست افراد Client-fetch؛ CMS override |
| `/olympiads/computer` | olympiad / computer | محتوای ثابت؛ فهرست Mentor از People | Server؛ فهرست افراد Client-fetch؛ CMS override |
| `/mentorship` | فعلاً المپیاد | محتوای ثابت؛ افراد از People | Server؛ فهرست افراد Client-fetch؛ CMS override |
| `/mentorship/apply` | physics/computer در فرم فعلی | Application/Auth | Server Component با فرم تعاملی؛ `force-dynamic` |
| `/tutoring` | physics/computer | People و Application | Server Component؛ `force-dynamic`؛ فهرست مدرس‌ها Client-fetch |
| `/tutoring/[id]` | physics/computer | People `GET /tutors/{id}` | Dynamic Server Route؛ `generateMetadata` داده مدرس را از People می‌خواند |
| `/blog` | فعلاً بدون Taxonomy مسیر | Content `GET /articles` | پوسته Server؛ `EditorialList` با Client-fetch |
| `/blog/[slug]` | فعلاً بدون Taxonomy مسیر | Content `GET /articles/{slug}` | کل Route با `use client`؛ متن مقاله بعد از Fetch مرورگر |
| `/exams` | olympiad / physics, computer | Content `GET /exams` | پوسته Server؛ `EditorialList` با Client-fetch |
| `/exams/[slug]` | المپیاد در Metadata فعلی | API جزئیات وجود ندارد | Server Component، اما Placeholder؛ `generateMetadata` عمومی و غیرمبتنی بر رکورد |
| `/pages/[slug]` | وابسته به محتوای CMS | Content `GET /pages/{slug}` | کل Route با `use client`؛ محتوا و Metadata پس از Fetch مرورگر |

صفحات ثابت اطلاعاتی و معرفی در HTML اولیه از کد Server Component قابل ارائه‌اند؛ با این حال CMS override آن‌ها پس از Hydration اجرا می‌شود و محتوای CMS در HTML اولیه تضمین نشده است. همین تفکیک درباره پوسته لیست مقاله/آزمون و داده‌های Client-fetch برقرار است.

### 4.2. مسیرهای ورود و احراز هویت

- دانش‌آموز: `/login`، `/register`، `/verify`
- مدیریت: `/admin/login`
- منتور: `/mentor/login`
- مدرس: `/teacher/login`

### 4.3. مسیرهای خصوصی/پنل

- دانش‌آموز: `/dashboard`، `/dashboard/calendar`، `/dashboard/classes`، `/dashboard/exams`، `/dashboard/exams/[examId]`، `/dashboard/invoices`، `/dashboard/messages`، `/dashboard/notifications`، `/dashboard/reports`، `/dashboard/requests`، `/dashboard/weekly-plan`
- منتور: `/mentor`، `/mentor/messages`، `/mentor/reports`، `/mentor/weekly-plan`
- مدرس: `/teacher`، `/teacher/messages`، `/teacher/weekly-plan`
- مدیریت: `/admin`، `/admin/assignments`، `/admin/content`، `/admin/exam-registrations`، `/admin/exams`، `/admin/invoices`، `/admin/mentor-accounts`، `/admin/messages`، `/admin/reports`، `/admin/retention`، `/admin/teacher-accounts`

این مسیرها نباید در Sitemap عمومی قرار بگیرند. وجود/کفایت کنترل دسترسی در Layoutها و رفتار Redirect در Runtime باید در مراحل امنیت/تست با محیط اجرایی نیز بررسی شود؛ این ممیزی صرفاً Route Registry و ساختار کد را ثبت می‌کند.

## 5. ماتریس مسیر آموزشی و پنج گروه هدف

| مسیر هدف | Route فعلی | داده/فیلد موجود | شکاف تأییدشده |
|---|---|---|---|
| المپیاد فیزیک | `/olympiads/physics` | Content Exam.field=`physics`؛ People MentorTrack=`physics_olympiad`؛ Tutor.field=`physics` | Article و CMS فاقد track/field مشترک؛ Exam فاقد track مستقل |
| المپیاد کامپیوتر | `/olympiads/computer` | Content Exam.field=`computer`؛ People MentorTrack=`computer_olympiad`؛ Tutor.field=`computer` | همان شکاف مدل مشترک Article/CMS و track آزمون |
| کنکور انسانی | ندارد | People MentorTrack فقط `entrance_exam` عمومی | Field انسانی، Route، Tutor، محتوای آزمون/مقاله و Taxonomy اختصاصی وجود ندارد |
| کنکور ریاضی | ندارد | People MentorTrack فقط `entrance_exam` عمومی | Field ریاضی، Route، Tutor، محتوای آزمون/مقاله و Taxonomy اختصاصی وجود ندارد |
| کنکور تجربی | ندارد | People MentorTrack فقط `entrance_exam` عمومی | Field تجربی، Route، Tutor، محتوای آزمون/مقاله و Taxonomy اختصاصی وجود ندارد |

نکات مهم:

- در Content Service، `ExamInput.field` فقط `physics` و `computer` را می‌پذیرد.
- مدل Student در Application Service نیز `field` را با دامنه فعلی فیزیک/کامپیوتر تعریف کرده است؛ تغییر آن نباید بدون بررسی جریان ثبت‌نام و آزمون انجام شود.
- People Service در Migration `people_0004` سه MentorTrack از جمله `entrance_exam` را seed کرده است. این مقدار فقط یک برچسب مسیر مشاوره است و معادل تفکیک سه گروه کنکور یا Taxonomy `track + field` نیست.
- Tutor فعلاً فقط یک `field` اجباری دارد و مسیر/گروه کنکور را مدل نمی‌کند.
- Article، SitePage و Exam هنوز قرارداد مشترک `track` و `field` مطابق بخش 2.4 نقشه‌راه ندارند.
- هیچ صفحه، خدمت، پروفایل یا محتوای واقعی برای سه گروه کنکور در این ممیزی ساخته یا فرض نشده است.

## 6. Content Service: مدل، API و چرخه محتوا

### مدل‌های موجود

- `SiteContent`: تنظیمات Key/Value سایت.
- `SitePage`: slug، title، description، content، sections، layout، image_url، seo_title، seo_description، status، updated_at.
- `Article`: slug، title، excerpt، body، category، tags، cover_image_url، status، published_at، updated_at.
- `Exam`: slug، title، description، field، stage، starts_at، duration_minutes، registration_url، status، cover_image_url، results_published، updated_at.
- `ExamRegistration`، `ExamQuestion`، `ExamAttempt` و `ExamAnswer`: چرخه ثبت‌نام و آزمون آنلاین.

### APIهای عمومی موجود

- `GET /pages` و `GET /pages/{slug}`؛ فقط صفحات Published.
- `GET /articles` و `GET /articles/{slug}`؛ فقط مقالات Published.
- `GET /exams`؛ فهرست آزمون‌های غیر Draft، با فیلترهای محدود field/status.
- `GET /media/{filename}`؛ ارائه فایل رسانه با نام تصادفی و Headerهای امنیتی.

### APIهای مدیریتی و رسانه

- CRUD صفحات: `/admin/pages`
- CRUD مقالات: `/admin/articles`
- CRUD آزمون‌ها: `/admin/exams`
- بارگذاری تصویر: `POST /admin/media`؛ فقط JPEG/PNG/WebP، سقف 5 MiB، بررسی امضای باینری؛ ذخیره در `MEDIA_DIR` و URL رسانه داخلی.
- مدیریت سؤال و تصحیح آزمون آنلاین در مسیرهای `/admin/exams/{exam_id}/questions` و `/admin/exams/{exam_id}/attempts...`.

### شکاف‌ها و مرزهای امنیتی

- Endpoint عمومی `GET /exams/{slug}` در فهرست Routeهای Content وجود ندارد؛ جزئیات عمومی آزمون پیاده‌سازی نشده است.
- Article فاقد SEO title/description، canonical، robots/index policy، OG image مستقل، author و track/field است.
- Exam نیز SEO fields، track مستقل، سال/نوبت و metadata کامل ندارد.
- SitePage فقط SEO title و description محدود دارد؛ Canonical، robots/index policy و OG image مستقل ندارد.
- در مدل‌ها Resource/Book/PDF، Question/QuestionSet عمومی و Taxonomy درس/مبحث وجود ندارد.
- Media upload برای تصویر است و Alt/Caption/مجوز فایل/رابطه Resource در مدل مستقل مدیریت نمی‌شود.
- `ExamQuestion.correct_answer`، `ExamAnswer` و Attemptها داده‌های آزمون آنلاین‌اند؛ این‌ها نباید به API عمومی یا بانک سؤال عمومی متصل شوند.

## 7. People Service: مدل، API و چرخه پروفایل

### مدل‌ها

- `Mentor`: اطلاعات شخصی/حرفه‌ای، field nullable، وضعیت، is_public و ارتباط چندبه‌چند با `MentorTrack`.
- `MentorTrack`: کد، برچسب و ترتیب.
- `Tutor`: field اجباری، تخصص، تجربه، bio، تحصیلات، اطلاعات تدریس، نمونه تدریس، وضعیت و is_public.

### APIهای عمومی

- `GET /mentors/search` با فیلتر، جست‌وجو و صفحه‌بندی.
- `GET /mentors` و `GET /mentors/{person_id}`؛ فقط پروفایل‌های active/public.
- `GET /tutors` و `GET /tutors/{person_id}`؛ فقط پروفایل‌های active/public.

### APIهای مدیریتی

- CRUD منتورها: `/admin/mentors`
- CRUD مدرسان: `/admin/tutors`

Frontend فهرست افراد را از طریق Client Componentها دریافت می‌کند. برای مدرس، Route جزئیات `/tutoring/[id]` وجود دارد و Metadata در Server از People خوانده می‌شود. برای Mentor، Route مستقل جزئیات در App Router مشاهده نشد.

## 8. سرویس‌های Application و Auth

- Application مالک درخواست منتورینگ/تدریس، Student record، Offer، Assignment، برنامه هفتگی، گزارش، پیام، تقویم و Invoice است.
- این داده‌ها محتوای عمومی SEO نیستند؛ نباید به Sitemap یا صفحات عمومی راه یابند.
- Auth مالک هویت و نشست‌ها است و باید از مرز داده محتوایی عمومی جدا بماند.
- هیچ داده دانش‌آموزی، پیام، فاکتور، پاسخ آزمون یا داده خصوصی نباید در HTML عمومی، Metadata یا Structured Data درج شود.

## 9. Migrationها و تست‌های موجود

| سرویس | Migrationهای ثبت‌شده در Git | تست‌های موجود |
|---|---:|---|
| Auth | 5 نسخه، `0001_initial` تا `0005_student_verification` | `tests/test_student_auth.py`، `tests/conftest.py` |
| Application | 9 نسخه، `0001_initial` تا `0009_application_offers` | `test_migrations.py`، `test_postgres_mentorship_workflow.py`، `test_public_applications.py`، `test_student_portal.py` |
| People | 5 نسخه، `0001_initial` تا `0005_tutor_teaching_profiles` | `tests/test_profiles_api.py` |
| Content | 5 نسخه، `0001_initial` تا `0005_online_exams` | `tests/test_editorial_api.py` |

- مجموع Migrationهای موجود: 24 فایل نسخه‌دار.
- CI برای Auth/Application و PostgreSQL workflow تست‌ها و Migrationها را اجرا می‌کند.
- Workflow مستقل Content/People در مسیرهای خود تست Migration و pytest دارد؛ در Run مربوط به Commit مبنا به دلیل تغییر مستندات اجرا نشده است.
- در این نوبت اجرای محلی pytest، npm، Docker یا Migration انجام نشد؛ تغییر کد اجرایی نداشتیم و دسترسی به محیط محلی/Production در این ممیزی فراهم نبود. موفقیت تست محلی ادعا نمی‌شود.

## 10. Metadata، SSR، Sitemap و Robots

### موارد مشاهده‌شده

- Root Layout در `frontend/app/layout.tsx`، `lang="fa"` و `dir="rtl"` را تنظیم می‌کند.
- Root Metadata دارای title template، description، applicationName، Open Graph و Twitter card است.
- صفحه خانه، فهرست آزمون و صفحه تدریس Metadata ایستا دارند.
- `/exams/[slug]`، `generateMetadata` دارد اما Metadata عمومی/Placeholder است.
- `/tutoring/[id]`، `generateMetadata` مبتنی بر داده واقعی Tutor دارد.
- صفحات Client-fetch محتوای خود را در HTML اولیه تضمین نمی‌کنند.
- هیچ فایل/Route با نام‌های `sitemap.ts`، `robots.ts` یا `robots.txt` در درخت Git مبنا مشاهده نشد.
- Canonical، `metadataBase` و سیاست مرکزی noindex برای پنل‌ها در فایل‌های ممیزی‌شده مشاهده نشد.

### محدودیت تأیید

- HTML اولیه واقعی، Status Code روی دامنه Production، Headerهای واقعی، Redirectهای CDN/DNS و وضعیت ایندکس موتور جست‌وجو در این مرحله قابل تأیید نبود.
- نبود فایل Sitemap/Robots در مخزن به معنی بررسی نکردن تنظیم احتمالی خارج از مخزن یا CDN نیست؛ آن بخش نیازمند دسترسی محیط Production است.

## 11. Gateway، Docker و حفظ داده

- Compose چهار Migration Job مستقل دارد و DB منطقی مجزا برای سرویس‌ها تعریف می‌کند.
- Volumeهای `postgres_data` و `chekad_media` در Compose تعریف شده‌اند.
- Backup scripts در `infra/backup` وجود دارند.
- Nginx دو پیکربندی توسعه و Production دارد.
- CI پیکربندی TLS و Compose Production را با گواهی آزمایشی موقت در محیط CI بررسی می‌کند؛ این کار به Production مربوط نیست.
- هیچ عملیات حذف، recreate، reset، prune، downgrade یا restore اجرا نشد.

## 12. Workflowها و دستورات تست

### Workflowهای موجود

- `.github/workflows/frontend-ci.yml`: ESLint، TypeScript، Next.js production build، تست Auth/Application، تست PostgreSQL و اعتبارسنجی Gateway/TLS.
- `.github/workflows/application.yml`: تست Application و Migration.
- `.github/workflows/content-people.yml`: تست Content و People و Migration؛ فقط با تغییر مسیرهای مرتبط فعال می‌شود.

### دستورات CI قابل اتکا

- Frontend: `npm install --no-audit --no-fund`، `npm run lint`، `npm run typecheck`، `npm run build`.
- Auth/Application/People/Content: `pip install -r requirements-dev.txt`، `alembic upgrade head` و `pytest -q` یا `python -m pytest -q` مطابق Workflow.
- Application PostgreSQL: `alembic upgrade head` و `pytest -q tests/test_postgres_mentorship_workflow.py`.
- Gateway: اعتبارسنجی Compose و `nginx -t` در هر دو پیکربندی.

### اختلاف مستندات

`frontend/API_STATUS.md` در ابتدای فایل نسخه‌های قدیمی Next.js 14.2.5، React 18.3.1 و TypeScript 5.5 را معرفی می‌کند؛ در حالی که `frontend/package.json` فعلی Next.js 16.4.6، React 19.3.1 و TypeScript 6.0.3 را ثبت کرده است. بخش‌های بعدی API_STATUS بخشی از ارتقا را توضیح می‌دهند، اما سربرگ Runtime stack با وضعیت واقعی ناسازگار است. این مورد برای اصلاح مستندات در مرحله مناسب ثبت شد و در مرحله 00 دست‌کاری نشد.

## 13. مشکلات تأییدشده، احتمالی و وابستگی‌ها

### شکاف‌های تأییدشده

1. نبود Sitemap و Robots قابل مشاهده در مخزن.
2. نبود Canonical و metadataBase مرکزی قابل مشاهده.
3. Client-fetch بودن صفحه جزئیات مقاله و CMS و فهرست‌های Article/Exam.
4. Placeholder بودن صفحه جزئیات آزمون و نبود API عمومی جزئیات Exam.
5. ناقص بودن فیلدهای SEO در Article/Exam و مدل‌های مشترک.
6. نبود Resource/Book/PDF و بانک سؤال عمومی مستقل.
7. نبود Route و Taxonomy داده‌محور برای سه گروه کنکور.
8. نبود Route جزئیات Mentor در Frontend.
9. ناهمگامی سربرگ نسخه‌ها در `frontend/API_STATUS.md`.

### موارد نیازمند بررسی تکمیلی

- وضعیت noindex و کنترل دسترسی Routeهای پنل در Runtime.
- HTTP status واقعی برای CMS slug ناموجود و Exam slug نامعتبر.
- رندر HTML اولیه و Headerهای واقعی روی دامنه Production.
- Canonical/Redirectهای اعمال‌شده بیرون از مخزن.
- داده‌ها و Migration revision جاری دیتابیس‌های واقعی؛ از روی فایل Migration نمی‌توان وضعیت اعمال‌شده روی DB زنده را استنتاج کرد.
- رسانه‌های موجود و سیاست Backup/Retention واقعی Volumeها؛ در این ممیزی محتویات Volume خوانده نشدند.
- وضعیت واقعی انتشار/مجوز پروفایل‌ها و صحت محتوای موجود؛ این ممیزی محتوای اشخاص را راستی‌آزمایی نکرد.

### وابستگی‌های بین مراحل

- مرحله 01 (دامنه و Origin معتبر) پیش‌نیاز Canonical، OG absolute URL، Sitemap و انتشار Production است.
- مرحله 02 (Route Registry و Redirect) باید پیش از تثبیت Canonical و سیاست URL مراحل محتوایی مبنا باشد.
- مرحله 03 (قرارداد مرکزی SEO) پیش‌نیاز یکپارچه صفحات CMS، Article، Exam، Mentor و Tutor است.
- مراحل 04 تا 07 به ترتیب مالکیت داده Content/People و قرارداد SEO مرحله 03 وابسته‌اند.
- مرحله 08 باید مستقل از ExamQuestion/ExamAnswer بماند؛ این یک مرز امنیتی و داده‌ای قطعی است.
- مرحله 09 به Taxonomy، قرارداد SEO و مدیریت Media نیاز دارد. چون مرحله 10 در شماره‌گذاری فعلی پس از 09 آمده اما فایل/ضمیمه منابع به زیرساخت Media وابسته است، پیشنهاد می‌شود در اجرای مرحله 09 فقط قرارداد Resource تثبیت شود و هر قابلیت وابسته به Media پس از آماده‌شدن خروجی مرحله 10 تکمیل گردد؛ یا ترتیب 09/10 با مستندکردن وابستگی بازنگری شود. شماره‌ها در این ممیزی تغییر نکرده‌اند.
- مراحل 11 تا 14 به داده‌های واقعی، Routeهای تثبیت‌شده و سیاست URL وابسته‌اند.
- مرحله 15 باید پس از مشخص‌شدن الگوی رندر و Revalidation صفحات اجرا شود.
- دسترس‌پذیری مرحله 16 و امنیت مرحله 17 بهتر است به‌عنوان معیارهای پیوسته در مراحل UI/API نیز لحاظ شوند؛ مرحله 17 باید پیش از بازکردن دسترسی عمومی گسترده Gate شود.
- مرحله 18 پس از شکل‌گیری صفحات و Sitemap واقعی می‌تواند Crawl/Regression جامع انجام دهد.
- مرحله 19 نیازمند دامنه، HTTPS، دسترسی Production و Search Console واقعی است.
- مرحله 20 به تکمیل مراحل اجرایی و تثبیت گردش‌کار پنل وابسته است.

## 14. تصمیم‌های اجرایی برای مراحل بعدی

- فعلاً معماری چندسرویسی حفظ شود؛ مالکیت داده بین Content، People، Application و Auth جابه‌جا نشود.
- هیچ مدل/Route کنکوری پیش از تعیین قرارداد Taxonomy و دامنه واقعی خدمات اضافه نشود.
- Article/Exam/People/CMS موجود توسعه یابند؛ مدل تکراری برای قابلیت موجود ساخته نشود.
- آزمون آنلاین محرمانه از Question Bank عمومی مستقل بماند.
- هیچ محتوای واقعی، رزومه، مدال، مقاله، آزمون، سؤال، پاسخ، کتاب یا PDF به Production اضافه نشود.
- تغییرات هر مرحله فقط در محدوده همان مرحله و با Migration سازگار با داده‌های فعلی انجام شوند.

## 15. نتیجه پذیرش مرحله 00

- [x] شاخه، Commit، Commitهای اخیر و CI بررسی شدند.
- [x] ساختار Frontend، Gateway و چهار سرویس مرور شد.
- [x] Routeهای عمومی، احراز هویت و خصوصی استخراج و دسته‌بندی شدند.
- [x] مدل‌ها، Migrationها و APIهای Content و People بررسی شدند.
- [x] جریان Article، Exam، CMS، Profile و Media از Frontend تا مالک API دنبال شد.
- [x] وضعیت SSR/Client-fetch و Metadata بر اساس کد ثبت شد.
- [x] پنج گروه هدف و شکاف‌های کنکور مستند شدند.
- [x] تست‌ها، Workflowها و محدودیت‌های اجرای محلی/Production ثبت شدند.
- [x] وابستگی‌ها و مورد بالقوه ترتیب Media/Resource ثبت شدند.
- [x] هیچ کد اجرایی، Migration، داده یا Volume تغییر نکرد.

**وضعیت مرحله 00: DONE.** معیارهای ممیزی و مستندسازی تکمیل شده‌اند. محدودیت‌های نیازمند Production در بخش 13 ثبت شده‌اند و مانع تکمیل ممیزی پایه نیستند.
