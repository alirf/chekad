import assert from "node:assert/strict";
import test from "node:test";

import { canonicalUrl, isPublicCanonicalPath, isRootCanonicalPath, isTrackingParameter, normalizeCanonicalPath, removeTrackingParameters } from "./public-seo.ts";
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
