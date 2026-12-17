import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const appPort = 3187;
const contentServer = createServer((request, response) => {
  const pathname = new URL(request.url || "/", "http://content.test").pathname;
  response.setHeader("content-type", "application/json; charset=utf-8");
  if (pathname.startsWith("/articles/") || pathname.startsWith("/pages/")) {
    response.writeHead(404).end(JSON.stringify({ detail: "not found" }));
    return;
  }
  if (pathname === "/exams") {
    response.writeHead(200).end("[]");
    return;
  }
  if (pathname === "/redirects/resolve") {
    response.writeHead(404).end(JSON.stringify({ detail: "redirect not found" }));
    return;
  }
  response.writeHead(404).end(JSON.stringify({ detail: "not found" }));
});

await new Promise((resolve, reject) => {
  contentServer.once("error", reject);
  contentServer.listen(0, "127.0.0.1", resolve);
});
const contentAddress = contentServer.address();
if (!contentAddress || typeof contentAddress === "string") throw new Error("Could not bind mock Content Service");

const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(appPort)], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    NODE_ENV: "production",
    APP_ENV: "production",
    PUBLIC_SITE_ORIGIN: "https://chekad-ci.test-domain.org",
    CONTENT_INTERNAL_URL: `http://127.0.0.1:${contentAddress.port}`,
    NEXT_TELEMETRY_DISABLED: "1",
  },
  stdio: "ignore",
});

async function waitForNext() {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (next.exitCode !== null) throw new Error(`Next.js exited early with code ${next.exitCode}`);
    try {
      const response = await fetch(`http://127.0.0.1:${appPort}/about`, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return;
    } catch {
      // The production server is still starting.
    }
    await delay(500);
  }
  throw new Error("Next.js production server did not become ready in 45 seconds");
}

try {
  await waitForNext();
  const base = `http://127.0.0.1:${appPort}`;

  for (const path of [
    "/blog/unknown-article",
    "/pages/unknown-page",
    "/exams/unknown-exam",
  ]) {
    const response = await fetch(base + path, { redirect: "manual" });
    assert.equal(response.status, 404, `${path} must return an actual HTTP 404`);
  }

  const trackingResponse = await fetch(base + "/about?utm_source=ci&utm_campaign=seo&keep=1", { redirect: "manual" });
  assert.equal(trackingResponse.status, 308);
  const trackingLocation = new URL(trackingResponse.headers.get("location"), base);
  assert.equal(trackingLocation.pathname, "/about");
  assert.equal(trackingLocation.searchParams.has("utm_source"), false);
  assert.equal(trackingLocation.searchParams.has("utm_campaign"), false);
  assert.equal(trackingLocation.searchParams.get("keep"), "1");

  const canonicalResponse = await fetch(base + "/about");
  assert.equal(canonicalResponse.status, 200);
  const html = await canonicalResponse.text();
  assert.match(html, /<link rel="canonical" href="https:\/\/chekad-ci\.test-domain\.org\/about"\s*\/>/);

  process.stdout.write("SEO HTTP smoke tests passed: real 404s, tracking cleanup, and canonical metadata.\n");
} finally {
  next.kill("SIGTERM");
  await new Promise((resolve) => {
    if (next.exitCode !== null) return resolve();
    next.once("exit", resolve);
    setTimeout(resolve, 3000).unref();
  });
  await new Promise((resolve) => contentServer.close(resolve));
}
