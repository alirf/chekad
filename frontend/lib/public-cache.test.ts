import test from "node:test";
import assert from "node:assert/strict";
import { privateNoStoreOptions, publicCacheOptions, PUBLIC_CACHE_TTL_SECONDS } from "./public-cache.ts";

test("public cache options use a finite revalidation window and deduplicated tags", () => {
  const options = publicCacheOptions(["chekad:content:public", "chekad:content:articles", "chekad:content:public"]);
  assert.equal(PUBLIC_CACHE_TTL_SECONDS, 60);
  assert.equal(options.next.revalidate, 60);
  assert.deepEqual(options.next.tags, ["chekad:content:public", "chekad:content:articles"]);
  assert.equal(options.headers.Accept, "application/json");
  assert.ok(options.signal instanceof AbortSignal);
});

test("private and authenticated data always use no-store", () => {
  const options = privateNoStoreOptions();
  assert.equal(options.cache, "no-store");
  assert.equal(options.headers.Accept, "application/json");
  assert.ok(options.signal instanceof AbortSignal);
});
