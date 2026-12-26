import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(`../${path.replace(/^frontend\//, "")}`, import.meta.url), "utf8");

const rootLayout = await read("frontend/app/layout.tsx");
assert.match(rootLayout, /<html\s+lang="fa"\s+dir="rtl"/, "document language and base direction must be declared");
assert.match(rootLayout, /href="#main-content"/, "the global skip link must target the main landmark");

const publicRoutes = [
  "frontend/app/page.tsx",
  "frontend/app/verify/page.tsx",
  "frontend/app/blog/page.tsx",
  "frontend/app/blog/[slug]/page.tsx",
  "frontend/app/tutoring/page.tsx",
  "frontend/app/tutoring/[id]/page.tsx",
  "frontend/app/terms/page.tsx",
  "frontend/app/question-sets/page.tsx",
  "frontend/app/question-sets/[slug]/page.tsx",
  "frontend/app/questions/[slug]/page.tsx",
  "frontend/app/resources/page.tsx",
  "frontend/app/resources/[track]/page.tsx",
  "frontend/app/resources/[track]/[field]/page.tsx",
  "frontend/app/resources/[track]/[field]/items/[slug]/page.tsx",
  "frontend/app/resources/[track]/[field]/past-exams/page.tsx",
  "frontend/app/resources/[track]/[field]/categories/[...categoryPath]/page.tsx",
  "frontend/app/mentor/login/page.tsx",
  "frontend/app/admin/login/page.tsx",
  "frontend/app/teacher/login/page.tsx",
  "frontend/app/contact/page.tsx",
  "frontend/app/olympiads/physics/page.tsx",
  "frontend/app/olympiads/computer/page.tsx",
  "frontend/app/privacy/page.tsx",
  "frontend/app/exams/page.tsx",
  "frontend/app/exams/[slug]/page.tsx",
  "frontend/app/about/page.tsx",
  "frontend/app/pages/[slug]/page.tsx",
  "frontend/app/mentorship/page.tsx",
  "frontend/app/mentorship/[id]/page.tsx",
  "frontend/app/mentorship/apply/page.tsx",
  "frontend/app/login/page.tsx",
  "frontend/app/register/page.tsx",
];

const legacyQuestionListing = await read("frontend/app/questions/page.tsx");
assert.match(legacyQuestionListing, /permanentRedirect\(/, "The old question-bank route must redirect to the unified learning library");

for (const path of publicRoutes) {
  const source = await read(path);
  const hasMain = /<main\b/.test(source);
  const delegatesMain = /<(CmsPageRenderer|TutorProfile)\b/.test(source);
  assert.ok(hasMain || delegatesMain, `${path} must render a main landmark`);
  for (const tag of source.matchAll(/<main\b[^>]*>/g)) {
    assert.match(tag[0], /\bid="main-content"/, `${path} main landmark must be the skip-link target`);
  }
  const h1Count = (source.match(/<h1\b/g) || []).length;
  const delegatesHeading = /<(PageIntro|CmsPageRenderer|TutorProfile|ResourcesHero)\b/.test(source);
  assert.ok(h1Count === 1 || delegatesHeading || path.endsWith("/verify/page.tsx"),
    `${path} must provide one primary page heading`);
  assert.ok(h1Count <= 2, `${path} must not contain duplicate primary headings`);
}

const protectedLayouts = [
  "frontend/app/admin/(protected)/layout.tsx",
  "frontend/app/teacher/(protected)/layout.tsx",
  "frontend/app/mentor/(protected)/layout.tsx",
];
for (const path of protectedLayouts) {
  const source = await read(path);
  assert.match(source, /<main\s+id="main-content"/, `${path} must expose the skip-link main landmark`);
}

const siteUi = await read("frontend/components/site-ui.tsx");
assert.match(siteUi, /<h1>\{title\}<\/h1>/, "the shared page intro must render a semantic H1");
const cms = await read("frontend/components/cms-page-renderer.tsx");
assert.match(cms, /<main id="main-content"/, "CMS pages must expose a main landmark and primary heading");
assert.match(cms, /<h1\b/, "CMS pages must have a primary heading");

const markdown = await read("frontend/components/markdown-content.tsx");
assert.match(markdown, /previousHeadingLevel/, "Markdown heading levels must be normalized relative to the page H1");
assert.match(markdown, /Math\.min\(requestedLevel, previousHeadingLevel \+ 1, 6\)/, "Markdown headings must not skip levels");
assert.match(markdown, /<code key=\{index\} dir="ltr">/, "inline code must isolate left-to-right text");
assert.match(markdown, /className=\{displayMode \? "math-display" : "math-inline"\}[\s\S]*dir="ltr"/, "math must render in left-to-right direction");

const globalCss = await read("frontend/app/globals.css");
assert.match(globalCss, /:focus-visible[\s\S]*outline:\s*3px solid #005fcc/, "keyboard focus must have a high-contrast visible outline");
assert.doesNotMatch(globalCss, /::placeholder\s*\{[^}]*#a4afbd/i, "placeholder text must not use the low-contrast legacy color");
assert.match(globalCss, /prefers-reduced-motion:\s*reduce/, "reduced-motion preferences must be respected");
assert.match(globalCss, /\.sr-only\s*\{/, "visually-hidden accessible text utility must be available");
assert.match(globalCss, /\.markdown-content \.math-display[\s\S]*overflow-x:\s*auto/, "display math must scroll within its content region on narrow screens");

const cssToken = (name) => {
  const match = globalCss.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,6})`));
  assert.ok(match, `CSS color token --${name} must be a hex color`);
  return match[1];
};
const luminance = (hex) => {
  const value = hex.replace("#", "");
  const channels = value.length === 3
    ? [...value].map((part) => parseInt(part + part, 16) / 255)
    : [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
};
const contrast = (foreground, background) => {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
};
assert.ok(contrast(cssToken("text"), cssToken("bg")) >= 4.5, "primary text must meet WCAG AA contrast on the page background");
assert.ok(contrast(cssToken("text"), cssToken("surface")) >= 4.5, "primary text must meet WCAG AA contrast on surfaces");
assert.ok(contrast(cssToken("muted"), cssToken("bg")) >= 4.5, "muted text must meet WCAG AA contrast on the page background");
assert.ok(contrast("#005fcc", "#ffffff") >= 4.5, "focus outline must remain visible against white surfaces");

const adminInbox = await read("frontend/app/admin/(protected)/page.tsx");
for (const id of ["application-next-status", "application-reject-reason", "application-internal-note"]) {
  assert.ok(adminInbox.includes(id), `admin inbox control ${id} must have an explicit label association`);
}
assert.match(adminInbox, /role="status" aria-live="polite"/, "admin result counts must be announced");
assert.match(adminInbox, /در حال دریافت درخواست‌ها/, "admin inbox must expose a loading state");
assert.match(adminInbox, /aria-pressed=\{selected\?\.id/, "selected application controls must expose their state");

const contentAdmin = await read("frontend/app/admin/(protected)/content/page.tsx");
assert.match(contentAdmin, /htmlFor=\{inputId\}/, "dynamic content fields must use explicit labels");
assert.match(contentAdmin, /id=\{inputId\}/, "dynamic content controls must match their labels");
assert.match(contentAdmin, /seo-og-image-upload/, "SEO image upload must have its own label");
assert.match(contentAdmin, /question-attachment-upload/, "question PDF upload must have its own label");
assert.match(contentAdmin, /resource-pdf-upload/, "resource PDF upload must have its own label");
let labelDepth = 0;
for (const match of contentAdmin.matchAll(/<\/?label\b[^>]*>/g)) {
  if (match[0].startsWith("</")) labelDepth -= 1;
  else {
    assert.equal(labelDepth, 0, "labels must not be nested");
    labelDepth += 1;
  }
}
assert.equal(labelDepth, 0, "all content-admin labels must be balanced");

const examAttempt = await read("frontend/app/dashboard/exams/[examId]/page.tsx");
assert.match(examAttempt, /htmlFor=\{"question-answer-" \+ question\.id\}/, "long-answer fields must have visible labels");

const mentorshipPlans = await read("frontend/components/mentorship-plans.tsx");
assert.doesNotMatch(mentorshipPlans, /role="dialog"|aria-haspopup="dialog"|useState/,
  "the hero plan summary must stay static and must not open a popup");
for (const variant of ["point", "line", "circle", "sphere"]) {
  assert.match(mentorshipPlans, new RegExp(`variant: "${variant}"`), `the hero summary must include the ${variant} plan`);
}
assert.match(mentorshipPlans, /خلاصه طرح‌های مشاوره چکاد/, "the hero plans must be presented as a summary");

const mentorshipPlanComparison = await read("frontend/components/mentorship-plan-comparison.tsx");
assert.match(mentorshipPlanComparison, /role="dialog"/, "the comparison plan modal must expose dialog semantics");
assert.match(mentorshipPlanComparison, /aria-modal="true"/, "the comparison plan modal must be modal to assistive technology");
assert.match(mentorshipPlanComparison, /event\.key === "Escape"/, "the comparison plan modal must close with Escape");
assert.match(mentorshipPlanComparison, /event\.key !== "Tab"/, "the comparison plan modal must manage keyboard tab navigation");
assert.match(mentorshipPlanComparison, /document\.activeElement === dialog/, "the comparison plan modal must trap focus when opened");
assert.match(mentorshipPlanComparison, /triggerRef\.current\?\.focus\(\)/, "closing the comparison plan modal must restore focus to its trigger");
assert.match(mentorshipPlanComparison, /role="button"\s+tabIndex=\{0\}/, "the entire comparison card must be keyboard accessible");
assert.match(mentorshipPlanComparison, /event\.key === "Enter" \|\| event\.key === " "/,
  "comparison cards must open their details with Enter and Space");
for (const feature of [
  "یک تماس تلفنی ۱ ساعته برای پرسش و پاسخ و برنامه‌ریزی با بهترین‌های این رشته",
  "۴ تماس در طول یک ماه",
  "۶ تماس در طول یک ماه",
  "۸ تماس در طول یک ماه",
  "رفع اشکال درسی",
  "مشاوره با مدال نقره و برنز یا رتبه دو رقمی کنکور",
  "مشاوره با مدال طلا یا رتبه تک‌رقمی کنکور",
  "پشتیبانی ۱۰۰ درصدی",
]) {
  assert.ok(mentorshipPlanComparison.includes(feature), `the comparison plans must include the specified feature: ${feature}`);
}

for (const path of [
  "frontend/app/admin/(protected)/retention/page.tsx",
  "frontend/app/admin/(protected)/exam-registrations/page.tsx",
  "frontend/app/dashboard/page.tsx",
]) {
  const source = await read(path);
  assert.match(source, /<caption className="sr-only">/, `${path} table must have an accessible caption`);
  assert.match(source, /scope="col"/, `${path} table headings must identify column scope`);
}
assert.match(await read("frontend/app/admin/(protected)/exam-registrations/page.tsx"), /aria-pressed=\{filter === value\}/,
  "admin registration filters must expose their selected state");

for (const path of [
  "frontend/components/article-archive.tsx",
  "frontend/components/mentor-directory.tsx",
  "frontend/components/tutor-directory.tsx",
  "frontend/components/editorial-list.tsx",
]) {
  const source = await read(path);
  assert.match(source, /aria-current=/, `${path} filters or pagination must expose the current selection`);
  assert.match(source, /aria-live="polite"/, `${path} result changes must be announced`);
}
assert.match(await read("frontend/components/editorial-list.tsx"), /aria-pressed=\{selectedTrack === filter\.value\}/,
  "client-side exam filters must expose their selected state");

console.log(`Accessibility and RTL source contracts passed (${publicRoutes.length} public route templates, protected layouts, forms, tables, and mixed-direction content).`);
