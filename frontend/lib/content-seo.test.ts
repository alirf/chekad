import assert from "node:assert/strict";
import test from "node:test";

import { buildContentMetadata, buildPageMetadata, normalizeSeoTitle } from "./content-seo.ts";

test("normalizes the brand suffix so the root title template adds it exactly once", () => {
  assert.equal(normalizeSeoTitle("چکاد | همراه تخصصی مسیر المپیاد"), "همراه تخصصی مسیر المپیاد");
  assert.equal(normalizeSeoTitle("المپیاد فیزیک | چکاد"), "المپیاد فیزیک");
  assert.equal(normalizeSeoTitle("بانک سؤال چکاد | پرسش‌های آموزشی"), "بانک سؤال | پرسش‌های آموزشی");
  assert.equal(normalizeSeoTitle("چکاد"), "همراه تخصصی مسیر المپیاد");
  assert.equal(normalizeSeoTitle("آزمون فیزیک | مرحله اول"), "آزمون فیزیک | مرحله اول");
});

test("shared page metadata keeps title, Open Graph, Twitter and canonical identity coherent", () => {
  const metadata = buildPageMetadata({
    title: "چکاد | مشاوران المپیاد",
    description: "فهرست مشاوران منتشرشده چکاد برای المپیاد فیزیک و کامپیوتر.",
    pathname: "/mentorship",
  });
  assert.equal(metadata.title, "مشاوران المپیاد");
  assert.ok(String(metadata.alternates?.canonical).endsWith("/mentorship"));
  assert.equal(metadata.openGraph?.title, "مشاوران المپیاد | چکاد");
  assert.equal(metadata.openGraph?.description, metadata.description);
  assert.equal(metadata.twitter?.title, metadata.openGraph?.title);
  assert.equal(metadata.twitter?.description, metadata.description);
  assert.equal(metadata.openGraph?.url, metadata.alternates?.canonical);
  assert.equal(metadata.openGraph?.siteName, "چکاد");
  assert.equal(metadata.openGraph?.locale, "fa_IR");
});

test("content metadata applies validated SEO overrides with one official canonical", () => {
  const metadata = buildContentMetadata({
    record: {
      seo_title: "چکاد | مکانیک کلاسیک",
      seo_description: "توضیح صفحه",
      canonical_path: "/blog/classical-mechanics",
      og_title: "چکاد | مکانیک کلاسیک",
      og_description: "توضیح صفحه",
      robots_index: true,
      robots_follow: true,
    },
    title: "مقاله مکانیک",
    description: "توضیح fallback",
    pathname: "/blog/classical-mechanics",
    openGraphType: "article",
    locale: "fa_IR",
  });
  assert.equal(metadata.title, "مکانیک کلاسیک");
  assert.equal(metadata.openGraph?.title, "مکانیک کلاسیک | چکاد");
  assert.equal(metadata.openGraph && "type" in metadata.openGraph ? metadata.openGraph.type : undefined, "article");
  assert.ok(String(metadata.alternates?.canonical).endsWith("/blog/classical-mechanics"));
  assert.deepEqual(metadata.robots, { index: true, follow: true });
});

test("unsafe canonical overrides fall back to the route path", () => {
  const metadata = buildContentMetadata({
    record: { canonical_path: "//attacker.example/path" },
    title: "مقاله فیزیک",
    description: "توضیح صفحه.",
    pathname: "/blog/physics",
  });
  assert.ok(String(metadata.alternates?.canonical).endsWith("/blog/physics"));
});

test("explicit editorial Open Graph overrides remain supported and brand-normalized", () => {
  const metadata = buildContentMetadata({
    record: {
      seo_title: "عنوان صفحه مقاله",
      seo_description: "توضیح اصلی صفحه",
      og_title: "چکاد | تیتر اشتراک‌گذاری",
      og_description: "توضیح مستقل شبکه اجتماعی",
    },
    title: "عنوان جایگزین",
    description: "توضیح جایگزین",
    pathname: "/blog/editorial-og",
  });
  assert.equal(metadata.title, "عنوان صفحه مقاله");
  assert.equal(metadata.description, "توضیح اصلی صفحه");
  assert.equal(metadata.openGraph?.title, "تیتر اشتراک‌گذاری | چکاد");
  assert.equal(metadata.openGraph?.description, "توضیح مستقل شبکه اجتماعی");
  assert.equal(metadata.twitter?.title, metadata.openGraph?.title);
  assert.equal(metadata.twitter?.description, metadata.openGraph?.description);
});

test("modified timestamps reject invalid, equal and earlier dates", () => {
  const metadata = buildPageMetadata({
    title: "آزمون تاریخ",
    pathname: "/exams/date-test",
    publishedTime: "2026-01-02T00:00:00Z",
    modifiedTime: "2026-01-01T00:00:00Z",
  });
  assert.equal(metadata.openGraph && "publishedTime" in metadata.openGraph ? metadata.openGraph.publishedTime : undefined, "2026-01-02T00:00:00.000Z");
  assert.equal(metadata.openGraph && "modifiedTime" in metadata.openGraph ? metadata.openGraph.modifiedTime : undefined, undefined);
});

test("bounds long titles and editorial descriptions without losing the brand suffix", () => {
  const longTitle = "عنوان".repeat(80);
  const longDescription = "توضیح".repeat(100);
  const metadata = buildContentMetadata({
    record: { seo_title: longTitle, seo_description: longDescription, og_title: longTitle, og_description: longDescription },
    title: "عنوان جایگزین",
    pathname: "/blog/long-metadata",
  });
  assert.equal(String(metadata.title).length, 200);
  assert.ok(String(metadata.openGraph?.title).length <= 240);
  assert.ok(String(metadata.openGraph?.title).endsWith(" | چکاد"));
  assert.equal(String(metadata.description).length, 320);
  assert.equal(String(metadata.openGraph?.description).length, 320);
});
