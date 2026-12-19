import test from "node:test";
import assert from "node:assert/strict";
import type { ResourceField, ResourceTrack } from "./taxonomy.ts";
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
  const expected: Record<ResourceTrack, readonly ResourceField[]> = {
    olympiad: ["physics", "computer"],
    konkur: ["humanities", "mathematics", "experimental_sciences"],
  };
  for (const track of Object.keys(expected) as ResourceTrack[]) {
    const fields = expected[track];
    assert.deepEqual(LEARNING_PATHS[track].fields.map((item) => item.value), fields);
    for (const field of fields) {
      const links = learningPathLinks(track, field);
      assert.equal(links[0].href, `/resources/${track}/${field}`);
      assert.equal(links[1].href, `/questions?track=${track}&field=${field}`);
      const crumbs = learningPathBreadcrumbs(track, field);
      assert.equal(crumbs.at(-1)?.label, learningFieldTitle(track, field));
      assert.equal(crumbs.at(-1)?.href, undefined);
      const linkedCrumbs = learningPathBreadcrumbs(track, field, true);
      assert.equal(linkedCrumbs.at(-1)?.href, `/resources/${track}/${field}`);
    }
  }
});
