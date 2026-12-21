import assert from "node:assert/strict";
import test from "node:test";

import { assertGraph, assertNoGraph } from "./structured-data-contract.mjs";

const root = "https://chekad.example";
const canonical = root + "/blog/sample-article";

function makeArticleHtml(graph = makeArticleGraph()) {
  return `<!doctype html>
<html lang="fa" dir="rtl">
<body>
<header><a href="/">چکاد</a></header>
<main id="main-content">
  <nav aria-label="مسیر صفحه"><ol>
    <li><a href="/">خانه</a></li>
    <li><span>/</span><a href="/blog">مجله</a></li>
    <li><span>/</span><span>مقاله آزمون</span></li>
  </ol></nav>
  <article>
    <h1>مقاله آزمون</h1>
    <p>نویسنده: نویسنده نمونه</p>
    <p>این متن عمومی مقاله برای آزمون قرارداد داده ساختاریافته است.</p>
  </article>
</main>
<script type="application/ld+json">${JSON.stringify(graph)}</script>
</body></html>`;
}

function makeArticleGraph() {
  const organizationId = root + "#organization";
  const websiteId = root + "#website";
  const contactId = root + "#contact-point";
  const breadcrumbId = canonical + "#breadcrumbs";
  const articleId = canonical + "#article";
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        url: root,
        name: "چکاد",
        logo: root + "/chekad-logo.svg",
        contactPoint: { "@id": contactId },
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: root,
        name: "چکاد",
        inLanguage: "fa-IR",
        publisher: { "@id": organizationId },
      },
      {
        "@type": "ContactPoint",
        "@id": contactId,
        url: root + "/contact",
        contactType: "customer support",
        availableLanguage: ["fa"],
      },
      {
        "@type": "WebPage",
        "@id": canonical,
        url: canonical,
        name: "مقاله آزمون",
        inLanguage: "fa-IR",
        isPartOf: { "@id": websiteId },
        breadcrumb: { "@id": breadcrumbId },
        mainEntity: { "@id": articleId },
      },
      {
        "@type": "BreadcrumbList",
        "@id": breadcrumbId,
        url: canonical,
        itemListElement: [
          { "@type": "ListItem", "@id": canonical + "#crumb-1", url: root, position: 1, name: "خانه", item: root },
          { "@type": "ListItem", "@id": canonical + "#crumb-2", url: root + "/blog", position: 2, name: "مجله", item: root + "/blog" },
          { "@type": "ListItem", "@id": canonical + "#crumb-3", url: canonical, position: 3, name: "مقاله آزمون", item: canonical },
        ],
      },
      {
        "@type": "BlogPosting",
        "@id": articleId,
        url: canonical,
        headline: "مقاله آزمون",
        name: "مقاله آزمون",
        description: "این متن عمومی مقاله برای آزمون قرارداد داده ساختاریافته است.",
        datePublished: "2026-01-01T00:00:00.000Z",
        dateModified: "2026-01-02T00:00:00.000Z",
        author: { "@type": "Person", "@id": canonical + "#author", name: "نویسنده نمونه" },
        publisher: { "@id": organizationId },
        mainEntityOfPage: { "@id": canonical },
      },
    ],
  };
}

test("accepts a connected graph with stable organization IDs and a verified page-scoped author", () => {
  const result = assertGraph(makeArticleHtml(), canonical);
  assert.equal(result.entity["@type"], "BlogPosting");
  assert.equal(result.entity.author["@type"], "Person");
  assert.equal(result.entity.author.url, undefined);
});

test("rejects private and draft output that includes JSON-LD", () => {
  assert.throws(() => assertNoGraph('<main>پیش‌نویس</main><script type="application/ld+json">{}</script>'));
  assert.doesNotThrow(() => assertNoGraph("<main>صفحه خصوصی</main>"));
});

test("rejects duplicate JSON-LD blocks", () => {
  const html = makeArticleHtml();
  const script = html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/)?.[0];
  assert.ok(script);
  assert.throws(() => assertGraph(html.replace("</body>", script + "</body>"), canonical), /single JSON-LD graph/);
});

test("rejects Schema.org types without a truthful model such as Course, FAQPage and Review", () => {
  for (const type of ["Course", "FAQPage", "Review", "AggregateRating", "Offer"]) {
    const graph = makeArticleGraph();
    graph["@graph"][5].about = { "@type": type, "@id": canonical + "#unsupported", url: canonical };
    assert.throws(() => assertGraph(makeArticleHtml(graph), canonical), new RegExp("Unsupported or unapproved Schema.org type " + type));
  }
});

test("allows an Organization without sameAs when no verified external profile is configured", () => {
  const graph = makeArticleGraph();
  assert.equal("sameAs" in graph["@graph"][0], false);
  assert.doesNotThrow(() => assertGraph(makeArticleHtml(graph), canonical));
});

test("accepts explicitly supplied HTTPS profile URLs and rejects unsafe sameAs values", () => {
  const valid = makeArticleGraph();
  valid["@graph"][0].sameAs = ["https://profiles.example.net/chekad"];
  assert.doesNotThrow(() => assertGraph(makeArticleHtml(valid), canonical));

  const unsafeValues = [
    ["http://profiles.example.net/chekad"],
    ["https://profiles.example.net"],
    ["https://user:pass@profiles.example.net/chekad"],
    ["https://profiles.example.net/chekad?ref=tracking"],
    ["https://profiles.example.net/chekad#section"],
    ["https://chekad.example/brand"],
  ];
  for (const sameAs of unsafeValues) {
    const graph = makeArticleGraph();
    graph["@graph"][0].sameAs = sameAs;
    assert.throws(() => assertGraph(makeArticleHtml(graph), canonical));
  }
});

test("rejects a non-Person article author and never treats an organization as an author", () => {
  const graph = makeArticleGraph();
  graph["@graph"][5].author = {
    "@type": "Organization",
    "@id": canonical + "#author",
    url: canonical,
    name: "چکاد",
  };
  assert.throws(() => assertGraph(makeArticleHtml(graph), canonical), /An article author must be represented by Person/);
});

test("rejects modified dates that do not follow the publication date", () => {
  const graph = makeArticleGraph();
  graph["@graph"][5].dateModified = "2025-12-31T23:59:59.000Z";
  assert.throws(() => assertGraph(makeArticleHtml(graph), canonical), /dateModified must be later than datePublished/);
});

test("rejects dangling entity references and private fields", () => {
  const dangling = makeArticleGraph();
  dangling["@graph"][5].publisher = { "@id": root + "#missing" };
  assert.throws(() => assertGraph(makeArticleHtml(dangling), canonical), /Dangling reference/);

  const privateData = makeArticleGraph();
  privateData["@graph"][5].review = { rating: 5 };
  assert.throws(() => assertGraph(makeArticleHtml(privateData), canonical), /Unexpected schema field review/);
});
