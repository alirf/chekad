import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const source = async (path) => readFile(new URL(path, import.meta.url), "utf8");
const [header, footer, resources, resourceTrack, resourceField, resourceCategory, article, exam, question, questionList, questionSets, resourceDetail, routeRegistry, physicsHub, computerHub, learningPathComponent, taxonomy] = await Promise.all([
  source("../components/site-header.tsx"),
  source("../components/site-footer.tsx"),
  source("../app/resources/page.tsx"),
  source("../app/resources/[track]/page.tsx"),
  source("../app/resources/[track]/[field]/page.tsx"),
  source("../app/resources/[track]/[field]/categories/[...categoryPath]/page.tsx"),
  source("../app/blog/[slug]/page.tsx"),
  source("../app/exams/[slug]/page.tsx"),
  source("../app/questions/[slug]/page.tsx"),
  source("../app/questions/page.tsx"),
  source("../app/question-sets/page.tsx"),
  source("../app/resources/[track]/[field]/items/[slug]/page.tsx"),
  source("../lib/routes.ts"),
  source("../app/olympiads/physics/page.tsx"),
  source("../app/olympiads/computer/page.tsx"),
  source("../components/learning-path-links.tsx"),
  source("../lib/taxonomy.ts"),
]);

assert.match(header, /href="\/resources">منابع آموزشی/, "Main navigation must expose the unified learning library");
assert.doesNotMatch(header, /href="\/questions"/, "The old question-bank listing must not remain in the main navigation");
assert.match(resources, /"question_set"/, "The unified library must expose question sets in its shared filter");
assert.match(resources, /"question"/, "The unified library must preserve the individual question-bank view");
assert.match(resources, /getPublicQuestionSets\(filters\)/, "Question sets must be loaded into the unified catalogue");
assert.match(resources, /getPublicQuestions\(filters\)/, "Individual questions must be loaded into the unified catalogue");
for (const field of ["mathematics", "experimental_sciences", "humanities", "physics", "computer"]) {
  assert.ok(resources.includes(`field: "${field}"`), `The unified library must offer ${field} in its top learning-path selector`);
}
for (const path of [
  "/resources/olympiad/physics",
  "/resources/olympiad/computer",
  "/resources/konkur/humanities",
  "/resources/konkur/mathematics",
  "/resources/konkur/experimental_sciences",
]) {
  assert.ok(footer.includes(path), `Footer must expose ${path}`);
}
assert.ok(footer.includes('{ href: "/resources", label: "منابع آموزشی"'), "Footer must link to the unified learning library");
assert.ok(!footer.includes('{ href: "/questions"'), "Footer must not expose the legacy question-bank listing");
assert.ok(footer.includes('{ href: "/question-sets"'), "Footer must link to question sets");
assert.match(questionList, /permanentRedirect\(`\/resources\?\$\{params\.toString\(\)\}`\)/, "The old question-bank URL must redirect into the unified library");
for (const [name, content] of Object.entries({
  resourceTrack, resourceField, resourceCategory, article, exam, question, questionSets, resourceDetail,
})) {
  if (name !== "questionList") assert.match(content, /PageBreadcrumbs/, `${name} must render visible and structured breadcrumbs`);
}
for (const [name, content] of Object.entries({ article, exam, question, resourceDetail, resourceField, resourceCategory })) {
  assert.match(content, /LearningPathLinks/, `${name} must link to the matching learning path`);
}
assert.match(exam, /مطالب مرتبط با این مسیر/, "Exam details should expose real related editorial content when available");
assert.match(physicsHub, /LearningPathLinks track="olympiad" field="physics"/, "Physics hub must expose its topic cluster");
assert.match(computerHub, /LearningPathLinks track="olympiad" field="computer"/, "Computer hub must expose its topic cluster");
assert.match(learningPathComponent, /learningPathLinks/, "The shared discovery component must use the canonical topic-link registry");
assert.match(taxonomy, /\/blog\?track=\$\{track\}&field=\$\{field\}/, "Topic clusters must connect to filtered editorial archives");
assert.match(taxonomy, /\/exams\?track=\$\{track\}&field=\$\{field\}/, "Topic clusters must connect to filtered public exams");


const routePatterns = [...routeRegistry.matchAll(/\{ path: "([^"]+)", access: "(?:public|student|mentor|teacher|admin)"/g)]
  .map((match) => match[1]);

function matchesRoute(pathname, pattern) {
  const actual = pathname.split("/").filter(Boolean);
  const expected = pattern.split("/").filter(Boolean);
  for (let index = 0; index < expected.length; index += 1) {
    const segment = expected[index];
    if (segment.startsWith("[...")) return actual.length > index;
    if (index >= actual.length) return false;
    if (segment.startsWith("[") && segment.endsWith("]")) continue;
    if (segment !== actual[index]) return false;
  }
  return actual.length === expected.length;
}

async function collectSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectSourceFiles(target));
    else if (/\.(?:tsx|ts)$/.test(entry.name)) files.push(target);
  }
  return files;
}

const sourceFiles = [
  ...await collectSourceFiles(new URL("../app", import.meta.url).pathname),
  ...await collectSourceFiles(new URL("../components", import.meta.url).pathname),
];
const brokenStaticLinks = [];
for (const file of sourceFiles) {
  const content = await readFile(file, "utf8");
  const matches = [
    ...content.matchAll(/\bhref\s*=\s*["'](\/[^"'{}]*)["']/g),
    ...content.matchAll(/\bhref\s*:\s*["'](\/[^"'{}]*)["']/g),
  ];
  for (const match of matches) {
    const raw = match[1];
    if (raw.startsWith("/api/")) continue;
    const pathname = raw.split(/[?#]/, 1)[0];
    if (!routePatterns.some((pattern) => matchesRoute(pathname, pattern))) {
      brokenStaticLinks.push(`${path.relative(new URL("../", import.meta.url).pathname, file)} -> ${raw}`);
    }
  }
}
assert.deepEqual(brokenStaticLinks, [], `Static internal links missing from the route registry: ${brokenStaticLinks.join("; ")}`);

console.log("Internal discovery and learning-path link contracts passed.");
