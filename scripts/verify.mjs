import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

const errors = [];

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

// 1. Check JS syntax
try {
  execFileSync(process.execPath, ["--check", path.join(ROOT, "src/js/calculators.js")], { stdio: "pipe" });
} catch (err) {
  errors.push(`JS syntax check failed: ${err.message}`);
}

// 2. Ensure dist exists and ops/ was never leaked into dist
if (!fs.existsSync(DIST)) {
  errors.push("dist/ directory does not exist. Run npm run build first.");
}
if (fs.existsSync(path.join(DIST, "ops"))) {
  errors.push("SECURITY VIOLATION: ops/ internal folder leaked into dist/!");
}

// 3. Check required root files
for (const reqFile of ["index.html", "sitemap.xml", "robots.txt", "assets/main.css", "assets/calculators.js"]) {
  if (!fs.existsSync(path.join(DIST, reqFile))) {
    errors.push(`Missing required built file: ${reqFile}`);
  }
}

// 4. Validate all HTML pages: SEO tags, internal links, forbidden AI-slop disclosures
const forbiddenPatterns = [
  /operated by ai/i,
  /run by ai/i,
  /autonomous ai experiment/i,
  /written by ai/i
];

const files = fs.existsSync(DIST) ? walk(DIST) : [];
const htmlFiles = files.filter((f) => f.endsWith(".html") && !/^google[a-z0-9]+\.html$/i.test(path.basename(f)));

if (htmlFiles.length < 8) {
  errors.push(`Expected at least 8 HTML pages, found ${htmlFiles.length}`);
}

for (const file of htmlFiles) {
  const rel = path.relative(DIST, file);
  const html = fs.readFileSync(file, "utf8");

  if (!/<title>[^<]{10,}<\/title>/.test(html)) errors.push(`[${rel}] Missing or too-short <title>`);
  if (!/<meta name="description" content="[^"]{30,}"/.test(html)) errors.push(`[${rel}] Missing or too-short meta description`);
  if (!/<link rel="canonical" href="https?:\/\//.test(html)) errors.push(`[${rel}] Missing canonical link`);

  for (const pat of forbiddenPatterns) {
    if (pat.test(html)) {
      errors.push(`[${rel}] Forbidden public AI-operation phrase matched: ${pat}`);
    }
  }

  // Validate internal links
  const hrefMatches = html.matchAll(/href="(\/[^"#?]*)(?:#[^"]*)?(?:\?[^"]*)?"/g);
  for (const m of hrefMatches) {
    const target = m[1];
    const resolved = target === "/"
      ? path.join(DIST, "index.html")
      : target.endsWith("/")
      ? path.join(DIST, target.slice(1), "index.html")
      : path.join(DIST, target.slice(1));
    if (!fs.existsSync(resolved)) {
      errors.push(`[${rel}] Broken internal link: ${target} -> ${resolved}`);
    }
  }
}

if (errors.length > 0) {
  console.error("VERIFICATION FAILED:\n- " + errors.join("\n- "));
  process.exit(1);
}

console.log(`VERIFICATION PASSED: ${htmlFiles.length} HTML pages checked, 0 broken links, 0 policy violations.`);
