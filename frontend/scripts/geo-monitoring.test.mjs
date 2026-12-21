import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { parseGeoLogLine, buildGeoMonitoringReport } from "./geo-log-report.mjs";

const devNginx = readFileSync(new URL("../../gateway/nginx.conf", import.meta.url), "utf8");
const prodNginx = readFileSync(new URL("../../gateway/nginx.production.conf", import.meta.url), "utf8");
const compose = readFileSync(new URL("../../docker-compose.yml", import.meta.url), "utf8");

function log(overrides = {}) {
  return JSON.stringify({
    timestamp: "2026-12-21T10:00:00+00:00",
    path: "/blog/physics-study",
    status: 200,
    bytes: 1240,
    request_time: 0.042,
    content_type: "text/html; charset=utf-8",
    ua_claim: "openai_search",
    referrer_source: "none",
    ...overrides,
  });
}

test("parses the minimal Nginx JSON record and ignores any unapproved identifiers", () => {
  const parsed = parseGeoLogLine(log({
    remote_addr: "203.0.113.8",
    user_agent: "private raw UA",
    referer: "https://example.net/?email=student@example.net",
    cookie: "session=secret",
  }));
  assert.ok(parsed);
  assert.equal(parsed.path, "/blog/physics-study");
  assert.equal(parsed.uaClaim, "openai_search");
  assert.equal("remote_addr" in parsed, false);
  assert.equal("user_agent" in parsed, false);
  assert.equal("referer" in parsed, false);
  assert.equal("cookie" in parsed, false);
});

test("supports Docker json-file log envelopes", () => {
  const wrapped = JSON.stringify({ log: log({ ua_claim: "perplexity_search" }) + "\n", stream: "stdout", time: "2026-12-21T10:00:00Z" });
  assert.equal(parseGeoLogLine(wrapped)?.uaClaim, "perplexity_search");
});

test("rejects malformed, non-HTML, query-bearing and invalid paths", () => {
  assert.equal(parseGeoLogLine("not json"), null);
  assert.equal(parseGeoLogLine(log({ content_type: "application/json" })), null);
  assert.equal(parseGeoLogLine(log({ path: "/blog/secret?token=abc" })), null);
  assert.equal(parseGeoLogLine(log({ path: "https://example.org/" })), null);
  assert.equal(parseGeoLogLine(log({ status: 700 })), null);
});

test("aggregates crawl hints, AI referrals and public page hits without inventing sessions or citations", () => {
  const records = [
    parseGeoLogLine(log({ ua_claim: "openai_search", status: 200, referrer_source: "none" })),
    parseGeoLogLine(log({ ua_claim: "perplexity_search", status: 503, referrer_source: "none", path: "/olympiads/physics" })),
    parseGeoLogLine(log({ ua_claim: "none", status: 200, referrer_source: "chatgpt", path: "/about" })),
    parseGeoLogLine(log({ ua_claim: "google_search", status: 404, referrer_source: "google_search", path: "/blog/missing" })),
  ];
  const report = buildGeoMonitoringReport(records, "2026-12-21T11:00:00Z");
  assert.equal(report.public_html_requests.total, 4);
  assert.equal(report.public_html_requests.successful_2xx, 2);
  assert.equal(report.public_html_requests.success_rate_percent, 50);
  assert.equal(report.crawler_user_agent_claims.total, 3);
  assert.equal(report.crawler_user_agent_claims.ai_search_bot_claims, 2);
  assert.equal(report.crawler_user_agent_claims.identity_verified, false);
  assert.equal(report.ai_referral_page_hits.total, 1);
  assert.equal(report.ai_referral_page_hits.unit, "page_hits_not_sessions");
  assert.equal(report.official_external_metrics.citations, null);
  assert.equal(report.official_external_metrics.sessions, null);
  assert.equal(report.official_external_metrics.conversions, null);
  assert.equal(report.public_pages_by_request_count["/blog/physics-study"], 1);
  assert.equal(report.data_minimization.raw_ip_logged, false);
  assert.equal("unique_visitors" in report.public_html_requests, false);
});

test("returns an honest empty baseline when no gateway records exist", () => {
  const report = buildGeoMonitoringReport([], "2026-12-21T11:00:00Z");
  assert.equal(report.public_html_requests.total, 0);
  assert.equal(report.public_html_requests.success_rate_percent, null);
  assert.equal(report.crawler_user_agent_claims.total, 0);
  assert.equal(report.ai_referral_page_hits.total, 0);
  assert.equal(report.observation_window.first_request_at, null);
});

test("both Gateway profiles emit only minimal JSON fields and exclude sensitive request data", () => {
  for (const config of [devNginx, prodNginx]) {
    assert.match(config, /map \$uri \$geo_public_html_path/);
    assert.match(config, /map \$http_user_agent \$geo_ua_claim/);
    assert.match(config, /map \$http_referer \$geo_referrer_source/);
    assert.match(config, /access_log \/dev\/stdout geo_json if=\$geo_loggable;/);
    assert.match(config, /map \$request_method \$geo_method_ok/);
    assert.match(config, /map \$sent_http_content_type \$geo_html_response/);
    assert.ok(config.includes('"1:1:1" 1;'));

    const format = config.match(/log_format geo_json escape=json '([^']+)';/)?.[1];
    assert.ok(format, "JSON log format must be configured");
    for (const forbidden of ["$remote_addr", "$http_user_agent", "$http_referer", "$request_uri", "$http_cookie", "$http_authorization", "$http_x_forwarded_for"]) {
      assert.equal(format.includes(forbidden), false, "Sensitive value " + forbidden + " must not be logged");
    }
    for (const field of ['"timestamp"', '"path"', '"status"', '"ua_claim"', '"referrer_source"']) {
      assert.ok(format.includes(field), "Missing aggregate field " + field);
    }
    assert.ok(config.includes("~^/(?:about|contact|privacy|terms|mentorship|tutoring)/?$ 1;"));
    assert.doesNotMatch(format, /(?:session|email|phone|student_id|cookie|authorization)/i);
  }
});

test("Docker rotates Gateway logs to a bounded size", () => {
  const gateway = compose.slice(compose.indexOf("  gateway:"), compose.indexOf("\nnetworks:"));
  assert.match(gateway, /driver: json-file/);
  assert.match(gateway, /max-size: "10m"/);
  assert.match(gateway, /max-file: "3"/);
});
