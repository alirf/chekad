import test from "node:test";
import assert from "node:assert/strict";
import {
  LEARNING_PATHS,
  learningFieldTitle,
  learningPathBreadcrumbs,
  learningPathLinks,
  normalizeTaxonomyLabel,
} from "./taxonomy.ts";

test("Persian and Arabic glyphs and half-space variants share a comparison key", () => {
  assert.equal(normalizeTaxonomyLabel("فيزيك"), normalizeTaxonomyLabel("فیزیک"));
  assert.equal(normalizeTaxonomyLabel("نیم‌فاصله"), normalizeTaxonomyLabel("نیم فاصله"));
});

test("all five approved learning fields have stable resource and question destinations", () => {
  const expected = {
    olympiad: ["physics", "computer"],
    konkur: ["humanities", "mathematics", "experimental_sciences"],
  };
  for (const [track, fields] of Object.entries(expected)) {
    assert.deepEqual(LEARNING_PATHS[track as keyof typeof LEARNING_PATHS].fields.map((item) => item.value), fields);
    for (const field of fields) {
      const links = learningPathLinks(track, field);
      assert.equal(links[0].href, `/resources/${track}/${field}`);
      assert.equal(links[1].href, `/questions?track=${track}&field=${field}`);
      const crumbs = learningPathBreadcrumbs(track as keyof typeof LEARNING_PATHS, field as never);
      assert.equal(crumbs.at(-1)?.label, learningFieldTitle(track, field));
      assert.equal(crumbs.at(-1)?.href, undefined);
    }
  }
});
