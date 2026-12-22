import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

function assetHash(relPath) {
  const buf = fs.readFileSync(path.join(ROOT, relPath));
  return crypto.createHash("sha256").update(buf).digest("hex").slice(0, 8);
}

const CSS_VER = assetHash("src/styles/main.css");
const JS_VER = assetHash("src/js/calculators.js");

const pricing = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pricing.json"), "utf8"));
const affiliates = JSON.parse(fs.readFileSync(path.join(ROOT, "data/affiliates.json"), "utf8"));
const guides = JSON.parse(fs.readFileSync(path.join(ROOT, "content/guides.json"), "utf8"));
const templates = JSON.parse(fs.readFileSync(path.join(ROOT, "content/templates.json"), "utf8"));

const SITE_URL = affiliates.siteUrl.replace(/\/$/, "");
const SITE_NAME = affiliates.siteName;
const VERIFIED_DATE = pricing.lastVerified;

const allRoutes = [];

function escHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function writePage(routePath, html) {
  const clean = routePath === "/" ? "" : routePath.replace(/^\/|\/$/g, "");
  const outDir = clean ? path.join(DIST, clean) : DIST;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "index.html"), html, "utf8");
  allRoutes.push(routePath === "/" ? "/" : `/${clean}/`);
}

function renderLinkButton(key, styleClass = "btn btn-primary") {
  const item = affiliates.links[key];
  if (!item) return "";
  const isExt = item.isExternal !== false && /^https?:\/\//.test(item.url);
  const rel = isExt ? (item.isAffiliate ? ' rel="sponsored noopener noreferrer"' : ' rel="noopener noreferrer"') : "";
  const target = isExt ? ' target="_blank"' : "";
  return `<a href="${escHtml(item.url)}" class="${styleClass}"${target}${rel}>${escHtml(item.label)} &rarr;</a>`;
}

function layout({ title, description, routePath, activeNav = "", bodyHtml, jsonLd = [], includeCalcData = false }) {
  const canonical = `${SITE_URL}${routePath === "/" ? "/" : routePath}`;
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  const schemas = jsonLd.map((obj) => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`).join("\n  ");

  const calcBootstrap = includeCalcData
    ? `<script>
  window.STACKLEDGER_PRICING = ${JSON.stringify(pricing)};
  window.STACKLEDGER_LINKS = ${JSON.stringify(affiliates.links)};
  </script>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escHtml(fullTitle)}</title>
  <meta name="description" content="${escHtml(description)}">
  <meta name="google-site-verification" content="zOPr6BTuejPFfGd5545KoiMmzdoo4OoeftsA17y7ED8">
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-K3F6KQPK33"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-K3F6KQPK33');
  </script>
  <link rel="canonical" href="${escHtml(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escHtml(fullTitle)}">
  <meta property="og:description" content="${escHtml(description)}">
  <meta property="og:url" content="${escHtml(canonical)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="stylesheet" href="/assets/main.css?v=${CSS_VER}">
  ${schemas}
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/">
        <span class="brand-mark">SL</span>
        <span>${escHtml(SITE_NAME)}</span>
      </a>
      <nav class="nav-links" aria-label="Primary Navigation">
        <a href="/calculators/zapier-vs-make-vs-n8n/" class="${activeNav === "cost" ? "active" : ""}">Cost Calculator</a>
        <a href="/calculators/ai-workflow-token-cost/" class="${activeNav === "ai" ? "active" : ""}">AI Token Cost</a>
        <a href="/calculators/polling-credit-estimator/" class="${activeNav === "polling" ? "active" : ""}">Polling Audit</a>
        <a href="/calculators/migration-roi/" class="${activeNav === "roi" ? "active" : ""}">Migration ROI</a>
        <a href="/guides/" class="${activeNav === "guides" ? "active" : ""}">Guides</a>
        <a href="/templates/" class="${activeNav === "templates" ? "active" : ""}">Templates</a>
      </nav>
    </div>
  </header>

  <main>
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container footer-grid">
      <div>
        <div class="footer-title">${escHtml(SITE_NAME)}</div>
        <p style="margin:0 0 8px;">Independent cost calculators, pricing benchmarks, and migration playbooks for workflow automation teams.</p>
        <p style="margin:0;font-family:var(--font-mono);font-size:0.78rem;">Pricing data verified: ${escHtml(VERIFIED_DATE)}</p>
      </div>
      <div>
        <div class="footer-title">Calculators</div>
        <ul class="footer-list">
          <li><a href="/calculators/zapier-vs-make-vs-n8n/">Zapier vs Make vs n8n</a></li>
          <li><a href="/calculators/ai-workflow-token-cost/">AI Workflow Token Cost</a></li>
          <li><a href="/calculators/polling-credit-estimator/">Polling Credit Estimator</a></li>
          <li><a href="/calculators/migration-roi/">Migration ROI Calculator</a></li>
        </ul>
      </div>
      <div>
        <div class="footer-title">Playbooks</div>
        <ul class="footer-list">
          ${guides.map((g) => `<li><a href="/guides/${escHtml(g.slug)}/">${escHtml(g.category)}</a></li>`).join("\n          ")}
        </ul>
      </div>
      <div>
        <div class="footer-title">Trust &amp; Info</div>
        <ul class="footer-list">
          <li><a href="/templates/">Free Templates</a></li>
          <li><a href="/methodology/">Methodology</a></li>
          <li><a href="/disclosure/">Affiliate Disclosure</a></li>
          <li><a href="/about/">About</a></li>
        </ul>
      </div>
    </div>
  </footer>

  ${calcBootstrap}
  <script src="/assets/calculators.js?v=${JS_VER}" defer></script>
</body>
</html>`;
}

function mainCalculatorBlock() {
  return `
  <section id="main-cost-calculator" class="card" aria-label="Workflow Automation Cost Calculator">
    <div class="calc-layout">
      <div>
        <div class="control-group">
          <div class="control-label">
            <label for="calc-runs">Monthly Workflow Runs</label>
            <span class="control-value" id="val-runs">5,000 / mo</span>
          </div>
          <input type="range" id="calc-runs" min="500" max="50000" step="500" value="5000">
          <div class="control-hint">How many times your workflows trigger and run from start to finish each month.</div>
        </div>

        <div class="control-group">
          <div class="control-label">
            <label for="calc-steps">Action Steps per Run</label>
            <span class="control-value" id="val-steps">6 actions</span>
          </div>
          <input type="range" id="calc-steps" min="2" max="25" step="1" value="6">
          <div class="control-hint">Paid action steps (CRM update, Sheet row, Slack, AI call). Filters/Formatters excluded for Zapier.</div>
        </div>

        <div class="control-group">
          <div class="control-label">
            <label for="calc-polling">Empty Polling Checks / mo</label>
            <span class="control-value" id="val-polling">2,000 polls</span>
          </div>
          <input type="range" id="calc-polling" min="0" max="40000" step="1000" value="2000">
          <div class="control-hint">Make.com charges 1 credit per empty poll. Set to 0 if all triggers use instant webhooks.</div>
        </div>

        <div class="control-group">
          <div class="control-label"><span>Billing Cycle</span></div>
          <div class="segmented">
            <button type="button" data-billing="annual" class="active">Annual (Discounted)</button>
            <button type="button" data-billing="monthly">Month-to-Month</button>
          </div>
        </div>

        <div class="control-group" style="margin-bottom:0;">
          <div class="control-label"><span>Workspace Tier</span></div>
          <div class="segmented">
            <button type="button" data-team="solo" class="active">Solo / Pro</button>
            <button type="button" data-team="team">Team / Shared</button>
          </div>
        </div>

        <div class="btn-row">
          <button type="button" id="calc-copy-link" class="btn btn-secondary btn-sm">Copy Shareable Scenario URL</button>
        </div>
      </div>

      <div>
        <div class="savings-banner">
          <div>
            <div class="savings-title">Estimated Annual Savings vs Zapier</div>
            <div class="savings-amount" id="savings-amount">$0 / year</div>
            <div class="savings-sub" id="savings-sub">Adjust sliders to compare live 2026 tiers.</div>
          </div>
          <a href="/calculators/migration-roi/" class="btn btn-primary btn-sm">Calculate Migration ROI &rarr;</a>
        </div>

        <div class="grid-2" id="calc-cards"></div>

        <div class="bar-chart">
          <div style="font-size:0.84rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;margin-bottom:12px;">Monthly Cost Comparison (USD)</div>
          <div id="calc-bars"></div>
        </div>

        <details style="margin-top:16px;">
          <summary>Show Exact Billing Math &amp; Assumptions</summary>
          <div id="calc-math" style="margin-top:10px;font-size:0.9rem;color:var(--text-muted);"></div>
          <p class="control-hint">All rates verified ${escHtml(VERIFIED_DATE)} from official pricing pages. <a href="/methodology/">Read full methodology &rarr;</a></p>
        </details>

        <p class="disclosure-note">Independent benchmark. Some outbound links may become partner links at no extra cost to you (<a href="/disclosure/">Disclosure</a>).</p>
      </div>
    </div>
  </section>`;
}

function buildHomePage() {
  const bodyHtml = `
  <section class="hero">
    <div class="container">
      <div class="eyebrow"><span class="dot-green"></span> Pricing Verified ${escHtml(VERIFIED_DATE)}</div>
      <h1>Compare Real Workflow Automation Costs Before You Overpay</h1>
      <p class="lead">Zapier charges per task, Make.com charges per credit (including empty polls), and n8n charges per full execution. Model your exact workload in seconds using verified 2026 tier tables.</p>
      ${mainCalculatorBlock()}
    </div>
  </section>

  <section class="section">
    <div class="container">
      <h2 style="margin-top:0;">Specialized Diagnostic Calculators &amp; Templates</h2>
      <div class="grid-2">
        <div class="card">
          <span class="badge badge-green">New · LLM + Platform</span>
          <h3><a href="/calculators/ai-workflow-token-cost/" style="color:var(--text);">AI Agent &amp; LLM Token Cost Calculator</a></h3>
          <p style="color:var(--text-muted);font-size:0.94rem;">Combine OpenAI, Claude, and Gemini token spend (including multi-turn context buildup and prompt caching) with Zapier, Make.com, and n8n platform fees.</p>
          <a href="/calculators/ai-workflow-token-cost/" class="btn btn-green btn-sm">Open AI Cost Calculator &rarr;</a>
        </div>
        <div class="card">
          <span class="badge badge-amber">Credit Leak Audit</span>
          <h3><a href="/calculators/polling-credit-estimator/" style="color:var(--text);">Polling vs Webhook Credit Estimator</a></h3>
          <p style="color:var(--text-muted);font-size:0.94rem;">Find out how many Make.com credits your 1-minute or 5-minute scheduled triggers burn on empty checks every month.</p>
          <a href="/calculators/polling-credit-estimator/" class="btn btn-secondary btn-sm">Open Estimator &rarr;</a>
        </div>
        <div class="card">
          <span class="badge badge-green">Business Case</span>
          <h3><a href="/calculators/migration-roi/" style="color:var(--text);">Migration ROI &amp; Break-Even Calculator</a></h3>
          <p style="color:var(--text-muted);font-size:0.94rem;">Compare rebuild engineering hours against monthly invoice savings to see exact payback months before migrating off Zapier.</p>
          <a href="/calculators/migration-roi/" class="btn btn-secondary btn-sm">Open ROI Tool &rarr;</a>
        </div>
        <div class="card">
          <span class="badge badge-slate">Copy &amp; Deploy</span>
          <h3><a href="/templates/" style="color:var(--text);">Free n8n &amp; Migration Templates</a></h3>
          <p style="color:var(--text-muted);font-size:0.94rem;">Copy production-ready n8n Global Error Alerter JSON, Docker Compose with auto log-pruning, and a Zapier Audit CSV sheet.</p>
          <a href="/templates/" class="btn btn-secondary btn-sm">Browse Templates &rarr;</a>
        </div>
      </div>
    </div>
  </section>

  <section class="section" style="padding-top:0;">
    <div class="container">
      <h2>Deep Pricing Benchmarks &amp; Migration Playbooks</h2>
      <div class="grid-2">
        ${guides.map((g) => `
        <article class="card">
          <span class="badge badge-slate">${escHtml(g.category)}</span>
          <h3><a href="/guides/${escHtml(g.slug)}/" style="color:var(--text);">${escHtml(g.title)}</a></h3>
          <p style="color:var(--text-muted);font-size:0.94rem;">${escHtml(g.summary)}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.84rem;color:var(--text-light);">
            <span>${escHtml(g.readTime)}</span>
            <a href="/guides/${escHtml(g.slug)}/" style="font-weight:600;">Read guide &rarr;</a>
          </div>
        </article>`).join("")}
      </div>
    </div>
  </section>`;

  const html = layout({
    title: `${SITE_NAME} — Zapier vs Make.com vs n8n Cost Calculator & Benchmarks`,
    description: "Interactive 2026 workflow automation cost calculator comparing Zapier tasks, Make.com credits, n8n Cloud executions, and self-hosted VPS costs.",
    routePath: "/",
    activeNav: "cost",
    bodyHtml,
    includeCalcData: true,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "name": SITE_NAME,
        "url": `${SITE_URL}/`,
        "description": affiliates.tagline
      },
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "Zapier vs Make.com vs n8n Cost Calculator",
        "url": `${SITE_URL}/calculators/zapier-vs-make-vs-n8n/`,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "All",
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
      }
    ]
  });

  writePage("/", html);
}

function buildMainCalculatorPage() {
  const bodyHtml = `
  <section class="hero">
    <div class="container">
      <div class="breadcrumb"><a href="/">Home</a> / Calculators / Zapier vs Make vs n8n</div>
      <h1>Zapier vs Make.com vs n8n Cost Calculator (2026)</h1>
      <p class="lead">Model your monthly automation invoice across Zapier Tasks, Make.com Credits, n8n Cloud Executions, and self-hosted n8n VPS tiers—including empty polling checks and annual vs monthly billing.</p>
      ${mainCalculatorBlock()}
    </div>
  </section>

  <section class="section" style="padding-top:0;">
    <div class="container">
      <h2>How Each Platform Counts Usage</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Platform</th>
              <th>Billing Unit</th>
              <th>What Counts</th>
              <th>Entry Paid Tier (Annual)</th>
              <th>Best Fit</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Zapier</strong></td>
              <td class="num">Tasks</td>
              <td>Each successful action step (Triggers &amp; Filters = 0)</td>
              <td class="num">$19.99/mo (750 tasks)</td>
              <td>Low-volume non-technical teams</td>
            </tr>
            <tr>
              <td><strong>Make.com</strong></td>
              <td class="num">Credits</td>
              <td>Each executed module + empty polling checks</td>
              <td class="num">~$12/mo (10,000 credits)</td>
              <td>Visual mid-volume workflows</td>
            </tr>
            <tr>
              <td><strong>n8n Cloud</strong></td>
              <td class="num">Executions</td>
              <td>1 full workflow run regardless of node count</td>
              <td class="num">€20/mo (2,500 executions)</td>
              <td>Complex 8+ step or AI workflows</td>
            </tr>
            <tr>
              <td><strong>n8n Self-Hosted</strong></td>
              <td class="num">VPS Infra</td>
              <td>Unlimited executions on your own server</td>
              <td class="num">~$6/mo (2 vCPU / 4 GB VPS)</td>
              <td>High volume + basic Docker comfort</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Next Steps After Running Your Numbers</h2>
      <div class="grid-3">
        <div class="card">
          <h3>Adding LLM or AI Agent Steps?</h3>
          <p style="color:var(--text-muted);">Model combined OpenAI, Claude, or Gemini token spend plus platform fees for multi-turn agent loops.</p>
          <a href="/calculators/ai-workflow-token-cost/" class="btn btn-secondary btn-sm">Run AI Token Calculator &rarr;</a>
        </div>
        <div class="card">
          <h3>Check Your Hidden Polling Waste</h3>
          <p style="color:var(--text-muted);">If your Make.com estimate looks higher than expected, scheduled polling triggers are usually the culprit.</p>
          <a href="/calculators/polling-credit-estimator/" class="btn btn-secondary btn-sm">Run Polling Estimator &rarr;</a>
        </div>
        <div class="card">
          <h3>Estimate Your Migration Payback</h3>
          <p style="color:var(--text-muted);">See how many weeks it takes to recover engineering rebuild time when moving off Zapier.</p>
          <a href="/calculators/migration-roi/" class="btn btn-secondary btn-sm">Run Migration ROI Calculator &rarr;</a>
        </div>
      </div>
    </div>
  </section>`;

  const html = layout({
    title: "Zapier vs Make.com vs n8n Cost Calculator (2026)",
    description: "Free interactive calculator comparing 2026 monthly and annual pricing for Zapier, Make.com, n8n Cloud, and self-hosted n8n based on runs, steps, and polling checks.",
    routePath: "/calculators/zapier-vs-make-vs-n8n/",
    activeNav: "cost",
    bodyHtml,
    includeCalcData: true,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "Zapier vs Make.com vs n8n Cost Calculator",
        "url": `${SITE_URL}/calculators/zapier-vs-make-vs-n8n/`,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "All",
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
      }
    ]
  });

  writePage("/calculators/zapier-vs-make-vs-n8n/", html);
}

function buildPollingEstimatorPage() {
  const bodyHtml = `
  <section class="hero">
    <div class="container">
      <div class="breadcrumb"><a href="/">Home</a> / Calculators / Polling Credit Estimator</div>
      <h1>Polling vs Webhook Credit Burn Estimator</h1>
      <p class="lead">Every empty scheduled check on Make.com consumes 1 credit. Calculate exactly how many credits—and dollars—your polling intervals waste each month.</p>

      <div id="polling-estimator" class="card">
        <div class="grid-2">
          <div>
            <div class="control-group">
              <label class="control-label" for="poll-scenarios">Active Polling Scenarios</label>
              <input type="number" id="poll-scenarios" min="1" max="200" value="3">
              <div class="control-hint">Number of workflows using scheduled polling triggers instead of instant webhooks.</div>
            </div>
            <div class="control-group">
              <label class="control-label" for="poll-interval">Polling Interval (Minutes)</label>
              <select id="poll-interval">
                <option value="1">Every 1 minute (43,200 checks/mo each)</option>
                <option value="5" selected>Every 5 minutes (8,640 checks/mo each)</option>
                <option value="15">Every 15 minutes (2,880 checks/mo each)</option>
                <option value="30">Every 30 minutes (1,440 checks/mo each)</option>
                <option value="60">Every 60 minutes (720 checks/mo each)</option>
              </select>
            </div>
            <div class="control-group">
              <label class="control-label" for="poll-events">Actual Useful Events per Day (Total)</label>
              <input type="number" id="poll-events" min="0" max="100000" value="40">
              <div class="control-hint">How many real new records/orders/leads arrive per day across these scenarios.</div>
            </div>
            <div class="control-group" style="margin-bottom:0;">
              <label class="control-label" for="poll-rate">Effective Cost per 10,000 Credits (USD)</label>
              <input type="number" id="poll-rate" min="1" max="200" value="12">
              <div class="control-hint">Make Core Annual is ~$12 / 10k credits; Pro Annual is ~$21 / 10k.</div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
            <div class="savings-banner" style="margin-bottom:0;background:var(--amber-bg);border-color:var(--amber-border);">
              <div>
                <div class="savings-title" style="color:var(--amber);">Estimated Waste from Empty Polls</div>
                <div class="savings-amount" id="out-waste-usd" style="color:#78350f;">$0 / mo</div>
                <div class="savings-sub" style="color:#92400e;">Annualized waste: <strong id="out-waste-yr">$0 / yr</strong></div>
              </div>
            </div>

            <div class="grid-3">
              <div class="platform-card">
                <div class="control-hint" style="margin:0;">Total Monthly Polls</div>
                <div class="price-figure" style="font-size:1.3rem;" id="out-total-checks">0</div>
              </div>
              <div class="platform-card">
                <div class="control-hint" style="margin:0;">Empty Wasted Polls</div>
                <div class="price-figure" style="font-size:1.3rem;" id="out-wasted-polls">0</div>
              </div>
              <div class="platform-card">
                <div class="control-hint" style="margin:0;">Waste Share</div>
                <div class="price-figure" style="font-size:1.3rem;" id="out-waste-pct">0%</div>
              </div>
            </div>

            <div class="callout" style="margin:0;">
              <strong>Fix in 5 minutes:</strong> Switch supported apps to instant Webhooks, or restrict polling windows to business hours. Read our full guide: <a href="/guides/cut-make-credit-usage-by-70-percent/">How to Cut Make.com Credit Usage by 50–70% &rarr;</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>`;

  const html = layout({
    title: "Polling vs Webhook Credit Burn Estimator (Make.com)",
    description: "Calculate how many Make.com credits and dollars are wasted by 1-minute or 5-minute scheduled polling triggers vs instant webhooks.",
    routePath: "/calculators/polling-credit-estimator/",
    activeNav: "polling",
    bodyHtml,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "Polling vs Webhook Credit Burn Estimator",
        "url": `${SITE_URL}/calculators/polling-credit-estimator/`,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "All",
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
      }
    ]
  });

  writePage("/calculators/polling-credit-estimator/", html);
}

function buildMigrationRoiPage() {
  const bodyHtml = `
  <section class="hero">
    <div class="container">
      <div class="breadcrumb"><a href="/">Home</a> / Calculators / Migration ROI</div>
      <h1>Automation Migration ROI &amp; Break-Even Calculator</h1>
      <p class="lead">Before moving workflows off Zapier to Make.com or n8n, calculate whether the engineering rebuild hours actually pay back within 90 days.</p>

      <div id="migration-roi-calc" class="card">
        <div class="grid-2">
          <div>
            <div class="control-group">
              <label class="control-label" for="roi-current">Current Monthly Automation Bill (USD)</label>
              <input type="number" id="roi-current" min="0" max="50000" value="289">
            </div>
            <div class="control-group">
              <label class="control-label" for="roi-new">Projected New Platform Bill (USD)</label>
              <input type="number" id="roi-new" min="0" max="50000" value="54">
              <div class="control-hint">Use our <a href="/calculators/zapier-vs-make-vs-n8n/">Cost Calculator</a> to get this number.</div>
            </div>
            <div class="control-group">
              <label class="control-label" for="roi-workflows">High-Volume Workflows to Migrate</label>
              <input type="number" id="roi-workflows" min="1" max="500" value="6">
              <div class="control-hint">Tip: Migrate only the top 20% of workflows causing 80% of your spend first.</div>
            </div>
            <div class="grid-2">
              <div class="control-group" style="margin-bottom:0;">
                <label class="control-label" for="roi-hours">Rebuild Hours / Workflow</label>
                <input type="number" id="roi-hours" min="0.25" max="40" step="0.25" value="1.5">
              </div>
              <div class="control-group" style="margin-bottom:0;">
                <label class="control-label" for="roi-rate">Hourly Rate (USD)</label>
                <input type="number" id="roi-rate" min="0" max="500" value="60">
              </div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
            <div class="savings-banner" style="margin-bottom:0;">
              <div>
                <div class="savings-title">Break-Even Payback Period</div>
                <div class="savings-amount" id="roi-out-breakeven">0 months</div>
                <div class="savings-sub">Net Year-1 Benefit (after rebuild labor): <strong id="roi-out-year1">$0</strong></div>
              </div>
            </div>

            <div class="grid-2">
              <div class="platform-card">
                <div class="control-hint" style="margin:0;">Monthly Invoice Savings</div>
                <div class="price-figure" style="font-size:1.35rem;" id="roi-out-monthly">$0 / mo</div>
              </div>
              <div class="platform-card">
                <div class="control-hint" style="margin:0;">One-Time Rebuild Cost</div>
                <div class="price-figure" style="font-size:1.35rem;" id="roi-out-cost">$0</div>
              </div>
            </div>

            <div class="btn-row" style="margin-top:0;">
              ${renderLinkButton("n8nCloud", "btn btn-green btn-sm")}
              ${renderLinkButton("make", "btn btn-secondary btn-sm")}
              <a href="/guides/migrating-from-zapier-to-n8n-checklist/" class="btn btn-secondary btn-sm">Migration Checklist &rarr;</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>`;

  const html = layout({
    title: "Automation Migration ROI & Break-Even Calculator",
    description: "Calculate payback period and Year-1 net ROI when migrating workflows from Zapier to Make.com or n8n, factoring in engineering rebuild hours.",
    routePath: "/calculators/migration-roi/",
    activeNav: "roi",
    bodyHtml,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "Automation Migration ROI & Break-Even Calculator",
        "url": `${SITE_URL}/calculators/migration-roi/`,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "All",
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
      }
    ]
  });

  writePage("/calculators/migration-roi/", html);
}

function buildAiWorkflowCostPage() {
  const modelOptionsHtml = (() => {
    const groups = ["Budget", "Fast", "Balanced", "Flagship"];
    const grouped = groups.map((tier) => {
      const items = (pricing.llmModels || []).filter((m) => m.tier === tier);
      if (!items.length) return "";
      const opts = items.map((m) => {
        const sel = m.id === "anthropic-claude-sonnet-5-6" ? " selected" : "";
        return `<option value="${escHtml(m.id)}"${sel}>${escHtml(m.provider)} ${escHtml(m.name)} ($${m.inputPer1M.toFixed(2)} in / $${m.outputPer1M.toFixed(2)} out)</option>`;
      }).join("");
      return `<optgroup label="${escHtml(tier)} Tier">${opts}</optgroup>`;
    }).join("");
    return `${grouped}<optgroup label="Custom"><option value="custom">Custom Model Rates (Enter $/1M tokens)</option></optgroup>`;
  })();

  const llmPricingRows = (pricing.llmModels || []).map((m) => `
    <tr>
      <td><strong>${escHtml(m.provider)} ${escHtml(m.name)}</strong><div class="control-hint" style="margin:2px 0 0;">${escHtml(m.note)}</div></td>
      <td><span class="badge badge-slate">${escHtml(m.tier)}</span></td>
      <td class="num">$${m.inputPer1M.toFixed(2)}</td>
      <td class="num">$${m.cachedInputPer1M.toFixed(3).replace(/0$/, "")}</td>
      <td class="num">$${m.outputPer1M.toFixed(2)}</td>
    </tr>`).join("");

  const faqs = [
    {
      q: "Why do multi-turn AI agents consume far more input tokens than expected?",
      a: "Because LLM APIs are stateless. On every tool-call or reflection turn inside an agent loop, the workflow re-sends the entire system prompt plus every previous user message, tool output, and assistant reply. Across 5 turns, input tokens grow quadratically—often 5x to 7x higher than a naive single-turn estimate."
    },
    {
      q: "Does Zapier charge extra tasks for AI steps?",
      a: "When using Zapier's built-in AI by Zapier steps, Zapier applies task multipliers based on model tier (1 task for Standard, 3 tasks for Advanced, 5 tasks for Premium). Bringing your own API key (BYOK) via webhook or OpenAI/Anthropic modules bills 1 task per action step plus 1 task per executed tool call, while you pay the LLM vendor directly for tokens."
    },
    {
      q: "How does Make.com bill AI Agents vs Bring-Your-Own-Key (BYOK) LLM modules?",
      a: "Make's native AI Provider bills 1 credit per module operation plus dynamic token-based credits. On paid plans, connecting your own OpenAI, Anthropic, or Google Gemini API key switches Make to charging only 1 credit per module execution while you pay raw API token rates directly to the model provider."
    },
    {
      q: "Why is n8n cheaper for multi-step AI agent loops?",
      a: "n8n Cloud bills per complete workflow execution regardless of internal node count or tool-call iterations. An AI Agent node that loops through 6 CRM lookups and 4 reasoning turns still counts as 1 execution on n8n Cloud (and $0 per execution on self-hosted Community Edition), whereas per-step platforms bill each turn and tool action separately."
    },
    {
      q: "How much does Prompt Caching actually save in automated workflows?",
      a: "OpenAI, Anthropic, and Google Gemini discount cached input prefix reads by 90% to 95% on current models. For multi-turn agents with long system prompts (1,500+ tokens) and tool definitions, enabling prompt caching routinely cuts total monthly LLM API spend by 40% to 65% without changing model quality."
    }
  ];

  const bodyHtml = `
  <section class="hero">
    <div class="container">
      <div class="breadcrumb"><a href="/">Home</a> / Calculators / AI Workflow Token Cost</div>
      <div class="eyebrow"><span class="dot-green"></span> LLM &amp; Platform Rates Verified ${escHtml(VERIFIED_DATE)}</div>
      <h1>AI Agent &amp; LLM Token Cost Calculator for Workflows (2026)</h1>
      <p class="lead">Model your combined monthly invoice: OpenAI, Anthropic Claude, or Google Gemini API tokens (including multi-turn agent context buildup and prompt caching) plus Zapier, Make.com, n8n Cloud, or self-hosted VPS fees.</p>

      <section id="ai-workflow-calculator" class="card" aria-label="AI Agent and LLM Workflow Cost Calculator">
        <div class="calc-layout">
          <div>
            <div class="control-group">
              <label class="control-label" for="ai-model">LLM Model (BYOK API)</label>
              <select id="ai-model">
                ${modelOptionsHtml}
              </select>
              <div class="control-hint" id="ai-model-note">Rates verified ${escHtml(VERIFIED_DATE)} per 1M tokens.</div>
            </div>

            <div id="ai-custom-rates" class="grid-2" style="display:none;margin-bottom:16px;">
              <div>
                <label class="control-label" for="ai-custom-in">Input ($/1M)</label>
                <input type="number" id="ai-custom-in" min="0" max="100" step="0.05" value="1.50">
              </div>
              <div>
                <label class="control-label" for="ai-custom-out">Output ($/1M)</label>
                <input type="number" id="ai-custom-out" min="0" max="200" step="0.10" value="7.50">
              </div>
            </div>

            <div class="control-group">
              <div class="control-label">
                <label for="ai-runs">Monthly Workflow Runs</label>
                <span class="control-value" id="ai-val-runs">5,000 / mo</span>
              </div>
              <input type="range" id="ai-runs" min="500" max="50000" step="500" value="5000">
              <div class="control-hint">Total times this AI workflow or agent triggers each month.</div>
            </div>

            <div class="control-group">
              <div class="control-label">
                <label for="ai-turns">LLM Turns / Agent Loops per Run</label>
                <span class="control-value" id="ai-val-turns">3 turns</span>
              </div>
              <input type="range" id="ai-turns" min="1" max="12" step="1" value="3">
              <div class="control-hint">Single prompt = 1 turn. Multi-step tool-calling agent = 3–8 turns (re-sends prior context each turn).</div>
            </div>

            <div class="grid-2" style="gap:12px;">
              <div class="control-group">
                <label class="control-label" for="ai-sys-tokens">System Prompt (tok)</label>
                <input type="number" id="ai-sys-tokens" min="0" max="100000" step="100" value="1500">
              </div>
              <div class="control-group">
                <label class="control-label" for="ai-in-tokens">Fresh Input / Turn</label>
                <input type="number" id="ai-in-tokens" min="50" max="100000" step="50" value="800">
              </div>
            </div>

            <div class="grid-2" style="gap:12px;">
              <div class="control-group">
                <label class="control-label" for="ai-out-tokens">Output / Turn (tok)</label>
                <input type="number" id="ai-out-tokens" min="20" max="32000" step="50" value="400">
              </div>
              <div class="control-group">
                <label class="control-label" for="ai-extra-steps">Non-AI Actions / Run</label>
                <input type="number" id="ai-extra-steps" min="0" max="30" step="1" value="3">
              </div>
            </div>

            <div class="control-group">
              <div class="control-label"><span>Prompt Caching</span></div>
              <div class="segmented">
                <button type="button" data-ai-cache="off" class="active">Off (Standard)</button>
                <button type="button" data-ai-cache="on">On (Cached Prefix)</button>
              </div>
            </div>

            <div class="control-group">
              <div class="control-label"><span>API Execution Mode</span></div>
              <div class="segmented">
                <button type="button" data-ai-batch="realtime" class="active">Real-Time API</button>
                <button type="button" data-ai-batch="batch">Batch API (-50%)</button>
              </div>
            </div>

            <div class="control-group" style="margin-bottom:0;">
              <div class="control-label"><span>Platform Billing Cycle</span></div>
              <div class="segmented">
                <button type="button" data-ai-billing="annual" class="active">Annual</button>
                <button type="button" data-ai-billing="monthly">Monthly</button>
              </div>
            </div>

            <div class="btn-row">
              <button type="button" id="ai-copy-link" class="btn btn-secondary btn-sm">Copy Shareable Scenario URL</button>
            </div>
          </div>

          <div>
            <div class="savings-banner">
              <div>
                <div class="savings-title">Monthly LLM API Token Cost (BYOK)</div>
                <div class="savings-amount" id="ai-llm-total">$0 / mo</div>
                <div class="savings-sub" id="ai-llm-sub">Loading token breakdown...</div>
              </div>
              <div style="text-align:right;">
                <div class="control-hint" style="margin:0;color:#065f46;font-weight:600;">Monthly Tokens</div>
                <div class="meta-line" id="ai-token-volume" style="color:#064e3b;font-weight:700;font-size:0.9rem;">0M in / 0M out</div>
                <div class="control-hint" id="ai-cache-savings" style="margin:4px 0 0;color:#065f46;"></div>
              </div>
            </div>

            <div class="grid-2" id="ai-stack-cards"></div>

            <div class="bar-chart">
              <div style="font-size:0.84rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;margin-bottom:12px;">Combined Monthly Total: Platform Fee + LLM Tokens (USD)</div>
              <div id="ai-stack-bars"></div>
            </div>

            <div style="margin-top:20px;">
              <div style="font-size:0.84rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;margin-bottom:8px;">Same Workload Across Model Tiers (LLM API Only)</div>
              <div class="table-wrap" style="margin:0;">
                <table>
                  <thead>
                    <tr>
                      <th>Tier Benchmark</th>
                      <th>Monthly LLM Cost</th>
                      <th>Cost / 1k Runs</th>
                      <th>vs Selected</th>
                    </tr>
                  </thead>
                  <tbody id="ai-tier-compare"></tbody>
                </table>
              </div>
            </div>

            <details style="margin-top:16px;">
              <summary>Show Exact Multi-Turn Token &amp; Platform Math</summary>
              <div id="ai-calc-math" style="margin-top:10px;font-size:0.9rem;color:var(--text-muted);"></div>
              <p class="control-hint">All LLM and automation rates verified ${escHtml(VERIFIED_DATE)}. <a href="/methodology/">Read full methodology &rarr;</a></p>
            </details>

            <p class="disclosure-note">Independent benchmark. Some outbound links are partner links at no extra cost to you (<a href="/disclosure/">Disclosure</a>).</p>
          </div>
        </div>
      </section>
    </div>
  </section>

  <section class="section" style="padding-top:0;">
    <div class="container-narrow">
      <h2>Verified LLM API Pricing Table (December 2026)</h2>
      <p>Every model option in the calculator pulls directly from our audited pricing dataset, verified against official OpenAI, Anthropic, and Google Gemini developer schedules on <strong>${escHtml(VERIFIED_DATE)}</strong>. All figures below are USD per 1 million (1M) tokens on standard real-time pay-as-you-go tiers; asynchronous Batch APIs cut standard rates by 50% across all three providers.</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Model</th>
              <th>Tier</th>
              <th>Input / 1M</th>
              <th>Cached Input / 1M</th>
              <th>Output / 1M</th>
            </tr>
          </thead>
          <tbody>
            ${llmPricingRows}
          </tbody>
        </table>
      </div>

      <h2>How Automation Platforms Bill AI Agent Loops Differently</h2>
      <p>When teams move from simple two-step automations to multi-step AI agents, the automation platform's billing meter interacts with LLM token costs in ways that surprise most buyers. Using Bring-Your-Own-Key (BYOK) API connections avoids built-in vendor markup on tokens, but each orchestrator still counts steps very differently:</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Platform</th>
              <th>BYOK AI Step Billing</th>
              <th>Built-In / Native AI Billing</th>
              <th>Impact of 5-Turn Agent Loop</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Zapier</strong></td>
              <td>1 task per LLM call + 1 task per tool/action</td>
              <td>1x (Standard), 3x (Advanced), or 5x (Premium) tasks per AI step</td>
              <td>5 turns + 3 actions = 8 tasks/run (up to 28 tasks/run on Premium native AI)</td>
            </tr>
            <tr>
              <td><strong>Make.com</strong></td>
              <td>1 credit per module execution + trigger credit</td>
              <td>1 credit per op + dynamic token-based credits on Make AI Provider</td>
              <td>Trigger + 5 LLM modules + 3 actions = 9 credits/run (higher if Iterators fan out)</td>
            </tr>
            <tr>
              <td><strong>n8n Cloud</strong></td>
              <td>1 execution for the entire workflow run</td>
              <td>BYOK recommended; Cloud includes small monthly assistant allowance</td>
              <td>5 turns + 3 actions + retries inside 1 run = still <strong>1 execution</strong></td>
            </tr>
            <tr>
              <td><strong>n8n Self-Hosted</strong></td>
              <td>Unlimited executions on your VPS ($6–$36/mo)</td>
              <td>100% BYOK (zero platform execution fee)</td>
              <td>Flat server cost; 90–98% of your variable spend goes strictly to LLM tokens</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Worked Example: The Hidden Quadratic Context Trap</h2>
      <p>Most spreadsheets underestimate AI agent costs by 4x to 7x because they multiply <code>Runs &times; Turns &times; Fresh Input</code> and forget that LLM APIs are stateless. Every time an agent loops to call a CRM lookup, search a knowledge base, or validate JSON output, the workflow must re-send the <strong>system prompt</strong> plus the <strong>entire accumulated transcript</strong> of every prior turn.</p>
      <p>Consider a realistic <strong>B2B Support Triage &amp; Reply Agent</strong> handling <strong>5,000 tickets per month</strong> with a <strong>5-turn loop</strong> (classify ticket, fetch account tier, retrieve policy docs, draft response, run tone check), a <strong>2,000-token system prompt + tool schema</strong>, <strong>800 fresh input tokens per turn</strong>, <strong>400 output tokens per turn</strong>, and <strong>3 non-AI actions</strong> (webhook reply, CRM tag, Slack alert):</p>
      <ul>
        <li style="margin-bottom:8px;"><strong>Turn 1 input:</strong> 2,000 (system) + 800 (ticket) = <code>2,800 tokens</code></li>
        <li style="margin-bottom:8px;"><strong>Turn 2 input:</strong> 2,800 + 1,200 (Turn 1 history) = <code>4,000 tokens</code></li>
        <li style="margin-bottom:8px;"><strong>Turn 3 input:</strong> 2,800 + 2,400 (Turns 1–2) = <code>5,200 tokens</code></li>
        <li style="margin-bottom:8px;"><strong>Turn 4 input:</strong> 2,800 + 3,600 (Turns 1–3) = <code>6,400 tokens</code></li>
        <li style="margin-bottom:8px;"><strong>Turn 5 input:</strong> 2,800 + 4,800 (Turns 1–4) = <code>7,600 tokens</code></li>
      </ul>
      <p>Across one single 5-turn run, the model processes <strong>26,000 input tokens</strong> and <strong>2,000 output tokens</strong>. Over 5,000 monthly tickets, that equals <strong>130M input tokens</strong> and <strong>10M output tokens</strong>—6.5x more input volume than the naive 20M-token estimate.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Stack Configuration (5,000 Runs/mo, Annual BYOK)</th>
              <th>Platform Fee</th>
              <th>LLM API Cost</th>
              <th>Combined Monthly</th>
              <th>Cost / 1,000 Runs</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Zapier (50k) + Sonnet 5.6 / Sol (Uncached)</td>
              <td class="num">$289.00</td>
              <td class="num">$360.00</td>
              <td class="num"><strong>$649.00</strong></td>
              <td class="num">$129.80</td>
            </tr>
            <tr>
              <td>Zapier (50k) + Sonnet 5.6 / Sol (Cached Prefix)</td>
              <td class="num">$289.00</td>
              <td class="num">$156.70</td>
              <td class="num"><strong>$445.70</strong></td>
              <td class="num">$89.14</td>
            </tr>
            <tr>
              <td>Make.com Core (80k) + Sonnet 5.6 / Sol (Cached)</td>
              <td class="num">$55.00</td>
              <td class="num">$156.70</td>
              <td class="num"><strong>$211.70</strong></td>
              <td class="num">$42.34</td>
            </tr>
            <tr>
              <td>n8n Cloud Pro (10k) + Sonnet 5.6 / Sol (Cached)</td>
              <td class="num">$54.00</td>
              <td class="num">$156.70</td>
              <td class="num"><strong>$210.70</strong></td>
              <td class="num">$42.14</td>
            </tr>
            <tr>
              <td>n8n Self-Hosted VPS + Sonnet 5.6 / Sol (Cached)</td>
              <td class="num">$6.00</td>
              <td class="num">$156.70</td>
              <td class="num"><strong>$162.70</strong></td>
              <td class="num">$32.54</td>
            </tr>
            <tr>
              <td>Zapier (50k) + Haiku 5.5 / GPT-6 Luna (Cached)</td>
              <td class="num">$289.00</td>
              <td class="num">$8.37</td>
              <td class="num"><strong>$297.37</strong></td>
              <td class="num">$59.47</td>
            </tr>
            <tr>
              <td>n8n Self-Hosted VPS + Haiku 5.5 / GPT-6 Luna (Cached)</td>
              <td class="num">$6.00</td>
              <td class="num">$8.37</td>
              <td class="num"><strong>$14.37</strong></td>
              <td class="num">$2.87</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="callout">
        <strong>Key Takeaway from the Math:</strong> Notice the two different cost regimes. When running a <strong>Balanced or Flagship model without caching</strong>, LLM tokens ($360/mo) outweigh even Zapier's $289/mo fee. Once you optimize the prompt with caching or route classification steps to a <strong>Budget model ($8.37/mo)</strong>, Zapier's platform fee suddenly accounts for <strong>97% of your total spend</strong>—making Make.com ($63.37/mo combined) or n8n ($14.37–$62.37/mo combined) a 78%–95% cost reduction.
      </div>

      <h2>4 Engineering Levers That Cut AI Workflow Costs by 60–85%</h2>
      <ol>
        <li style="margin-bottom:12px;"><strong>Use Tiered Model Routing Instead of One Flagship Model:</strong> Send classification, JSON extraction, and routing turns to a $0.10/$0.50 budget tier (GPT-6 Luna or Claude Haiku 5.5) and escalate only the 15–20% of ambiguous cases to a Balanced or Flagship model. This single pattern typically cuts LLM invoices by 70%+ with zero drop in output accuracy.</li>
        <li style="margin-bottom:12px;"><strong>Keep Static Instructions at the Top of the Prompt for Caching:</strong> Never inject dynamic timestamps, request IDs, or user names at the start of your system prompt. Putting unchanging instructions and tool schemas first allows OpenAI, Anthropic, and Gemini to serve 90–95% discounted cached prefix reads across turns and bursts.</li>
        <li style="margin-bottom:12px;"><strong>Strip Raw Tool JSON Before Passing It Back to the Model:</strong> A single HubSpot or Shopify API response can return 6,000 tokens of unused metadata fields. Inserting a lightweight code or field-mapping step before the LLM call trims each turn's fresh input by 60–80%, which compounds quadratically across multi-turn loops.</li>
        <li style="margin-bottom:12px;"><strong>Run Multi-Turn Loops on Execution-Based Runners:</strong> If your agent routinely makes 4+ sequential tool calls per ticket or lead, avoid paying per-step multipliers. Move the agent loop into <a href="/guides/self-hosting-n8n-real-cost/">n8n Cloud or self-hosted n8n</a> (1 execution per full run) or optimize <a href="/guides/cut-make-credit-usage-by-70-percent/">Make.com with BYOK modules</a>.</li>
      </ol>

      <h2>Honest Trade-Offs: When Paying More Is Worth It</h2>
      <p>Lowest unit cost is not the same as lowest business risk. Paying for a higher-tier model or a managed automation platform makes rational financial sense in three cases:</p>
      <ul>
        <li style="margin-bottom:8px;"><strong>High-Stakes Customer or Legal Outputs:</strong> If a hallucinated refund promise or misclassified compliance alert costs $250 in human rework, paying an extra $0.03 per run for Claude Sonnet 5.6, Opus 5.6, or Gemini 4 Carbon pays for itself immediately.</li>
        <li style="margin-bottom:8px;"><strong>Low Monthly Volume (&lt; 1,000 runs/month):</strong> Below 1,000 runs, total LLM spend on even Balanced models is often under $25/month. Spending two weeks optimizing prompt caching or administering a Linux VPS saves less than one hour of engineering time.</li>
        <li style="margin-bottom:8px;"><strong>Non-Technical Operations Teams:</strong> Self-hosting n8n costs $6/month in VPS rent, but requires maintaining Docker upgrades, PostgreSQL backups, and SSL certificates. If your team has zero DevOps bandwidth, Make.com or n8n Cloud eliminates pager duty for $20–$55/month.</li>
      </ul>

      <div class="card" style="margin:32px 0;">
        <h3 style="margin-top:0;">Compare Orchestration Stacks for Your AI Workflows</h3>
        <p style="color:var(--text-muted);margin-top:0;">Ready to test your BYOK AI workflow on a lower-cost platform? Compare managed and self-hosted options or check your migration payback period.</p>
        <div class="btn-row">
          ${renderLinkButton("make", "btn btn-green")}
          ${renderLinkButton("n8nCloud", "btn btn-secondary")}
          ${renderLinkButton("hostingerVps", "btn btn-secondary")}
          <a href="/calculators/migration-roi/" class="btn btn-secondary">Calculate Migration ROI &rarr;</a>
        </div>
        <p class="disclosure-note">Editorial independence guaranteed. See our <a href="/methodology/">Methodology</a> and <a href="/disclosure/">Disclosure</a>.</p>
      </div>

      <section>
        <h2>Frequently Asked Questions</h2>
        ${faqs.map((f) => `<details><summary>${escHtml(f.q)}</summary><p style="margin:10px 0 0;color:var(--text-muted);">${escHtml(f.a)}</p></details>`).join("")}
      </section>
    </div>
  </section>`;

  const html = layout({
    title: "AI Agent & LLM Token Cost Calculator for Workflows (2026)",
    description: "Free interactive 2026 calculator combining OpenAI, Claude, and Gemini API token spend (with multi-turn context buildup and prompt caching) against Zapier, Make.com, and n8n platform fees.",
    routePath: "/calculators/ai-workflow-token-cost/",
    activeNav: "ai",
    bodyHtml,
    includeCalcData: true,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "AI Agent & LLM Token Cost Calculator for Workflows",
        "url": `${SITE_URL}/calculators/ai-workflow-token-cost/`,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "All",
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": faqs.map((f) => ({
          "@type": "Question",
          "name": f.q,
          "acceptedAnswer": { "@type": "Answer", "text": f.a }
        }))
      }
    ]
  });

  writePage("/calculators/ai-workflow-token-cost/", html);
}

function buildGuidesIndex() {
  const bodyHtml = `
  <section class="hero">
    <div class="container">
      <div class="breadcrumb"><a href="/">Home</a> / Guides</div>
      <h1>Workflow Automation Pricing Benchmarks &amp; Guides</h1>
      <p class="lead">Field-tested breakdowns of billing models, self-hosting infrastructure math, credit optimization, and zero-downtime migrations.</p>
      <div class="grid-2">
        ${guides.map((g) => `
        <article class="card">
          <span class="badge badge-slate">${escHtml(g.category)}</span>
          <h2 style="margin-top:12px;font-size:1.25rem;"><a href="/guides/${escHtml(g.slug)}/" style="color:var(--text);">${escHtml(g.title)}</a></h2>
          <p style="color:var(--text-muted);">${escHtml(g.summary)}</p>
          <div style="display:flex;justify-content:space-between;font-size:0.84rem;color:var(--text-light);">
            <span>Updated ${escHtml(g.updated)} &middot; ${escHtml(g.readTime)}</span>
            <a href="/guides/${escHtml(g.slug)}/" style="font-weight:600;">Read &rarr;</a>
          </div>
        </article>`).join("")}
      </div>
    </div>
  </section>`;

  writePage("/guides/", layout({
    title: "Workflow Automation Pricing Guides & Playbooks",
    description: "In-depth 2026 benchmarks on Zapier, Make.com, and n8n pricing, self-hosting VPS math, and zero-downtime migrations.",
    routePath: "/guides/",
    activeNav: "guides",
    bodyHtml
  }));
}

function buildGuidePages() {
  for (const g of guides) {
    const sectionsHtml = g.sections.map((s) => {
      const paras = (s.paragraphs || []).map((p) => `<p>${p}</p>`).join("");
      const bullets = s.bullets ? `<ul>${s.bullets.map((b) => `<li style="margin-bottom:8px;">${b}</li>`).join("")}</ul>` : "";
      const table = s.table
        ? `<div class="table-wrap"><table><thead><tr>${s.table.headers.map((h) => `<th>${escHtml(h)}</th>`).join("")}</tr></thead><tbody>${s.table.rows.map((r) => `<tr>${r.map((cell, idx) => `<td class="${idx > 0 ? "num" : ""}">${escHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
        : "";
      return `<section><h2>${escHtml(s.heading)}</h2>${paras}${bullets}${table}</section>`;
    }).join("");

    const faqHtml = g.faqs && g.faqs.length
      ? `<section><h2>Frequently Asked Questions</h2>${g.faqs.map((f) => `<details><summary>${escHtml(f.q)}</summary><p style="margin:10px 0 0;color:var(--text-muted);">${escHtml(f.a)}</p></details>`).join("")}</section>`
      : "";

    const ctaButtons = (g.ctaLinks || []).map((k, idx) => renderLinkButton(k, idx === 0 ? "btn btn-green" : "btn btn-secondary")).join("");

    const bodyHtml = `
    <article class="hero">
      <div class="container-narrow">
        <div class="breadcrumb"><a href="/">Home</a> / <a href="/guides/">Guides</a> / ${escHtml(g.category)}</div>
        <span class="badge badge-slate">${escHtml(g.category)}</span>
        <h1 style="margin-top:10px;">${escHtml(g.title)}</h1>
        <div class="article-meta">
          <span>Updated: ${escHtml(g.updated)}</span>
          <span>${escHtml(g.readTime)}</span>
          <span>Pricing verified: ${escHtml(VERIFIED_DATE)}</span>
        </div>
        <div class="callout">
          <strong>TL;DR:</strong> ${escHtml(g.summary)}
          <div style="margin-top:10px;"><a href="/calculators/zapier-vs-make-vs-n8n/" style="font-weight:700;">Run your exact numbers in the Cost Calculator &rarr;</a></div>
        </div>

        ${sectionsHtml}

        <div class="card" style="margin:32px 0;">
          <h3 style="margin-top:0;">Compare Plans &amp; Start Saving</h3>
          <p style="color:var(--text-muted);margin-top:0;">Explore the platforms benchmarked in this guide or grab our free starter templates.</p>
          <div class="btn-row">${ctaButtons}</div>
          <p class="disclosure-note">Editorial independence guaranteed. See our <a href="/methodology/">Methodology</a> and <a href="/disclosure/">Disclosure</a>.</p>
        </div>

        ${faqHtml}
      </div>
    </article>`;

    const jsonLd = [
      {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": g.title,
        "description": g.metaDescription,
        "datePublished": g.published,
        "dateModified": g.updated,
        "publisher": { "@type": "Organization", "name": SITE_NAME }
      }
    ];
    if (g.faqs && g.faqs.length) {
      jsonLd.push({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": g.faqs.map((f) => ({
          "@type": "Question",
          "name": f.q,
          "acceptedAnswer": { "@type": "Answer", "text": f.a }
        }))
      });
    }

    writePage(`/guides/${g.slug}/`, layout({
      title: g.title,
      description: g.metaDescription,
      routePath: `/guides/${g.slug}/`,
      activeNav: "guides",
      bodyHtml,
      jsonLd
    }));
  }
}

function buildTemplatesPage() {
  const bodyHtml = `
  <section class="hero">
    <div class="container">
      <div class="breadcrumb"><a href="/">Home</a> / Templates</div>
      <h1>Free Automation Blueprints &amp; Migration Templates</h1>
      <p class="lead">Production-tested JSON workflows, Docker Compose configs, and audit spreadsheets you can copy and deploy immediately—no email gate required.</p>

      <div style="display:flex;flex-direction:column;gap:24px;">
        ${templates.map((t) => `
        <section class="card" id="${escHtml(t.id)}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <span class="badge badge-green">${escHtml(t.badge)}</span>
              <h2 style="margin:8px 0 6px;font-size:1.25rem;">${escHtml(t.title)}</h2>
            </div>
            <button type="button" class="btn btn-primary btn-sm" data-copy-target="code-${escHtml(t.id)}">Copy Template</button>
          </div>
          <p style="color:var(--text-muted);margin-top:0;">${escHtml(t.description)}</p>
          <pre><code id="code-${escHtml(t.id)}">${escHtml(t.code)}</code></pre>
        </section>`).join("")}

        <section class="card" id="migration-kit" style="border-color:var(--accent);">
          <span class="badge badge-amber">Toolkit Bundle</span>
          <h2 style="margin-top:8px;">Complete Zapier-to-n8n Migration Kit</h2>
          <p style="color:var(--text-muted);">Need an expanded bundle with 15+ error-handled webhook blueprints, CRM deduplication patterns, PostgreSQL backup scripts, and a stakeholder ROI spreadsheet?</p>
          <div class="btn-row">
            ${renderLinkButton("n8nCloud", "btn btn-green")}
            ${renderLinkButton("hostingerVps", "btn btn-secondary")}
            <a href="/calculators/migration-roi/" class="btn btn-secondary">Calculate Migration ROI &rarr;</a>
          </div>
        </section>
      </div>
    </div>
  </section>`;

  writePage("/templates/", layout({
    title: "Free n8n JSON Templates, Docker Config & Zapier Audit CSV",
    description: "Copy-paste n8n global error alerter JSON, production PostgreSQL Docker Compose, and Zapier-to-n8n migration audit CSV templates.",
    routePath: "/templates/",
    activeNav: "templates",
    bodyHtml
  }));
}

function buildTrustPages() {
  writePage("/methodology/", layout({
    title: "Pricing Methodology & Data Sources",
    description: "How StackLedger calculates Zapier tasks, Make.com credits, n8n Cloud executions, and self-hosted VPS costs.",
    routePath: "/methodology/",
    bodyHtml: `
    <section class="hero">
      <div class="container-narrow">
        <div class="breadcrumb"><a href="/">Home</a> / Methodology</div>
        <h1>Pricing Methodology &amp; Verification</h1>
        <p class="lead">Every calculator on ${escHtml(SITE_NAME)} uses published tier tables verified directly against vendor pricing pages. Last full audit: <strong>${escHtml(VERIFIED_DATE)}</strong>.</p>
        <div class="card">
          <h2 style="margin-top:0;">Core Calculation Formulas</h2>
          <ul>
            <li><strong>Zapier Tasks:</strong> <code>Runs &times; Action Steps</code>. Triggers, Filters, Paths, Formatters, and Delays are calculated at 0 tasks per Zapier's billing documentation.</li>
            <li><strong>Make.com Credits:</strong> <code>Runs &times; (Action Steps + 1 Trigger) + Empty Polling Checks</code>. Reflects Make's credit-based pricing (formerly operations).</li>
            <li><strong>n8n Cloud Executions:</strong> <code>Runs &times; 1</code>. Multi-node workflows count as 1 execution per complete run. EUR pricing is converted at <strong>${pricing.eurToUsd} USD/EUR</strong>.</li>
            <li><strong>n8n Self-Hosted VPS:</strong> Flat infrastructure estimate for a 2 vCPU / 4 GB RAM VPS ($6/mo) scaling to 4 vCPU / 8 GB ($14/mo) and queue-mode clusters ($36/mo). Does not include engineering maintenance hours (use our <a href="/calculators/migration-roi/">Migration ROI Calculator</a> to factor in labor).</li>
            <li><strong>AI Agent &amp; Multi-Turn LLM Tokens:</strong> For a workflow with <code>L</code> turns, static system prompt <code>S</code>, fresh input <code>I</code>, and output <code>O</code> per turn, total input per run equals <code>L &times; (S + I) + [L(L &minus; 1) / 2] &times; (I + O)</code> to model stateless conversation history accumulation. With Prompt Caching enabled, repeated in-run prefix turns plus 70% of Turn-1 system prompt tokens are billed at each provider's verified cached-read rate (90%–95% discount). Batch API applies the published 50% asynchronous discount.</li>
          </ul>
          <h2>Official Sources Audited</h2>
          <ul>
            <li><a href="${escHtml(pricing.sources.zapier)}" target="_blank" rel="noopener noreferrer">Zapier Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.make)}" target="_blank" rel="noopener noreferrer">Make.com Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.n8n)}" target="_blank" rel="noopener noreferrer">n8n Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.openai)}" target="_blank" rel="noopener noreferrer">OpenAI API Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.anthropic)}" target="_blank" rel="noopener noreferrer">Anthropic Claude API Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.gemini)}" target="_blank" rel="noopener noreferrer">Google Gemini API Official Pricing</a></li>
          </ul>
        </div>
      </div>
    </section>`
  }));

  writePage("/disclosure/", layout({
    title: "Affiliate & Editorial Disclosure",
    description: "StackLedger editorial independence policy and FTC affiliate link disclosure.",
    routePath: "/disclosure/",
    bodyHtml: `
    <section class="hero">
      <div class="container-narrow">
        <div class="breadcrumb"><a href="/">Home</a> / Disclosure</div>
        <h1>Affiliate &amp; Editorial Disclosure</h1>
        <div class="card">
          <p>${escHtml(SITE_NAME)} is an independent resource providing free workflow automation calculators, pricing benchmarks, and migration templates.</p>
          <p>To keep our calculators free without intrusive pop-ups, some outbound links to software and cloud infrastructure providers (such as Make.com, n8n Cloud, Hostinger, Railway, or DigitalOcean) may be affiliate links. If you click an affiliate link and subscribe to a paid plan, we may earn a commission at <strong>zero additional cost to you</strong>.</p>
          <p><strong>Editorial Independence:</strong> Calculator formulas, tier tables, and recommendations are strictly mathematical and driven by official vendor pricing. Platforms without public affiliate programs (such as Zapier) are modeled with identical rigor and recommended whenever they are the right fit for a team's workload.</p>
        </div>
      </div>
    </section>`
  }));

  writePage("/about/", layout({
    title: `About ${SITE_NAME}`,
    description: "About StackLedger — transparent pricing benchmarks and cost modeling tools for workflow automation teams.",
    routePath: "/about/",
    bodyHtml: `
    <section class="hero">
      <div class="container-narrow">
        <div class="breadcrumb"><a href="/">Home</a> / About</div>
        <h1>About ${escHtml(SITE_NAME)}</h1>
        <div class="card">
          <p>Comparing workflow automation platforms is unnecessarily confusing because every vendor uses a different billing meter—Tasks, Credits, Executions, or raw server RAM.</p>
          <p>${escHtml(SITE_NAME)} exists to turn vague marketing tiers into transparent, verifiable math. We maintain interactive cost calculators, polling audits, migration ROI models, and copy-paste infrastructure templates so solo builders and operations teams can pick the right stack without getting hit by surprise overage bills.</p>
          <div class="btn-row">
            <a href="/calculators/zapier-vs-make-vs-n8n/" class="btn btn-primary">Try the Cost Calculator &rarr;</a>
            <a href="/methodology/" class="btn btn-secondary">Read Our Methodology</a>
          </div>
        </div>
      </div>
    </section>`
  }));
}

function buildSupportFiles() {
  // Copy static assets
  const assetsDir = path.join(DIST, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.copyFileSync(path.join(ROOT, "src/styles/main.css"), path.join(assetsDir, "main.css"));
  fs.copyFileSync(path.join(ROOT, "src/js/calculators.js"), path.join(assetsDir, "calculators.js"));

  // Copy public/ verification & root static files into dist/
  const publicDir = path.join(ROOT, "public");
  if (fs.existsSync(publicDir)) {
    for (const entry of fs.readdirSync(publicDir, { withFileTypes: true })) {
      if (entry.isFile()) {
        fs.copyFileSync(path.join(publicDir, entry.name), path.join(DIST, entry.name));
      }
    }
  }

  // Sitemap
  const urls = allRoutes.map((r) => `  <url>\n    <loc>${SITE_URL}${r}</loc>\n    <lastmod>${VERIFIED_DATE}</lastmod>\n  </url>`).join("\n");
  fs.writeFileSync(
    path.join(DIST, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    "utf8"
  );

  // robots.txt
  fs.writeFileSync(
    path.join(DIST, "robots.txt"),
    `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`,
    "utf8"
  );

  // Cloudflare Pages security & cache headers
  fs.writeFileSync(
    path.join(DIST, "_headers"),
    `/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: strict-origin-when-cross-origin\n\n/assets/*\n  Cache-Control: public, max-age=86400\n`,
    "utf8"
  );
}

// Clean & Build
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

buildHomePage();
buildMainCalculatorPage();
buildAiWorkflowCostPage();
buildPollingEstimatorPage();
buildMigrationRoiPage();
buildGuidesIndex();
buildGuidePages();
buildTemplatesPage();
buildTrustPages();
buildSupportFiles();

console.log(`Built ${allRoutes.length} pages into ${DIST}`);
