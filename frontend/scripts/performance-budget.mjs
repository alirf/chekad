import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { gzipSync } from "node:zlib";

const buildStatic = join(process.cwd(), ".next", "static");
const heroImage = join(process.cwd(), "public", "images", "mountain-climber.webp");

if (!existsSync(buildStatic)) {
  console.error("Performance budget requires a completed production build (.next/static is missing).");
  process.exit(2);
}

function filesUnder(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? filesUnder(path) : [path];
  });
}

function bytes(paths) {
  return paths.reduce((total, path) => total + statSync(path).size, 0);
}

function gzipBytes(paths) {
  return paths.reduce((total, path) => total + gzipSync(readFileSync(path), { level: 9 }).byteLength, 0);
}

const staticFiles = filesUnder(buildStatic);
const chunks = staticFiles.filter((path) =>
  path.startsWith(join(buildStatic, "chunks") + "/") && extname(path).toLowerCase() === ".js",
);
// Next.js 16 / Turbopack emits CSS next to route chunks rather than relying
// on a dedicated .next/static/css directory. Scan the emitted static tree.
const styles = staticFiles.filter((path) => extname(path).toLowerCase() === ".css");
const fontAssets = staticFiles.filter((path) => /\.(?:woff2?|ttf|otf)$/i.test(path));
const woff2Fonts = fontAssets.filter((path) => extname(path).toLowerCase() === ".woff2");
const mathWoff2Fonts = woff2Fonts.filter((path) => path.split(/[\\/]/).at(-1)?.startsWith("KaTeX_"));
const uiWoff2Fonts = woff2Fonts.filter((path) => !path.split(/[\\/]/).at(-1)?.startsWith("KaTeX_"));
if (!chunks.length) {
  console.error("No production JavaScript chunks found; run next build before this check.");
  process.exit(2);
}
if (!styles.length) {
  console.error("No production CSS assets found under .next/static; inspect the Next.js build output.");
  process.exit(2);
}
if (!woff2Fonts.length || !uiWoff2Fonts.length) {
  console.error("Expected self-hosted WOFF2 font assets were not emitted by next/font and KaTeX.");
  process.exit(2);
}

// Modern browsers select WOFF2 from the @font-face source list. Legacy WOFF/TTF
// alternatives are retained for compatibility but are not downloaded alongside WOFF2.
const metrics = {
  javascriptGzipBytes: gzipBytes(chunks),
  largestJavaScriptChunkGzipBytes: Math.max(...chunks.map((path) => gzipSync(readFileSync(path), { level: 9 }).byteLength)),
  cssGzipBytes: gzipBytes(styles),
  uiFontWoff2Bytes: bytes(uiWoff2Fonts),
  mathFontWoff2Bytes: bytes(mathWoff2Fonts),
  fontWoff2Bytes: bytes(woff2Fonts),
  heroImageBytes: statSync(heroImage).size,
};

const budgets = {
  javascriptGzipBytes: 4_000_000,
  largestJavaScriptChunkGzipBytes: 350_000,
  cssGzipBytes: 500_000,
  uiFontWoff2Bytes: 125_000,
  mathFontWoff2Bytes: 275_000,
  fontWoff2Bytes: 400_000,
  heroImageBytes: 100_000,
};

console.log("Production performance budget (all sizes in bytes):");
for (const [key, value] of Object.entries(metrics)) {
  const budget = budgets[key];
  const status = value <= budget ? "PASS" : "FAIL";
  console.log(`${status} ${key}: ${value.toLocaleString("en-US")} / ${budget.toLocaleString("en-US")}`);
}

if (metrics.fontWoff2Bytes > budgets.fontWoff2Bytes
  || metrics.uiFontWoff2Bytes > budgets.uiFontWoff2Bytes
  || metrics.mathFontWoff2Bytes > budgets.mathFontWoff2Bytes) {
  const largestFonts = woff2Fonts
    .map((path) => ({ path, size: statSync(path).size }))
    .sort((left, right) => right.size - left.size);
  console.error("Largest emitted WOFF2 font assets:");
  for (const asset of largestFonts) {
    console.error(`  ${asset.size.toLocaleString("en-US")}  ${asset.path.slice(buildStatic.length + 1)}`);
  }
}
const legacyFontFallbackBytes = bytes(fontAssets.filter((path) => extname(path).toLowerCase() !== ".woff2"));
console.log(`INFO legacy WOFF/TTF fallback assets (not cumulative browser downloads): ${legacyFontFallbackBytes.toLocaleString("en-US")}`);

const failures = Object.entries(metrics).filter(([key, value]) => value > budgets[key]);
if (failures.length) {
  console.error(`Performance budget exceeded: ${failures.map(([key]) => key).join(", ")}`);
  process.exit(1);
}
