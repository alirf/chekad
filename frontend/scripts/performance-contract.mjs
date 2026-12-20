import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const layout = read("../app/layout.tsx");
const markdown = read("../components/markdown-content.tsx");
const home = read("../app/page.tsx");
const homeCss = read("../app/home-redesign.css");
const cacheRoute = read("../app/api/internal/revalidate/route.ts");
const cacheHelper = read("../lib/public-cache.ts");

const checks = [
  ["Vazirmatn uses Next font subsetting, preload and swap", layout.includes('Vazirmatn({ subsets: ["arabic", "latin"], display: "swap", preload: true })')],
  ["duplicate Fontsource Vazirmatn import removed", !layout.includes("@fontsource-variable/vazirmatn")],
  ["KaTeX CSS scoped to Markdown content", markdown.includes('import "katex/dist/katex.min.css"') && !layout.includes("katex/dist/katex.min.css")],
  ["homepage LCP image is direct WebP, preloaded and high-priority", home.includes('src="/images/mountain-climber.webp"') && home.includes("preload") && home.includes('fetchPriority="high"') && home.includes("unoptimized")],
  ["homepage background no longer requests legacy JPEG", !homeCss.includes("mountain-climber.jpg")],
  ["public data cache has finite TTL and tags", cacheHelper.includes("revalidate: PUBLIC_CACHE_TTL_SECONDS") && cacheHelper.includes("tags:")],
  ["revalidation endpoint authenticates and allowlists tags", cacheRoute.includes("timingSafeEqual") && cacheRoute.includes("ALLOWED_TAGS")],
  ["cache invalidation is immediate rather than stale-while-revalidate", cacheRoute.includes("revalidateTag(tag, { expire: 0 })")],
];

let failed = false;
for (const [label, passed] of checks) {
  console.log(`${passed ? "PASS" : "FAIL"} ${label}`);
  failed ||= !passed;
}
if (failed) process.exit(1);
