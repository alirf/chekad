# قرارداد Query فهرست‌های عمومی چکاد

این سند قرارداد URLهای فهرست عمومی و نگاشت آن‌ها به APIهای داخلی را ثبت می‌کند. پارامترهای عمومی URL با سیاست مشترک `normalizePublicListQuery` در `frontend/lib/public-seo.ts` اعتبارسنجی و مرتب می‌شوند. پارامترهای ناشناخته، تکراری، خالی، نامعتبر یا دارای مقدار پیش‌فرض حذف می‌شوند؛ اولین مقدار پارامتر تکراری ملاک است. تغییر URL نرمال‌شده با پاسخ Redirect دائمی `308` اعمال می‌شود.

## سیاست مشترک SEO

- URL اصلی هر فهرست بدون Query، Canonical است؛ فیلتر، جست‌وجو و صفحه‌بندی URL مستقل ایندکس‌پذیر ایجاد نمی‌کند.
- هر Query باقی‌مانده در مسیر عمومی معتبر با `X-Robots-Tag: noindex, follow` و متادیتای صفحه با سیاست Noindex پوشش داده می‌شود.
- URLهای فیلترشده و صفحه‌بندی‌شده در Sitemap ساخته نمی‌شوند. Sitemap فقط مسیرهای Canonical مستقل را می‌پذیرد و URL دارای Query را رد می‌کند.
- Sort عمومی فعلاً پشتیبانی نمی‌شود؛ `sort` و هر پارامتر ناشناخته حذف می‌شوند. ترتیب نتایج در API ثابت و مستند است.
- `page=1`، مقدار خالی، مقدار نامعتبر، مقدار تکراری اضافی و پارامترهای Tracking حذف می‌شوند. پارامترهای Next مانند `_rsc` فقط برای انتقال داخلی حفظ می‌شوند و جزو فیلتر عمومی نیستند.
- پارامتر `page_size` در URL عمومی پشتیبانی نمی‌شود؛ اندازه صفحه توسط UI تعیین می‌شود. APIهای داخلی اندازه صفحه را با سقف مشخص می‌پذیرند.

## قرارداد مسیرهای فهرست عمومی

| مسیر | پارامترهای مجاز URL | اندازه صفحه UI | ترتیب نتایج |
|---|---|---:|---|
| `/blog` | `q`, `category`, `track`, `field`, `page` | 12 | `published_at DESC, id DESC` |
| `/exams` | `q`, `track`, `field`, `status`, `page` | 12 | `id DESC` |
| `/questions` | `q`, `track`, `field`, `subject_id`, `topic_id`, `topic`, `difficulty`, `question_type`, `page` | 20 | `updated_at DESC, id DESC` |
| `/question-sets` | `q`, `track`, `field`, `subject_id`, `topic_id`, `difficulty`, `page` | 20 | `updated_at DESC, id DESC` |
| `/resources` | `q`, `resource_kind`, `page` | 20 | `updated_at DESC, id DESC` |
| `/resources/{track}/{field}/categories/{categoryPath}` | `q`, `resource_kind`, `year`, `stage`, `topic_id`, `level`, `audience`, `round`, `language`, `author`, `publisher`, `exam_organization`, `page` | 20 | `updated_at DESC, id DESC` |
| `/resources/{track}/{field}/past-exams` | `q`, `year`, `stage`, `topic_id`, `level`, `audience`, `round`, `language`, `author`, `publisher`, `exam_organization`, `page` | 20 | `updated_at DESC, id DESC` |
| `/mentorship` | `q`, `mentor_track`, `page` | 12 | `id ASC` |
| `/tutoring` | `q`, `field`, `page` | 12 | `id ASC` |

صفحات `/resources/{track}` و `/resources/{track}/{field}` فقط Landing/Taxonomy هستند و Query فیلتر عمومی ندارند؛ هر پارامتر Query در آن‌ها حذف می‌شود. جزئیات منبع و پروفایل‌ها مسیرهای مستقل‌اند و قرارداد Query فهرست را به ارث نمی‌برند.

### مقادیر کنترل‌شده

- `track`: فقط `olympiad` یا `konkur`؛ ترکیب `track` و `field` باید با هم سازگار باشد.
- `field`: فیزیک و کامپیوتر برای المپیاد؛ علوم انسانی، ریاضی و علوم تجربی برای کنکور. در `/tutoring` فقط `physics` و `computer` معتبرند.
- `mentor_track`: فقط `entrance_exam`, `physics_olympiad`, `computer_olympiad`.
- `status` آزمون: `registering`, `published`, `upcoming`, `closed`, `completed`.
- `resource_kind`: `book`, `pdf`, `handout`, `sample_question`, `problem_set`, `past_exam`, `past_exam_answer`, `solution`. این پارامتر در مسیر `past-exams` پذیرفته نمی‌شود چون نوع منبع در خود مسیر تثبیت شده است.
- `difficulty`: `introductory`, `intermediate`, `advanced`.
- `question_type`: `short_answer`, `multiple_choice`, `calculation`, `proof`, `other`.
- شناسه‌های `subject_id` و `topic_id` باید عدد صحیح مثبت باشند و ارتباط آن‌ها در API با Taxonomy فعال اعتبارسنجی می‌شود.
- `year` باید بین ۱۳۰۰ و ۲۲۰۰ باشد.

## نرمال‌سازی Search

در جست‌وجوی عمومی، Unicode با NFKC نرمال می‌شود؛ حروف عربی متناظر به فارسی تبدیل می‌شوند؛ اعراب و کشیده حذف می‌شوند؛ نیم‌فاصله و اتصال‌نامرئی به فاصله تبدیل می‌شوند؛ فاصله‌های متوالی به یک فاصله تبدیل و ابتدا/انتها Trim می‌شود؛ مقایسه بدون حساسیت به بزرگی/کوچکی حروف انجام می‌شود. طول `q` در مسیرهای Blog، Mentorship و Tutoring حداکثر ۱۰۰ نویسه و در Exams، Questions و Resources حداکثر ۱۲۰ نویسه است.

سرویس Content و People همین قواعد را روی مقدار جست‌وجو و عبارت SQL مقایسه به‌کار می‌برند. Wildcardهای `%` و `_` در ورودی کاربر Escape می‌شوند تا عبارت جست‌وجو به الگوی SQL ناخواسته تبدیل نشود.

## قرارداد API و صفحه‌بندی

### Content Service

- `GET /articles?archive=true`: `q`, `category`, `track`, `field`, `offset`, `limit`; سقف `offset=100000` و `limit=50`. پاسخ شامل `items`, `total`, `offset`, `limit`, `page`, `page_size`, `pages`, `categories` است.
- `GET /exams`: `track`, `field`, `status`, `q`, `page`, `page_size`; سقف `page_size=100` و Offset محاسبه‌شده حداکثر ۱۰۰٬۰۰۰.
- `GET /questions`: `track`, `field`, `subject_id`, `topic_id`, `topic`, `difficulty`, `question_type`, `q`, `page`, `page_size`; سقف `page_size=100` و Offset حداکثر ۱۰۰٬۰۰۰.
- `GET /question-sets`: `track`, `field`, `subject_id`, `topic_id`, `difficulty`, `q`, `page`, `page_size`; همان سقف صفحه‌بندی بانک سؤال.
- `GET /resources`: `track`, `field`, `category_id`, `topic_id`, `resource_kind`, `year`, `stage`, `level`, `audience`, `round`, `language`, `author`, `publisher`, `exam_organization`, `q`, `page`, `page_size`; سقف `page_size=100` و Offset حداکثر ۱۰۰٬۰۰۰.

### People Service

- `GET /mentors/search`: `field`, چند مقدار `mentor_tracks`, `q`, `offset`, `limit`; سقف `limit=100` و `offset=100000`؛ پاسخ شامل `items`, `total`, `facets`, `offset`, `limit`, `page`, `page_size`, `pages` است.
- `GET /tutors/search`: `field`, `q`, `offset`, `limit`; سقف `limit=100` و `offset=100000`؛ پاسخ شامل `items`, `total`, `offset`, `limit`, `page`, `page_size`, `pages` است.
- مسیرهای سازگاری قدیمی `GET /mentors` و `GET /tutors` حداکثر ۱۰۰ مورد با ترتیب ID پایدار برمی‌گردانند. فهرست‌های UI و استخراج Sitemap از Endpointهای جست‌وجوی صفحه‌بندی‌شده استفاده می‌کنند.

در APIهای صفحه‌بندی‌شده، صفحه خارج از تعداد نتایج، آرایه خالی همراه با `total` واقعی برمی‌گرداند. Offset عمیق‌تر از حد مجاز یا Limit بالاتر از سقف با HTTP 422 رد می‌شود. صفحات Next.js برای صفحه‌ای که از تعداد صفحات واقعی بیشتر باشد، 404 نمایش می‌دهند.

## تست‌های قرارداد

- `frontend/lib/public-seo.test.ts`: Canonical/Noindex، پارامترهای مجاز و ناشناخته، ترتیب پایدار Query، فیلترهای مسیر/رشته، Resource routeها و عدم پذیرش Query در Sitemap.
- `frontend/lib/question-bank.test.ts`: نرمال‌سازی جست‌وجو، فیلترها و صفحه‌بندی URL.
- `services/content/tests/test_public_library_api.py`: جست‌وجوی نرمال‌شده، ترتیب پایدار، صفحه خارج از محدوده و سقف Limit/Offset.
- `services/people/tests/test_profiles_api.py`: جست‌وجوی عربی/فارسی و نیم‌فاصله، فیلتر سمت سرور، ترتیب پایدار، سقف Limit/Offset و فهرست مدرسان.
