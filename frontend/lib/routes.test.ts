import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import test from "node:test";

import { isValidContentSlug, ROUTE_REGISTRY, sitePaths } from "./routes.ts";

test("route registry contains unique route patterns", () => {
  const paths = ROUTE_REGISTRY.map((route) => route.path);
  assert.equal(new Set(paths).size, paths.length);
});

test("content slugs use stable lowercase ASCII segments", () => {
  for (const slug of ["physics-olympiad-2027", "a1", "article-2"]) assert.equal(isValidContentSlug(slug), true);
  for (const slug of ["", "Uppercase", "two--hyphens", "-leading", "trailing-", "has space", "../admin"]) {
    assert.equal(isValidContentSlug(slug), false, slug);
  }
  assert.equal(isValidContentSlug("x".repeat(161)), false);
});

test("canonical path builders use the documented route families", () => {
  assert.equal(sitePaths.article("sample-article"), "/blog/sample-article");
  assert.equal(sitePaths.exam("sample-exam"), "/exams/sample-exam");
  assert.equal(sitePaths.page("about-us"), "/pages/about-us");
  assert.equal(sitePaths.tutor(12), "/tutoring/12");
  assert.equal(sitePaths.mentor(43), "/mentorship/43");
});


test("Route Registry exactly matches the active Next.js page tree", () => {
  const appRoot = join(process.cwd(), "app");
  const actualRoutes: string[] = [];

  function visit(directory: string): void {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolutePath = join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(absolutePath);
      } else if (entry.isFile() && ["page.tsx", "page.ts", "page.jsx", "page.js"].includes(entry.name)) {
        const segments = relative(appRoot, directory)
          .split(sep)
          .filter((segment) => segment && !(segment.startsWith("(") && segment.endsWith(")")) && !segment.startsWith("@"));
        actualRoutes.push(segments.length ? `/${segments.join("/")}` : "/");
      }
    }
  }

  visit(appRoot);
  const registeredRoutes = ROUTE_REGISTRY.map((route) => route.path);
  assert.deepEqual([...registeredRoutes].sort(), [...actualRoutes].sort());
});
