import assert from "node:assert/strict";
import test from "node:test";

import { getSitemapOrigin } from "./site-config.ts";
import { sitemapDocument } from "./sitemap-xml.ts";
import { createRobotsRules, PORTAL_PATHS, indexingHeader, isPrivatePath, canonicalUrl, isPublicCanonicalPath, isRootCanonicalPath, isTrackingParameter, normalizeCanonicalPath, normalizePublicListQuery, normalizePublicSearchText, removeTrackingParameters } from "./public-seo.ts";
import { RESOURCE_ROUTE_PATTERNS, ROUTE_REGISTRY, isValidResourceTrack, isValidResourceTrackField, resourcePaths } from "./routes.ts";

test("identifies UTM and common click-attribution parameters case-insensitively", () => {
  for (const key of ["utm_source", "UTM_CAMPAIGN", "utm_medium", "gclid", "fbclid", "msclkid", "_gl"]) {
    assert.equal(isTrackingParameter(key), true, key);
  }
  for (const key of ["q", "category", "page", "field", "ref"]) {
    assert.equal(isTrackingParameter(key), false, key);
  }
});

test("removes tracking parameters and preserves functional query parameters", () => {
  const url = new URL("https://example.test/blog/sample?q=physics&utm_source=newsletter&UTM_CAMPAIGN=winter&page=2&gclid=abc");
  assert.equal(removeTrackingParameters(url), true);
  assert.equal(url.toString(), "https://example.test/blog/sample?q=physics&page=2");
  assert.equal(removeTrackingParameters(url), false);
});

test("builds absolute canonical URLs without query strings or fragments", () => {
  assert.equal(canonicalUrl("/blog/sample", new URL("https://chekad.example")), "https://chekad.example/blog/sample");
  assert.equal(canonicalUrl("about", new URL("https://chekad.example")), "https://chekad.example/about");
  assert.equal(canonicalUrl("/blog/sample/", new URL("https://chekad.example")), "https://chekad.example/blog/sample");
  assert.equal(normalizeCanonicalPath("/"), "/");
  assert.equal(normalizeCanonicalPath("/about///"), "/about");
});

test("recognizes public canonical routes and excludes private route families", () => {
  for (const path of ["/", "/about", "/blog/sample-article", "/pages/about-us", "/exams/sample-exam", "/tutoring/12", "/mentorship/43", "/questions/spring-force", "/question-sets/mechanics", "/resources/olympiad/physics/items/kinematics-book", "/resources/olympiad", "/resources/konkur", "/resources/olympiad/physics", "/resources/konkur/experimental_sciences", "/resources/olympiad/physics/categories/mechanics/classical", "/resources/olympiad/physics/past-exams"]) {
    assert.equal(isPublicCanonicalPath(path), true, path);
  }
  for (const path of ["/dashboard", "/admin/content", "/api/content/articles", "/resources/physics"]) {
    assert.equal(isPublicCanonicalPath(path), false, path);
  }
});


test("every active public Route Registry entry receives canonical coverage", () => {
  const publicRoutes = ROUTE_REGISTRY.filter((route) => route.access === "public");
  assert.ok(publicRoutes.length > 0);
  for (const route of publicRoutes) {
    const concretePath = route.path
      .replace("[slug]", "sample-slug")
      .replace("[id]", "12")
      .replace("[track]", "olympiad")
      .replace("[field]", "physics")
      .replace("[...categoryPath]", "mechanics");
    assert.equal(isPublicCanonicalPath(concretePath), true, route.path);
  }
});

test("private Route Registry entries never receive public canonical coverage", () => {
  for (const route of ROUTE_REGISTRY.filter((entry) => entry.access !== "public")) {
    const concretePath = route.path
      .replace("[slug]", "sample-slug")
      .replace("[id]", "12")
      .replace("[examId]", "12")
      .replace("[track]", "olympiad")
      .replace("[field]", "physics");
    assert.equal(isPublicCanonicalPath(concretePath), false, route.path);
  }
});

test("Resource Center route contract covers track, field, category hierarchy and item detail", () => {
  assert.deepEqual(RESOURCE_ROUTE_PATTERNS.map((route) => route.path), [
    "/resources",
    "/resources/[track]",
    "/resources/[track]/[field]",
    "/resources/[track]/[field]/past-exams",
    "/resources/[track]/[field]/categories/[...categoryPath]",
    "/resources/[track]/[field]/items/[slug]",
  ]);
  assert.equal(isValidResourceTrack("olympiad"), true);
  assert.equal(isValidResourceTrack("konkur"), true);
  assert.equal(isValidResourceTrack("physics"), false);
  assert.equal(isValidResourceTrackField("olympiad", "physics"), true);
  assert.equal(isValidResourceTrackField("olympiad", "computer"), true);
  assert.equal(isValidResourceTrackField("konkur", "humanities"), true);
  assert.equal(isValidResourceTrackField("konkur", "mathematics"), true);
  assert.equal(isValidResourceTrackField("konkur", "experimental_sciences"), true);
  assert.equal(isValidResourceTrackField("olympiad", "humanities"), false);
  assert.equal(isValidResourceTrackField("konkur", "physics"), false);
  assert.equal(resourcePaths.center(), "/resources");
  assert.equal(resourcePaths.track("olympiad"), "/resources/olympiad");
  assert.equal(resourcePaths.field("olympiad", "physics"), "/resources/olympiad/physics");
  assert.equal(
    resourcePaths.category("olympiad", "physics", ["mechanics", "classical"]),
    "/resources/olympiad/physics/categories/mechanics/classical",
  );
  assert.equal(
    resourcePaths.item("konkur", "mathematics", "calculus-book"),
    "/resources/konkur/mathematics/items/calculus-book",
  );
  assert.throws(() => resourcePaths.field("olympiad", "humanities"));
  assert.throws(() => resourcePaths.category("olympiad", "physics", []));
  assert.throws(() => resourcePaths.item("olympiad", "physics", "../escape"));
});

test("legacy one-segment resource slugs are not valid track keys or active canonical routes", () => {
  for (const path of ["/resources/physics", "/resources/computer"]) {
    assert.equal(isPublicCanonicalPath(path), false);
    assert.equal(isValidResourceTrack(path.split("/")[2]), false);
  }
});


test("root canonical fallback excludes editorial details that own content-aware metadata", () => {
  for (const path of ["/", "/about", "/blog", "/exams", "/mentorship", "/tutoring/12", "/mentorship/43", "/questions", "/question-sets", "/resources"]) {
    assert.equal(isRootCanonicalPath(path), true, path);
  }
  for (const path of ["/blog/unknown-article", "/pages/unknown-page", "/exams/unknown-exam", "/tutoring/not-a-number", "/dashboard"]) {
    assert.equal(isRootCanonicalPath(path), false, path);
  }
});

test("every registered portal and identity page receives noindex without hiding mentorship", () => {
  for (const route of ROUTE_REGISTRY) {
    const privateRoute = route.access !== "public" || /\/(login|register|verify)$/.test(route.path);
    assert.equal(isPrivatePath(route.path), privateRoute, route.path);
    const header = indexingHeader(new URL(route.path, "https://chekad-ci.test-domain.org"));
    assert.equal(header, privateRoute ? "noindex, nofollow, noarchive" : undefined, route.path);
  }
  for (const query of ["?q=test", "?sort=date", "?page=2", "?track=konkur", "?unrecognized=1"]) {
    assert.equal(indexingHeader(new URL("https://chekad-ci.test-domain.org/blog" + query)), "noindex, follow");
  }
  assert.equal(indexingHeader(new URL("https://chekad-ci.test-domain.org/blog?_rsc=abc")), undefined);
});

test("owner-approved training crawler groups preserve every wildcard private-path restriction", () => {
  const rules = createRobotsRules();
  assert.deepEqual(rules.map((rule) => rule.userAgent), [
    "*", "GPTBot", "ClaudeBot", "Google-Extended",
  ]);

  const wildcard = rules.find((rule) => rule.userAgent === "*");
  assert.ok(wildcard);
  assert.ok(wildcard.allow.includes("/"));
  assert.ok(wildcard.allow.includes("/admin/login"));
  assert.ok(wildcard.allow.includes("/mentor/login"));
  assert.ok(wildcard.allow.includes("/teacher/login"));
  assert.equal(wildcard.allow.includes("/dashboard/login"), false);

  const expectedDisallow = [
    ...PORTAL_PATHS.flatMap((path) => [path + "$", path + "?", path + "/"]),
    "/api/auth/",
    "/api/application/",
    "/api/people/admin/",
    "/api/content/admin/",
    "/api/content/student/",
  ];
  for (const rule of rules) {
    assert.ok(rule.allow.includes("/"), rule.userAgent);
    assert.deepEqual(rule.allow, wildcard.allow, rule.userAgent);
    assert.deepEqual(rule.disallow, expectedDisallow, rule.userAgent);
    // Login pages are crawlable to expose their page-level noindex directives;
    // all actual portal route families and private APIs remain disallowed.
    assert.ok(rule.allow.includes("/admin/login"), rule.userAgent);
    assert.ok(rule.allow.includes("/mentor/login"), rule.userAgent);
    assert.ok(rule.allow.includes("/teacher/login"), rule.userAgent);
  }

  for (const agent of ["OAI-SearchBot", "PerplexityBot", "Claude-SearchBot"]) {
    assert.equal(rules.some((rule) => rule.userAgent === agent), false, agent);
  }
});

test("discovery cannot opt into loopback, HTTP or placeholders, even on local production", () => {
  for (const value of ["", "http://localhost:8080", "http://chekad-ci.test-domain.org", "https://example.com",
    "https://preview.example.com", "https://localhost.", "https://site.test.", "https://127.0.0.1"]) {
    assert.throws(() => getSitemapOrigin({ PUBLIC_SITE_ORIGIN: value, ALLOW_LOCAL_PRODUCTION_ORIGIN: "true" }));
  }
});

test("sitemap uses only real timestamps, escapes XML and rejects noncanonical URLs", () => {
  const origin = getSitemapOrigin({ PUBLIC_SITE_ORIGIN: "https://chekad-ci.test-domain.org" });
  const result = sitemapDocument(origin, [
    { url: "/" }, { url: "/about", last_modified: "2026-02-31T12:30:12Z" },
    { url: "/one&two", last_modified: "2026-02-12T03:30:00+03:30" },
  ]);
  assert.ok(result?.includes("/one&amp;two</loc><lastmod>2026-02-12T00:00:00.000Z</lastmod>"));
  assert.equal(result?.match(/<lastmod>/g)?.length, 1);
  for (const url of ["//other.invalid/path", "/a/../b", "/a?q=b", "/a#b", "/" + "a".repeat(2048)]) {
    assert.throws(() => sitemapDocument(origin, [{ url }]));
  }
});

test("uncompressed XML size splits parts even with fewer than 50,000 entries", () => {
  const origin = getSitemapOrigin({ PUBLIC_SITE_ORIGIN: "https://chekad-ci.test-domain.org" });
  function* rows() {
    const prefix = "/resources/olympiad/physics/categories/" + ("a".repeat(95) + "/").repeat(20);
    for (let i = 0; i < 27000; i++) yield { url: prefix + i };
  }
  const index = sitemapDocument(origin, rows());
  assert.equal(index?.match(/<sitemap>/g)?.length, 2);
  let entries = 0;
  for (const part of [1, 2]) {
    const xml = sitemapDocument(origin, rows(), part);
    assert.ok(xml && Buffer.byteLength(xml) <= 52428800);
    entries += xml.match(/<url>/g)?.length ?? 0;
  }
  assert.equal(entries, 27000);
  assert.equal(sitemapDocument(origin, [{ url: "/" }], 1), null);
});


test("public list query policy removes unknown, duplicate, empty and default parameters in stable order", () => {
  const url = new URL("https://chekad.test-domain.org/questions?unknown=1&page=01&track=olympiad&field=physics&q=%D9%81%D9%8A%D8%B2%D9%8A%D9%83&page=2&subject_id=007&page_size=100");
  assert.equal(normalizePublicListQuery(url), true);
  assert.equal(url.search, "?q=%D9%81%DB%8C%D8%B2%DB%8C%DA%A9&track=olympiad&field=physics&subject_id=7");
});

test("the unified learning library keeps supported resource and question filters", () => {
  const url = new URL("https://chekad.test-domain.org/resources?unknown=1&content=questions&track=olympiad&field=physics&subject_id=007&difficulty=advanced&question_type=proof&page=1");
  assert.equal(normalizePublicListQuery(url), true);
  assert.equal(url.search, "?content=questions&track=olympiad&field=physics&subject_id=7&difficulty=advanced&question_type=proof");
});

test("public list query policy rejects invalid values and incompatible route fields", () => {
  const url = new URL("https://chekad.test-domain.org/exams?track=olympiad&field=humanities&status=unknown&page=999999&sort=popular");
  assert.equal(normalizePublicListQuery(url), true);
  assert.equal(url.search, "?track=olympiad");
});

test("resource list query policy only applies to listing routes and bounds textual filters", () => {
  const list = new URL("https://chekad.test-domain.org/resources/olympiad/physics/categories/mechanics?q=%20%D9%81%D9%8A%D8%B2%D9%8A%DA%A9%20&year=1404&extra=1&page=1");
  assert.equal(normalizePublicListQuery(list), true);
  assert.equal(list.search, "?q=%D9%81%DB%8C%D8%B2%DB%8C%DA%A9&year=1404");
  const detail = new URL("https://chekad.test-domain.org/resources/olympiad/physics/items/known-book?extra=1");
  assert.equal(normalizePublicListQuery(detail), false);
  assert.equal(detail.search, "?extra=1");
});

test("Persian search normalization unifies Arabic letters, diacritics and half-spaces", () => {
  assert.equal(normalizePublicSearchText("  فِيزيك‌  "), "فیزیک");
  assert.equal(normalizePublicSearchText("نیم\u200cفاصله"), "نیم فاصله");
  assert.equal(normalizePublicSearchText("  ＣＨＥＫＡＤ   Physics "), "chekad physics");
});

test("exam list URLs retain only supported, normalized filters and pagination", () => {
  const url = new URL("https://chekad.test-domain.org/exams?sort=popular&page_size=100&q=%20%D9%81%D9%90%D9%8A%D8%B2%D9%8A%DA%A9%E2%80%8C&track=olympiad&field=physics&status=registering&page=02");
  assert.equal(normalizePublicListQuery(url), true);
  assert.equal(url.search, "?q=%D9%81%DB%8C%D8%B2%DB%8C%DA%A9&track=olympiad&field=physics&status=registering&page=2");
  assert.equal(indexingHeader(url), "noindex, follow");
});

test("mentor and tutor list URLs use bounded route-specific filter contracts", () => {
  const mentor = new URL("https://chekad.test-domain.org/mentorship?mentor_track=physics_olympiad&q=%20%D8%B9%D9%84%D9%8A%E2%80%8C%D8%B1%D8%B6%D8%A7%20&extra=1&page=2");
  assert.equal(normalizePublicListQuery(mentor), true);
  assert.equal(mentor.search, "?q=%D8%B9%D9%84%DB%8C+%D8%B1%D8%B6%D8%A7&mentor_track=physics_olympiad&page=2");
  assert.equal(indexingHeader(mentor), "noindex, follow");

  const tutor = new URL("https://chekad.test-domain.org/tutoring?field=humanities&q=physics&page=1&unknown=1");
  assert.equal(normalizePublicListQuery(tutor), true);
  assert.equal(tutor.search, "?q=physics");
  assert.equal(indexingHeader(tutor), "noindex, follow");
});

test("resource route contracts reject unsupported filters on past-exam and taxonomy landing lists", () => {
  const archive = new URL("https://chekad.test-domain.org/resources/olympiad/physics/past-exams?resource_kind=book&year=1404&page=1&sort=latest");
  assert.equal(normalizePublicListQuery(archive), true);
  assert.equal(archive.search, "?year=1404");

  const landing = new URL("https://chekad.test-domain.org/resources/olympiad/physics?unknown=1&page=2");
  assert.equal(normalizePublicListQuery(landing), true);
  assert.equal(landing.search, "");
});
