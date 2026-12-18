import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const appPort = 3187;
const article = {
  slug: "known-article",
  title: "Published fixture article",
  excerpt: "An integration-test excerpt.",
  body: "Server-rendered article body.",
  category: "آموزشی",
  cover_image_url: "https://cdn.example.org/article-cover.webp",
  cover_image_alt: "Article cover alternative",
  published_at: "2026-01-02T00:00:00Z",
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
const page = {
  slug: "known-page",
  title: "Published fixture CMS page",
  description: "An integration-test page description.",
  content: "Server-rendered CMS page body.",
  sections: [],
  layout: "standard",
  image_url: null,
  image_alt: null,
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
const exam = {
  slug: "known-exam",
  title: "Published fixture exam",
  description: "An integration-test exam description.",
  field: "physics",
  stage: "آزمایشی",
  starts_at: "2026-01-02T10:00:00Z",
  duration_minutes: 90,
  registration_url: null,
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

const peopleServer = createServer((request, response) => {
  const pathname = new URL(request.url || "/", "http://people.test").pathname;
  response.setHeader("content-type", "application/json; charset=utf-8");
  if (pathname === "/tutors/42") {
    response.writeHead(200).end(JSON.stringify({
      id: 42, first_name: "Fixture", last_name: "Tutor", field: "physics",
      bio: "A truthful tutor bio", image_url: "https://cdn.example.org/tutor.webp",
      image_alt: "Tutor portrait alternative",
      seo_title: "Tutor SEO fixture title",
      seo_description: "Tutor SEO fixture description",
      canonical_path: "/tutoring/42",
      robots_index: true,
      robots_follow: true,
      og_title: "Tutor OG fixture title",
      og_description: "Tutor OG fixture description",
      og_image_url: "https://cdn.example.org/tutor-social.webp",
      og_image_alt: "Tutor social image alternative",
    }));
    return;
  }
  response.writeHead(404).end(JSON.stringify({ detail: "tutor not found" }));
});

const contentServer = createServer((request, response) => {
  const pathname = new URL(request.url || "/", "http://content.test").pathname;
  response.setHeader("content-type", "application/json; charset=utf-8");

  if (pathname === "/articles/known-article") {
    response.writeHead(200).end(JSON.stringify(article));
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

  if (pathname === "/pages/known-page") {
    response.writeHead(200).end(JSON.stringify(page));
    return;
  }
  if (pathname.startsWith("/pages/")) {
    response.writeHead(404).end(JSON.stringify({ detail: "page not found" }));
    return;
  }

  if (pathname === "/exams") {
    response.writeHead(200).end(JSON.stringify([exam]));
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
    PUBLIC_SITE_ORIGIN: "https://chekad-ci.test-domain.org",
    CONTENT_INTERNAL_URL: `http://127.0.0.1:${contentAddress.port}`,
    PEOPLE_INTERNAL_URL: `http://127.0.0.1:${peopleAddress.port}`,
    NEXT_TELEMETRY_DISABLED: "1",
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

function assertCanonical(html, pathname) {
  const canonicalLinks = html.match(/<link rel="canonical"[^>]*>/g) || [];
  assert.equal(canonicalLinks.length, 1, `Expected exactly one canonical link for ${pathname}`);
  assert.equal(
    canonicalLinks[0],
    `<link rel="canonical" href="https://chekad-ci.test-domain.org${pathname}"/>`,
  );
}

try {
  await waitForNext();
  const base = `http://127.0.0.1:${appPort}`;

  for (const path of [
    "/blog/unknown-article",
    "/pages/unknown-page",
    "/exams/unknown-exam",
  ]) {
    const response = await fetch(base + path, { redirect: "manual" });
    assert.equal(response.status, 404, `${path} must return an actual HTTP 404`);
    const missingHtml = await response.text();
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
  assert.match(articleHtml, /Article SEO fixture title/);
  assert.match(articleHtml, /name="description" content="Article SEO fixture description"/);
  assert.ok(articleHtml.includes('property="og:description" content="Article OG fixture description"'));
  assert.match(articleHtml, /property="og:title" content="Article OG fixture title"/);
  assert.match(articleHtml, /property="og:image:alt" content="Article social image alternative"/);
  assert.match(articleHtml, /content="index, nofollow"/);
  assertCanonical(articleHtml, "/blog/known-article");

  const pageResponse = await fetch(base + "/pages/known-page");
  assert.equal(pageResponse.status, 200);
  const pageHtml = await pageResponse.text();
  assert.match(pageHtml, /Published fixture CMS page/);
  assert.match(pageHtml, /Server-rendered CMS page body/);
  assert.match(pageHtml, /CMS fixture SEO title/);
  assert.ok(pageHtml.includes('name="description" content="CMS fixture SEO description."'));
  assert.ok(pageHtml.includes('property="og:description" content="CMS OG fixture description"'));
  assert.match(pageHtml, /property="og:title" content="CMS OG fixture title"/);
  assert.match(pageHtml, /content="noindex, follow"/);
  assert.ok(pageHtml.includes("chekad-logo.svg"));
  assertCanonical(pageHtml, "/pages/known-page");

  const tutorResponse = await fetch(base + "/tutoring/42");
  assert.equal(tutorResponse.status, 200);
  const tutorHtml = await tutorResponse.text();
  assert.match(tutorHtml, /Tutor SEO fixture title/);
  assert.match(tutorHtml, /name="description" content="Tutor SEO fixture description"/);
  assert.match(tutorHtml, /property="og:title" content="Tutor OG fixture title"/);
  assert.match(tutorHtml, /property="og:image:alt" content="Tutor social image alternative"/);
  assert.match(tutorHtml, /content="index, follow"/);
  assertCanonical(tutorHtml, "/tutoring/42");

  const examResponse = await fetch(base + "/exams/known-exam");
  assert.equal(examResponse.status, 200);
  const examHtml = await examResponse.text();
  assert.match(examHtml, /Published fixture exam/);
  assert.match(examHtml, /Exam SEO fixture title/);
  assert.match(examHtml, /property="og:title" content="Exam OG fixture title"/);
  assert.ok(examHtml.includes('property="og:image" content="https://cdn.example.org/exam-cover.webp"'));
  assertCanonical(examHtml, "/exams/known-exam");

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
  assert.match(unregisteredHtml, /این صفحه پیدا نشد/);
  assert.match(unregisteredHtml, /name="robots" content="noindex"/);
  assert.doesNotMatch(unregisteredHtml, /<link rel="canonical"/);
  assert.doesNotMatch(unregisteredHtml, /attacker\\.example/);

  process.stdout.write("SEO HTTP smoke tests passed: SSR content, real 404s, service-error handling, tracking cleanup, canonical metadata, and unconfirmed legacy paths.\\n");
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
