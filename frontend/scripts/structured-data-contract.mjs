import assert from "node:assert/strict";

const scriptPattern = /<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
const pageTypes = new Set(["WebPage", "CollectionPage", "ProfilePage"]);
const allowedTypes = new Set([
  "Organization", "WebSite", "ContactPoint", "WebPage", "CollectionPage", "ProfilePage",
  "BreadcrumbList", "ListItem", "BlogPosting", "Person", "Book", "LearningResource",
  "Question", "ItemList", "Event", "Service",
]);
const entityTypes = new Set(["BlogPosting", "Person", "Book", "LearningResource", "Question", "ItemList", "Event", "Service"]);
const forbidden = new Set([
  "correct_answer", "solution_explanation", "acceptedAnswer", "suggestedAnswer", "answers", "attempts", "options",
  "telephone", "email", "capacity", "current_load", "focus_terms", "registration_url", "permission_note",
  "aggregateRating", "rating", "review", "award", "offers", "interactionStatistic", "download_url",
]);

function plainText(html) {
  return html.replace(/<[^>]*>/g, "").replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">")
    .replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replace(/\s+/g, " ").trim();
}

function assertSafeSameAs(values, root) {
  if (values === undefined) return;
  assert.ok(Array.isArray(values) && values.length > 0, "Organization.sameAs must be a non-empty list when present");
  assert.equal(new Set(values).size, values.length, "Duplicate sameAs references are not allowed");
  for (const value of values) {
    const url = new URL(value);
    assert.equal(url.protocol, "https:", "sameAs profiles must use HTTPS");
    assert.ok(url.hostname.includes("."), "sameAs profiles require a public hostname");
    assert.notEqual(url.pathname, "/", "sameAs must identify a profile, not a platform homepage");
    assert.ok(!url.username && !url.password && !url.search && !url.hash,
      "sameAs profile URLs must not contain credentials, tracking queries or fragments");
    assert.notEqual(url.origin, root, "sameAs must identify an external profile");
  }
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
      assert.equal(typeof id, "string", "Every graph reference requires a non-empty @id");
      assert.ok(id.trim());
      refs.add(id);
      return;
    }
    assert.equal(typeof value["@type"], "string");
    assert.ok(allowedTypes.has(value["@type"]), `Unsupported or unapproved Schema.org type ${value["@type"]}`);
    assert.ok(typeof id === "string" && !ids.has(id), `Missing or duplicate ID ${id}`);
    ids.add(id);
    assert.ok([canonical, root].includes(id.split("#")[0]), id);

    const scopedAttribution =
      (value["@type"] === "Person" && /#(?:author|translator)$/.test(id))
      || (value["@type"] === "Organization" && /#publisher$/.test(id));
    if (typeof value.url === "string") {
      const url = new URL(value.url);
      assert.equal(url.origin, root);
      assert.ok(!url.search && !url.username && !url.password);
    } else {
      assert.ok(scopedAttribution, `Only page-scoped text attributions may omit a public URL: ${id}`);
    }
    if (value.name) assert.ok(body.includes(value.name.replace(/\s+/g, " ")), `Hidden name: ${value.name} at ${canonical}`);
    if (value.image) {
      assert.equal(new URL(value.image).origin, root);
      assert.match(new URL(value.image).pathname, /^\/api\/content\/media\/[a-f0-9]{32}\.(jpg|png|webp)$/);
      assert.ok(visible.includes(new URL(value.image).pathname));
    }
    for (const key of ["dateModified", "datePublished", "startDate"]) {
      if (key in value) assert.equal(new Date(value[key]).toISOString(), value[key]);
    }
    for (const [key, nested] of Object.entries(value)) {
      assert.ok(!forbidden.has(key), `Unexpected schema field ${key}`);
      visit(nested);
    }
  }
  visit(nodes);
  for (const ref of refs) assert.ok(ids.has(ref), `Dangling reference ${ref}`);

  for (const type of ["Organization", "WebSite", "ContactPoint"]) {
    assert.equal(nodes.filter(node => node["@type"] === type).length, 1, `Expected exactly one ${type} node`);
  }
  const organization = nodes.find(node => node["@type"] === "Organization");
  const website = nodes.find(node => node["@type"] === "WebSite");
  const contactPoint = nodes.find(node => node["@type"] === "ContactPoint");
  assert.equal(organization["@id"], root + "#organization", "Organization @id must stay stable across pages");
  assert.equal(website["@id"], root + "#website", "WebSite @id must stay stable across pages");
  assert.equal(contactPoint["@id"], root + "#contact-point", "ContactPoint @id must stay stable across pages");
  assert.equal(organization.name, "چکاد");
  assert.equal(organization.url, root);
  assert.equal(organization.logo, root + "/chekad-logo.svg");
  assertSafeSameAs(organization.sameAs, root);
  assert.equal(organization.contactPoint["@id"], contactPoint["@id"]);
  assert.equal(contactPoint.url, root + "/contact");
  assert.equal(contactPoint.contactType, "customer support");
  assert.deepEqual(contactPoint.availableLanguage, ["fa"]);
  assert.equal(website.url, root);
  assert.equal(website.name, organization.name);
  assert.equal(website.publisher["@id"], organization["@id"]);

  const pages = nodes.filter(node => pageTypes.has(node["@type"]));
  assert.equal(pages.length, 1);
  const page = pages[0];
  assert.equal(page.url, canonical);
  assert.equal(page["@id"], canonical);
  assert.ok(page.name);
  assert.equal(page.inLanguage, "fa-IR");
  assert.equal(page.isPartOf["@id"], website["@id"]);
  const entity = nodes.find(node => node["@id"] === page.mainEntity?.["@id"]);
  if (entity) {
    assert.ok(entityTypes.has(entity["@type"]));
    assert.equal(entity.url, canonical);
    assert.equal(entity.mainEntityOfPage["@id"], canonical);
    assert.equal(entity.name, page.name);
    if (entity["@type"] === "BlogPosting") {
      assert.equal(entity.headline, page.name);
      assert.equal(entity.publisher["@id"], organization["@id"]);
      if (entity.author) {
        assert.equal(entity.author["@type"], "Person", "An article author must be represented by Person");
        assert.ok(/#author$/.test(entity.author["@id"]), "Unlinked author credits must use a page-scoped identity");
      }
      if (entity.datePublished && entity.dateModified) {
        assert.ok(entity.dateModified > entity.datePublished, "dateModified must be later than datePublished");
      }
    }
    if (entity["@type"] === "Event") {
      assert.equal(entity.organizer["@id"], organization["@id"]);
      if (entity.eventStatus) assert.equal(entity.eventStatus, "https://schema.org/EventCompleted");
    }
    if (entity["@type"] === "Service") {
      assert.equal(entity.provider["@id"], organization["@id"]);
      assert.ok(typeof entity.serviceType === "string" && entity.serviceType.trim());
      assert.ok(body.includes(entity.serviceType), "Service type must be stated in visible page text");
    }
    if (entity["@type"] === "Person" && entity.url === canonical) {
      assert.ok(typeof entity.jobTitle === "string" && entity.jobTitle.trim());
      assert.ok(body.includes(entity.jobTitle), "A profile job title must be visible on the profile page");
      if (entity.knowsAbout) assert.ok(Array.isArray(entity.knowsAbout));
    }
    if (entity["@type"] === "Question") assert.ok(typeof entity.text === "string" && entity.text.trim());
    if (entity["@type"] === "ItemList") {
      assert.ok(Number.isInteger(entity.numberOfItems) && entity.numberOfItems >= entity.itemListElement.length);
      const positions = entity.itemListElement.map(item => item.position);
      assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
      assert.equal(new Set(positions).size, positions.length);
      for (const item of entity.itemListElement) {
        assert.equal(item["@type"], "ListItem");
        assert.ok(visible.includes(new URL(item.url).pathname), `List item URL is not visible: ${item.url}`);
      }
    }
    if (entity["@type"] === "Book" && entity.isbn) {
      assert.match(entity.isbn, /^(?:\d{9}[\dX]|97[89]\d{10})$/);
    }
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
