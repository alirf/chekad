#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const UA_CLAIMS = new Set([
  "none", "openai_search", "openai_user_fetch", "openai_training",
  "perplexity_search", "perplexity_user_fetch",
  "anthropic_search", "anthropic_user_fetch", "anthropic_training",
  "google_search", "bing_search",
]);
const REFERRER_SOURCES = new Set([
  "none", "chatgpt", "perplexity", "claude", "copilot", "gemini",
  "bing_chat", "google_search", "bing_search", "other_external",
]);
const AI_CRAWLER_CLAIMS = new Set([
  "openai_search", "openai_user_fetch", "openai_training",
  "perplexity_search", "perplexity_user_fetch",
  "anthropic_search", "anthropic_user_fetch", "anthropic_training",
]);
const AI_SEARCH_CRAWLERS = new Set(["openai_search", "perplexity_search", "anthropic_search"]);
const AI_REFERRERS = new Set(["chatgpt", "perplexity", "claude", "copilot", "gemini", "bing_chat"]);

function decodeRecord(line) {
  try {
    let parsed = JSON.parse(line);
    if (parsed && typeof parsed.log === "string") parsed = JSON.parse(parsed.log.trim());
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Accept only the gateway's deliberately small, non-identifying JSON schema. */
export function parseGeoLogLine(line) {
  const raw = decodeRecord(line);
  if (!raw) return null;

  const timestamp = typeof raw.timestamp === "string" ? raw.timestamp : "";
  const path = typeof raw.path === "string" ? raw.path : "";
  const status = Number(raw.status);
  const contentType = typeof raw.content_type === "string" ? raw.content_type : "";
  if (!Number.isFinite(Date.parse(timestamp)) || !path.startsWith("/") || /[?#]/.test(path) ||
      !Number.isInteger(status) || status < 100 || status > 599 ||
      !/^text\/html(?:;|$)/i.test(contentType)) return null;

  const uaClaim = UA_CLAIMS.has(raw.ua_claim) ? raw.ua_claim : "none";
  const referrerSource = REFERRER_SOURCES.has(raw.referrer_source) ? raw.referrer_source : "none";
  const requestTime = Number(raw.request_time);
  const bytes = Number(raw.bytes);

  return {
    timestamp,
    day: timestamp.slice(0, 10),
    path,
    status,
    contentType,
    uaClaim,
    referrerSource,
    requestTime: Number.isFinite(requestTime) && requestTime >= 0 ? requestTime : null,
    bytes: Number.isSafeInteger(bytes) && bytes >= 0 ? bytes : null,
  };
}

function increment(target, key) {
  target[key] = (target[key] || 0) + 1;
}

function sortCounts(target) {
  return Object.fromEntries(Object.entries(target).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
}

/** Produces observed request counts only; it never invents sessions, citations or conversions. */
export function buildGeoMonitoringReport(records, generatedAt = new Date().toISOString()) {
  const valid = records.filter(Boolean);
  const total = valid.length;
  const successful = valid.filter(record => record.status >= 200 && record.status < 300).length;
  const crawlerClaims = valid.filter(record => record.uaClaim !== "none");
  const aiCrawlerClaims = crawlerClaims.filter(record => AI_CRAWLER_CLAIMS.has(record.uaClaim));
  const aiSearchCrawlerClaims = crawlerClaims.filter(record => AI_SEARCH_CRAWLERS.has(record.uaClaim));
  const aiReferralHits = valid.filter(record => AI_REFERRERS.has(record.referrerSource));
  const byCrawler = {};
  const byReferral = {};
  const byPath = {};
  const byDay = {};
  const byStatus = {};

  for (const record of valid) {
    if (record.uaClaim !== "none") increment(byCrawler, record.uaClaim);
    if (record.referrerSource !== "none") increment(byReferral, record.referrerSource);
    increment(byPath, record.path);
    increment(byDay, record.day);
    increment(byStatus, String(record.status));
  }

  const timestamps = valid.map(record => record.timestamp).sort();
  return {
    report_type: "chekad_geo_observed_gateway_report",
    generated_at: generatedAt,
    source: "nginx_gateway_json_access_log",
    observation_window: {
      first_request_at: timestamps[0] || null,
      last_request_at: timestamps.at(-1) || null,
    },
    public_html_requests: {
      total,
      successful_2xx: successful,
      non_2xx: total - successful,
      success_rate_percent: total ? Number((successful / total * 100).toFixed(2)) : null,
      by_status: sortCounts(byStatus),
    },
    crawler_user_agent_claims: {
      total: crawlerClaims.length,
      ai_provider_claims: aiCrawlerClaims.length,
      ai_search_bot_claims: aiSearchCrawlerClaims.length,
      by_type: sortCounts(byCrawler),
      identity_verified: false,
      verification_note: "User-Agent is spoofable; these are hints, not verified crawler visits.",
    },
    ai_referral_page_hits: {
      total: aiReferralHits.length,
      by_source: sortCounts(Object.fromEntries(
        Object.entries(byReferral).filter(([source]) => AI_REFERRERS.has(source))
      )),
      unit: "page_hits_not_sessions",
    },
    public_pages_by_request_count: sortCounts(byPath),
    requests_by_day: sortCounts(byDay),
    official_external_metrics: {
      google_search_console_generative_ai: "not_imported",
      bing_webmaster_tools_ai_performance: "not_imported",
      citations: null,
      indexing_status: null,
      unique_visitors: null,
      sessions: null,
      conversions: null,
      note: "Import official exports separately; absence from gateway logs is not evidence of no citation.",
    },
    data_minimization: {
      raw_ip_logged: false,
      raw_user_agent_logged: false,
      raw_referrer_logged: false,
      query_string_logged: false,
      cookies_logged: false,
      authorization_logged: false,
      request_body_logged: false,
    },
    caveats: [
      "Counts represent public HTML page requests, not people or sessions.",
      "User-Agent labels are unverified and can be spoofed.",
      "A referral page hit is not a citation, click-through rate or conversion.",
      "A crawler request does not prove indexing.",
      "Some AI referrals do not send a referrer; zero referral hits does not mean zero citations.",
      "Citation and generative-search metrics must be imported from the corresponding official webmaster tools.",
    ],
  };
}

function readInput() {
  const file = process.argv[2];
  return file ? readFileSync(file, "utf8") : readFileSync(0, "utf8");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const inputLines = readInput().split(/\r?\n/).filter(Boolean);
  const records = inputLines.map(parseGeoLogLine).filter(Boolean);
  const report = buildGeoMonitoringReport(records);
  report.ignored_non_geo_or_invalid_lines = inputLines.length - records.length;
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
}
