import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

const image = await read("components/responsive-media-image.tsx");
assert.match(image, /^"use client";/, "native image error handling must run inside a client boundary");
assert.match(image, /querySelectorAll\("source"\)[\s\S]*removeAttribute\("srcset"\)/, "fallback must disable broken responsive sources before switching to the brand image");
assert.match(image, /<picture\b/, "responsive images must use a picture element");
assert.match(image, /<source\s+type="image\/webp"\s+srcSet=/, "WebP variants must be exposed as a picture source");
assert.match(image, /variant\.width\}w/, "srcSet candidates must carry intrinsic width descriptors");
assert.match(image, /sizes=\{sizes\}/, "the responsive source must receive a sizes contract");
assert.match(image, /width: imageWidth/, "the original intrinsic width must be emitted");
assert.match(image, /height: imageHeight/, "the original intrinsic height must be emitted");
assert.match(image, /loading=\{priority \? "eager" : loading \|\| "lazy"\}/, "non-critical images must lazy-load and priority images must load eagerly");
assert.match(image, /fetchPriority:\s*"high"/, "priority images must receive high fetch priority");
assert.match(image, /focal_x[\s\S]*focal_y/, "the focal point must affect the crop position");
assert.match(image, /decorative \? ""/, "decorative images must have an empty alternative");
assert.match(image, /metadata\?\.alt_text/, "registered descriptive alternative text must be consumed");
assert.match(image, /fallbackSrc = "\/chekad-logo\.svg"/, "a brand fallback must be configured");
assert.match(image, /dataset\.fallbackApplied/, "fallback handling must avoid an error loop");
assert.match(image, /metadata\?\.width \?\? width/, "registered intrinsic image width must take precedence over presentation defaults");
assert.match(image, /metadata\?\.height \?\? height/, "registered intrinsic image height must take precedence over presentation defaults");
assert.match(image, /resolvedCaption[\s\S]*metadata\?\.caption/, "registered caption metadata must be rendered when no explicit caption is supplied");
assert.match(image, /<figcaption/, "image captions must be exposed as semantic figure captions");
const cms = await read("components/cms-page-renderer.tsx");
assert.match(cms, /caption=\{section\.title\}/, "CMS section captions must flow through the shared image renderer");
assert.doesNotMatch(cms, /<figure>[\s\S]*<ResponsiveMediaImage/, "the shared renderer must own figure semantics and avoid nested figures");

const responsivePages = [
  "components/cms-page-renderer.tsx",
  "components/remote-people.tsx",
  "components/tutor-profile.tsx",
  "app/blog/[slug]/page.tsx",
  "app/exams/[slug]/page.tsx",
  "app/mentorship/[id]/page.tsx",
  "app/resources/[track]/[field]/items/[slug]/page.tsx",
  "app/questions/[slug]/page.tsx",
  "app/question-sets/[slug]/page.tsx",
];
for (const path of responsivePages) {
  const source = await read(path);
  assert.match(source, /ResponsiveMediaImage/, `${path} must use the shared responsive renderer`);
}
for (const path of responsivePages.slice(3)) {
  const source = await read(path);
  assert.match(source, /sizes=/, `${path} must declare responsive layout sizes`);
}

const manager = await read("components/media-library-manager.tsx");
assert.match(manager, /focal_x/);
assert.match(manager, /focal_y/);
assert.match(manager, /preview_url/);
assert.match(manager, /window\.confirm/);
assert.match(manager, /method: "DELETE"/);
assert.match(manager, /alt_text/);
assert.match(manager, /is_decorative/);

const picker = await read("components/media-asset-picker.tsx");
assert.match(picker, /\/api\/content\/admin\/media/);
assert.match(picker, /onSelect\(asset\)/);
assert.match(picker, /preview_url/);

const admin = await read("app/admin/(protected)/content/page.tsx");
assert.match(admin, /xhr\.upload\.onprogress/);
assert.match(admin, /MediaAssetPicker/);
assert.match(admin, /buildMediaReferences/);
assert.match(admin, /associateMedia/);
assert.match(admin, /mediaProgress/);
assert.doesNotMatch(admin, /URL\.createObjectURL/, "image dimensions must be determined server-side");
assert.doesNotMatch(admin, /naturalWidth/, "the browser must not determine authoritative image dimensions");

const people = await read("lib/server-people.ts");
assert.match(people, /\/media\/metadata\/owners/);
assert.match(people, /owner_id/);
const publicPeopleApi = await read("lib/api.ts");
assert.match(publicPeopleApi, /\/content\/media\/metadata\/owners/);
assert.match(publicPeopleApi, /owner_id/);

console.log("Responsive media contract checks passed.");
