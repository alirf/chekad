import { getCmsPageMetadata } from "../../lib/cms-pages";
import type { Metadata } from "next";
import { PageBreadcrumbs } from "../../components/structured-data";
import { getSiteContactDetails } from "../../lib/site-config";
import "./terms.css";

const metadata: Metadata = {
  title: "قوانین استفاده از خدمات | چکاد",
  description: "شرایط ساده و شفاف استفاده از خدمات آموزشی، منتورینگ و کلاس خصوصی چکاد.",
};

export async function generateMetadata(): Promise<Metadata> {
  return getCmsPageMetadata({ slug: "terms", pathname: "/terms", fallback: metadata });
}

const sections = [
  {
    number: "۰۱",
    title: "استفاده از خدمات چکاد",
    body: "چکاد برای همراهی دانش‌آموزان در مسیر المپیادهای فیزیک و کامپیوتر خدماتی مانند منتورینگ، مشاوره و کلاس خصوصی ارائه می‌کند. با ثبت درخواست یا استفاده از خدمات، موافقت می‌کنید اطلاعاتی را که وارد می‌کنید درست و مربوط به همان درخواست باشد."
  },
  {
    number: "۰۲",
    title: "ثبت درخواست و شروع همکاری",
    body: "ثبت درخواست به‌معنای شروع قطعی همکاری یا ایجاد تعهد مالی نیست. ابتدا درخواست بررسی می‌شود و سپس درباره نوع خدمت، زمان‌بندی، فرد ارائه‌دهنده و هزینه با شما هماهنگ خواهیم کرد. همکاری زمانی آغاز می‌شود که جزئیات آن مورد توافق دو طرف قرار گرفته باشد."
  },
  {
    number: "۰۳",
    title: "هزینه‌ها و پرداخت",
    body: "هزینه هر خدمت پیش از شروع به شما اعلام می‌شود. هیچ هزینه‌ای نباید بدون اطلاع و موافقت قبلی دریافت شود. اگر خدمتی رایگان باشد یا هزینه‌ای برای آن در نظر گرفته نشده باشد، همان موضوع به‌روشنی اعلام خواهد شد."
  },
  {
    number: "۰۴",
    title: "تغییر زمان، لغو و بازپرداخت",
    body: "اگر لازم باشد زمان جلسه یا برنامه تغییر کند، لطفاً در اولین فرصت به چکاد اطلاع دهید تا برای زمان جایگزین هماهنگ کنیم. شرایط لغو، جبران جلسه برگزارنشده و بازپرداخت هر خدمت، پیش از پرداخت و شروع همکاری به‌صورت روشن اعلام می‌شود. اگر درباره موردی توافق جداگانه‌ای انجام شود، همان توافق برای آن خدمت ملاک خواهد بود."
  },
  {
    number: "۰۵",
    title: "تعهد چکاد و نتیجه آموزشی",
    body: "تلاش ما ارائه همراهی منظم، ارتباط محترمانه و خدمات متناسب با نیاز آموزشی شماست. پیشرفت در المپیاد به عوامل مختلفی مانند زمان، تمرین، شرایط فردی و استمرار دانش‌آموز بستگی دارد؛ بنابراین چکاد نمی‌تواند کسب مدال، قبولی یا رتبه مشخصی را تضمین کند."
  },
  {
    number: "۰۶",
    title: "رفتار محترمانه و محتوای آموزشی",
    body: "از همه افراد انتظار می‌رود در ارتباط با دانش‌آموزان، منتورها و اعضای تیم چکاد احترام را رعایت کنند. محتوای آموزشی ارائه‌شده برای استفاده شخصی دانش‌آموز است؛ لطفاً بدون اجازه صاحب اثر آن را بازنشر یا به نام خود منتشر نکنید."
  },
  {
    number: "۰۷",
    title: "دانش‌آموزان زیر ۱۸ سال",
    body: "برای ثبت‌نام و شروع همکاری دانش‌آموزان زیر ۱۸ سال، اطلاع و رضایت ولی یا سرپرست قانونی لازم است. هماهنگی‌های مهم مربوط به شروع خدمت، هزینه و شرایط آن با اطلاع سرپرست انجام می‌شود."
  },
  {
    number: "۰۸",
    title: "اطلاعات شخصی",
    body: "اطلاعاتی که در سایت وارد می‌کنید برای ایجاد حساب، بررسی درخواست و ارائه خدمات مرتبط استفاده می‌شود. ما اطلاعات شما را برای فروش فهرست مخاطبان یا تبلیغات نامرتبط در اختیار دیگران قرار نمی‌دهیم. جزئیات بیشتر در صفحه حریم خصوصی توضیح داده شده است."
  },
  {
    number: "۰۹",
    title: "به‌روزرسانی شرایط",
    body: "ممکن است با اضافه‌شدن خدمات یا تغییر روند کار، این متن به‌روزرسانی شود. نسخه فعلی همیشه در همین صفحه در دسترس خواهد بود. تغییرات مهمی که بر همکاری فعال اثر بگذارد، پیش از اجرا به افراد مربوط اطلاع داده می‌شود."
  }
];

export default function TermsPage() {
  const { phone, phoneHref, telegram } = getSiteContactDetails();
  return (
    <main id="main-content" className="terms-page">
      <div className="terms-hero">
        <div className="container">
          <PageBreadcrumbs pathname="/terms" items={[{ href: "/", label: "خانه" }, { label: "قوانین استفاده" }]} />
          <div className="terms-hero-content">
            <span className="terms-kicker"><i /> روشن، منصفانه و قابل‌فهم</span>
            <h1>قوانین استفاده از <em>خدمات چکاد</em></h1>
            <p>قرار است مسیر همکاری برای همه روشن باشد. این چند نکته، چارچوب ساده‌ی استفاده از سایت و خدمات چکاد را توضیح می‌دهد.</p>
            <div className="terms-meta"><span>آخرین به‌روزرسانی: ۷ آذر ۱۴۰۵</span><span>مطالعه: حدود ۳ دقیقه</span></div>
          </div>
          <div className="terms-hero-mark" aria-hidden="true"><b>چ</b><span>CHEKAD</span></div>
        </div>
      </div>

      <section className="terms-content">
        <div className="container terms-layout">
          <aside className="terms-aside">
            <div className="terms-aside-card">
              <span className="terms-aside-icon">✓</span>
              <h2>اصل ساده‌ی ما</h2>
              <p>قبل از شروع هر خدمت، درباره جزئیات و هزینه با شما شفاف صحبت می‌کنیم؛ توافق دوطرفه مبنای همکاری است.</p>
              <a href={"tel:" + phoneHref} dir="ltr">{phone}</a>
              <a href={"https://t.me/" + telegram} target="_blank" rel="noreferrer">@{telegram} در تلگرام</a>
            </div>
            <a className="terms-privacy-link" href="/privacy">مطالعه اطلاعیه حریم خصوصی <span>←</span></a>
          </aside>

          <div className="terms-article">
            <div className="terms-intro">
              <span>شرایط همکاری</span>
              <p>هدف این شرایط، ایجاد محدودیت غیرضروری نیست؛ می‌خواهیم بدانید هنگام استفاده از خدمات چه انتظاری از یکدیگر داریم.</p>
            </div>
            {sections.map((section) => (
              <section className="terms-section" key={section.number}>
                <span className="terms-number">{section.number}</span>
                <div><h2>{section.title}</h2><p>{section.body}</p></div>
              </section>
            ))}
            <div className="terms-acceptance">
              <span>سؤالی درباره شرایط داری؟</span>
              <p>اگر بخشی از شرایط برایت روشن نیست، پیش از ثبت درخواست با ما تماس بگیر.</p>
              <a href={"https://t.me/" + telegram} target="_blank" rel="noreferrer">گفت‌وگو با چکاد <b>←</b></a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
