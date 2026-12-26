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

test("all five approved learning fields have contextual discovery paths", () => {
  const expected: Record<ResourceTrack, readonly ResourceField[]> = {
    olympiad: ["physics", "computer"],
    konkur: ["humanities", "mathematics", "experimental_sciences"],
  };
  for (const track of Object.keys(expected) as ResourceTrack[]) {
    const fields = expected[track];
    assert.deepEqual(LEARNING_PATHS[track].fields.map((item) => item.value), fields);
    for (const field of fields) {
      const links = learningPathLinks(track, field);
      const hrefs = links.map((item) => item.href);
      assert.ok(hrefs.includes(`/resources/${track}/${field}`));
      assert.ok(hrefs.includes(`/resources?content=questions&track=${track}&field=${field}`));
      assert.ok(hrefs.includes(`/blog?track=${track}&field=${field}`));
      assert.ok(hrefs.includes(`/exams?track=${track}&field=${field}`));
      assert.equal(new Set(hrefs).size, hrefs.length, "learning path destinations must be unique");
      assert.ok(links.every((item) => item.label.trim().length > 0), "every discovery link needs a descriptive label");

      if (track === "olympiad") {
        const mentorTrack = field === "physics" ? "physics_olympiad" : "computer_olympiad";
        assert.ok(hrefs.includes(`/olympiads/${field}`));
        assert.ok(hrefs.includes(`/mentorship?mentor_track=${mentorTrack}`));
        assert.ok(hrefs.includes(`/tutoring?field=${field}`));
      } else {
        assert.ok(hrefs.includes("/mentorship?mentor_track=entrance_exam"));
        assert.ok(!hrefs.some((href) => href.startsWith("/tutoring")), "tutoring is not presented as a Konkur service");
      }

      const crumbs = learningPathBreadcrumbs(track, field);
      assert.equal(crumbs.at(-1)?.label, learningFieldTitle(track, field));
      assert.equal(crumbs.at(-1)?.href, undefined);
      const linkedCrumbs = learningPathBreadcrumbs(track, field, true);
      assert.equal(linkedCrumbs.at(-1)?.href, `/resources/${track}/${field}`);
    }
  }
});
