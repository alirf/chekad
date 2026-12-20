import assert from "node:assert/strict";

function decodeEntities(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function attributes(tag) {
  const result = new Map();
  for (const match of tag.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    const key = match[1].toLowerCase();
    const value = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
    result.set(key, value);
  }
  return result;
}

function oneMeta(html, key, value, pathname) {
  const matches = [...html.matchAll(/<meta\b[^>]*>/gi)]
    .map((match) => attributes(match[0]))
    .filter((item) => item.get(key) === value);
  assert.equal(matches.length, 1, 'Expected exactly one meta ' + key + '="' + value + '" at ' + pathname);
  const content = matches[0].get("content")?.trim() ?? "";
  assert.ok(content, 'Empty meta ' + key + '="' + value + '" at ' + pathname);
  return content;
}

/** Audit the raw SSR response for the common SEO and document contract. */
export function assertSeoHtmlContract(html, pathname, titleRegistry = new Map()) {
  const htmlTag = html.match(/<html\b[^>]*>/i)?.[0];
  assert.ok(htmlTag, "Missing <html> element at " + pathname);
  const htmlAttributes = attributes(htmlTag);
  assert.equal(htmlAttributes.get("lang"), "fa", "Wrong document language at " + pathname);
  assert.equal(htmlAttributes.get("dir"), "rtl", "Wrong document direction at " + pathname);

  const titleMatches = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
  assert.equal(titleMatches.length, 1, "Expected exactly one document title at " + pathname);
  const title = decodeEntities(titleMatches[0][1].replace(/<!--([\s\S]*?)-->/g, "").replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
  assert.ok(title, "Empty document title at " + pathname);
  const titleKey = title.normalize("NFKC").toLocaleLowerCase("fa");
  const duplicatePath = titleRegistry.get(titleKey);
  assert.equal(duplicatePath, undefined, "Duplicate document title at " + pathname + "; also used by " + duplicatePath);
  titleRegistry.set(titleKey, pathname);

  const mainMatches = [...html.matchAll(/<main\b[^>]*>([\s\S]*?)<\/main>/gi)];
  assert.equal(mainMatches.length, 1, "Expected exactly one server-rendered <main> at " + pathname);
  const mainHtml = mainMatches[0][1];
  const visibleMainText = decodeEntities(
    mainHtml
      .replace(/<(script|style|noscript|template|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]*>/g, " "),
  ).replace(/\s+/g, " ").trim();
  assert.ok(visibleMainText.length >= 40,
    "The initial HTML must contain meaningful visible main content (at least 40 characters) at " + pathname);

  const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  assert.equal(headings.length, 1, "Expected exactly one primary H1 at " + pathname);
  const mainHeadings = [...mainHtml.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  assert.equal(mainHeadings.length, 1, "The primary H1 must be inside the server-rendered <main> at " + pathname);
  const headingText = decodeEntities(mainHeadings[0][1].replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
  assert.ok(headingText, "Empty primary H1 at " + pathname);

  // The initial HTML must expose actual navigable anchors; client event handlers
  // or clickable non-link elements are not a substitute for crawlable hrefs.
  const linkHtml = html.replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  const anchorTags = [...linkHtml.matchAll(/<a\b[^>]*>/gi)];
  assert.ok(anchorTags.length > 0, "No HTML anchor links were rendered at " + pathname);
  for (const anchor of anchorTags) {
    const href = attributes(anchor[0]).get("href")?.trim();
    assert.ok(href, "Every rendered <a> must have a non-empty href at " + pathname);
    assert.doesNotMatch(href, /^javascript:/i, "JavaScript URLs are not crawlable links at " + pathname);
  }

  const description = oneMeta(html, "name", "description", pathname);
  assert.ok(description.length <= 320, "Meta description exceeds 320 characters at " + pathname);
  const ogTitle = oneMeta(html, "property", "og:title", pathname);
  assert.ok(ogTitle.length <= 240, "Open Graph title exceeds 240 characters at " + pathname);
  const ogDescription = oneMeta(html, "property", "og:description", pathname);
  assert.ok(ogDescription.length <= 320, "Open Graph description exceeds 320 characters at " + pathname);
  const canonicalLinks = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((match) => attributes(match[0]))
    .filter((item) => item.get("rel")?.toLowerCase().split(/\s+/).includes("canonical"));
  assert.equal(canonicalLinks.length, 1, "Expected exactly one canonical URL at " + pathname);
  const canonical = canonicalLinks[0].get("href");
  assert.ok(canonical, "Empty canonical URL at " + pathname);
  assert.equal(oneMeta(html, "property", "og:url", pathname), canonical,
    "Open Graph URL must match the canonical URL at " + pathname);
  const ogImage = oneMeta(html, "property", "og:image", pathname);
  const imageUrl = new URL(ogImage);
  assert.equal(imageUrl.protocol, "https:", "OG image must use HTTPS at " + pathname);

  for (const match of html.matchAll(/<img\b[^>]*>/gi)) {
    const imageAttributes = attributes(match[0]);
    assert.ok(imageAttributes.has("alt"), "Image is missing an alt attribute at " + pathname + ": " + match[0].slice(0, 160));
  }

  return { title, description, headingText, ogImage, mainTextLength: visibleMainText.length, anchorCount: anchorTags.length };
}
