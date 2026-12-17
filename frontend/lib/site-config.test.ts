import assert from "node:assert/strict";
import test from "node:test";
import { getPublicSiteOrigin } from "./site-config.ts";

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
