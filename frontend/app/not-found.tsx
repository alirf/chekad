import type { Metadata } from "next";
import { ActionLink, EmptyState, PageIntro } from "../components/site-ui";

export const metadata: Metadata = {
  title: "صفحه پیدا نشد",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <main id="main-content" dir="rtl">
      <PageIntro
        eyebrow="404 · PAGE NOT FOUND"
        title="این صفحه پیدا نشد."
        description="ممکن است نشانی تغییر کرده باشد یا محتوا دیگر منتشر نشده باشد. می‌توانی از مسیرهای اصلی چکاد ادامه بدهی."
      >
        <ActionLink href="/" variant="primary">بازگشت به صفحه اصلی</ActionLink>
        <ActionLink href="/blog" variant="secondary">رفتن به مجله</ActionLink>
      </PageIntro>
      <section className="content-section content-section-soft">
        <div className="container content-narrow">
          <EmptyState
            title="نشانی واردشده در دسترس نیست"
            description="برای جلوگیری از هدایت اشتباه، به‌جای انتقال خودکار به محتوای نامرتبط، همین پاسخ 404 نمایش داده می‌شود."
            icon="⌁"
          />
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <ActionLink href="/exams" variant="text">آزمون‌ها</ActionLink>
            <ActionLink href="/mentorship" variant="text">منتورینگ</ActionLink>
            <ActionLink href="/contact" variant="text">ارتباط با چکاد</ActionLink>
          </div>
        </div>
      </section>
    </main>
  );
}
