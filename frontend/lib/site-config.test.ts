import assert from "node:assert/strict";
import test from "node:test";
import { getPublicSiteOrigin, getSitemapOrigin, getSiteContactDetails, getVerifiedBrandProfileUrls } from "./site-config.ts";
import { canonicalUrl } from "./public-seo.ts";

test("uses a deterministic localhost origin outside production when unset", () => {
  assert.equal(getPublicSiteOrigin({ APP_ENV: "development" }).origin, "http://localhost:8080");
});
test("accepts localhost HTTP for test environments", () => {
  assert.equal(getPublicSiteOrigin({ APP_ENV: "test", PUBLIC_SITE_ORIGIN: "http://localhost:8080/" }).origin, "http://localhost:8080");
});
test("accepts localhost in production only with the explicit local-production opt-in", () => {
  assert.equal(getPublicSiteOrigin({
    APP_ENV: "production", PUBLIC_SITE_ORIGIN: "http://localhost:8080",
    ALLOW_LOCAL_PRODUCTION_ORIGIN: "true",
  }).origin, "http://localhost:8080");
  assert.throws(() => getPublicSiteOrigin({
    APP_ENV: "production", PUBLIC_SITE_ORIGIN: "http://localhost:8080",
  }), /public HTTPS domain/);
});
test("accepts an explicitly configured HTTPS production domain", () => {
  assert.equal(getPublicSiteOrigin({ APP_ENV: "production", PUBLIC_SITE_ORIGIN: "https://chekad.test-domain.org" }).origin, "https://chekad.test-domain.org");
});
test("uses the owner-designated Chekad origin for production canonicals and sitemap URLs", () => {
  const env = { APP_ENV: "production", PUBLIC_SITE_ORIGIN: "https://chekadschool.ir" };
  const origin = getPublicSiteOrigin(env);
  assert.equal(origin.origin, "https://chekadschool.ir");
  assert.equal(getSitemapOrigin(env).origin, "https://chekadschool.ir");
  assert.equal(canonicalUrl("/sitemap.xml", origin), "https://chekadschool.ir/sitemap.xml");
});
test("ignores untrusted request host headers and uses only the configured origin", () => {
  assert.equal(getPublicSiteOrigin({
    APP_ENV: "production", PUBLIC_SITE_ORIGIN: "https://chekad.test-domain.org",
    HOST: "attacker.invalid", X_FORWARDED_HOST: "attacker.invalid",
  }).origin, "https://chekad.test-domain.org");
});
test("treats Node production mode as production when APP_ENV is unset", () => {
  assert.throws(() => getPublicSiteOrigin({ NODE_ENV: "production" }), /must be explicitly configured/);
});
test("rejects a missing production origin", () => {
  assert.throws(() => getPublicSiteOrigin({ APP_ENV: "production" }), /must be explicitly configured/);
});
test("rejects HTTP origins in production", () => {
  assert.throws(() => getPublicSiteOrigin({ APP_ENV: "production", PUBLIC_SITE_ORIGIN: "http://chekad.test-domain.org" }), /public HTTPS domain/);
});
test("rejects localhost, IP literals, and reserved placeholder domains in production", () => {
  for (const origin of ["https://localhost:8080", "https://preview.localhost", "https://chekad.example", "https://chekad.invalid", "https://chekad.test", "https://example.com", "https://127.0.0.1"]) {
    assert.throws(() => getPublicSiteOrigin({ APP_ENV: "production", PUBLIC_SITE_ORIGIN: origin }), /public HTTPS domain/, origin);
  }
});
test("rejects origins containing paths, credentials, query strings, or fragments", () => {
  for (const origin of ["https://chekad.test-domain.org/path", "https://user:pass@chekad.test-domain.org", "https://chekad.test-domain.org?next=/", "https://chekad.test-domain.org#section"]) {
    assert.throws(() => getPublicSiteOrigin({ APP_ENV: "production", PUBLIC_SITE_ORIGIN: origin }), /only a scheme and host/, origin);
  }
});

test("central public contact identity validates and normalizes the published channels", () => {
  const details = getSiteContactDetails({
    PRIVACY_CONTACT_PHONE: "+98 (912) 123-4567",
    PRIVACY_CONTACT_TELEGRAM: "@chekad_official",
    PRIVACY_CONTACT_EMAIL: "hello@chekadschool.ir",
  });
  assert.equal(details.phone, "+98 (912) 123-4567");
  assert.equal(details.phoneHref, "+989121234567");
  assert.equal(details.telegram, "chekad_official");
  assert.equal(details.telegramUrl, "https://t.me/chekad_official");
  assert.equal(details.email, "hello@chekadschool.ir");
  assert.equal(details.contactPath, "/contact");
});

test("central public contact identity rejects malformed overrides and preserves established fallbacks", () => {
  const details = getSiteContactDetails({
    PRIVACY_CONTACT_PHONE: "not a phone",
    PRIVACY_CONTACT_TELEGRAM: "invalid handle!",
    PRIVACY_CONTACT_EMAIL: "not-an-email",
  });
  assert.equal(details.phone, "09918891553");
  assert.equal(details.telegram, "alirf11");
  assert.equal(details.email, "");
});


test("does not infer official brand profiles from contact details", () => {
  assert.deepEqual(getVerifiedBrandProfileUrls({}), []);
  assert.deepEqual(getVerifiedBrandProfileUrls({
    PRIVACY_CONTACT_TELEGRAM: "support_handle",
  }), []);
});

test("accepts only explicitly configured, secure and canonical brand profile URLs", () => {
  const profiles = getVerifiedBrandProfileUrls({
    VERIFIED_BRAND_PROFILE_URLS: [
      " https://profiles.example.net/chekad/ ",
      "https://profiles.example.net/chekad",
      "http://profiles.example.net/insecure",
      "https://profiles.example.net/",
      "https://user:pass@profiles.example.net/credentialed",
      "https://profiles.example.net/chekad?ref=tracking",
      "https://profiles.example.net/chekad#section",
      "not a URL",
    ].join(","),
  });

  assert.deepEqual(profiles, ["https://profiles.example.net/chekad"]);
});
