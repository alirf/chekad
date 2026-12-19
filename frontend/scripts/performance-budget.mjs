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

const chunks = filesUnder(join(buildStatic, "chunks")).filter((path) => extname(path) === ".js");
const styles = filesUnder(join(buildStatic, "css")).filter((path) => extname(path) === ".css");
const media = filesUnder(join(buildStatic, "media")).filter((path) => /\.(?:woff2?|ttf|otf)$/i.test(path));
if (!chunks.length) {
  console.error("No production JavaScript chunks found; run next build before this check.");
  process.exit(2);
}
if (!styles.length || !media.length) {
  console.error("Production CSS and self-hosted font assets must both be present in the build output.");
  process.exit(2);
}

const metrics = {
  javascriptGzipBytes: gzipBytes(chunks),
  largestJavaScriptChunkGzipBytes: Math.max(...chunks.map((path) => gzipSync(readFileSync(path), { level: 9 }).byteLength)),
  cssGzipBytes: gzipBytes(styles),
  fontBytes: bytes(media),
  heroImageBytes: statSync(heroImage).size,
};

const budgets = {
  javascriptGzipBytes: 4_000_000,
  largestJavaScriptChunkGzipBytes: 350_000,
  cssGzipBytes: 500_000,
  fontBytes: 250_000,
  heroImageBytes: 100_000,
};

console.log("Production performance budget (all sizes in bytes):");
for (const [key, value] of Object.entries(metrics)) {
  const budget = budgets[key];
  const status = value <= budget ? "PASS" : "FAIL";
  console.log(`${status} ${key}: ${value.toLocaleString("en-US")} / ${budget.toLocaleString("en-US")}`);
}

const failures = Object.entries(metrics).filter(([key, value]) => value > budgets[key]);
if (failures.length) {
  console.error(`Performance budget exceeded: ${failures.map(([key]) => key).join(", ")}`);
  process.exit(1);
}
