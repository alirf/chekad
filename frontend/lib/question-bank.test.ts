import test from "node:test";
import assert from "node:assert/strict";
import { parseQuestionFilters, questionFilterParams, hasQuestionFilters } from "./question-bank.ts";

test("question filters normalize Persian/Arabic search text and cap search length", () => {
  const parsed = parseQuestionFilters({ q: "  فِيزيك‌  " });
  assert.equal(parsed.q, "فیزیک");
  assert.equal(parseQuestionFilters({ q: "x".repeat(200) }).q.length, 120);
});

test("question filters reject invalid scopes and safely bound pagination", () => {
  const parsed = parseQuestionFilters({
    track: "olympiad", field: "humanities", page: "10001", subject_id: "-1",
  });
  assert.equal(parsed.track, "olympiad");
  assert.equal(parsed.field, "");
  assert.equal(parsed.page, 1);
  assert.equal(parsed.subject_id, "");
});

test("public question pagination links omit defaults and internal page size", () => {
  const filters = parseQuestionFilters({ track: "olympiad", field: "physics", q: "حرکت" });
  const firstPage = questionFilterParams(filters).toString();
  assert.equal(firstPage, "track=olympiad&field=physics&q=%D8%AD%D8%B1%DA%A9%D8%AA");
  const secondPage = questionFilterParams(filters, 2).toString();
  assert.equal(secondPage, "track=olympiad&field=physics&q=%D8%AD%D8%B1%DA%A9%D8%AA&page=2");
  assert.equal(secondPage.includes("page_size"), false);
  assert.equal(hasQuestionFilters(filters), true);
});

test("question search uses the shared Persian/Arabic Unicode normalization policy", () => {
  const parsed = parseQuestionFilters({ q: "  فِيزيك‌  " });
  assert.equal(parsed.q, "فیزیک");
  assert.equal(parseQuestionFilters({ page: "5002" }).page, 1);
});
