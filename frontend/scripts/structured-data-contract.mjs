import assert from "node:assert/strict";

const scriptPattern = /<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
const pageTypes = ["WebPage", "CollectionPage", "ProfilePage"];
const entityTypes = ["BlogPosting", "Person", "Book", "LearningResource", "Question", "ItemList", "Event", "Service"];
const forbidden = new Set([
  "correct_answer", "solution_explanation", "acceptedAnswer", "suggestedAnswer", "answers", "attempts", "options",
  "telephone", "email", "capacity", "current_load", "focus_terms", "registration_url", "permission_note",
  "aggregateRating", "rating", "review", "award", "offers", "interactionStatistic", "download_url",
]);

function plainText(html) {
  return html.replace(/<[^>]*>/g, "").replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">")
    .replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replace(/\s+/g, " ").trim();
}

export function assertNoGraph(html) {
  assert.equal([...html.matchAll(scriptPattern)].length, 0, "Private, preview and missing pages must not emit JSON-LD");
}

/** Validate the actual server response, independently of the TypeScript builder and of React hydration. */
export function assertGraph(html, canonical) {
  const scripts = [...html.matchAll(scriptPattern)];
  assert.equal(scripts.length, 1, `Expected a single JSON-LD graph at ${canonical}`);
  const raw = scripts[0][1];
  assert.doesNotMatch(raw, /[<>&\u2028\u2029]/);
  assert.doesNotMatch(raw, /PRIVATE_SENTINEL|\/admin\/|\/dashboard\/|\/download\b/);
  const data = JSON.parse(raw);
  assert.equal(data["@context"], "https://schema.org");
  const nodes = data["@graph"];
  assert.ok(Array.isArray(nodes));
  const root = new URL(canonical).origin;
  const ids = new Set();
  const refs = new Set();
  const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").split("<body").at(-1);
  const body = plainText(visible);
  function visit(value) {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) return value.forEach(visit);
    const id = value["@id"];
    if (!value["@type"]) {
      assert.deepEqual(Object.keys(value), ["@id"]);
      refs.add(id);
      return;
    }
    assert.ok(typeof id === "string" && !ids.has(id), `Missing or duplicate ID ${id}`);
    ids.add(id);
    assert.ok([canonical, root].includes(id.split("#")[0]), id);
    assert.ok(typeof value.url === "string");
    const url = new URL(value.url);
    assert.equal(url.origin, root);
    assert.ok(!url.search && !url.username && !url.password);
    if (value.name) assert.ok(body.includes(value.name.replace(/\s+/g, " ")), `Hidden name: ${value.name} at ${canonical}`);
    if (value.image) {
      assert.equal(new URL(value.image).origin, root);
      assert.match(new URL(value.image).pathname, /^\/api\/content\/media\/[a-f0-9]{32}\.(jpg|png|webp)$/);
      assert.ok(visible.includes(new URL(value.image).pathname));
    }
    for (const key of ["dateModified", "datePublished"]) {
      if (key in value) assert.equal(new Date(value[key]).toISOString(), value[key]);
    }
    for (const [key, nested] of Object.entries(value)) {
      assert.ok(!forbidden.has(key), `Unexpected schema field ${key}`);
      visit(nested);
    }
  }
  visit(nodes);
  for (const ref of refs) assert.ok(ids.has(ref), `Dangling reference ${ref}`);
  const pages = nodes.filter(node => pageTypes.includes(node["@type"]));
  assert.equal(pages.length, 1);
  const page = pages[0];
  assert.equal(page.url, canonical);
  assert.equal(page["@id"], canonical);
  assert.ok(page.name);
  const website = nodes.find(node => node["@id"] === page.isPartOf["@id"]);
  assert.equal(website["@type"], "WebSite");
  assert.equal(website.url, root);
  const publisher = nodes.find(node => node["@id"] === website.publisher["@id"]);
  assert.equal(publisher["@type"], "Organization");
  assert.equal(publisher.name, "چکاد");
  assert.equal(website.name, publisher.name);
  assert.equal(publisher.url, root);
  assert.equal(publisher.logo, root + "/chekad-logo.svg");
  const contactPoint = nodes.find(node => node["@type"] === "ContactPoint");
  assert.ok(contactPoint, "Organization must expose its public contact page");
  assert.equal(publisher.contactPoint["@id"], contactPoint["@id"]);
  assert.equal(contactPoint.url, root + "/contact");

  const entity = nodes.find(node => node["@id"] === page.mainEntity?.["@id"]);
  if (entity) {
    assert.ok(entityTypes.includes(entity["@type"]));
    assert.equal(entity.url, canonical);
    assert.equal(entity.mainEntityOfPage["@id"], canonical);
    assert.equal(entity.name, page.name);
    if (entity["@type"] === "BlogPosting") assert.equal(entity.publisher["@id"], publisher["@id"]);
  }
  const breadcrumbs = nodes.find(node => node["@id"] === page.breadcrumb?.["@id"]);
  const nav = visible.match(/<nav\b[^>]*aria-label="مسیر صفحه"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.equal(Boolean(breadcrumbs), Boolean(nav), `Breadcrumb mismatch at ${canonical}`);
  if (breadcrumbs) {
    assert.equal(breadcrumbs["@type"], "BreadcrumbList");
    assert.equal(breadcrumbs.url, canonical);
    const items = breadcrumbs.itemListElement;
    assert.ok(items.length >= 2);
    const links = [...nav.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g)];
    assert.equal(plainText(nav).replace(/\s*\/\s*/g, "/"), items.map(i => i.name.replace(/\s+/g, " ").trim()).join("/"));
    items.forEach((item, index) => {
      assert.equal(item["@type"], "ListItem");
      assert.equal(item.position, index + 1);
      const href = links[index]?.[1];
      assert.equal(item.item, href ? root + (href === "/" ? "" : href) : canonical);
      assert.equal(item.item, item.url);
    });
    assert.equal(items.at(-1).item, canonical);
  }
  assert.equal(nodes.length, 4 + Number(Boolean(breadcrumbs)) + Number(Boolean(entity)));
  return { page, entity, breadcrumbs };
}
