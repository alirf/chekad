import assert from "node:assert/strict";
import test from "node:test";

import { canonicalUrl, isPublicCanonicalPath, isTrackingParameter, removeTrackingParameters } from "./public-seo.ts";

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
});

test("recognizes public canonical routes and excludes private route families", () => {
  for (const path of ["/", "/about", "/blog/sample-article", "/pages/about-us", "/exams/sample-exam", "/tutoring/12"]) {
    assert.equal(isPublicCanonicalPath(path), true, path);
  }
  for (const path of ["/dashboard", "/admin/content", "/api/content/articles", "/resources/physics"]) {
    assert.equal(isPublicCanonicalPath(path), false, path);
  }
});
