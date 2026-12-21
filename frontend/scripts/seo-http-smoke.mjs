import assert from "node:assert/strict";
import { assertGraph, assertNoGraph } from "./structured-data-contract.mjs";
import { assertSeoHtmlContract } from "./seo-html-contract.mjs";
import { createServer } from "node:http";
import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { runKeyboardAccessibilitySmoke } from "./keyboard-accessibility-smoke.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const appPort = 3187;
const origin = "https://chekad-ci.test-domain.org";
const cover = "/api/content/media/" + "a".repeat(32) + ".webp";
const unavailable = "/api/content/media/" + "b".repeat(32) + ".jpg";
const wrongType = "/api/content/media/" + "c".repeat(32) + ".png";
const imageMetadata = { width: 1200, height: 675, variants: [] };
const viewportImage = "/images/mountain-climber.jpg";
const viewportMediaAssets = {
  [viewportImage]: {
    width: 2000, height: 1125,
    alt_text: "تصویر آزمایشی برای بررسی نسخه واکنش‌گرا",
    caption: "زیرنویس آزمایشی تصویر",
    is_decorative: false,
    focal_x: 0.5, focal_y: 0.5,
    variants: [{
      url: "/images/mountain-climber.webp",
      mime_type: "image/webp",
      width: 2000, height: 1125,
    }],
  },
};
const article = {
  slug: "known-article",
  title: "Published fixture article",
  excerpt: "An integration-test excerpt.",
  answer_summary: "A direct answer for the article reader.",
  key_takeaways: ["First extraction-friendly point.", "Second independent key point."],
  body: [
    "## Why this article matters",
    "",
    "Server-rendered article body.",
    "",
    "1. First ordered step",
    "2. Second ordered step",
    "",
    "| Property | Measured value |",
    "| --- | --- |",
    "| Example result | 42 units |",
    "",
    "[Verified external reference](https://example.org/study). [Internal reference](/about). [Unsafe reference](javascript:alert(1)).",
  ].join("\n"),
  category: "آموزشی",
  cover_image_url: "https://cdn.example.org/article-cover.webp",
  cover_image_alt: "Article cover alternative",
  published_at: "2026-01-02T00:00:00Z",
  updated_at: "2026-02-03T00:00:00Z",
  content_updated_at: "2026-02-03T00:00:00Z",
  track: "olympiad",
  field: "physics",
  author_name: "Verified Fixture Author",
  seo_title: "Article SEO fixture title",
  seo_description: "Article SEO fixture description",
  canonical_path: "/blog/known-article",
  robots_index: true,
  robots_follow: false,
  og_title: "Article OG fixture title",
  og_description: "Article OG fixture description",
  og_image_url: "https://cdn.example.org/article-social.webp",
  og_image_alt: "Article social image alternative",
};
const secondArticle = {
  ...article, slug: "second-article", title: "Second published fixture article",
  excerpt: "Second article metadata description.", body: "Second article server-rendered body.",
  category: "کامپیوتر", field: "computer", author_name: null,
  published_at: "2026-03-04T00:00:00Z", updated_at: "2026-03-05T00:00:00Z",
  seo_title: "Second Article SEO fixture title",
  seo_description: "Second Article SEO fixture description",
  canonical_path: "/blog/second-article",
  og_title: "Second Article OG fixture title",
  og_description: "Second Article OG fixture description",
  og_image_url: null, og_image_alt: null,
  cover_image_url: cover, media_assets: { [cover]: imageMetadata },
};
const archivePageTwoArticle = {
  slug: "page-two-article", title: "Page two archive fixture",
  excerpt: "Pagination fixture excerpt.", category: "ریاضی", track: null, field: null,
  author_name: null, cover_image_url: null, cover_image_alt: null,
  published_at: "2025-12-01T00:00:00Z", updated_at: "2025-12-01T00:00:00Z",
};
const page = {
  slug: "known-page",
  title: "Published fixture CMS page",
  description: "An integration-test page description.",
  content: "Server-rendered CMS page body.",
  sections: [],
  layout: "standard",
  image_url: null,
  image_alt: null,
  media_assets: undefined,
  seo_title: "CMS fixture SEO title",
  seo_description: "CMS fixture SEO description.",
  canonical_path: "/pages/known-page",
  robots_index: false,
  robots_follow: true,
  og_title: "CMS OG fixture title",
  og_description: "CMS OG fixture description",
  og_image_url: null,
  og_image_alt: null,
};
const draftPage = {
  id: 99,
  slug: "draft-only",
  title: "Draft-only CMS fixture",
  description: "Private draft preview description.",
  content: "Server-rendered draft preview content.",
  sections: [
    { type: "heading", title: "Draft preview section", body: "Rendered draft section body." },
    {
      type: "image",
      image_url: "https://cdn.example.org/draft-preview.webp",
      image_alt: "Draft preview image alternative",
      title: "Draft preview image caption",
    },
  ],
  layout: "standard",
  image_url: null,
  image_alt: null,
  status: "draft",
  robots_index: false,
  robots_follow: true,
};
let aboutOverrideMode = "published";
let showOverrides = true;
const scriptText = "Fixture </script><script>window.unexpected = true</script> & \u2028 \u2029 end";
let articleOverrides = {};
let bookOverrides = {};
let lighthouseAssetsEnabled = false;
let peopleServiceUnavailable = false;
let sitemapMode = "normal";
const resourcePath = "/resources/olympiad/physics/items/known-resource";
const landing = "/resources/konkur/humanities";
const discoveryPaths = [
  "/blog", "/blog/known-article", "/blog/second-article", "/exams", "/exams/known-exam",
  "/resources", "/resources/olympiad", "/resources/olympiad/physics", resourcePath,
  "/resources/konkur", landing, landing + "/items/known-book", landing + "/categories/primary/nested",
];
const cmsOverrideFixtures = {
  about: { pathname: "/about", title: "CMS-managed About title" },
  home: { pathname: "/", title: "CMS-managed Home title" },
  contact: { pathname: "/contact", title: "CMS-managed Contact title" },
  privacy: { pathname: "/privacy", title: "CMS-managed Privacy title" },
  mentorship: { pathname: "/mentorship", title: "CMS-managed Mentorship title" },
  "olympiad-physics": { pathname: "/olympiads/physics", title: "CMS-managed Physics title" },
  "olympiad-computer": { pathname: "/olympiads/computer", title: "CMS-managed Computer title" },
};

let lifecycleStatus = "published";
let lifecycleTitle = "CMS lifecycle initial title";
let lifecycleSeoTitle = "CMS lifecycle initial SEO title";
const lifecyclePage = {
  slug: "lifecycle-page",
  title: lifecycleTitle,
  description: "CMS lifecycle fixture description.",
  content: "CMS lifecycle initial body.",
  sections: [],
  layout: "standard",
  image_url: null,
  image_alt: null,
  seo_title: lifecycleSeoTitle,
  seo_description: "CMS lifecycle fixture SEO description.",
  canonical_path: "/pages/lifecycle-page",
  robots_index: true,
  robots_follow: true,
};

const exam = {
  slug: "known-exam",
  title: "Published fixture exam",
  description: "An integration-test exam description.",
  track: "olympiad",
  field: "physics",
  stage: "آزمایشی",
  exam_type: null,
  year: 1405,
  session: "نوبت اول",
  starts_at: "2026-01-02T10:00:00Z",
  published_at: "2026-01-02T00:00:00Z",
  content_updated_at: "2026-01-03T00:00:00Z",
  duration_minutes: 90,
  status: "upcoming",
  cover_image_url: "https://cdn.example.org/exam-cover.webp",
  cover_image_alt: "Exam cover alternative",
  seo_title: "Exam SEO fixture title",
  seo_description: "Exam SEO fixture description",
  canonical_path: "/exams/known-exam",
  robots_index: true,
  robots_follow: true,
  og_title: "Exam OG fixture title",
  og_description: "Exam OG fixture description",
  og_image_url: null,
  og_image_alt: "Exam OG alt",
};

const publicMentorFixture = {
  id: 43, first_name: "Fixture", last_name: "Mentor", field: null,
  mentor_tracks: [], mentor_track: "physics_olympiad", bio: "A truthful mentor profile",
  specialties: "Classical mechanics", education: "Verified education",
  experience: "Verified mentoring experience", achievements: "Verified public achievement",
  image_url: "https://cdn.example.org/mentor.webp", image_alt: "Mentor portrait alternative",
  seo_title: "Mentor SEO fixture title", seo_description: "Mentor SEO fixture description",
  canonical_path: "/mentorship/43", robots_index: true, robots_follow: true,
  og_title: "Mentor OG fixture title", og_description: "Mentor OG fixture description",
  og_image_url: "https://cdn.example.org/mentor-social.webp",
  og_image_alt: "Mentor social image alternative",
  seo_updated_at: "2026-12-17T10:00:00Z",
};
const publicTutorFixture = {
  id: 42, first_name: "Fixture", last_name: "Tutor", field: "physics",
  bio: "A truthful tutor bio", specialties: "Mechanics and electromagnetism",
  education: "Verified tutor education", experience: "Verified tutoring experience",
  medals: "Verified public medal", teaching_topics: "Mechanics\nElectromagnetism",
  teaching_method: "Concept-first explanations followed by guided problem solving.",
  sample_lesson_title: "Introduction to mechanics",
  sample_lesson_url: "https://cdn.example.org/sample-lesson",
  image_url: "https://cdn.example.org/tutor.webp", image_alt: "Tutor portrait alternative",
  seo_title: "Tutor SEO fixture title", seo_description: "Tutor SEO fixture description",
  canonical_path: "/tutoring/42", robots_index: true, robots_follow: true,
  og_title: "Tutor OG fixture title", og_description: "Tutor OG fixture description",
  og_image_url: "https://cdn.example.org/tutor-social.webp",
  og_image_alt: "Tutor social image alternative",
  seo_updated_at: "2026-12-17T11:00:00Z",
};

const publicNoIndexMentorFixture = {
  ...publicMentorFixture,
  id: 46,
  canonical_path: null,
  robots_index: false,
};
const publicNoIndexTutorFixture = {
  ...publicTutorFixture,
  id: 46,
  canonical_path: null,
  robots_index: false,
};
const publicFallbackMentorFixture = {
  ...publicMentorFixture,
  id: 47,
  canonical_path: null,
  bio: null,
  specialties: null,
  seo_description: null,
};
const publicFallbackTutorFixture = {
  ...publicTutorFixture,
  id: 47,
  canonical_path: null,
  bio: null,
  specialties: null,
  teaching_topics: "Advanced algorithms",
  teaching_method: null,
  seo_description: null,
};

const peopleServer = createServer((request, response) => {
  const pathname = new URL(request.url || "/", "http://people.test").pathname;
  response.setHeader("content-type", "application/json; charset=utf-8");
  if (peopleServiceUnavailable) {
    response.writeHead(503).end(JSON.stringify({ detail: "people service unavailable" }));
    return;
  }

  if (pathname === "/mentors/search") {
    response.writeHead(200).end(JSON.stringify({
      items: [publicMentorFixture],
      total: 1,
      facets: { all: 1, entrance_exam: 0, physics_olympiad: 1, computer_olympiad: 0 },
      offset: 0,
      limit: 12,
      page: 1,
      page_size: 12,
      pages: 1,
    }));
    return;
  }
  if (pathname === "/tutors/search") {
    response.writeHead(200).end(JSON.stringify({
      items: [publicTutorFixture],
      total: 1,
      offset: 0,
      limit: 12,
      page: 1,
      page_size: 12,
      pages: 1,
    }));
    return;
  }
  if (pathname === "/mentors") {
    response.writeHead(200).end(JSON.stringify([publicMentorFixture, publicNoIndexMentorFixture]));
    return;
  }
  if (pathname === "/tutors") {
    response.writeHead(200).end(JSON.stringify([publicTutorFixture, publicNoIndexTutorFixture]));
    return;
  }
  if (pathname === "/mentors/43") {
    response.writeHead(200).end(JSON.stringify(publicMentorFixture));
    return;
  }
  if (pathname === "/mentors/46") {
    response.writeHead(200).end(JSON.stringify(publicNoIndexMentorFixture));
    return;
  }
  if (pathname === "/mentors/47") {
    response.writeHead(200).end(JSON.stringify(publicFallbackMentorFixture));
    return;
  }
  if (pathname === "/tutors/42") {
    response.writeHead(200).end(JSON.stringify(publicTutorFixture));
    return;
  }
  if (pathname === "/tutors/46") {
    response.writeHead(200).end(JSON.stringify(publicNoIndexTutorFixture));
    return;
  }
  if (pathname === "/tutors/47") {
    response.writeHead(200).end(JSON.stringify(publicFallbackTutorFixture));
    return;
  }
  if (pathname === "/tutors/45") {
    response.writeHead(503).end(JSON.stringify({ detail: "people service unavailable" }));
    return;
  }

  response.writeHead(404).end(JSON.stringify({ detail: "person not found" }));
});

const contentServer = createServer((request, response) => {
  const requestUrl = new URL(request.url || "/", "http://content.test");
  const pathname = requestUrl.pathname;
  response.setHeader("content-type", "application/json; charset=utf-8");

  if (pathname === "/media/metadata/owners") {
    const ownerType = requestUrl.searchParams.get("owner_type");
    const ownerIds = requestUrl.searchParams.getAll("owner_id");
    const requestedUrls = requestUrl.searchParams.getAll("url");
    const metadata = {};
    for (const ownerId of ownerIds) {
      const expectedOwner = (ownerType === "mentor" && ownerId === "43")
        || (ownerType === "tutor" && ownerId === "42");
      metadata[ownerId] = lighthouseAssetsEnabled && expectedOwner && requestedUrls.includes(viewportImage)
        ? { [viewportImage]: viewportMediaAssets[viewportImage] }
        : {};
    }
    response.writeHead(200).end(JSON.stringify(metadata));
    return;
  }

  if (pathname === "/sitemap") {
    assert.equal(request.headers.cookie, undefined);
    if (sitemapMode === "offline") return response.writeHead(503).end("{}");
    if (sitemapMode === "malformed") return response.writeHead(200).end("{}");
    const items = discoveryPaths.map((url) => ({ url, last_modified: url === article.canonical_path ? article.content_updated_at : null }));
    if (lifecycleStatus === "published") items.push({ url: lifecyclePage.canonical_path });
    if (sitemapMode === "invalid") items.push({ url: "/pages/draft?token=PRIVATE_SENTINEL" });
    if (sitemapMode === "large") {
      for (let i = 0; i < 50000; i++) items.push({ url: "/blog/bulk-" + i });
    }
    const overrides = [{ url: "/about", indexable: sitemapMode !== "noindex" }];
    response.writeHead(200).end(JSON.stringify({ items, overrides }));
    return;
  }
  if (pathname === wrongType.slice("/api/content".length)) {
    response.writeHead(200, { "content-type": "text/html" }).end("Fixture");
    return;
  }
  if (pathname === cover.slice("/api/content".length)) {
    assert.equal(request.headers.cookie, undefined);
    response.writeHead(206, { "content-type": "image/webp" }).end("R");
    return;
  }
  if (pathname === "/articles") {
    if (requestUrl.searchParams.get("archive") === "true") {
      const offset = Number(requestUrl.searchParams.get("offset") || "0");
      response.writeHead(200).end(JSON.stringify({
        items: offset >= 12 ? [archivePageTwoArticle] : [
          { slug: article.slug, title: article.title, excerpt: article.excerpt, category: article.category,
            track: article.track, field: article.field, author_name: article.author_name,
            cover_image_url: article.cover_image_url, cover_image_alt: article.cover_image_alt,
            published_at: article.published_at, updated_at: article.updated_at },
          { slug: secondArticle.slug, title: secondArticle.title, excerpt: secondArticle.excerpt, category: secondArticle.category,
            track: secondArticle.track, field: secondArticle.field, author_name: secondArticle.author_name,
            cover_image_url: secondArticle.cover_image_url, cover_image_alt: secondArticle.cover_image_alt,
            published_at: secondArticle.published_at, updated_at: secondArticle.updated_at },
        ],
        total: 13, offset, limit: 12,
        categories: [{ name: "فیزیک", count: 8 }, { name: "کامپیوتر", count: 5 }],
      }));
      return;
    }
    response.writeHead(200).end(JSON.stringify([article, secondArticle]));
    return;
  }
  if (pathname === "/articles/known-article/related") {
    response.writeHead(200).end(JSON.stringify([{
      slug: secondArticle.slug, title: secondArticle.title, excerpt: secondArticle.excerpt,
      category: secondArticle.category, cover_image_url: secondArticle.cover_image_url,
      cover_image_alt: secondArticle.cover_image_alt, published_at: secondArticle.published_at,
    }]));
    return;
  }
  if (pathname === "/articles/schema-check") {
    response.writeHead(200).end(JSON.stringify({
      ...secondArticle, slug: "schema-check", title: scriptText, canonical_path: "/blog/schema-check",
      focus_terms: ["PRIVATE_SENTINEL"], ...articleOverrides,
    }));
    return;
  }
  if (pathname === "/articles/second-article") {
    response.writeHead(200).end(JSON.stringify(secondArticle));
    return;
  }
  if (pathname === "/articles/known-article") {
    response.writeHead(200).end(JSON.stringify({ ...article, ...articleOverrides }));
    return;
  }
  if (pathname === "/articles/service-error") {
    response.writeHead(503).end(JSON.stringify({ detail: "service unavailable" }));
    return;
  }
  if (pathname.startsWith("/articles/")) {
    response.writeHead(404).end(JSON.stringify({ detail: "article not found" }));
    return;
  }

  if (pathname === "/admin/pages/by-slug/draft-only/preview") {
    if ((request.headers.cookie || "") !== "chekad_access_token=preview-admin-token") {
      response.writeHead(401).end(JSON.stringify({ detail: "admin authentication required" }));
    } else {
      response.setHeader("cache-control", "private, no-store, max-age=0");
      response.setHeader("x-robots-tag", "noindex, nofollow, noarchive");
      response.setHeader("referrer-policy", "no-referrer");
      response.writeHead(200).end(JSON.stringify(draftPage));
    }
    return;
  }

  if (pathname === "/pages/lifecycle-page") {
    if (lifecycleStatus !== "published") {
      response.writeHead(404).end(JSON.stringify({ detail: "page not found" }));
    } else {
      response.writeHead(200).end(JSON.stringify({
        ...lifecyclePage,
        title: lifecycleTitle,
        seo_title: lifecycleSeoTitle,
        content: lifecycleTitle === "CMS lifecycle initial title"
          ? "CMS lifecycle initial body."
          : "CMS lifecycle updated body.",
      }));
    }
    return;
  }

  if (pathname === "/pages/known-page") {
    response.writeHead(200).end(JSON.stringify(page));
    return;
  }
  if (pathname.startsWith("/pages/")) {
    const slug = decodeURIComponent(pathname.slice("/pages/".length));
    const fixture = cmsOverrideFixtures[slug];
    if (fixture && showOverrides) {
      if (slug === "about" && aboutOverrideMode === "missing") {
        response.writeHead(404).end(JSON.stringify({ detail: "page not found" }));
        return;
      }
      if (slug === "about" && aboutOverrideMode === "error") {
        response.writeHead(503).end(JSON.stringify({ detail: "service unavailable" }));
        return;
      }
      response.writeHead(200).end(JSON.stringify({
        ...page,
        slug,
        title: fixture.title,
        description: `CMS-managed description for ${slug}.`,
        content: `Server-rendered CMS override body for ${slug}.`,
        seo_title: `CMS ${slug} SEO title`,
        seo_description: `CMS ${slug} SEO description.`,
        canonical_path: fixture.pathname,
        robots_index: slug !== "about" || sitemapMode !== "noindex",
        robots_follow: true,
      }));
      return;
    }
  }
  if (pathname.startsWith("/pages/")) {
    response.writeHead(404).end(JSON.stringify({ detail: "page not found" }));
    return;
  }

  if (pathname === "/exams/known-exam") {
    response.writeHead(200).end(JSON.stringify({
      ...exam, published_at: "2026-01-02T03:30:00+03:30", updated_at: "2026-01-03T00:00:00Z",
      correct_answer: "PRIVATE_SENTINEL", attempts: [{ email: "PRIVATE_SENTINEL" }],
    }));
    return;
  }
  if (pathname === "/exams/computer-practice") {
    response.writeHead(200).end(JSON.stringify({
      ...exam,
      slug: "computer-practice",
      title: "Published fixture computer exam",
      description: "An integration-test computer exam description.",
      field: "computer",
      status: "published",
      canonical_path: "/exams/computer-practice",
      seo_title: "Computer exam SEO fixture title",
      seo_description: "Computer exam SEO fixture description.",
      og_title: "Computer exam OG fixture title",
      og_description: "Computer exam OG fixture description.",
      published_at: "2026-01-04T00:00:00Z",
      updated_at: "2026-01-05T00:00:00Z",
      content_updated_at: "2026-01-05T00:00:00Z",
    }));
    return;
  }
  if (pathname === "/exams/draft-exam" || pathname.startsWith("/exams/")) {
    response.writeHead(404).end(JSON.stringify({ detail: "exam not found" }));
    return;
  }
  if (pathname === "/exams") {
    const computerExam = {
      ...exam,
      slug: "computer-practice",
      title: "Published fixture computer exam",
      field: "computer",
      status: "published",
    };
    let rows = [exam, computerExam];
    const track = requestUrl.searchParams.get("track");
    const field = requestUrl.searchParams.get("field");
    const status = requestUrl.searchParams.get("status");
    const query = (requestUrl.searchParams.get("q") || "").trim().toLocaleLowerCase("fa");
    if (track) rows = rows.filter((item) => item.track === track);
    if (field) rows = rows.filter((item) => item.field === field);
    if (status === "registering") rows = rows.filter((item) => item.status === "published" || item.status === "upcoming");
    else if (status) rows = rows.filter((item) => item.status === status);
    if (query) rows = rows.filter((item) => [item.title, item.description, item.stage].some((value) => value?.toLocaleLowerCase("fa").includes(query)));
    const page = Number(requestUrl.searchParams.get("page") || "1");
    const pageSize = Number(requestUrl.searchParams.get("page_size") || "20");
    const total = rows.length;
    const pages = Math.ceil(total / pageSize);
    rows = rows.slice((page - 1) * pageSize, page * pageSize);
    response.writeHead(200).end(JSON.stringify({ items: rows, total, page, page_size: pageSize, pages }));
    return;
  }
  const question = {
    id: 31, slug: "known-question", title: "Published fixture question",
    prompt: "Server-rendered question prompt with $x^2$.", track: "olympiad", field: "physics",
    subject_id: 7, topic_id: 9, subject_title: "Mechanics", topic_title: "Kinematics",
    topic: "mechanics", difficulty: "intermediate", question_type: "multiple_choice",
    options: ["Option A", "Option B"],
    image_url: lighthouseAssetsEnabled ? viewportImage : "https://cdn.example.org/question-image.webp",
    image_alt: lighthouseAssetsEnabled ? "تصویر آزمایشی نمودار سؤال" : "Question diagram alternative",
    image_caption: "Question image caption",
    image_width: lighthouseAssetsEnabled ? 2000 : 1280,
    image_height: lighthouseAssetsEnabled ? 1125 : 720,
    media_assets: lighthouseAssetsEnabled ? viewportMediaAssets : undefined,
    attachment_url: "/api/content/questions/known-question/attachment",
    attachment_name: "known-question-handout.pdf",
    attachment_size_bytes: 4096,
    source_owner: "Chekad test fixture", solution_explanation: "Released fixture solution.",
    seo_title: "Question SEO fixture title",
    seo_description: "Question SEO fixture description",
    canonical_path: "/questions/known-question", robots_index: true, robots_follow: true,
    og_title: "Question OG fixture title", og_description: "Question OG fixture description",
    og_image_url: "https://cdn.example.org/question-social.webp",
    og_image_alt: "Question social image alternative",
  };
  const relatedQuestion = {
    ...question,
    id: 32,
    slug: "related-question",
    title: "Related fixture question",
    prompt: "Related server-rendered prompt.",
    canonical_path: "/questions/related-question",
  };
  const paginatedQuestions = (page) => page === 2
    ? { items: [relatedQuestion], total: 21, page: 2, page_size: 20, pages: 2 }
    : { items: [question, relatedQuestion], total: 3, page: 1, page_size: 20, pages: 1 };
  const questionSet = {
    slug: "known-set", title: "Published fixture question set", description: "Fixture set description.",
    track: "olympiad", field: "physics", topic: "mechanics", subject_title: "Mechanics",
    questions: [question], pagination: { page: 1, page_size: 20, total: 3, pages: 1 },
    seo_title: "Question set SEO fixture title",
    seo_description: "Question set SEO fixture description",
    canonical_path: "/question-sets/known-set", robots_index: true, robots_follow: true,
    og_title: "Question set OG fixture title",
    og_description: "Question set OG fixture description",
  };
  if (pathname === "/questions/sitemap") {
    response.writeHead(200).end(JSON.stringify({
      total: 3,
      items: [{ url: "/questions/known-question", last_modified: "2026-12-17T09:00:00Z" }],
    }));
    return;
  }
  if (pathname === "/question-sets/sitemap") {
    assert.equal(requestUrl.searchParams.get("min_questions"), "3");
    response.writeHead(200).end(JSON.stringify({
      total: 3,
      items: [{ url: "/question-sets/known-set", last_modified: "2026-12-17T08:00:00Z" }],
    }));
    return;
  }
  if (pathname === "/question-taxonomy") {
    response.writeHead(200).end(JSON.stringify({ subjects: [] }));
    return;
  }
  if (pathname === "/questions") {
    const page = Number(requestUrl.searchParams.get("page") || "1");
    response.writeHead(200).end(JSON.stringify(paginatedQuestions(page)));
    return;
  }
  if (pathname === "/questions/known-question") {
    response.writeHead(200).end(JSON.stringify({
      ...question, correct_answer: "PRIVATE_SENTINEL", permission_note: "PRIVATE_SENTINEL",
    }));
    return;
  }
  if (pathname === "/questions/related-question") {
    response.writeHead(200).end(JSON.stringify(relatedQuestion));
    return;
  }
  if (pathname === "/question-sets") {
    response.writeHead(200).end(JSON.stringify({
      items: [questionSet], total: 3, page: 1, page_size: 20, pages: 1,
    }));
    return;
  }
  if (pathname === "/question-sets/known-set") {
    response.writeHead(200).end(JSON.stringify(requestUrl.searchParams.get("page") === "2" ? {
      ...questionSet, questions: [relatedQuestion], pagination: { page: 2, page_size: 20, total: 21, pages: 2 },
    } : questionSet));
    return;
  }
  if (pathname === "/resource-categories") {
    response.writeHead(200).end(JSON.stringify([
      { id: 1, slug: "primary", parent_id: null, title: "Parent", status: "active", description: "Parent description" },
      { id: 2, slug: "nested", parent_id: 1, title: "Child", status: "active", description: "Nested description", robots_index: true, resource_count: 1 },
    ]));
    return;
  }
  if (pathname === "/resource-topics") {
    response.writeHead(200).end("[]");
    return;
  }
  if (pathname === "/resources") {
    const rows = [
      { id: 51, slug: "known-resource", title: "Published fixture resource", description: "Fixture resource description.",
        track: "olympiad", field: "physics", resource_type: "pdf", resource_kind: "pdf", author: "Fixture Author" },
      { id: 52, slug: "known-book", title: "Book fixture", description: "Visible book description", category_id: 2,
        track: "konkur", field: "humanities", resource_kind: "book", resource_type: "book" },
    ];
    const items = rows.filter((row) => ["track", "field", "category_id", "resource_kind"].every((key) =>
      !requestUrl.searchParams.has(key) || requestUrl.searchParams.get(key) === String(row[key])));
    response.writeHead(200).end(JSON.stringify(requestUrl.searchParams.has("page")
      ? { items, pagination: { page: 1, page_size: 20, total: items.length, pages: Number(items.length > 0) } }
      : items));
    return;
  }
  if (pathname === "/resources/konkur/humanities/items/known-book") {
    response.writeHead(200).end(JSON.stringify({
      id: 52, slug: "known-book", title: "Book fixture", description: "Visible book description",
      track: "konkur", field: "humanities", resource_kind: "book", resource_type: "book",
      author: "Book author", publisher: "Book publisher", translator: "Book translator", language: "fa",
      edition: "2", page_count: 81, isbn: "978-0-306-40615-7", category_id: 2,
      publication_year: 1500, robots_index: true, status: "published", access_level: "public", permission_note: "PRIVATE_SENTINEL",
      ...bookOverrides,
    }));
    return;
  }
  if (pathname === "/resources/olympiad/physics/items/known-resource") {
    response.writeHead(200).end(JSON.stringify({
      id: 51, slug: "known-resource", title: "Published fixture resource",
      description: "Server-rendered resource description.", track: "olympiad", field: "physics",
      resource_type: "pdf", author: "Fixture Author", publisher: "Fixture Publisher",
      publication_year: 2026, download_url: "/api/content/resources/known-resource/download",
      cover_image_url: lighthouseAssetsEnabled ? viewportImage : null,
      cover_image_alt: lighthouseAssetsEnabled ? "تصویر جلد منبع آزمایشی" : null,
      media_assets: lighthouseAssetsEnabled ? viewportMediaAssets : undefined,
      seo_title: "Resource SEO fixture title",
      seo_description: "Resource SEO fixture description",
      canonical_path: "/resources/olympiad/physics/items/known-resource",
      robots_index: true, robots_follow: true,
      og_title: "Resource OG fixture title", og_description: "Resource OG fixture description",
    }));
    return;
  }
  if (pathname === "/redirects/resolve") {
    response.writeHead(404).end(JSON.stringify({ detail: "redirect not found" }));
    return;
  }

  response.writeHead(404).end(JSON.stringify({ detail: "not found" }));
});

await new Promise((resolve, reject) => {
  contentServer.once("error", reject);
  contentServer.listen(0, "127.0.0.1", resolve);
});
const contentAddress = contentServer.address();
if (!contentAddress || typeof contentAddress === "string") throw new Error("Could not bind mock Content Service");
await new Promise((resolve, reject) => {
  peopleServer.once("error", reject);
  peopleServer.listen(0, "127.0.0.1", resolve);
});
const peopleAddress = peopleServer.address();
if (!peopleAddress || typeof peopleAddress === "string") throw new Error("Could not bind mock People Service");

const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(appPort)], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    NODE_ENV: "production",
    APP_ENV: "production",
    PUBLIC_SITE_ORIGIN: origin,
    CONTENT_INTERNAL_URL: `http://127.0.0.1:${contentAddress.port}`,
    PEOPLE_INTERNAL_URL: `http://127.0.0.1:${peopleAddress.port}`,
    NEXT_TELEMETRY_DISABLED: "1",
    CACHE_REVALIDATION_SECRET: "ci-only-cache-revalidation-secret-32-bytes-minimum",
  },
  stdio: "ignore",
});

async function waitForNext() {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (next.exitCode !== null) throw new Error(`Next.js exited early with code ${next.exitCode}`);
    try {
      const response = await fetch(`http://127.0.0.1:${appPort}/about`, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return;
    } catch {
      // The production server is still starting.
    }
    await delay(500);
  }
  throw new Error("Next.js production server did not become ready in 45 seconds");
}

// Use a real XML parser from the Python standard library (available on the CI runner).
function parseSitemap(xml, rootName) {
  assert.ok(Buffer.byteLength(xml) <= 52428800);
  const parsed = execFileSync("python3", ["-c", `
import json, sys, xml.etree.ElementTree as ET
root = ET.parse(sys.stdin).getroot()
ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
assert root.tag == ns + sys.argv[1]
assert 0 < len(root) <= 50000
for entry in root:
    assert entry.tag == ns + ("url" if sys.argv[1] == "urlset" else "sitemap")
    assert len(entry.findall(ns + "loc")) == 1
print(json.dumps([entry.findtext(ns + "loc") for entry in root]))
`, rootName], { input: xml, maxBuffer: 64 * 1024 * 1024 });
  return JSON.parse(parsed);
}

function assertCanonical(html, pathname) {
  const canonicalLinks = html.match(/<link rel="canonical"[^>]*>/g) || [];
  assert.equal(canonicalLinks.length, 1, `Expected exactly one canonical link for ${pathname}`);
  const expectedCanonical = pathname === "/" ? origin : origin + pathname;
  assert.equal(
    canonicalLinks[0],
    `<link rel="canonical" href="${expectedCanonical}"/>`,
  );
  return assertGraph(html, expectedCanonical);
}

try {
  await waitForNext();
  const base = `http://127.0.0.1:${appPort}`;
  const invalidateCacheTags = async (tags) => {
    const response = await fetch(base + "/api/internal/revalidate", {
      method: "POST",
      headers: {
        Authorization: "Bearer ci-only-cache-revalidation-secret-32-bytes-minimum",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ tags }),
    });
    assert.equal(response.status, 200, "Expected authenticated cache tag invalidation to succeed");
  };

  for (const path of [
    "/blog/unknown-article",
    "/pages/unknown-page",
    "/exams/unknown-exam",
  ]) {
    const response = await fetch(base + path, { redirect: "manual" });
    assert.equal(response.status, 404, `${path} must return an actual HTTP 404`);
    const missingHtml = await response.text();
    assertNoGraph(missingHtml);
    assert.match(missingHtml, /name="robots" content="noindex"/);
    assert.match(missingHtml, /این صفحه پیدا نشد/);
    assert.match(missingHtml, /بازگشت به صفحه اصلی/);
    assert.match(missingHtml, /رفتن به مجله/);
    assert.doesNotMatch(missingHtml, /<link rel="canonical"/);
  }

  const serviceError = await fetch(base + "/blog/service-error", { redirect: "manual" });
  assert.equal(serviceError.status, 500, "Content Service failures must not be misreported as 404");

  const articleResponse = await fetch(base + "/blog/known-article");
  assert.equal(articleResponse.status, 200);
  const articleHtml = await articleResponse.text();
  assert.match(articleHtml, /Published fixture article/);
  assert.match(articleHtml, /Server-rendered article body/);
  assert.match(articleHtml, /<section class="blog-article-answer" aria-labelledby="article-answer-heading">/);
  assert.match(articleHtml, /<h2 id="article-answer-heading">پاسخ کوتاه<\/h2>/);
  assert.match(articleHtml, /A direct answer for the article reader\./);
  assert.match(articleHtml, /<section class="blog-article-takeaways"/);
  assert.match(articleHtml, /First extraction-friendly point\./);
  assert.match(articleHtml, /<h2[^>]*>[\\s\\S]*?Why this article matters[\\s\\S]*?<\\/h2>/);
  assert.match(articleHtml, /<ol[^>]*>[\s\S]*?First ordered step[\s\S]*?Second ordered step/);
  assert.match(articleHtml, /<table[^>]*>[\s\S]*?<th[^>]+scope="col"/);
  assert.match(articleHtml, /href="https:\/\/example\.org\/study" target="_blank" rel="noopener noreferrer">Verified external reference/);
  assert.match(articleHtml, /href="\/about">Internal reference/);
  assert.doesNotMatch(articleHtml, /href="javascript:/);
  assert.match(articleHtml, /Article SEO fixture title/);
  assert.match(articleHtml, /name="description" content="Article SEO fixture description"/);
  assert.ok(articleHtml.includes('property="og:description" content="Article OG fixture description"'));
  assert.match(articleHtml, /property="og:title" content="Article OG fixture title | چکاد"/);
  assert.match(articleHtml, /property="og:image:alt" content="Article social image alternative"/);
  assert.match(articleHtml, /property="article:modified_time" content="2026-02-03T00:00:00.000Z"/);
  assert.ok(articleHtml.includes('alt="Article cover alternative"'));
  assert.match(articleHtml, /content="index, nofollow"/);
  const { entity: structured } = assertCanonical(articleHtml, "/blog/known-article");
  assert.ok(articleHtml.includes('نویسنده: <span id="author">Verified Fixture Author</span>'));
  assert.match(articleHtml, /مطالب مرتبط/);
  assert.equal((articleHtml.match(/<h1/g) || []).length, 1);
  assert.equal(structured["@type"], "BlogPosting");
  assert.equal(structured.headline, article.title);
  assert.equal(structured.datePublished, new Date(article.published_at).toISOString());
  assert.equal(structured.dateModified, new Date(article.content_updated_at).toISOString());
  assert.equal(structured.author["@type"], "Person");
  assert.equal(structured.author["@id"], origin + "/blog/known-article#author");
  assert.equal(structured.author.name, "Verified Fixture Author");
  assert.equal(structured.author.url, undefined, "A text-only author credit must not claim a standalone profile URL");
  assert.equal(structured.publisher["@id"], origin + "#organization");
  assert.equal(structured.mainEntityOfPage["@id"], "https://chekad-ci.test-domain.org/blog/known-article");

  const secondArticleResponse = await fetch(base + "/blog/second-article");
  assert.equal(secondArticleResponse.status, 200);
  const secondArticleHtml = await secondArticleResponse.text();
  assert.match(secondArticleHtml, /Second published fixture article/);
  assert.match(secondArticleHtml, /Second Article SEO fixture title/);
  assert.match(secondArticleHtml, /Second Article SEO fixture description/);
  assert.doesNotMatch(secondArticleHtml, /Verified Fixture Author/);
  // A malformed graph or broken reference must fail even when the visible page is intact.
  assert.throws(() => assertGraph(articleHtml.replace('{"@context":', '{"@context"'), origin + "/blog/known-article"), SyntaxError);
  assert.throws(() => assertGraph(articleHtml.replace('"publisher":{"@id":"' + origin + '#organization"', '"publisher":{"@id":"#missing"'), origin + "/blog/known-article"), /Dangling reference/);
  const second = assertCanonical(secondArticleHtml, "/blog/second-article");
  assert.equal(second.entity.image, origin + cover);
  assert.equal(second.entity.author, undefined);
  assert.equal(structured.image, undefined, "Unverified external or social-only image");
  assert.notEqual(second.entity["@id"], structured["@id"]);

  // Only test records are changed. The emitted graph must follow edits immediately.
  for (const patch of [
    { cover_image_url: wrongType, media_assets: { [wrongType]: imageMetadata } },
    { cover_image_url: unavailable, media_assets: { [unavailable]: imageMetadata } },
    { cover_image_url: cover, media_assets: {} },
    { cover_image_url: cover, media_assets: { [cover]: { ...imageMetadata, is_decorative: true } } },
    { cover_image_url: "/api/content/admin/media/1/preview" },
    { cover_image_url: cover + "?token=PRIVATE_SENTINEL" },
  ]) {
    articleOverrides = {
      ...patch,
      published_at: "2025-02-29T04:30:00Z",
      content_updated_at: "2026-03-04T12:00:00",
      updated_at: "2026-03-04T12:00:00Z",
    };
    await invalidateCacheTags(["chekad:content:articles"]);
    const html = await (await fetch(base + "/blog/schema-check")).text();
    const { entity } = assertCanonical(html, "/blog/schema-check");
    assert.equal(entity.headline, scriptText);
    assert.doesNotMatch(html, /<script>window\.unexpected/);
    assert.equal(entity.datePublished, undefined);
    assert.equal(entity.dateModified, undefined);
    assert.equal(entity.image, undefined);
  }
  articleOverrides = {
    published_at: "2024-02-29T04:30:00+03:30",
    content_updated_at: "2023-02-28T04:30:00Z",
    updated_at: "2026-04-01T00:00:00Z",
  };
  await invalidateCacheTags(["chekad:content:articles"]);
  const leap = assertCanonical(await (await fetch(base + "/blog/schema-check")).text(), "/blog/schema-check");
  assert.equal(leap.entity.datePublished, "2024-02-29T01:00:00.000Z");
  assert.equal(leap.entity.dateModified, undefined);
  articleOverrides = { status: "draft" };
  await invalidateCacheTags(["chekad:content:articles"]);
  assertNoGraph(await (await fetch(base + "/blog/schema-check")).text());
  articleOverrides = {};

  const archiveResponse = await fetch(base + "/blog");
  assert.equal(archiveResponse.status, 200);
  const archiveHtml = await archiveResponse.text();
  assert.match(archiveHtml, /Published fixture article/);
  assert.match(archiveHtml, /Second published fixture article/);
  assert.match(archiveHtml, /تازه‌ترین نوشته/);
  assert.match(archiveHtml, /صفحه بعد/);
  const archivePosition = archiveHtml.indexOf("blog-archive-section");
  const closingCtaPosition = archiveHtml.indexOf("blog-bottom-section");
  assert.ok(archivePosition >= 0 && closingCtaPosition > archivePosition, "The SSR archive must render once before the closing call to action.");
  assert.equal(
    (archiveHtml.match(/<section class="blog-articles-section blog-archive-section"/g) || []).length,
    1,
    "The article archive must render exactly once in the HTML document.",
  );
  assert.ok(archiveHtml.includes('href="/blog/known-article"'));
  assert.equal(assertCanonical(archiveHtml, "/blog").page["@type"], "CollectionPage");

  const filteredArchive = await fetch(base + "/blog?q=mechanics", { redirect: "manual" });
  assert.equal(filteredArchive.status, 200);
  const filteredHtml = await filteredArchive.text();
  assert.match(filteredHtml, /name="robots" content="noindex, follow"/);
  assertCanonical(filteredHtml, "/blog");

  const secondArchivePage = await fetch(base + "/blog?page=2", { redirect: "manual" });
  assert.equal(secondArchivePage.status, 200);
  const secondArchiveHtml = await secondArchivePage.text();
  assert.match(secondArchiveHtml, /Page two archive fixture/);
  const normalizedSecondArchiveHtml = secondArchiveHtml.replace(/<!-- -->/g, "");
  assert.match(normalizedSecondArchiveHtml, /aria-current="page">صفحه ۲<\/span>/);
  assert.match(secondArchiveHtml, /name="robots" content="noindex, follow"/);
  assertCanonical(secondArchiveHtml, "/blog");

  const publicDraft = await fetch(base + "/pages/draft-only", { redirect: "manual" });
  assert.equal(publicDraft.status, 404, "Draft CMS pages must stay unavailable through public routes");
  const publicDraftHtml = await publicDraft.text();
  assertNoGraph(publicDraftHtml);
  assert.doesNotMatch(publicDraftHtml, /Draft-only CMS fixture|Server-rendered draft preview content/);

  const anonymousPreview = await fetch(base + "/admin/content/preview/draft-only", { redirect: "manual" });
  assert.equal(anonymousPreview.status, 307, "Anonymous CMS preview requests must redirect to admin login");
  assert.equal(anonymousPreview.headers.get("location"), "/admin/login");

  const invalidSessionPreview = await fetch(base + "/admin/content/preview/draft-only", {
    headers: { cookie: "chekad_access_token=invalid-token" },
    redirect: "manual",
  });
  assert.equal(invalidSessionPreview.status, 307, "Invalid administrator sessions must not reveal CMS drafts");
  assert.equal(invalidSessionPreview.headers.get("location"), "/admin/login");

  const authorizedPreview = await fetch(base + "/admin/content/preview/draft-only", {
    headers: { cookie: "chekad_access_token=preview-admin-token" },
    redirect: "manual",
  });
  assert.equal(authorizedPreview.status, 200);
  const previewHtml = await authorizedPreview.text();
  assertNoGraph(previewHtml);
  assert.match(previewHtml, /Draft-only CMS fixture/);
  assert.match(previewHtml, /Rendered draft section body/);
  assert.match(previewHtml, /alt="Draft preview image alternative"/);
  assert.match(previewHtml, /پیش‌نمایش مدیریتی/);
  assert.match(previewHtml, /name="robots" content="noindex, nofollow"/);
  assert.equal(authorizedPreview.headers.get("x-robots-tag"), "noindex, nofollow, noarchive");
  assert.equal(authorizedPreview.headers.get("cache-control"), "private, no-store, max-age=0");
  assert.equal(authorizedPreview.headers.get("referrer-policy"), "no-referrer");
  assert.equal((previewHtml.match(/<h1(?:\s|>)/g) || []).length, 1);
  assert.match(previewHtml, /id="main-content"/);
  assert.doesNotMatch(previewHtml, /<link rel="canonical"/);
  assert.doesNotMatch(previewHtml, /preview-admin-token/);
  assert.equal(authorizedPreview.headers.get("cache-control")?.includes("no-store"), true);

  const lifecycleFirst = await fetch(base + "/pages/lifecycle-page");
  assert.equal(lifecycleFirst.status, 200);
  const lifecycleFirstHtml = await lifecycleFirst.text();
  assert.match(lifecycleFirstHtml, /CMS lifecycle initial title/);
  assert.match(lifecycleFirstHtml, /CMS lifecycle initial SEO title/);
  assertCanonical(lifecycleFirstHtml, "/pages/lifecycle-page");

  lifecycleTitle = "CMS lifecycle updated title";
  lifecycleSeoTitle = "CMS lifecycle updated SEO title";
  await invalidateCacheTags(["chekad:content:public", "chekad:content:cms-pages"]);
  const lifecycleUpdated = await fetch(base + "/pages/lifecycle-page");
  assert.equal(lifecycleUpdated.status, 200);
  const lifecycleUpdatedHtml = await lifecycleUpdated.text();
  assert.match(lifecycleUpdatedHtml, /CMS lifecycle updated title/);
  assert.equal(assertCanonical(lifecycleUpdatedHtml, "/pages/lifecycle-page").page.name, lifecycleTitle);
  assert.match(lifecycleUpdatedHtml, /CMS lifecycle updated SEO title/);
  assert.doesNotMatch(lifecycleUpdatedHtml, /CMS lifecycle initial title/);

  lifecycleStatus = "draft";
  await invalidateCacheTags(["chekad:content:public", "chekad:content:cms-pages"]);
  assert.equal((await (await fetch(base + "/sitemap.xml")).text()).includes(lifecyclePage.canonical_path), false);
  const lifecycleUnpublished = await fetch(base + "/pages/lifecycle-page", { redirect: "manual" });
  assert.equal(lifecycleUnpublished.status, 404);
  const lifecycleUnpublishedHtml = await lifecycleUnpublished.text();
  assertNoGraph(lifecycleUnpublishedHtml);
  assert.doesNotMatch(lifecycleUnpublishedHtml, /CMS lifecycle updated title/);
  assert.match(lifecycleUnpublishedHtml, /name="robots" content="noindex"/);

  lifecycleStatus = "published";
  assert.equal((await (await fetch(base + "/sitemap.xml")).text()).includes(lifecyclePage.canonical_path), true);
  lifecycleTitle = "CMS lifecycle republished title";
  lifecycleSeoTitle = "CMS lifecycle republished SEO title";
  await invalidateCacheTags(["chekad:content:public", "chekad:content:cms-pages"]);
  const lifecycleRepublished = await fetch(base + "/pages/lifecycle-page");
  assert.equal(lifecycleRepublished.status, 200);
  const lifecycleRepublishedHtml = await lifecycleRepublished.text();
  assert.match(lifecycleRepublishedHtml, /CMS lifecycle republished title/);
  assert.match(lifecycleRepublishedHtml, /CMS lifecycle republished SEO title/);

  lifecycleStatus = "deleted";
  await invalidateCacheTags(["chekad:content:public", "chekad:content:cms-pages"]);
  assert.equal((await (await fetch(base + "/sitemap.xml")).text()).includes(lifecyclePage.canonical_path), false);
  assert.equal((await fetch(base + "/pages/lifecycle-page", { redirect: "manual" })).status, 404);
  lifecycleStatus = "published";
  assert.equal((await (await fetch(base + "/sitemap.xml")).text()).includes(lifecyclePage.canonical_path), true);
  lifecycleTitle = "CMS lifecycle initial title";
  lifecycleSeoTitle = "CMS lifecycle initial SEO title";

  const pageResponse = await fetch(base + "/pages/known-page");
  assert.equal(pageResponse.status, 200);
  const pageHtml = await pageResponse.text();
  assert.match(pageHtml, /Published fixture CMS page/);
  assert.match(pageHtml, /Server-rendered CMS page body/);
  assert.match(pageHtml, /CMS fixture SEO title/);
  assert.ok(pageHtml.includes('name="description" content="CMS fixture SEO description."'));
  assert.ok(pageHtml.includes('property="og:description" content="CMS OG fixture description"'));
  assert.match(pageHtml, /property="og:title" content="CMS OG fixture title | چکاد"/);
  assert.match(pageHtml, /content="noindex, follow"/);
  assert.ok(pageHtml.includes("chekad-logo.svg"));
  assert.equal(assertCanonical(pageHtml, "/pages/known-page").page["@type"], "WebPage");
  assert.equal((pageHtml.match(/<h1(?:\s|>)/g) || []).length, 1);
  assert.match(pageHtml, /id="main-content"/);

  for (const [slug, fixture] of Object.entries(cmsOverrideFixtures)) {
    const response = await fetch(base + fixture.pathname);
    assert.equal(response.status, 200, `CMS override route ${fixture.pathname} must be available`);
    const html = await response.text();
    assert.ok(html.includes(fixture.title), `CMS title must be server-rendered for ${fixture.pathname}`);
    assert.ok(html.includes(`Server-rendered CMS override body for ${slug}.`));
    assert.ok(html.includes(`CMS ${slug} SEO title`));
    assert.ok(html.includes(`name="description" content="CMS ${slug} SEO description."`));
    assert.ok(html.includes('content="index, follow"'));
    assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1, `CMS route ${fixture.pathname} must have exactly one H1`);
    assert.match(html, /id="main-content"/);
    const cms = assertCanonical(html, fixture.pathname);
    assert.equal(cms.page.name, fixture.title);
    assert.equal(cms.breadcrumbs, undefined, "A CMS override has no static fallback navigation");
  }

  aboutOverrideMode = "missing";
  await invalidateCacheTags(["chekad:content:public", "chekad:content:cms-pages"]);
  const missingOverride = await fetch(base + "/about");
  assert.equal(missingOverride.status, 200, "a missing static override must retain its route-owned fallback");
  const missingOverrideHtml = await missingOverride.text();
  assert.doesNotMatch(missingOverrideHtml, /CMS-managed About title|CMS about SEO title/);
  assert.equal((missingOverrideHtml.match(/<h1(?:\s|>)/g) || []).length, 1);

  aboutOverrideMode = "error";
  await invalidateCacheTags(["chekad:content:public", "chekad:content:cms-pages"]);
  const failedOverride = await fetch(base + "/about");
  assert.equal(failedOverride.status, 200, "a CMS outage must retain the static route fallback");
  const failedOverrideHtml = await failedOverride.text();
  assert.doesNotMatch(failedOverrideHtml, /CMS-managed About title|CMS about SEO title/);
  aboutOverrideMode = "published";
  await invalidateCacheTags(["chekad:content:public", "chekad:content:cms-pages"]);

  showOverrides = false;
  await invalidateCacheTags(["chekad:content:public", "chekad:content:cms-pages"]);
  for (const { pathname } of Object.values(cmsOverrideFixtures)) {
    const response = await fetch(base + pathname);
    assert.equal(response.status, 200);
    const fallback = assertCanonical(await response.text(), pathname);
    assert.equal(fallback.page["@type"], pathname === "/mentorship" ? "CollectionPage" : "WebPage");
    assert.equal(Boolean(fallback.breadcrumbs), pathname !== "/");
  }
  showOverrides = true;
  await invalidateCacheTags(["chekad:content:public", "chekad:content:cms-pages"]);
  const mentorshipDirectoryResponse = await fetch(base + "/mentorship");
  assert.equal(mentorshipDirectoryResponse.status, 200);
  const mentorshipDirectoryHtml = await mentorshipDirectoryResponse.text();
  assert.match(mentorshipDirectoryHtml, /Fixture Mentor/);
  assert.match(mentorshipDirectoryHtml, /A truthful mentor profile/);
  const mentorshipService = assertCanonical(mentorshipDirectoryHtml, "/mentorship").entity;
  assert.equal(mentorshipService?.["@type"], "Service");
  assert.equal(mentorshipService?.provider?.["@id"], origin + "#organization");
  assert.equal(mentorshipService?.serviceType, "مشاوره کنکور");
  assert.ok(mentorshipDirectoryHtml.includes('alt="Mentor portrait alternative"'));
  assert.doesNotMatch(mentorshipDirectoryHtml, /current_load|capacity/);

  const spoofedHeaders = { "x-forwarded-host": "fake.invalid", "x-chekad-canonical-url": "https://fake.invalid",
    cookie: "session=PRIVATE_SENTINEL" };
  const robots = await fetch(base + "/robots.txt", { headers: spoofedHeaders, redirect: "manual" });
  assert.equal(robots.status, 200, "robots.txt must be served directly without a redirect");
  assert.equal(robots.url, base + "/robots.txt");
  assert.match(robots.headers.get("content-type") || "", /text\/plain/);
  const rules = await robots.text();
  assert.ok(rules.includes("Sitemap: " + origin + "/sitemap.xml"));
  assert.match(rules, /^Allow: \/$/m);
  assert.doesNotMatch(rules, /fake\.invalid|localhost|PRIVATE_SENTINEL|Disallow: \/(?:_next|api\/$|api\/content\/media|mentor$)/m);

  const robotGroups = rules.trim().split(/\r?\n\s*\r?\n/);
  const getRobotGroup = (agent) => {
    const matches = robotGroups.filter((group) => group.split(/\r?\n/).some((line) => line === "User-Agent: " + agent));
    assert.equal(matches.length, 1, agent + " must have exactly one robots group");
    return matches[0];
  };
  const expectedPrivateRules = [
    "/dashboard$", "/dashboard?", "/dashboard/",
    "/admin$", "/admin?", "/admin/",
    "/mentor$", "/mentor?", "/mentor/",
    "/teacher$", "/teacher?", "/teacher/",
    "/api/auth/", "/api/application/", "/api/people/admin/",
    "/api/content/admin/", "/api/content/student/",
  ];
  for (const agent of ["*", "GPTBot", "ClaudeBot", "Google-Extended"]) {
    const group = getRobotGroup(agent);
    assert.match(group, /^Allow: \/$/m, agent);
    assert.doesNotMatch(group, /^Disallow: \/$/m, agent);
    for (const path of expectedPrivateRules) {
      assert.ok(group.includes("Disallow: " + path), agent + " must keep " + path + " disallowed");
    }
    for (const path of ["/admin/login", "/mentor/login", "/teacher/login"]) {
      assert.ok(group.includes("Allow: " + path), agent + " must preserve login crawl access");
    }
  }
  const wildcardGroup = getRobotGroup("*");
  for (const searchAgent of ["OAI-SearchBot", "PerplexityBot", "Claude-SearchBot"]) {
    assert.ok(wildcardGroup.includes("Allow: /"), searchAgent + " inherits the current wildcard public-crawl policy");
  }
  assert.equal((rules.match(/^Sitemap:/gm) || []).length, 1, "robots.txt must declare one canonical sitemap");
  for (const path of ["/login", "/register", "/verify", "/dashboard", "/dashboard/messages", "/admin",
    "/admin/login", "/mentor", "/mentor/login", "/teacher", "/teacher/login", "/admin/content/resources/15/preview"]) {
    const result = await fetch(base + path, { redirect: "manual" });
    assert.match(result.headers.get("x-robots-tag") || "", /noindex, nofollow/, path);
  }
  const unknownListParameter = await fetch(base + "/blog?sort=date", { redirect: "manual" });
  assert.equal(unknownListParameter.status, 308, "unsupported list parameters must redirect to the normalized URL");
  assert.equal(unknownListParameter.headers.get("x-robots-tag"), "noindex, follow");
  assert.equal(new URL(unknownListParameter.headers.get("location"), base).pathname, "/blog");

  for (const path of ["/exams?field=physics", "/questions?page=2",
    "/resources?q=term", "/question-sets/known-set?page=2", landing + "/categories/primary/nested?year=1403",
    "/mentorship?mentor_track=physics_olympiad&q=fixture", "/tutoring?field=physics&q=fixture"]) {
    const pathname = path.split("?")[0];
    let result = await fetch(base + path, { redirect: "manual" });
    assert.equal(result.headers.get("x-robots-tag"), "noindex, follow", path);
    if (result.status === 308) {
      const normalizedUrl = new URL(result.headers.get("location"), base);
      assert.equal(normalizedUrl.pathname, pathname, path);
      assert.equal(normalizedUrl.searchParams.has("sort"), false, path);
      result = await fetch(normalizedUrl, { redirect: "manual" });
      assert.equal(result.headers.get("x-robots-tag"), "noindex, follow", path);
    }
    assert.equal(result.status, 200, path);
    assertCanonical(await result.text(), pathname);
  }
  const sitemapResponse = await fetch(base + "/sitemap.xml", { headers: spoofedHeaders });
  assert.equal(sitemapResponse.status, 200, "the public profile sitemap must be available");
  assert.match(sitemapResponse.headers.get("content-type") || "", /application\/xml/i);
  const sitemapXml = await sitemapResponse.text();
  assert.match(sitemapXml, /<loc>https:\/\/chekad-ci\.test-domain\.org\/mentorship\/43<\/loc>/);
  assert.match(sitemapXml, /<loc>https:\/\/chekad-ci\.test-domain\.org\/tutoring\/42<\/loc>/);
  assert.match(sitemapXml, /<lastmod>2026-12-17T10:00:00(?:\.000)?Z<\/lastmod>/);
  assert.match(sitemapXml, /<lastmod>2026-12-17T11:00:00(?:\.000)?Z<\/lastmod>/);
  assert.match(sitemapXml, /<lastmod>2026-12-17T09:00:00(?:\.000)?Z<\/lastmod>/);
  assert.match(sitemapXml, /<lastmod>2026-12-17T08:00:00(?:\.000)?Z<\/lastmod>/);
  assert.doesNotMatch(sitemapXml, /\/mentorship\/46|\/tutoring\/46/, "public but explicitly noindex profiles must stay out of the sitemap");
  assert.doesNotMatch(sitemapXml, /\/questions\/noindex-question/, "noindex question records must stay out of the sitemap");
  const sitemapLocations = parseSitemap(sitemapXml, "urlset");
  const sitemapTitles = new Map();
  assert.doesNotMatch(sitemapXml, /fake\.invalid|localhost|PRIVATE_SENTINEL|download|draft-only|known-page|<loc>[^<]*\?/);
  assert.ok(sitemapXml.includes("<lastmod>" + new Date(article.content_updated_at).toISOString() + "</lastmod>"));
  assert.equal(new Set(sitemapLocations).size, sitemapLocations.length);
  assert.equal(sitemapXml, await (await fetch(base + "/sitemap.xml")).text());
  for (const path of [...discoveryPaths, lifecyclePage.canonical_path, "/about", "/terms", "/privacy", "/mentorship", "/tutoring"]) {
    assert.ok(sitemapLocations.includes(origin + path), path);
  }
  assert.ok(sitemapLocations.includes(origin));
  for (const href of sitemapLocations) {
    const parsed = new URL(href);
    assert.equal(parsed.origin, origin);
    assert.ok(!parsed.search && !parsed.hash && !parsed.username && !parsed.password);
    const result = await fetch(base + parsed.pathname, { redirect: "manual" });
    assert.equal(result.status, 200, href);
    assert.doesNotMatch(result.headers.get("x-robots-tag") || "", /noindex/, href);
    const html = await result.text();
    assert.doesNotMatch(html, /name="robots" content="[^"]*noindex/, href);
    assertSeoHtmlContract(html, parsed.pathname, sitemapTitles);
    assertCanonical(html, parsed.pathname);
  }
  // Crawl the rendered internal-link graph from the homepage. Every indexable
  // sitemap URL must be reachable through real HTML anchors; the lifecycle page
  // below is an isolated test fixture, not a production navigation destination.
  const expectedInternalPaths = new Set(sitemapLocations
    .map((location) => new URL(location).pathname)
    .filter((pathname) => pathname !== lifecyclePage.canonical_path));
  const crawlQueue = ["/"];
  const crawledPaths = new Set();
  const internalLinkTargets = new Set();
  const canLeadToIndexablePage = (pathname) => expectedInternalPaths.has(pathname)
    || [...expectedInternalPaths].some((target) => target.startsWith(pathname === "/" ? "/" : pathname + "/"));

  while (crawlQueue.length) {
    const pathname = crawlQueue.shift();
    if (crawledPaths.has(pathname)) continue;
    crawledPaths.add(pathname);
    const response = await fetch(base + pathname, { redirect: "manual" });
    assert.equal(response.status, 200, `Internal crawl reached a non-200 destination: ${pathname}`);
    const html = await response.text();
    const anchors = [...html.matchAll(/<a\b[^>]*\bhref=(["'])(.*?)\1/gi)];
    for (const anchor of anchors) {
      const rawHref = anchor[2].replace(/&amp;/g, "&");
      let target;
      try {
        target = new URL(rawHref, base);
      } catch {
        continue;
      }
      if (target.origin !== base || target.search || target.hash) continue;
      const targetPath = target.pathname.replace(/\/+$/, "") || "/";
      if (targetPath.startsWith("/api/")) continue;
      internalLinkTargets.add(targetPath);
      if (!crawledPaths.has(targetPath) && canLeadToIndexablePage(targetPath)) {
        crawlQueue.push(targetPath);
      }
    }
  }

  for (const path of internalLinkTargets) {
    const linkedResponse = await fetch(base + path, { redirect: "manual" });
    assert.ok([200, 301, 302, 307, 308].includes(linkedResponse.status), "Broken internal anchor " + path + ": HTTP " + linkedResponse.status);
    if ([301, 302, 307, 308].includes(linkedResponse.status)) {
      const location = linkedResponse.headers.get("location");
      assert.ok(location, "Internal redirect has no Location header: " + path);
      assert.equal(new URL(location, base).origin, base, "Internal redirect escapes the site origin: " + path);
    }
  }
  console.log("Internal anchor status audit passed for", internalLinkTargets.size, "unique page links.");

  const orphanedIndexablePaths = [...expectedInternalPaths].filter((pathname) => !crawledPaths.has(pathname));
  assert.deepEqual(orphanedIndexablePaths, [], `Indexable sitemap pages are not internally discoverable from the homepage: ${orphanedIndexablePaths.join(", ")}`);
  console.log("Internal discovery crawl passed for", expectedInternalPaths.size, "indexable sitemap URLs across", crawledPaths.size, "relevant pages.");
  assert.ok(sitemapLocations.length >= 6, "the sitemap must contain eligible people, question archive/details, question-set archive/details and any eligible resource pages");
  const resourceLocations = sitemapLocations.filter((url) => url.includes("/resources"));
  assert.ok(resourceLocations.every((url) => {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && (parsed.pathname === "/resources" || parsed.pathname.startsWith("/resources/")) && !parsed.search;
  }), "resource sitemap entries must use an absolute HTTPS canonical URL without query parameters");
  assert.ok(sitemapLocations.includes("https://chekad-ci.test-domain.org/questions"));
  assert.ok(sitemapLocations.includes("https://chekad-ci.test-domain.org/questions/known-question"));
  assert.ok(sitemapLocations.includes("https://chekad-ci.test-domain.org/question-sets"));
  assert.ok(sitemapLocations.includes("https://chekad-ci.test-domain.org/question-sets/known-set"));
  assert.ok(sitemapLocations.every((url) => !/\/admin|\/dashboard|\?/.test(url)), "sitemap URLs must not contain private paths or query parameters");

  sitemapMode = "noindex";
  await invalidateCacheTags(["chekad:content:public", "chekad:content:cms-pages"]);
  assert.ok(!parseSitemap(await (await fetch(base + "/sitemap.xml")).text(), "urlset").includes(origin + "/about"));
  assert.match(await (await fetch(base + "/about")).text(), /name="robots" content="noindex/);
  for (sitemapMode of ["offline", "malformed", "invalid"]) {
    const failure = await fetch(base + "/sitemap.xml");
    assert.equal(failure.status, 503);
    assert.equal(failure.headers.get("retry-after"), "60");
    assert.match(failure.headers.get("cache-control"), /no-store/);
    assert.doesNotMatch(await failure.text(), /<loc>|PRIVATE_SENTINEL/);
  }
  sitemapMode = "large";
  const parts = parseSitemap(await (await fetch(base + "/sitemap.xml")).text(), "sitemapindex");
  assert.deepEqual(parts, [origin + "/sitemap-1.xml", origin + "/sitemap-2.xml"]);
  const all = [];
  for (const part of parts) {
    const result = await fetch(base + new URL(part).pathname);
    assert.equal(result.status, 200, part);
    all.push(...parseSitemap(await result.text(), "urlset"));
  }
  assert.equal(new Set(all).size, 50000 + sitemapLocations.length);
  assert.equal(all.length, new Set(all).size);
  sitemapMode = "normal";
  assert.equal((await fetch(base + "/sitemap-2.xml")).status, 404);
  peopleServiceUnavailable = true;
  const unavailableSitemap = await fetch(base + "/sitemap.xml", { redirect: "manual" });
  assert.equal(unavailableSitemap.status, 503, "a People Service failure must not emit a partial sitemap");
  peopleServiceUnavailable = false;

  const tutoringDirectoryResponse = await fetch(base + "/tutoring");
  assert.equal(tutoringDirectoryResponse.status, 200);
  const tutoringDirectoryHtml = await tutoringDirectoryResponse.text();
  assert.match(tutoringDirectoryHtml, /Fixture Tutor/);
  assert.match(tutoringDirectoryHtml, /A truthful tutor bio/);
  const tutoringService = assertCanonical(tutoringDirectoryHtml, "/tutoring").entity;
  assert.equal(tutoringService?.["@type"], "Service");
  assert.equal(tutoringService?.provider?.["@id"], origin + "#organization");
  assert.equal(tutoringService?.serviceType, "کلاس خصوصی المپیاد");
  assert.match(tutoringDirectoryHtml, /Mechanics and electromagnetism/);
  assert.ok(tutoringDirectoryHtml.includes('alt="Tutor portrait alternative"'));
  assert.doesNotMatch(tutoringDirectoryHtml, /current_load|capacity/);

  const tutorResponse = await fetch(base + "/tutoring/42");
  assert.equal(tutorResponse.status, 200);
  const tutorHtml = await tutorResponse.text();
  assert.match(tutorHtml, /Tutor SEO fixture title/);
  assert.match(tutorHtml, /name="description" content="Tutor SEO fixture description"/);
  assert.match(tutorHtml, /alt="Tutor portrait alternative"/);
  assert.match(tutorHtml, /property="og:title" content="Tutor OG fixture title | چکاد"/);
  assert.match(tutorHtml, /property="og:image:alt" content="Tutor social image alternative"/);
  assert.match(tutorHtml, /content="index, follow"/);
  assert.match(tutorHtml, /A truthful tutor bio/);
  assert.match(tutorHtml, /Mechanics and electromagnetism/);
  assert.match(tutorHtml, /Introduction to mechanics/);
  assert.match(tutorHtml, /"@type":"Person"/);
  assert.match(tutorHtml, /"jobTitle":"مدرس"/);
  assert.doesNotMatch(tutorHtml, /"award"/);
  assert.match(tutorHtml, /آشنایی با مسیر/);
  assert.ok(tutorHtml.includes('href="/olympiads/physics"'));
  assert.doesNotMatch(tutorHtml, /در حال دریافت پروفایل مدرس/);
  const tutor = assertCanonical(tutorHtml, "/tutoring/42");
  assert.equal(tutor.page["@type"], "ProfilePage");
  assert.equal(tutor.entity["@type"], "Person");
  assert.equal(tutor.entity["@id"], origin + "/tutoring/42#person");
  assert.equal(tutor.entity.jobTitle, "مدرس");
  assert.equal(tutor.entity.name, "Fixture Tutor");

  const fallbackTutorResponse = await fetch(base + "/tutoring/47");
  assert.equal(fallbackTutorResponse.status, 200);
  const fallbackTutorHtml = await fallbackTutorResponse.text();
  assert.match(fallbackTutorHtml, /name="description" content="Advanced algorithms"/);
  assertCanonical(fallbackTutorHtml, "/tutoring/47");

  const noIndexTutorResponse = await fetch(base + "/tutoring/46");
  assert.equal(noIndexTutorResponse.status, 200);
  const noIndexTutorHtml = await noIndexTutorResponse.text();
  assert.match(noIndexTutorHtml, /name="robots" content="noindex, follow"/);
  assertCanonical(noIndexTutorHtml, "/tutoring/46");

  const missingTutor = await fetch(base + "/tutoring/44", { redirect: "manual" });
  assert.equal(missingTutor.status, 404, "private or missing tutors must return a real 404");
  assert.match(await missingTutor.text(), /name="robots" content="noindex"/);

  const tutorServiceFailure = await fetch(base + "/tutoring/45", { redirect: "manual" });
  assert.equal(tutorServiceFailure.status, 500, "People Service failures must not be misreported as missing profiles");

  const mentorResponse = await fetch(base + "/mentorship/43");
  assert.equal(mentorResponse.status, 200);
  const mentorHtml = await mentorResponse.text();
  assert.match(mentorHtml, /Fixture Mentor/);
  assert.match(mentorHtml, /Mentor SEO fixture title/);
  assert.match(mentorHtml, /name="description" content="Mentor SEO fixture description"/);
  assert.match(mentorHtml, /alt="Mentor portrait alternative"/);
  assert.match(mentorHtml, /"knowsAbout":\["المپیاد فیزیک","Classical mechanics"\]/);
  assert.match(mentorHtml, /property="og:title" content="Mentor OG fixture title | چکاد"/);
  assert.match(mentorHtml, /property="og:image:alt" content="Mentor social image alternative"/);
  assert.match(mentorHtml, /"@type":"Person"/);
  assert.match(mentorHtml, /"jobTitle":"مشاور"/);
  assert.doesNotMatch(mentorHtml, /"award"/);
  assert.match(mentorHtml, /آشنایی با مسیر/);
  assert.ok(mentorHtml.includes('href="/olympiads/physics"'), "a mentor's declared physics track must link to the physics specialty page even when field is unset");
  assert.match(mentorHtml, /<dl class="grid gap-4/);
  const mentor = assertCanonical(mentorHtml, "/mentorship/43");
  assert.equal(mentor.page["@type"], "ProfilePage");
  assert.equal(mentor.entity["@type"], "Person");
  assert.equal(mentor.entity["@id"], origin + "/mentorship/43#person");
  assert.equal(mentor.entity.jobTitle, "مشاور");
  assert.equal(mentor.entity.name, "Fixture Mentor");

  const fallbackMentorResponse = await fetch(base + "/mentorship/47");
  assert.equal(fallbackMentorResponse.status, 200);
  const fallbackMentorHtml = await fallbackMentorResponse.text();
  assert.match(fallbackMentorHtml, /name="description" content="المپیاد فیزیک"/);
  assert.match(fallbackMentorHtml, /href="\/olympiads\/physics"/);
  assertCanonical(fallbackMentorHtml, "/mentorship/47");

  const noIndexMentorResponse = await fetch(base + "/mentorship/46");
  assert.equal(noIndexMentorResponse.status, 200);
  const noIndexMentorHtml = await noIndexMentorResponse.text();
  assert.match(noIndexMentorHtml, /name="robots" content="noindex, follow"/);
  assertCanonical(noIndexMentorHtml, "/mentorship/46");

  const missingMentor = await fetch(base + "/mentorship/44", { redirect: "manual" });
  assert.equal(missingMentor.status, 404, "private or missing mentors must return a real 404");
  assert.match(await missingMentor.text(), /name="robots" content="noindex"/);

  const questionsArchiveResponse = await fetch(base + "/questions");
  assert.equal(questionsArchiveResponse.status, 200);
  const questionsArchiveHtml = await questionsArchiveResponse.text();
  assert.match(questionsArchiveHtml, /Published fixture question/);
  assert.equal(assertCanonical(questionsArchiveHtml, "/questions").page["@type"], "CollectionPage");

  const filteredQuestionsResponse = await fetch(base + "/questions?track=olympiad&field=physics");
  assert.equal(filteredQuestionsResponse.status, 200);
  const filteredQuestionsHtml = await filteredQuestionsResponse.text();
  assert.match(filteredQuestionsHtml, /name="robots" content="noindex, follow"/);
  assertCanonical(filteredQuestionsHtml, "/questions");

  const questionSetsArchiveResponse = await fetch(base + "/question-sets");
  assert.equal(questionSetsArchiveResponse.status, 200);
  const questionSetsArchiveHtml = await questionSetsArchiveResponse.text();
  assert.match(questionSetsArchiveHtml, /Published fixture question set/);
  assert.equal(assertCanonical(questionSetsArchiveHtml, "/question-sets").page["@type"], "CollectionPage");

  const questionResponse = await fetch(base + "/questions/known-question");
  assert.equal(questionResponse.status, 200);
  const questionHtml = await questionResponse.text();
  assert.match(questionHtml, /Published fixture question/);
  assert.match(questionHtml, /Server-rendered question prompt/);
  assert.match(questionHtml, /class="katex"/, "math expressions must be server-rendered as KaTeX HTML");
  assert.match(questionHtml, /<math/, "math output must include accessible MathML");
  assert.match(questionHtml, /Question diagram alternative/);
  assert.match(questionHtml, /width="1280"/);
  assert.match(questionHtml, /height="720"/);
  assert.match(questionHtml, /Option A/);
  assert.match(questionHtml, /دریافت فایل PDF/);
  assert.match(questionHtml, /known-question-handout.pdf/);
  assert.match(questionHtml, /Question SEO fixture title/);
  assert.match(questionHtml, /"@type":"Question"/);
  assert.doesNotMatch(questionHtml, /"acceptedAnswer"/, "question structured data must not expose an answer key");
  assert.match(questionHtml, /Related fixture question/);
  assert.match(questionHtml, /property="og:title" content="Question OG fixture title | چکاد"/);
  const questionGraph = assertCanonical(questionHtml, "/questions/known-question");
  assert.equal(questionGraph.entity["@type"], "Question");
  assert.match(questionGraph.entity.text, /Server-rendered question prompt/);
  assert.doesNotMatch(JSON.stringify(questionGraph), /Released fixture solution|Option A|Option B/);
  const relatedQuestionResponse = await fetch(base + "/questions/related-question", { redirect: "manual" });
  assert.equal(relatedQuestionResponse.status, 200, "Every published related-question fixture linked from a page must have a detail route");
  const relatedQuestionHtml = await relatedQuestionResponse.text();
  assert.match(relatedQuestionHtml, /Related fixture question/);
  const relatedQuestionGraph = assertCanonical(relatedQuestionHtml, "/questions/related-question");
  assert.equal(relatedQuestionGraph.entity["@type"], "Question");


  const missingQuestion = await fetch(base + "/questions/unknown-question", { redirect: "manual" });
  assert.equal(missingQuestion.status, 404);
  assert.match(await missingQuestion.text(), /name="robots" content="noindex"/);

  const setResponse = await fetch(base + "/question-sets/known-set");
  assert.equal(setResponse.status, 200);
  const setHtml = await setResponse.text();
  assert.match(setHtml, /Published fixture question set/);
  assert.match(setHtml, /Server-rendered question prompt/);
  assert.match(setHtml, /Question set SEO fixture title/);
  assert.match(setHtml, /"@type":"CollectionPage"/);
  assert.match(setHtml, /"@type":"ItemList"/);
  const setGraph = assertCanonical(setHtml, "/question-sets/known-set");
  assert.equal(setGraph.page["@type"], "CollectionPage");
  assert.equal(setGraph.entity["@type"], "ItemList");
  assert.equal(setGraph.entity.itemListElement[0].url, questionGraph.page.url);
  const setPageTwo = assertCanonical(await (await fetch(base + "/question-sets/known-set?page=2")).text(), "/question-sets/known-set");
  assert.equal(setPageTwo.entity.itemListElement[0].position, 21);
  assert.equal(setPageTwo.entity.itemListElement[0].url, origin + "/questions/related-question");

  const resourceResponse = await fetch(base + "/resources/olympiad/physics/items/known-resource");
  assert.equal(resourceResponse.status, 200);
  const resourceHtml = await resourceResponse.text();
  assert.match(resourceHtml, /Published fixture resource/);
  assert.match(resourceHtml, /Server-rendered resource description/);
  assert.match(resourceHtml, /Resource SEO fixture title/);
  assert.match(resourceHtml, /دریافت فایل PDF/);
  const pdf = assertCanonical(resourceHtml, "/resources/olympiad/physics/items/known-resource");
  assert.equal(pdf.entity["@type"], "LearningResource");
  assert.equal(pdf.entity.learningResourceType, "فایل PDF");

  const missingResource = await fetch(base + "/resources/olympiad/physics/items/missing-resource", { redirect: "manual" });
  assert.equal(missingResource.status, 404);
  assert.match(await missingResource.text(), /name="robots" content="noindex"/);

  const privateDashboardResponse = await fetch(base + "/dashboard/exams");
  assert.equal(privateDashboardResponse.status, 200);
  const privateDashboardHtml = await privateDashboardResponse.text();
  assertNoGraph(privateDashboardHtml);
  assert.match(privateDashboardHtml, /name="robots" content="noindex,\s*nofollow"/i);

  const examsArchiveResponse = await fetch(base + "/exams");
  assert.equal(examsArchiveResponse.status, 200);
  const examsArchiveHtml = await examsArchiveResponse.text();
  assert.match(examsArchiveHtml, /Published fixture exam/, "the public exam archive must include published API data in initial HTML");
  assert.match(examsArchiveHtml, /المپیاد فیزیک/);
  assert.match(examsArchiveHtml, /مشاهده جزئیات/);
  assert.equal(assertCanonical(examsArchiveHtml, "/exams").page["@type"], "CollectionPage");

  const examResponse = await fetch(base + "/exams/known-exam");
  assert.equal(examResponse.status, 200);
  const examHtml = await examResponse.text();
  assert.match(examHtml, /Published fixture exam/);
  assert.match(examHtml, /Exam SEO fixture title/);
  assert.match(examHtml, /Exam SEO fixture description/);
  assert.match(examHtml, /property="og:title" content="Exam OG fixture title | چکاد"/);
  assert.ok(examHtml.includes('property="og:image" content="https://cdn.example.org/exam-cover.webp"'));
  assert.match(examHtml, /سال آزمون/);
  assert.doesNotMatch(examHtml, /correct_answer|results_published|registration_url|Attempt/);
  const examGraph = assertCanonical(examHtml, "/exams/known-exam");
  assert.equal(examGraph.page["@type"], "WebPage");
  assert.equal(examGraph.entity?.["@type"], "Event");
  assert.equal(examGraph.entity?.organizer?.["@id"], origin + "#organization");
  assert.equal(examGraph.entity?.startDate, "2026-01-02T10:00:00.000Z");
  assert.equal(examGraph.page.datePublished, "2026-01-02T00:00:00.000Z");
  assert.equal(examGraph.page.dateModified, "2026-01-03T00:00:00.000Z");

  const computerExamResponse = await fetch(base + "/exams/computer-practice", { redirect: "manual" });
  assert.equal(computerExamResponse.status, 200, "Every published exam fixture linked from the archive must have a detail route");
  const computerExamHtml = await computerExamResponse.text();
  assert.match(computerExamHtml, /Published fixture computer exam/);
  const computerExamGraph = assertCanonical(computerExamHtml, "/exams/computer-practice");
  assert.equal(computerExamGraph.page["@type"], "WebPage");
  assert.equal(computerExamGraph.entity?.["@type"], "Event");

  const draftExam = await fetch(base + "/exams/draft-exam", { redirect: "manual" });
  assert.equal(draftExam.status, 404, "Draft exams must not have a public detail page");
  const draftHtml = await draftExam.text();
  assert.match(draftHtml, /name="robots" content="noindex"/);
  assertNoGraph(draftHtml);

  for (const path of ["/resources/physics", "/resources/computer"]) {
    const response = await fetch(base + path, { redirect: "manual" });
    assert.equal(response.status, 404, `${path} must remain a 404 while no verified destination exists`);
    assert.equal(response.headers.get("location"), null, `${path} must not receive a guessed redirect`);
  }

  const trackingResponse = await fetch(base + "/about?utm_source=ci&utm_campaign=seo&keep=1", { redirect: "manual" });
  assert.equal(trackingResponse.status, 308);
  const trackingLocation = new URL(trackingResponse.headers.get("location"), base);
  assert.equal(trackingLocation.pathname, "/about");
  assert.equal(trackingLocation.searchParams.has("utm_source"), false);
  assert.equal(trackingLocation.searchParams.has("utm_campaign"), false);
  assert.equal(trackingLocation.searchParams.get("keep"), "1");

  const trailingSlashResponse = await fetch(base + "/about/?utm_source=ci&keep=2", { redirect: "manual" });
  assert.equal(trailingSlashResponse.status, 308);
  const slashLocation = new URL(trailingSlashResponse.headers.get("location"), base);
  assert.equal(slashLocation.pathname, "/about");
  assert.equal(slashLocation.searchParams.has("utm_source"), false, `Unexpected combined slash/tracking redirect: ${slashLocation.toString()}`);
  assert.equal(slashLocation.searchParams.get("keep"), "2");

  const canonicalResponse = await fetch(base + "/about", {
    headers: { "x-chekad-canonical-url": "https://attacker.example/forged" },
  });
  assert.equal(canonicalResponse.status, 200);
  assertCanonical(await canonicalResponse.text(), "/about");

  const unregisteredResponse = await fetch(base + "/not-a-registered-public-route", {
    headers: { "x-chekad-canonical-url": "https://attacker.example/forged" },
    redirect: "manual",
  });
  assert.equal(unregisteredResponse.status, 404);
  const unregisteredHtml = await unregisteredResponse.text();
  assertNoGraph(unregisteredHtml);
  assert.match(unregisteredHtml, /این صفحه پیدا نشد/);
  assert.match(unregisteredHtml, /name="robots" content="noindex"/);
  assert.doesNotMatch(unregisteredHtml, /<link rel="canonical"/);
  assert.doesNotMatch(unregisteredHtml, /attacker\.example/);

  for (const path of ["/terms", "/mentorship/apply", "/resources", "/resources/konkur",
    "/resources/konkur/humanities", "/resources/konkur/humanities/categories/primary/nested",
    "/resources/olympiad/computer/past-exams", "/resources/konkur/mathematics", "/resources/konkur/experimental_sciences"]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    const { page: graphPage } = assertCanonical(await response.text(), path);
    assert.equal(graphPage["@type"], path.startsWith("/resources") ? "CollectionPage" : "WebPage");
  }
  const bookPath = "/resources/konkur/humanities/items/known-book";
  const book = assertCanonical(await (await fetch(base + bookPath)).text(), bookPath);
  assert.equal(book.entity["@type"], "Book");
  assert.equal(book.entity.isbn, "9780306406157");
  assert.equal(book.entity.numberOfPages, 81);
  assert.equal(book.entity.author["@type"], "Person");
  assert.equal(book.entity.author["@id"], origin + bookPath + "#author");
  assert.equal(book.entity.author.name, "Book author");
  assert.equal(book.entity.author.url, undefined);
  assert.equal(book.entity.publisher["@type"], "Organization");
  assert.equal(book.entity.publisher["@id"], origin + bookPath + "#publisher");
  assert.equal(book.entity.publisher.name, "Book publisher");
  assert.equal(book.entity.publisher.url, undefined);
  assert.equal(book.entity.datePublished, undefined, "A year is not a publication timestamp");
  assert.deepEqual(book.breadcrumbs.itemListElement.map(item => item.name),
    ["خانه", "مرکز منابع", "کنکور", "کنکور علوم انسانی", "Parent", "Child", "Book fixture"]);

  for (const patch of [{ status: "draft" }, { access_level: "restricted" }, { publication_permission_status: "revoked" }]) {
    bookOverrides = patch;
    await invalidateCacheTags(["chekad:content:public", "chekad:content:resources"]);
    assertNoGraph(await (await fetch(base + bookPath)).text());
  }
  bookOverrides = { author: null, publisher: null, isbn: "9780306406158" };
  await invalidateCacheTags(["chekad:content:public", "chekad:content:resources"]);
  const thinBook = assertCanonical(await (await fetch(base + bookPath)).text(), bookPath);
  assert.equal(thinBook.entity, undefined, "Insufficient bibliographic evidence must not produce a Book");
  bookOverrides = { resource_type: "pdf", isbn: null, edition: null };
  await invalidateCacheTags(["chekad:content:public", "chekad:content:resources"]);
  const legacyPdf = assertCanonical(await (await fetch(base + bookPath)).text(), bookPath);
  assert.equal(legacyPdf.entity["@type"], "LearningResource");
  bookOverrides = { resource_kind: "past_exam", resource_type: "pdf" };
  await invalidateCacheTags(["chekad:content:public", "chekad:content:resources"]);
  const pastExam = assertCanonical(await (await fetch(base + bookPath)).text(), bookPath);
  assert.equal(pastExam.entity["@type"], "LearningResource");
  assert.equal(pastExam.entity.isbn, undefined);
  bookOverrides = {};

  for (const path of ["/login", "/register", "/verify", "/admin/login", "/mentor/login", "/teacher/login",
    "/tutoring/99999", "/mentorship/99999", "/questions/missing", "/question-sets/missing", "/resources/konkur/physics"]) {
    const result = await fetch(base + path, { redirect: "manual" });
    assert.ok([200, 307, 404].includes(result.status), path);
    assertNoGraph(await result.text());
  }
  const logo = await fetch(base + "/chekad-logo.svg");
  assert.equal(logo.status, 200);
  assert.match(logo.headers.get("content-type"), /image\/svg/);
  if (process.env.RUN_LIGHTHOUSE === "true") {
    const originalExamCover = exam.cover_image_url;
    const originalExamMedia = exam.media_assets;
    const originalMentorImage = publicMentorFixture.image_url;
    const originalMentorMedia = publicMentorFixture.media_assets;
    const originalTutorImage = publicTutorFixture.image_url;
    const originalTutorMedia = publicTutorFixture.media_assets;
    const originalRelatedArticleImage = secondArticle.cover_image_url;
    const originalRelatedArticleMedia = secondArticle.media_assets;
    const originalCmsImage = page.image_url;
    const originalCmsAlt = page.image_alt;
    const originalCmsMedia = page.media_assets;
    const originalShowOverrides = showOverrides;
    const reportDirectory = join(process.env.RUNNER_TEMP || "/tmp", "chekad-lighthouse-reports");
    mkdirSync(reportDirectory, { recursive: true });

    // Use real, locally served project media so responsive source selection and layout
    // are measured without external network access or placeholder SVG dimensions.
    lighthouseAssetsEnabled = true;
    showOverrides = false;
    articleOverrides = {
      cover_image_url: viewportImage,
      cover_image_alt: "تصویر آزمایشی مقاله",
      media_assets: viewportMediaAssets,
    };
    exam.cover_image_url = viewportImage;
    exam.media_assets = viewportMediaAssets;
    publicMentorFixture.image_url = viewportImage;
    publicMentorFixture.media_assets = viewportMediaAssets;
    publicTutorFixture.image_url = viewportImage;
    publicTutorFixture.media_assets = viewportMediaAssets;
    secondArticle.cover_image_url = viewportImage;
    secondArticle.media_assets = viewportMediaAssets;
    page.image_url = viewportImage;
    page.image_alt = "تصویر آزمایشی صفحه CMS";
    page.media_assets = viewportMediaAssets;

    await invalidateCacheTags([
      "chekad:content:public",
      "chekad:content:articles",
      "chekad:content:exams",
      "chekad:content:questions",
      "chekad:content:resources",
      "chekad:content:cms-pages",
      "chekad:people:public",
    ]);

    try {
      const lighthouseCases = [
        { name: "home-mobile", path: "/" },
        { name: "article-mobile", path: "/blog/known-article" },
        { name: "exam-mobile", path: "/exams/known-exam" },
        { name: "mentor-mobile", path: "/mentorship/43" },
        { name: "question-mobile", path: "/questions/known-question" },
        { name: "pdf-resource-mobile", path: resourcePath },
        { name: "home-desktop", path: "/", preset: "desktop" },
        { name: "blog-archive-a11y-mobile", path: "/blog", accessibilityOnly: true },
        { name: "tutor-profile-a11y-mobile", path: "/tutoring/42", accessibilityOnly: true },
        { name: "question-set-a11y-mobile", path: "/question-sets/known-set", accessibilityOnly: true },
        { name: "questions-archive-a11y-mobile", path: "/questions", accessibilityOnly: true },
        { name: "resource-field-a11y-mobile", path: "/resources/olympiad/physics", accessibilityOnly: true },
        { name: "student-login-a11y-mobile", path: "/login", accessibilityOnly: true },
        { name: "student-register-a11y-mobile", path: "/register", accessibilityOnly: true },
        { name: "admin-login-a11y-mobile", path: "/admin/login", accessibilityOnly: true },
      ];

      // Reuse a single Chrome process across all routes. Starting a fresh browser
      // for every Lighthouse CLI invocation caused resource contention and timeouts.
      const injectedPath = execFileSync(
        "npx",
        ["--yes", "--package=lighthouse@12.8.2", "-c", "node -p process.env.PATH"],
        { encoding: "utf8", timeout: 120_000 },
      ).trim();
      const lighthouseBin = injectedPath.split(delimiter).find((candidate) =>
        candidate.includes("/_npx/") && candidate.endsWith("/node_modules/.bin"),
      );
      assert.ok(lighthouseBin, "Could not resolve the pinned Lighthouse package from npx");
      const lighthouseRoot = join(lighthouseBin, "..", "lighthouse");
      const lighthouseRequire = createRequire(join(lighthouseRoot, "package.json"));
      const lighthouseModule = lighthouseRequire(".");
      const lighthouse = typeof lighthouseModule === "function" ? lighthouseModule : lighthouseModule.default;
      assert.equal(typeof lighthouse, "function", "Pinned Lighthouse package must expose its runner API");
      const chromeLauncher = lighthouseRequire("chrome-launcher");
      const desktopConfigModule = lighthouseRequire("./core/config/desktop-config.js");
      const desktopConfig = desktopConfigModule.default ?? desktopConfigModule;
      const chrome = await chromeLauncher.launch({
        chromeFlags: ["--headless", "--no-sandbox", "--disable-dev-shm-usage"],
      });

      try {
        for (const item of lighthouseCases) {
          const runnerResult = await lighthouse(
            base + item.path,
            {
              port: chrome.port,
              output: "json",
              onlyCategories: item.accessibilityOnly ? ["accessibility"] : ["performance", "accessibility"],
              logLevel: "error",
              maxWaitForLoad: 30_000,
              maxWaitForFcp: 20_000,
            },
            item.preset === "desktop" ? desktopConfig : undefined,
          );
          assert.ok(runnerResult?.lhr, `Lighthouse returned no report for ${item.name}`);
          const report = runnerResult.lhr;
          const accessibilityScore = report.categories.accessibility?.score;
          assert.ok(Number.isFinite(accessibilityScore), `Lighthouse did not report accessibility for ${item.name}`);
          const accessibilityPercent = Math.round(accessibilityScore * 100);
          assert.ok(
            accessibilityPercent >= 90,
            `Lighthouse accessibility score for ${item.name} was ${accessibilityPercent}/100; expected at least 90/100`,
          );

          const screenshot = report.audits["final-screenshot"]?.details?.data;
          const hasScreenshot = typeof screenshot === "string" && screenshot.length > 0;
          // Accessibility-only runs intentionally collect accessibility audits, not visual artifacts.
          // All full visual runs must still return a valid, non-trivial image.
          if (!item.accessibilityOnly || hasScreenshot) {
            const screenshotMatch = typeof screenshot === "string"
              ? screenshot.match(/^data:image\/(png|jpeg);base64,([\s\S]+)$/)
              : null;
            assert.ok(screenshotMatch, "Lighthouse did not capture a visual screenshot for " + item.name);
            const screenshotBytes = Buffer.from(screenshotMatch[2], "base64");
            assert.ok(screenshotBytes.length > 1024, "Lighthouse screenshot is unexpectedly small for " + item.name);
            const screenshotExtension = screenshotMatch[1] === "jpeg" ? "jpg" : "png";
            if (screenshotExtension === "png") {
              assert.deepEqual([...screenshotBytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
            } else {
              assert.equal(screenshotBytes[0], 0xff);
              assert.equal(screenshotBytes[1], 0xd8);
            }
            writeFileSync(join(reportDirectory, item.name + "." + screenshotExtension), screenshotBytes);
          }

          if (item.accessibilityOnly) {
            console.log(`LIGHTHOUSE ACCESSIBILITY ${item.name}: ${accessibilityPercent}/100`);
            writeFileSync(join(reportDirectory, `${item.name}.json`), JSON.stringify(report));
            continue;
          }

          const lcp = report.audits["largest-contentful-paint"]?.numericValue;
          const cls = report.audits["cumulative-layout-shift"]?.numericValue;
          const tbt = report.audits["total-blocking-time"]?.numericValue;
          assert.ok(Number.isFinite(lcp), `Lighthouse did not report LCP for ${item.name}`);
          assert.ok(Number.isFinite(cls), `Lighthouse did not report CLS for ${item.name}`);
          assert.ok(Number.isFinite(tbt), `Lighthouse did not report TBT for ${item.name}`);

          const lcpAudit = report.audits["largest-contentful-paint-element"];
          const lcpDetails = lcpAudit?.details?.items?.[0];
          const lcpNode = lcpDetails?.node;
          const lcpElement = lcpNode?.selector || lcpNode?.nodeLabel || lcpNode?.snippet
            || lcpDetails?.url || lcpAudit?.displayValue || "not identified";
          const lcpDebug = JSON.stringify(lcpDetails || lcpAudit?.details || null).slice(0, 900);
          const longTaskAudit = report.audits["long-tasks"]?.details?.items || [];
          const topLongTask = longTaskAudit
            .map((task) => Number(task.duration || task.durationMs || 0))
            .sort((left, right) => right - left)[0] || 0;
          const networkItems = report.audits["network-requests"]?.details?.items || [];
          const fontRequests = networkItems.filter((request) =>
            request.resourceType === "Font" || /\.(?:woff2?|ttf|otf)(?:\\?|$)/i.test(request.url || ""),
          );
          const fontTransferBytes = fontRequests.reduce((total, request) => total + Number(request.transferSize || 0), 0);
          const score = Math.round((report.categories.performance?.score ?? 0) * 100);
          console.log(
            `LIGHTHOUSE ${item.name}: performance=${score}/100 accessibility=${accessibilityPercent}/100 LCP=${Math.round(lcp)}ms ${lcp <= 2500 ? "good" : "needs-improvement"} CLS=${cls.toFixed(3)} ${cls <= 0.1 ? "good" : "needs-improvement"} TBT=${Math.round(tbt)}ms Long-task=${Math.round(topLongTask)}ms Font-transfer=${fontTransferBytes}B/${fontRequests.length} LCP-element=${lcpElement} LCP-detail=${lcpDebug}`,
          );
          writeFileSync(join(reportDirectory, `${item.name}.json`), JSON.stringify(report));
        }
        await runKeyboardAccessibilitySmoke({ port: chrome.port, base });
      } finally {
        await chrome.kill();
      }
    } finally {
      articleOverrides = {};
      exam.cover_image_url = originalExamCover;
      exam.media_assets = originalExamMedia;
      publicMentorFixture.image_url = originalMentorImage;
      publicMentorFixture.media_assets = originalMentorMedia;
      publicTutorFixture.image_url = originalTutorImage;
      publicTutorFixture.media_assets = originalTutorMedia;
      secondArticle.cover_image_url = originalRelatedArticleImage;
      secondArticle.media_assets = originalRelatedArticleMedia;
      page.image_url = originalCmsImage;
      page.image_alt = originalCmsAlt;
      page.media_assets = originalCmsMedia;
      showOverrides = originalShowOverrides;
      lighthouseAssetsEnabled = false;
    }
  }

  process.stdout.write("SEO HTTP smoke tests passed: SSR article archive/detail, CMS preview isolation, people/question/resource SSR, question math/media and structured data, Sitemap eligibility, real 404s, pagination/filter noindex, tracking cleanup, and canonical metadata.\n");
} finally {
  next.kill("SIGTERM");
  await new Promise((resolve) => {
    if (next.exitCode !== null) return resolve();
    next.once("exit", resolve);
    setTimeout(resolve, 3000).unref();
  });
  await new Promise((resolve) => contentServer.close(resolve));
  await new Promise((resolve) => peopleServer.close(resolve));
}
