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
        <a href="/calculators/n8n-vps-sizing/" class="${activeNav === "vps" ? "active" : ""}">VPS Sizing</a>
        <a href="/calculators/agency-margin/" class="${activeNav === "agency" ? "active" : ""}">Agency Margin</a>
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
          <li><a href="/calculators/n8n-vps-sizing/">n8n VPS Sizing Estimator</a></li>
          <li><a href="/calculators/agency-margin/">Agency Margin Calculator</a></li>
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
          <span class="badge badge-green">New · Agency Unit Economics</span>
          <h3><a href="/calculators/agency-margin/" style="color:var(--text);">Agency Multi-Client Automation Margin Calculator</a></h3>
          <p style="color:var(--text-muted);font-size:0.94rem;">Model retainer net profit, per-client COGS, support labor, and n8n SUL compliance across Zapier Team, Make.com Teams, n8n Cloud, and self-hosted VPS stacks.</p>
          <a href="/calculators/agency-margin/" class="btn btn-green btn-sm">Open Agency Margin Tool &rarr;</a>
        </div>
        <div class="card">
          <span class="badge badge-green">Self-Hosting Infra</span>
          <h3><a href="/calculators/n8n-vps-sizing/" style="color:var(--text);">n8n Webhook Volume &amp; VPS Sizing Estimator</a></h3>
          <p style="color:var(--text-muted);font-size:0.94rem;">Size exact vCPU, RAM, NVMe log storage, PostgreSQL, and Redis queue workers—and compare live 2026 Hetzner, Hostinger, DigitalOcean, Railway, and n8n Cloud costs.</p>
          <a href="/calculators/n8n-vps-sizing/" class="btn btn-secondary btn-sm">Open VPS Sizing Tool &rarr;</a>
        </div>
        <div class="card">
          <span class="badge badge-green">LLM + Platform</span>
          <h3><a href="/calculators/ai-workflow-token-cost/" style="color:var(--text);">AI Agent &amp; LLM Token Cost Calculator</a></h3>
          <p style="color:var(--text-muted);font-size:0.94rem;">Combine OpenAI, Claude, and Gemini token spend (including multi-turn context buildup and prompt caching) with Zapier, Make.com, and n8n platform fees.</p>
          <a href="/calculators/ai-workflow-token-cost/" class="btn btn-secondary btn-sm">Open AI Cost Calculator &rarr;</a>
        </div>
        <div class="card">
          <span class="badge badge-amber">Credit Leak Audit</span>
          <h3><a href="/calculators/polling-credit-estimator/" style="color:var(--text);">Polling vs Webhook Credit Estimator</a></h3>
          <p style="color:var(--text-muted);font-size:0.94rem;">Find out how many Make.com credits your 1-minute or 5-minute scheduled triggers burn on empty checks every month.</p>
          <a href="/calculators/polling-credit-estimator/" class="btn btn-secondary btn-sm">Open Estimator &rarr;</a>
        </div>
      </div>
      <div class="grid-2" style="margin-top:20px;">
        <div class="card">
          <span class="badge badge-green">Business Case</span>
          <h3><a href="/calculators/migration-roi/" style="color:var(--text);">Migration ROI &amp; Break-Even Calculator</a></h3>
          <p style="color:var(--text-muted);font-size:0.94rem;">Compare rebuild engineering hours against monthly invoice savings to see exact payback months before migrating off Zapier.</p>
          <a href="/calculators/migration-roi/" class="btn btn-secondary btn-sm">Open ROI Tool &rarr;</a>
        </div>
        <div class="card">
          <span class="badge badge-slate">Copy &amp; Deploy</span>
          <h3><a href="/templates/" style="color:var(--text);">Free n8n JSON Templates, Docker Config &amp; Audit CSV</a></h3>
          <p style="color:var(--text-muted);font-size:0.94rem;">Copy production-ready n8n Global Error Alerter JSON, Docker Compose with auto log-pruning, and a Zapier Audit CSV sheet—no email gate.</p>
          <a href="/templates/" class="btn btn-primary btn-sm">Browse Templates &rarr;</a>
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
      <div class="grid-2">
        <div class="card">
          <h3>Comparing Activepieces or Pipedream Too?</h3>
          <p style="color:var(--text-muted);">Read our verified 5-way benchmark covering Activepieces' per-run MIT model, Pipedream's Workflows-to-Connect pivot, and 4 worked workload budgets.</p>
          <a href="/guides/zapier-vs-make-vs-n8n-vs-activepieces-vs-pipedream/" class="btn btn-secondary btn-sm">Read 5-Way Comparison &rarr;</a>
        </div>
        <div class="card">
          <h3>Running Client Automation Retainers?</h3>
          <p style="color:var(--text-muted);">Model multi-client agency net profit, support labor, per-client COGS, and n8n SUL compliance across Zapier Team, Make.com Teams, n8n Cloud, and VPS stacks.</p>
          <a href="/calculators/agency-margin/" class="btn btn-secondary btn-sm">Open Agency Margin Calculator &rarr;</a>
        </div>
        <div class="card">
          <h3>Planning to Self-Host n8n?</h3>
          <p style="color:var(--text-muted);">Size your exact vCPU, RAM, PostgreSQL, and Redis queue workers and compare live Hetzner, Hostinger, DigitalOcean, and Railway tiers.</p>
          <a href="/calculators/n8n-vps-sizing/" class="btn btn-secondary btn-sm">Open VPS Sizing Estimator &rarr;</a>
        </div>
        <div class="card">
          <h3>Adding LLM or AI Agent Steps?</h3>
          <p style="color:var(--text-muted);">Model combined OpenAI, Claude, or Gemini token spend plus platform fees for multi-turn agent loops.</p>
          <a href="/calculators/ai-workflow-token-cost/" class="btn btn-secondary btn-sm">Run AI Token Calculator &rarr;</a>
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

function buildVpsSizingPage() {
  const vps = pricing.vpsProviders;
  const faqs = [
    {
      q: "Why does n8n crash on a 1 GB or 2 GB RAM VPS even with low monthly volume?",
      a: "n8n runs on Node.js, which keeps active JSON items, API responses, and binary buffers in memory during execution. Even a modest workflow pulling 1,000 rows from an API or generating a PDF can temporarily spike memory by 400–900 MB on top of the OS, Docker daemon, and database. Starting with 4 GB RAM gives Node.js V8 garbage collection headroom and prevents abrupt OOM kills."
    },
    {
      q: "When should I switch self-hosted n8n from SQLite to PostgreSQL?",
      a: "Move to PostgreSQL as soon as you cross roughly 500 executions per day (15,000/month), run concurrent webhook bursts (4+ simultaneous requests), or rely on production reliability. SQLite uses file-level write locks that stall concurrent webhook saves and cannot be used with Redis queue mode."
    },
    {
      q: "When do I actually need n8n Queue Mode with Redis and workers?",
      a: "Queue mode is recommended once peak bursts exceed ~15 simultaneous executions, monthly volume passes ~80,000 runs, or heavy binary/AI workflows run alongside time-sensitive webhooks. In queue mode, the main n8n container receives webhooks immediately and enqueues job IDs in Redis so separate worker containers execute the heavy logic without blocking incoming HTTP requests."
    },
    {
      q: "Why does Railway cost $20–$30+/month for n8n when the Hobby plan starts at $5/month?",
      a: "Railway's $5 Hobby fee is a monthly usage credit floor, not a flat unlimited server. Railway bills $10 per GB-RAM/month and $20 per active vCPU/month continuously. Because an n8n instance listening for webhooks stays resident 24/7 (typically 1.5–2.5 GB combined with PostgreSQL), memory usage alone consumes $15–$25/month even when CPU sits mostly idle."
    },
    {
      q: "Is Hostinger KVM 1 (1 vCPU / 4 GB RAM) enough for production n8n?",
      a: "KVM 1 works for low-concurrency personal or hobby automations under ~5,000–10,000 runs/month with light JSON payloads. For production webhooks, PostgreSQL, or burst concurrency of 4+ simultaneous workflows, step up to at least 2 vCPU / 8 GB RAM (Hostinger KVM 2 or Hetzner CX23/CX33) so a single CPU-bound Code node cannot starve incoming webhooks."
    },
    {
      q: "How do I stop n8n execution logs from filling up my VPS disk?",
      a: "Enable built-in log pruning with EXECUTIONS_DATA_PRUNE=true, set EXECUTIONS_DATA_MAX_AGE=168 (7 days in hours), and cap EXECUTIONS_DATA_PRUNE_MAX_COUNT=20000. On high-volume webhook workflows, also set EXECUTIONS_DATA_SAVE_ON_SUCCESS=none so only failed runs store full payloads in PostgreSQL."
    }
  ];

  const bodyHtml = `
  <section class="hero">
    <div class="container">
      <div class="breadcrumb"><a href="/">Home</a> / Calculators / n8n VPS Sizing Estimator</div>
      <div class="eyebrow"><span class="dot-green"></span> Verified 2026 VPS &amp; Cloud Pricing (${escHtml(VERIFIED_DATE)})</div>
      <h1>n8n Webhook Volume &amp; VPS Sizing Estimator</h1>
      <p class="lead">Calculate exact vCPU, RAM, NVMe storage, PostgreSQL, and Redis queue-worker specs for self-hosted n8n—then compare real 2026 monthly bills across Hetzner, Hostinger (intro vs renewal), DigitalOcean, Railway, n8n Cloud, and Make.com.</p>

      <section id="vps-sizing-calculator" class="card" aria-label="n8n Webhook Volume and VPS Sizing Estimator">
        <div class="calc-layout">
          <div>
            <div class="control-group">
              <div class="control-label">
                <label for="vps-runs">Monthly Webhook / Workflow Runs</label>
                <span class="control-value" id="val-vps-runs">25,000 / mo</span>
              </div>
              <input type="range" id="vps-runs" min="1000" max="500000" step="1000" value="25000">
              <div class="control-hint">Total workflow executions per month across webhooks, schedules, and sub-workflows.</div>
            </div>

            <div class="control-group">
              <div class="control-label">
                <label for="vps-concurrency">Peak Simultaneous Executions</label>
                <span class="control-value" id="val-vps-concurrency">8 concurrent</span>
              </div>
              <input type="range" id="vps-concurrency" min="1" max="60" step="1" value="8">
              <div class="control-hint">Highest burst of overlapping webhooks or parallel runs during peak traffic (drives RAM &amp; queue mode).</div>
            </div>

            <div class="control-group">
              <label class="control-label" for="vps-payload">Average Payload &amp; Node Weight</label>
              <select id="vps-payload">
                <option value="light">Light JSON / API Routing (~40 KB log, ~45 MB RAM/exec)</option>
                <option value="medium" selected>Medium CRM / AI / Multi-Step (~180 KB log, ~110 MB RAM/exec)</option>
                <option value="heavy">Heavy Binary / PDF / Scrapers / Large Arrays (~950 KB log, ~260 MB RAM/exec)</option>
              </select>
            </div>

            <div class="control-group">
              <label class="control-label" for="vps-retention">Execution Log Retention (Pruning Window)</label>
              <select id="vps-retention">
                <option value="3">3 days (72 hours — aggressive pruning)</option>
                <option value="7" selected>7 days (168 hours — recommended default)</option>
                <option value="14">14 days (336 hours — agency debugging)</option>
                <option value="30">30 days (720 hours — compliance/audit)</option>
                <option value="90">90 days (2,160 hours — heavy DB footprint)</option>
              </select>
            </div>

            <div class="control-group">
              <div class="control-label"><span>Execution Architecture</span></div>
              <div class="segmented">
                <button type="button" data-arch-mode="auto" class="active">Auto-Recommend</button>
                <button type="button" data-arch-mode="queue">Force Queue + Redis</button>
              </div>
            </div>

            <div class="control-group">
              <div class="control-label"><span>Hostinger VPS Pricing Basis</span></div>
              <div class="segmented">
                <button type="button" data-hostinger-rate="renewal" class="active">Renewal (Realistic)</button>
                <button type="button" data-hostinger-rate="intro">24-Mo Intro Promo</button>
              </div>
              <div class="control-hint">Intro rates require 24 months prepaid upfront; renewal rates show ongoing monthly cost.</div>
            </div>

            <div class="grid-2" style="gap:12px;">
              <div class="control-group" style="margin-bottom:0;">
                <label class="control-label" for="vps-maint-hours">Ops Maint. Hrs/Mo</label>
                <input type="number" id="vps-maint-hours" min="0" max="20" step="0.5" value="1.5">
              </div>
              <div class="control-group" style="margin-bottom:0;">
                <label class="control-label" for="vps-hourly-rate">Engineer Rate ($/hr)</label>
                <input type="number" id="vps-hourly-rate" min="0" max="300" step="5" value="75">
              </div>
            </div>
            <div class="control-hint" style="margin-bottom:12px;">Used in the Full TCO view to compare self-hosting maintenance labor against managed n8n Cloud &amp; Make.com.</div>

            <div class="btn-row">
              <button type="button" id="vps-copy-link" class="btn btn-secondary btn-sm">Copy Shareable Sizing URL</button>
            </div>
          </div>

          <div>
            <div class="savings-banner">
              <div>
                <div class="savings-title" id="vps-arch-badge">Recommended Architecture</div>
                <div class="savings-amount" id="vps-arch-title">4 vCPU · 8 GB RAM · 80 GB NVMe</div>
                <div class="savings-sub" id="vps-arch-sub">Adjust workload sliders to size your n8n server and compare 2026 providers.</div>
              </div>
            </div>

            <div class="grid-4" style="margin-bottom:16px;">
              <div class="platform-card" style="padding:12px;">
                <div class="control-hint" style="margin:0;">Target vCPU</div>
                <div class="price-figure" style="font-size:1.3rem;" id="vps-spec-vcpu">4 vCPU</div>
              </div>
              <div class="platform-card" style="padding:12px;">
                <div class="control-hint" style="margin:0;">Target RAM</div>
                <div class="price-figure" style="font-size:1.3rem;" id="vps-spec-ram">8 GB</div>
              </div>
              <div class="platform-card" style="padding:12px;">
                <div class="control-hint" style="margin:0;">Min NVMe Disk</div>
                <div class="price-figure" style="font-size:1.3rem;" id="vps-spec-disk">40 GB</div>
              </div>
              <div class="platform-card" style="padding:12px;">
                <div class="control-hint" style="margin:0;">State &amp; Queue</div>
                <div class="price-figure" style="font-size:1.05rem;line-height:1.25;" id="vps-spec-db">PostgreSQL</div>
              </div>
            </div>

            <div id="vps-disk-warn" class="callout callout-amber" style="margin:0 0 18px;font-size:0.88rem;"></div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
              <div style="font-size:0.84rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;">2026 Hosting &amp; Managed Comparison</div>
              <div class="segmented" style="max-width:340px;">
                <button type="button" data-cost-view="infra" class="active">Infra Bill Only</button>
                <button type="button" data-cost-view="tco">Full TCO (+ Ops Labor)</button>
              </div>
            </div>

            <div class="grid-2" id="vps-provider-cards"></div>

            <div class="bar-chart">
              <div style="font-size:0.84rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;margin-bottom:12px;">Monthly Cost Comparison (USD)</div>
              <div id="vps-bars"></div>
            </div>

            <div style="margin-top:18px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                <span style="font-size:0.84rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;">Tailored Production .env Configuration</span>
                <button type="button" class="btn btn-primary btn-sm" data-copy-target="vps-env-output">Copy .env Snippet</button>
              </div>
              <pre><code id="vps-env-output"></code></pre>
            </div>

            <details style="margin-top:14px;">
              <summary>Show Exact Hardware, Storage &amp; Pricing Math</summary>
              <div id="vps-math" style="margin-top:10px;font-size:0.9rem;color:var(--text-muted);"></div>
              <p class="control-hint">All VPS and cloud pricing verified ${escHtml(VERIFIED_DATE)}. <a href="/methodology/">Read full methodology &rarr;</a></p>
            </details>

            <p class="disclosure-note">Independent benchmark. Some outbound links (such as Make.com) are partner links at zero extra cost to you (<a href="/disclosure/">Disclosure</a>).</p>
          </div>
        </div>
      </section>
    </div>
  </section>

  <section class="section" style="padding-top:16px;">
    <div class="container-narrow">
      <h2 style="margin-top:0;">Verified December 2026 VPS &amp; PaaS Pricing Matrix for n8n</h2>
      <p>Most self-hosting tutorials still quote outdated 2023 promotional pricing or compare 1 vCPU introductory plans against production cloud instances without noting renewal jumps or metered RAM costs. Every tier in the calculator above is sourced directly from published December 2026 provider pricing pages (EUR rates converted at <strong>${pricing.eurToUsd} USD/EUR</strong>).</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Provider &amp; Plan</th>
              <th class="num">vCPU / RAM</th>
              <th class="num">Storage</th>
              <th class="num">Traffic</th>
              <th class="num">Monthly Price</th>
              <th>Key Billing Caveat</th>
            </tr>
          </thead>
          <tbody>
            ${vps.hetzner.tiers.map((t) => `
            <tr>
              <td><strong>Hetzner ${escHtml(t.label)}</strong></td>
              <td class="num">${t.vcpu} vCPU / ${t.ramGb} GB</td>
              <td class="num">${t.diskGb} GB NVMe</td>
              <td class="num">${t.bandwidthTb} TB</td>
              <td class="num">€${t.monthlyEur.toFixed(2)} (~$${(t.monthlyEur * pricing.eurToUsd).toFixed(2)})</td>
              <td>EU locations (DE/FI), excl. VAT; hourly cap</td>
            </tr>`).join("")}
            ${vps.hostinger.tiers.map((t) => `
            <tr>
              <td><strong>Hostinger ${escHtml(t.label)}</strong></td>
              <td class="num">${t.vcpu} vCPU / ${t.ramGb} GB</td>
              <td class="num">${t.diskGb} GB NVMe</td>
              <td class="num">${t.bandwidthTb} TB</td>
              <td class="num">$${t.introUsd.toFixed(2)} intro / $${t.renewalUsd.toFixed(2)} ren.</td>
              <td>Intro requires 24-mo upfront; 1-click n8n template</td>
            </tr>`).join("")}
            ${vps.digitalOcean.tiers.map((t) => `
            <tr>
              <td><strong>DigitalOcean ${escHtml(t.label)}</strong></td>
              <td class="num">${t.vcpu} vCPU / ${t.ramGb} GB</td>
              <td class="num">${t.diskGb} GB SSD</td>
              <td class="num">${t.bandwidthTb} TB</td>
              <td class="num">$${t.monthlyUsd.toFixed(2)}</td>
              <td>Per-second billing up to cap; global regions</td>
            </tr>`).join("")}
            <tr>
              <td><strong>Railway (Hobby / Pro)</strong></td>
              <td class="num">Dynamic (Usage)</td>
              <td class="num">$0.15/GB-mo</td>
              <td class="num">$0.05/GB</td>
              <td class="num">$10/GB RAM + $20/vCPU</td>
              <td>$5 Hobby / $20 Pro credit floor; 24/7 RAM billed continuously</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>How n8n Actually Consumes CPU, RAM, and Disk Under Webhook Bursts</h2>
      <p>Monthly execution count alone is a poor predictor of server crashes. A workspace running 60,000 evenly spaced webhooks per month averages only <strong>1.4 executions per minute</strong>—easily handled by a single 2 vCPU / 4 GB VPS. By contrast, a workspace with just 15,000 executions per month that receives <strong>25 simultaneous Stripe or Shopify webhooks</strong> during a product launch will crash an undersized container in under ten seconds.</p>
      <p>Three hardware constraints govern self-hosted n8n stability in production:</p>
      <ul>
        <li style="margin-bottom:10px;"><strong>RAM is the #1 crash trigger (not CPU):</strong> Because n8n executes workflows inside Node.js, every active execution loads its JSON items and intermediate node outputs into the V8 heap. Light API routing uses roughly 35–50 MB per active run, medium CRM and LLM workflows average 90–130 MB, and workflows handling PDFs, images, or 5,000-row CSV transformations can spike to 250–400+ MB per concurrent run. Always keep at least 35% memory headroom for V8 garbage collection and PostgreSQL buffers.</li>
        <li style="margin-bottom:10px;"><strong>SQLite write-locking breaks concurrent webhooks:</strong> Default n8n installs ship with SQLite for zero-config convenience. SQLite serializes write transactions through a single file lock. Once your instance crosses roughly 500 runs/day or handles 4+ overlapping webhooks, SQLite contention causes <code>SQLITE_BUSY</code> timeouts and stalled webhook responses. Switching to PostgreSQL eliminates write-lock failures and unlocks horizontal scaling.</li>
        <li style="margin-bottom:10px;"><strong>Single-process webhook starvation vs Redis Queue Mode:</strong> In default <code>regular</code> mode, one Node.js event loop receives incoming webhooks, serves the editor UI, and executes heavy JavaScript/AI nodes simultaneously. When peak concurrency passes ~15 runs or heavy binary nodes block the loop, external callers time out (HTTP 504). Switching to <code>EXECUTIONS_MODE=queue</code> separates the lightweight <strong>Main</strong> webhook receiver from one or more <strong>Worker</strong> containers (default <code>--concurrency=10</code> per worker) backed by Redis.</li>
      </ul>

      <h2>3 Worked n8n Sizing Examples (Step-by-Step Math)</h2>
      <p>Here is how the exact hardware and provider math plays out across three realistic production profiles using verified December 2026 rates:</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Workload Profile</th>
              <th class="num">Recommended Spec</th>
              <th>Architecture</th>
              <th class="num">Hetzner (EU)</th>
              <th class="num">Hostinger (Ren.)</th>
              <th class="num">DigitalOcean</th>
              <th class="num">Railway Est.</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>A. Lean Agency Router</strong><br><span style="font-size:0.82rem;color:var(--text-light);">10k runs/mo · 4 concurrent · Light JSON · 7d logs</span></td>
              <td class="num">2 vCPU / 4 GB / 40 GB</td>
              <td>Single-Node + PostgreSQL</td>
              <td class="num"><strong>$6.47/mo</strong> (CX23)</td>
              <td class="num">$14.99/mo (KVM 2*)</td>
              <td class="num">$24.00/mo (4GB)</td>
              <td class="num">~$20.00/mo (Pro)</td>
            </tr>
            <tr>
              <td><strong>B. E-Commerce &amp; AI Ops</strong><br><span style="font-size:0.82rem;color:var(--text-light);">60k runs/mo · 18 concurrent · Medium · 14d logs</span></td>
              <td class="num">4 vCPU / 8 GB / 40 GB</td>
              <td>Queue Mode (2 Workers + Redis + PG)</td>
              <td class="num"><strong>$9.71/mo</strong> (CX33)</td>
              <td class="num">$28.99/mo (KVM 4*)</td>
              <td class="num">$48.00/mo (8GB)</td>
              <td class="num">~$42.73/mo</td>
            </tr>
            <tr>
              <td><strong>C. Heavy PDF / Scraper Pipeline</strong><br><span style="font-size:0.82rem;color:var(--text-light);">200k runs/mo · 35 concurrent · Heavy · 7d logs</span></td>
              <td class="num">16 vCPU / 32 GB / 190 GB</td>
              <td>Queue Mode (7 Workers + Redis + PG + S3)</td>
              <td class="num"><strong>$32.39/mo</strong> (CX53)</td>
              <td class="num">$99.98/mo (2× KVM 8*)</td>
              <td class="num">$192.00/mo (2× 16GB)</td>
              <td class="num">~$158.04/mo</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p style="font-size:0.86rem;color:var(--text-light);margin-top:-8px;">*Note on Hostinger vCPU ratios: Hostinger KVM 1 pairs 1 vCPU with 4 GB RAM, and KVM 2 pairs 2 vCPU with 8 GB RAM. When your burst concurrency strictly requires 2 or 4 vCPUs, Hostinger steps up to KVM 2 or KVM 4 even though the RAM allowance exceeds your baseline requirement.</p>

      <h3>Walkthrough of Scenario B (60,000 Runs/Month, 18 Concurrent Bursts)</h3>
      <ul>
        <li style="margin-bottom:8px;"><strong>Architecture Trigger:</strong> Because peak concurrency is 18 (&ge;15 threshold), the estimator recommends <strong>Queue Mode</strong> with <code>ceil(18 / 10) = 2</code> n8n worker containers, 1 main webhook container, PostgreSQL, and Redis.</li>
        <li style="margin-bottom:8px;"><strong>Memory Budget:</strong> Base OS/Docker/Caddy (0.65 GB) + Main container (0.55 GB) + 2 worker bases (0.70 GB) + 18 concurrent medium executions (18 &times; 0.11 GB = 1.98 GB) + PostgreSQL (0.80 GB) + Redis (0.39 GB) = <strong>5.07 GB raw peak</strong>. Multiplying by the 1.35&times; OOM headroom factor equals <strong>6.85 GB</strong>, cleanly mapping to an <strong>8 GB RAM</strong> server.</li>
        <li style="margin-bottom:8px;"><strong>CPU Budget:</strong> Control plane + DB/Redis baseline (1.0 vCPU) + burst compute (18 &times; 0.15 = 2.7 vCPU) = <strong>3.7 vCPU</strong>, mapping to a <strong>4 vCPU</strong> tier.</li>
        <li style="margin-bottom:8px;"><strong>Log Storage Math:</strong> 14 days of retention stores <code>(60,000 / 30) &times; 14 = 28,000</code> executions. At 180 KB average JSON payload &times; 1.6 PostgreSQL index/WAL overhead, active logs consume <strong>7.69 GB</strong> (requiring at least 40–50 GB NVMe after OS, images, and backup snapshots). Without pruning enabled, that exact workload would accumulate <strong>198 GB/year</strong> and fill an 80 GB VPS disk inside 4 months.</li>
      </ul>

      <h2>The #1 Silent Production Outage: Unpruned Execution History</h2>
      <p>Almost every self-hosted n8n crash after month two is not a CPU bottleneck—it is a <strong>100% full root disk</strong> caused by saving every successful execution payload in PostgreSQL indefinitely. When PostgreSQL runs out of disk space, writes fail silently, Redis queues back up, and Docker cannot rotate logs.</p>
      <div class="callout">
        <strong>Production Rule:</strong> Always set <code>EXECUTIONS_DATA_PRUNE=true</code> and <code>EXECUTIONS_DATA_MAX_AGE=168</code> (7 days) in your environment file before turning on production webhooks. For high-frequency webhook routers exceeding 50,000 runs/month, set <code>EXECUTIONS_DATA_SAVE_ON_SUCCESS=none</code> so PostgreSQL only stores failed executions and manual test runs—cutting database disk usage by 90%+ instantly.
      </div>

      <h2>Honest Trade-Offs: When Managed Beats a $10 VPS</h2>
      <p>Toggle the <strong>Full TCO (+ Ops Labor)</strong> button inside the calculator above to see the economic reality that pure server benchmarks hide:</p>
      <ul>
        <li style="margin-bottom:8px;"><strong>If your team bills $75/hr and spends 1.5 hours/month on server hygiene</strong> (Docker version upgrades, PostgreSQL backups, SSL/Caddy renewals, and monitoring alerts), your real monthly cost on a $9.71 Hetzner box is <strong>$122.21/month</strong>.</li>
        <li style="margin-bottom:8px;"><strong>Below 10,000 executions/month:</strong> <a href="/guides/self-hosting-n8n-real-cost/">n8n Cloud Starter (€20/mo) or Pro (€50/mo)</a>—or <a href="/guides/zapier-vs-make-vs-n8n-pricing-2026/">Make.com Core ($12–$55/mo)</a> for visual 3–6 step workflows—often costs less in true TCO than maintaining Linux infrastructure yourself, with zero pager duty.</li>
        <li style="margin-bottom:8px;"><strong>Where self-hosting unambiguously wins:</strong> Above 15,000–50,000 executions/month, multi-step AI agent loops, strict EU/VPC data-residency requirements, or agencies consolidating 10+ client workflows onto one managed cluster where a $10–$32/mo VPS replaces $300–$1,200/mo in SaaS execution tiers.</li>
      </ul>

      <div class="card" style="margin:32px 0;">
        <h3 style="margin-top:0;">Deploy Your Sized Stack or Compare Managed Alternatives</h3>
        <p style="color:var(--text-muted);margin-top:0;">Pick the hosting tier that matches your technical comfort—or grab our ready-to-paste Docker Compose and Global Error Alerter templates.</p>
        <div class="btn-row">
          ${renderLinkButton("hetzner", "btn btn-secondary")}
          ${renderLinkButton("hostingerVps", "btn btn-secondary")}
          ${renderLinkButton("railway", "btn btn-secondary")}
          ${renderLinkButton("n8nCloud", "btn btn-secondary")}
          ${renderLinkButton("make", "btn btn-green")}
          <a href="/templates/" class="btn btn-secondary">Get Docker &amp; Error Templates &rarr;</a>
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
    title: "n8n Webhook Volume & VPS Sizing Estimator (2026)",
    description: "Interactive 2026 n8n VPS sizing calculator. Estimate vCPU, RAM, NVMe storage, PostgreSQL, and Redis queue workers and compare live Hetzner, Hostinger, DigitalOcean, Railway, and n8n Cloud costs.",
    routePath: "/calculators/n8n-vps-sizing/",
    activeNav: "vps",
    bodyHtml,
    includeCalcData: true,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "n8n Webhook Volume & VPS Sizing Estimator",
        "url": `${SITE_URL}/calculators/n8n-vps-sizing/`,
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

  writePage("/calculators/n8n-vps-sizing/", html);
}

function buildAgencyMarginPage() {
  const faqs = [
    {
      q: "Can an automation agency legally host multiple clients on one self-hosted n8n Community Edition server?",
      a: "Yes, under n8n's Sustainable Use License (SUL), agencies may build and run automations on their own server serving multiple clients and charge for setup, maintenance, and retainer services—provided clients only receive workflow outputs (emails, CRM updates, webhooks, reports) and are NOT given login credentials to access or edit the n8n builder interface. Selling direct client logins or white-labeling n8n requires an n8n Commercial or Enterprise license."
    },
    {
      q: "Should an agency absorb platform subscriptions inside a flat retainer or have clients pay directly?",
      a: "Client-owned pass-through accounts eliminate surprise overage liability and avoid credential ownership disputes when a client churns. Absorbing platform fees inside an all-inclusive retainer only makes financial sense when you control execution architecture tightly (for example on Make.com Teams with sub-team alerts or n8n Cloud/VPS) and include a contractual usage cap so one noisy client cannot erode your entire agency margin."
    },
    {
      q: "How does Make.com Teams handle multiple clients compared to separate Make organizations?",
      a: "On the Make.com Teams plan, your agency runs one master Organization with a centralized monthly credit pool and creates an isolated Sub-Team for each client. Scenarios, connections, and data stores stay separated per sub-team while you reuse shared scenario templates and assign granular roles (Admin, Member, Operator, Guest). Separate client organizations give clients direct billing ownership but add account-switching overhead past 5–10 retainers."
    },
    {
      q: "Why does n8n Cloud often beat self-hosted n8n on net margin for small agencies?",
      a: "Because a $6–$10/month VPS is only the hardware invoice. Maintaining Docker upgrades, PostgreSQL backups, SSL certificates, webhook monitoring, and credential hygiene across 5–10 clients realistically takes 2 to 3.5 hours per month. At $60/hour internal delivery cost, that equals $120–$210/month in hidden labor—often more than n8n Cloud Pro (€50–€145/mo). Self-hosting usually wins on true net profit above ~80,000–120,000 aggregate executions/month."
    },
    {
      q: "What is a healthy net profit margin for a workflow automation retainer agency?",
      a: "Well-structured automation retainer agencies typically target 65%–80% gross/net delivery margin after platform COGS, included LLM spend, and recurring support hours (before sales and general overhead). If delivery net margin falls below 55% on Zapier Team due to high task counts, migrating your highest-volume client workflows to Make.com Teams or n8n typically restores 15–22 percentage points of margin without raising client prices."
    },
    {
      q: "How should agencies bill AI and LLM API token spend inside client retainers?",
      a: "Never bundle uncapped flagship LLM usage (such as Claude Opus 5.6 or GPT-6.3 Astra) into a fixed monthly retainer without hard token limits or client-owned API keys. A single runaway agent loop can burn hundreds of dollars overnight. Either attach the client's own OpenAI/Anthropic/Gemini billing key (BYOK) or cap included LLM spend explicitly in the Statement of Work and model token accumulation with our AI Workflow Token Cost Calculator."
    }
  ];

  const bodyHtml = `
  <section class="hero">
    <div class="container">
      <div class="breadcrumb"><a href="/">Home</a> / Calculators / Agency Margin Calculator</div>
      <div class="eyebrow"><span class="dot-green"></span> Verified 2026 Agency &amp; Team Pricing (${escHtml(VERIFIED_DATE)})</div>
      <h1>Agency Multi-Client Automation Margin Calculator</h1>
      <p class="lead">Model true retainer net profit, per-client COGS, support labor, and n8n Sustainable Use License (SUL) economics across Zapier Team, Make.com Teams, n8n Cloud, and self-hosted VPS stacks.</p>

      <section id="agency-margin-calculator" class="card" aria-label="Agency Multi-Client Automation Margin Calculator">
        <div class="calc-layout">
          <div>
            <div class="control-group">
              <div class="control-label">
                <label for="ag-clients">Active Retainer Clients</label>
                <span class="control-value" id="val-ag-clients">10 clients</span>
              </div>
              <input type="range" id="ag-clients" min="1" max="40" step="1" value="10">
              <div class="control-hint">Number of recurring automation retainer accounts managed simultaneously.</div>
            </div>

            <div class="control-group">
              <div class="control-label">
                <label for="ag-retainer">Monthly Retainer Fee / Client</label>
                <span class="control-value" id="val-ag-retainer">$950 / mo</span>
              </div>
              <input type="range" id="ag-retainer" min="250" max="4000" step="50" value="950">
              <div class="control-hint">Recurring monthly fee billed per client for monitoring, maintenance, and workflow ops.</div>
            </div>

            <div class="control-group">
              <div class="control-label">
                <label for="ag-runs">Avg Monthly Runs / Client</label>
                <span class="control-value" id="val-ag-runs">4,000 / client</span>
              </div>
              <input type="range" id="ag-runs" min="500" max="25000" step="500" value="4000">
              <div class="control-hint">Average workflow executions triggered per client each month.</div>
            </div>

            <div class="control-group">
              <div class="control-label">
                <label for="ag-steps">Avg Action Steps / Run</label>
                <span class="control-value" id="val-ag-steps">7 actions</span>
              </div>
              <input type="range" id="ag-steps" min="2" max="20" step="1" value="7">
              <div class="control-hint">Paid action steps per execution (Zapier bills per action; Make bills actions + trigger; n8n bills 1 exec).</div>
            </div>

            <div class="control-group">
              <div class="control-label">
                <label for="ag-polling">Avg Empty Polls / Client / Mo</label>
                <span class="control-value" id="val-ag-polling">1,500 polls</span>
              </div>
              <input type="range" id="ag-polling" min="0" max="20000" step="500" value="1500">
              <div class="control-hint">Make.com charges 1 credit per empty polling check. Set to 0 if all client triggers use webhooks.</div>
            </div>

            <div class="grid-2" style="gap:12px;">
              <div class="control-group" style="margin-bottom:0;">
                <label class="control-label" for="ag-support-hrs">Support Hrs/Cl</label>
                <input type="number" id="ag-support-hrs" min="0" max="20" step="0.25" value="2">
              </div>
              <div class="control-group" style="margin-bottom:0;">
                <label class="control-label" for="ag-hourly-cost">Labor Cost ($/hr)</label>
                <input type="number" id="ag-hourly-cost" min="0" max="250" step="5" value="60">
              </div>
            </div>
            <div class="control-hint" style="margin-bottom:14px;">Internal engineer/contractor cost per hour for monthly client tweaks, error triage, and calls.</div>

            <div class="control-group">
              <label class="control-label" for="ag-llm-spend">Included LLM / API Spend / Client ($/mo)</label>
              <input type="number" id="ag-llm-spend" min="0" max="1000" step="5" value="25">
              <div class="control-hint">OpenAI, Claude, or Gemini API spend absorbed inside the retainer (or $0 if client supplies BYOK).</div>
            </div>

            <div class="control-group">
              <div class="control-label"><span>Platform Billing Cycle</span></div>
              <div class="segmented">
                <button type="button" data-ag-billing="annual" class="active">Annual (Discounted)</button>
                <button type="button" data-ag-billing="monthly">Month-to-Month</button>
              </div>
            </div>

            <div class="control-group">
              <div class="control-label"><span>Who Pays Platform Subscriptions?</span></div>
              <div class="segmented">
                <button type="button" data-ag-payer="agency" class="active">Agency Absorbs</button>
                <button type="button" data-ag-payer="client">Client Pass-Through</button>
              </div>
            </div>

            <div class="control-group" style="margin-bottom:0;">
              <div class="control-label"><span>Self-Hosted n8n Isolation Model</span></div>
              <div class="segmented">
                <button type="button" data-ag-isolation="shared" class="active">Shared Server (Outputs)</button>
                <button type="button" data-ag-isolation="dedicated">Dedicated VPS / Client</button>
              </div>
              <div class="control-hint">Shared server is SUL-compliant only when clients do not log into the n8n builder.</div>
            </div>

            <div class="btn-row">
              <button type="button" id="ag-copy-link" class="btn btn-secondary btn-sm">Copy Scenario URL</button>
              <button type="button" id="ag-copy-summary" class="btn btn-primary btn-sm">Copy P&amp;L Summary</button>
            </div>
          </div>

          <div>
            <div class="savings-banner">
              <div>
                <div class="savings-title" id="ag-top-label">Highest Net Profit Stack</div>
                <div class="savings-amount" id="ag-top-profit">$7,893 / mo (83.1% margin)</div>
                <div class="savings-sub" id="ag-top-sub">Adjust retainer and workload sliders to compare agency unit economics across live 2026 tiers.</div>
              </div>
            </div>

            <div class="grid-4" style="margin-bottom:16px;">
              <div class="platform-card" style="padding:12px;">
                <div class="control-hint" style="margin:0;">Monthly Revenue</div>
                <div class="price-figure" style="font-size:1.28rem;" id="ag-kpi-rev">$9,500</div>
              </div>
              <div class="platform-card" style="padding:12px;">
                <div class="control-hint" style="margin:0;">Aggregate Runs</div>
                <div class="price-figure" style="font-size:1.2rem;" id="ag-kpi-volume">40,000 runs</div>
              </div>
              <div class="platform-card" style="padding:12px;">
                <div class="control-hint" style="margin:0;">Top Net Margin</div>
                <div class="price-figure" style="font-size:1.28rem;" id="ag-kpi-margin">83.1%</div>
              </div>
              <div class="platform-card" style="padding:12px;">
                <div class="control-hint" style="margin:0;">Best Profit / Client</div>
                <div class="price-figure" style="font-size:1.28rem;" id="ag-kpi-perclient">$789</div>
              </div>
            </div>

            <div id="ag-sul-callout" class="callout callout-amber" style="margin:0 0 18px;font-size:0.88rem;"></div>

            <div class="grid-2" id="ag-cards"></div>

            <div class="bar-chart">
              <div style="font-size:0.84rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;margin-bottom:12px;">Monthly Agency Net Profit Comparison (USD)</div>
              <div id="ag-bars"></div>
            </div>

            <h3 style="margin:22px 0 10px;font-size:1rem;">Full Monthly Agency P&amp;L Breakdown</h3>
            <div class="table-wrap" style="margin-top:0;">
              <table>
                <thead>
                  <tr>
                    <th>Stack</th>
                    <th class="num">Platform COGS</th>
                    <th class="num">LLM COGS</th>
                    <th class="num">Delivery Labor</th>
                    <th class="num">Net Profit/Mo</th>
                    <th class="num">Net Margin</th>
                    <th class="num">Annual Net</th>
                  </tr>
                </thead>
                <tbody id="ag-table-body"></tbody>
              </table>
            </div>

            <details style="margin-top:14px;">
              <summary>Show Exact Agency P&amp;L &amp; Overhead Formulas</summary>
              <div id="ag-math" style="margin-top:10px;font-size:0.9rem;color:var(--text-muted);"></div>
              <p class="control-hint">All vendor tiers and license rules verified ${escHtml(VERIFIED_DATE)}. <a href="/methodology/">Read full methodology &rarr;</a></p>
            </details>

            <p class="disclosure-note">Independent benchmark. Some outbound links (such as Make.com) are partner links at zero extra cost to you (<a href="/disclosure/">Disclosure</a>).</p>
          </div>
        </div>
      </section>
    </div>
  </section>

  <section class="section" style="padding-top:16px;">
    <div class="container-narrow">
      <h2 style="margin-top:0;">Multi-Client Agency Architecture Matrix (Verified December 2026)</h2>
      <p>Freelancers and boutique RevOps agencies rarely go broke because of initial build fees—they lose margin in Month 4 when a handful of high-volume client workflows silently push a pooled workspace into an expensive task or credit bracket, or when ad-hoc server debugging consumes unbilled senior engineering hours. Before setting retainer pricing, map how each platform isolates client credentials, pools usage, and constrains agency reselling.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Delivery Stack</th>
              <th>Multi-Client Isolation</th>
              <th>Billing Unit</th>
              <th>Published Entry Team Tier</th>
              <th>Hidden Margin Trap</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Zapier Team</strong></td>
              <td>Shared workspace folders &amp; connections (up to 25 users)</td>
              <td class="num">Tasks</td>
              <td class="num">$69/mo annual (2k tasks)</td>
              <td>Linear action-step scaling; 10 clients with 7-step flows quickly hit $1,199–$2,299/mo</td>
            </tr>
            <tr>
              <td><strong>Make.com Teams</strong></td>
              <td>1 master Organization + isolated Sub-Teams per client</td>
              <td class="num">Credits</td>
              <td class="num">$38/mo annual (10k credits)</td>
              <td>Shared credit pool: one client's 1-min polling leak can drain credits for all clients</td>
            </tr>
            <tr>
              <td><strong>n8n Cloud Pro</strong></td>
              <td>Shared Projects (3+ on Pro) + unlimited users</td>
              <td class="num">Executions</td>
              <td class="num">€50/mo annual (~$54 · 10k execs)</td>
              <td>Above 50k runs/mo requires Enterprise quote; shared org needs clean credential naming</td>
            </tr>
            <tr>
              <td><strong>n8n Self-Hosted (Shared)</strong></td>
              <td>Agency backend VPS (outputs only — no client logins)</td>
              <td class="num">VPS + Ops</td>
              <td class="num">~$6.47/mo (Hetzner CX23)</td>
              <td>DevOps labor (1.5h + 0.15h/client) can cost more than n8n Cloud below 50k runs</td>
            </tr>
            <tr>
              <td><strong>n8n Self-Hosted (Dedicated)</strong></td>
              <td>1 isolated VPS &amp; Postgres DB per client</td>
              <td class="num">N &times; VPS + Ops</td>
              <td class="num">~$6.47/client + 0.35h/client</td>
              <td>Patching, backups, and TLS renewals multiply linearly across 15+ standalone servers</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>n8n Sustainable Use License (SUL): What Agencies Can and Cannot Do</h2>
      <p>The single biggest compliance misconception among automation agencies in 2026 is assuming "self-hosted n8n is MIT open source, so we can resell white-labeled client portals." It is not. n8n Community Edition is governed by the <strong>Sustainable Use License (SUL)</strong>. Violating SUL creates legal exposure right when your agency grows large enough to attract enterprise buyers. Here is the exact boundary verified against n8n's published licensing rules:</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Agency Operating Pattern</th>
              <th>Permitted Under Free SUL?</th>
              <th>Operational Requirement</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Build &amp; run workflows for multiple clients on your agency's own VPS and charge retainer fees</td>
              <td><strong>Yes</strong></td>
              <td>Clients receive <em>outcomes</em> (CRM syncs, alerts, reports), never builder logins</td>
            </tr>
            <tr>
              <td>Deploy self-hosted n8n onto a server owned and paid for by the client</td>
              <td><strong>Yes</strong></td>
              <td>Used strictly for that client's internal business purposes; client staff may log in</td>
            </tr>
            <tr>
              <td>Use n8n as a hidden backend behind a custom client dashboard or internal SaaS</td>
              <td><strong>Yes</strong></td>
              <td>End users never access or configure the n8n workflow editor directly</td>
            </tr>
            <tr>
              <td>Give external clients logins to your agency's shared n8n server to edit or build flows</td>
              <td><strong>No</strong></td>
              <td>Requires an n8n Commercial / Embed / Enterprise agreement</td>
            </tr>
            <tr>
              <td>Resell hosted multi-tenant n8n access or strip n8n branding (white-labeling)</td>
              <td><strong>No</strong></td>
              <td>Prohibited under SUL; contact n8n licensing or deploy dedicated client-owned servers</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p>If your agency pitch includes <em>"clients can log in anytime to inspect logs or tweak workflows themselves,"</em> you have three fully compliant architectures: put each client on their own <strong>Make.com Teams Sub-Team</strong> (with restricted Operator/Guest roles), put each client on their own <strong>n8n Cloud</strong> account, or deploy a <strong>dedicated self-hosted n8n VPS owned by the client</strong> (use our <a href="/calculators/n8n-vps-sizing/">n8n VPS Sizing Estimator</a> to spec each server cleanly).</p>

      <h2>3 Worked Agency P&amp;L Models (Exact December 2026 Math)</h2>
      <p>To illustrate how billing units and hidden maintenance labor reshape real agency margins as client count scales, all three benchmarks below use the exact same formulas as the interactive calculator above (annual billing, agency absorbs platform &amp; LLM COGS, shared agency n8n backend using Hetzner EU CX tiers at ${pricing.eurToUsd} USD/EUR).</p>

      <h3>Model A — Solo Automation Freelancer (5 Clients &times; $650/mo = $3,250/mo)</h3>
      <ul>
        <li><strong>Assumptions:</strong> 2,000 runs/client/mo, 6 actions/run, 1,000 empty polls/client, 1.5 support hrs/client at $50/hr ($375 base labor), $15/client LLM spend ($75 total).</li>
        <li><strong>Aggregate Usage:</strong> 60,000 Zapier tasks &middot; 75,000 Make.com credits &middot; 10,000 n8n executions.</li>
        <li><strong>Zapier Team (100k tier, $699/mo):</strong> $3,250 &minus; $699 &minus; $75 &minus; $375 = <strong>$2,101.00/mo net profit (64.6% margin)</strong>.</li>
        <li><strong>Make.com Teams (150k tier, $325/mo):</strong> $3,250 &minus; $325 &minus; $75 &minus; $375 = <strong>$2,475.00/mo net profit (76.2% margin)</strong> — +$4,488/yr over Zapier with isolated client sub-teams.</li>
        <li><strong>n8n Cloud Pro (10k tier, €50 = $54.00/mo):</strong> $3,250 &minus; $54 &minus; $75 &minus; $375 = <strong>$2,746.00/mo net profit (84.5% margin)</strong> — <em>highest true net profit</em> at solo scale.</li>
        <li><strong>n8n Self-Hosted (Shared CX23, $6.47/mo + 2.25 hrs ops = $112.50):</strong> $3,250 &minus; $6.47 &minus; $75 &minus; $375 &minus; $112.50 = <strong>$2,681.03/mo net profit (82.5% margin)</strong>. Self-hosting actually earns $64.97/mo <em>less</em> than n8n Cloud once honest server admin hours are counted.</li>
      </ul>

      <h3>Model B — Boutique Automation Agency (10 Clients &times; $950/mo = $9,500/mo)</h3>
      <ul>
        <li><strong>Assumptions:</strong> 4,000 runs/client/mo, 7 actions/run, 1,500 empty polls/client, 2.0 support hrs/client at $60/hr ($1,200 base labor), $25/client LLM spend ($250 total). <em>Matches the calculator's default state.</em></li>
        <li><strong>Aggregate Usage:</strong> 280,000 Zapier tasks &middot; 335,000 Make.com credits &middot; 40,000 n8n executions.</li>
        <li><strong>Zapier Team (500k tier, $2,299/mo):</strong> $9,500 &minus; $2,299 &minus; $250 &minus; $1,200 = <strong>$5,751.00/mo net profit (60.5% margin)</strong>. Platform COGS alone consumes 24.2% of top-line revenue.</li>
        <li><strong>Make.com Teams (400k tier, $690/mo):</strong> $9,500 &minus; $690 &minus; $250 &minus; $1,200 = <strong>$7,360.00/mo net profit (77.5% margin)</strong> — unlocks <strong>+$19,308/year</strong> in net profit over Zapier Team with zero Linux maintenance.</li>
        <li><strong>n8n Cloud Pro (50k tier, €145 = $156.60/mo):</strong> $9,500 &minus; $156.60 &minus; $250 &minus; $1,200 = <strong>$7,893.40/mo net profit (83.1% margin)</strong> — edges out self-hosted by $33.11/mo because 3.0 hrs of server ops costs $180/mo.</li>
        <li><strong>n8n Self-Hosted (Shared CX33, $9.71/mo + 3.0 hrs ops = $180.00):</strong> $9,500 &minus; $9.71 &minus; $250 &minus; $1,200 &minus; $180 = <strong>$7,860.29/mo net profit (82.7% margin)</strong>.</li>
      </ul>

      <h3>Model C — High-Volume RevOps Retainer Shop (25 Clients &times; $1,200/mo = $30,000/mo)</h3>
      <ul>
        <li><strong>Assumptions:</strong> 6,000 runs/client/mo, 10 actions/run, 2,000 empty polls/client, 2.5 support hrs/client at $75/hr ($4,687.50 base labor), $40/client LLM spend ($1,000 total).</li>
        <li><strong>Aggregate Usage:</strong> 1,500,000 Zapier tasks &middot; 1,700,000 Make.com credits &middot; 150,000 n8n executions.</li>
        <li><strong>Zapier Team (Enterprise est., $6,897.00/mo):</strong> $30,000 &minus; $6,897 &minus; $1,000 &minus; $4,687.50 = <strong>$17,415.50/mo net profit (58.1% margin)</strong>.</li>
        <li><strong>Make.com Teams (Enterprise est., $2,656.25/mo):</strong> $30,000 &minus; $2,656.25 &minus; $1,000 &minus; $4,687.50 = <strong>$21,656.25/mo net profit (72.2% margin)</strong> — <strong>+$50,889/year</strong> net profit lift over Zapier.</li>
        <li><strong>n8n Cloud (Enterprise est., $469.80/mo):</strong> $30,000 &minus; $469.80 &minus; $1,000 &minus; $4,687.50 = <strong>$23,842.70/mo net profit (79.5% margin)</strong>.</li>
        <li><strong>n8n Self-Hosted (Shared CX43, $17.81/mo + 5.25 hrs ops = $393.75):</strong> $30,000 &minus; $17.81 &minus; $1,000 &minus; $4,687.50 &minus; $393.75 = <strong>$23,900.94/mo net profit (79.7% margin)</strong> — self-hosting crosses over into #1 net profit once aggregate execution volume passes ~100,000+ runs/month and amortizes DevOps labor across 20+ clients.</li>
      </ul>

      <h2>4 Retainer Margin Protections Every Automation Agency Needs</h2>
      <ul>
        <li><strong>Put explicit monthly run/credit caps in every Statement of Work:</strong> If you absorb platform costs inside a $950/month retainer, stipulate an included allowance (for example, up to 5,000 runs or 40,000 Make credits/month) and define an overage pass-through clause. Otherwise, one client's Black Friday traffic spike or CRM bulk import can wipe out your quarterly margin.</li>
        <li><strong>Audit client polling triggers before quoting a fixed retainer:</strong> A single legacy scenario polling Google Sheets or Gmail every 1 minute burns 43,200 Make.com credits/month on empty checks—nearly an entire 40k tier for one trigger. Run prospective client workspaces through our <a href="/calculators/polling-credit-estimator/">Polling Credit Estimator</a> during discovery so you price the cleanup as a paid onboarding sprint.</li>
        <li><strong>Default to Client-Owned BYOK for LLM APIs:</strong> Platform executions are predictable; agentic LLM token spend is not. Multi-turn tool-calling agents accumulate context quadratically across turns. Attach the client's own OpenAI, Anthropic, or Google Gemini API key or cap token spend explicitly using our <a href="/calculators/ai-workflow-token-cost/">AI Workflow Token Cost Calculator</a>.</li>
        <li><strong>Know when Client Pass-Through beats All-Inclusive Hosting:</strong> For regulated industries (healthcare, finance, legal) or enterprise clients who demand clean offboarding, always set up client-owned accounts (or dedicated client-owned VPS instances) and bill purely for retainer management. You sacrifice zero real profit while eliminating data-custody liability and awkward account transfers if a client pauses.</li>
      </ul>

      <div class="card" style="margin:32px 0;">
        <h3 style="margin-top:0;">Compare Agency-Ready Platforms &amp; Starter Blueprints</h3>
        <p style="color:var(--text-muted);margin-top:0;">Ready to standardize your client delivery stack? Compare verified agency platforms or copy our production n8n error-handling and Docker templates.</p>
        <div class="btn-row">
          ${renderLinkButton("make", "btn btn-green")}
          ${renderLinkButton("n8nCloud", "btn btn-secondary")}
          ${renderLinkButton("hostingerVps", "btn btn-secondary")}
          <a href="/templates/" class="btn btn-secondary">Get Free Agency Templates &rarr;</a>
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
    title: "Agency Multi-Client Automation Margin Calculator (2026)",
    description: "Interactive 2026 retainer margin calculator for workflow automation agencies and freelancers. Compare net profit, per-client COGS, support labor, and n8n SUL rules across Zapier Team, Make.com Teams, n8n Cloud, and VPS.",
    routePath: "/calculators/agency-margin/",
    activeNav: "agency",
    bodyHtml,
    includeCalcData: true,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "Agency Multi-Client Automation Margin Calculator",
        "url": `${SITE_URL}/calculators/agency-margin/`,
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

  writePage("/calculators/agency-margin/", html);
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
            <li><strong>n8n VPS &amp; Queue-Mode Sizing:</strong> Peak RAM sums OS/Docker overhead (0.65 GB), n8n main/worker bases, peak concurrent execution memory (45 MB light / 110 MB medium / 260 MB heavy), PostgreSQL buffers, and Redis queue memory (when peak concurrency &ge; 15, runs &ge; 80,000/mo, or heavy concurrency &ge; 8), multiplied by a 1.35&times; V8 OOM safety factor. Disk retention models <code>(Runs / 30) &times; Retention Days &times; Payload KB &times; 1.6</code> PostgreSQL index/WAL overhead. Railway estimates apply live usage rates ($10/GB resident RAM, $20/active vCPU, $0.15/GB storage) against Hobby ($5) and Pro ($20) credit floors.</li>
            <li><strong>Agency Multi-Client Margin Model:</strong> Computes monthly net profit as <code>(Clients &times; Retainer) &minus; Platform COGS &minus; Absorbed LLM Spend &minus; (Clients &times; Support Hrs + Infra Ops Hrs) &times; Hourly Labor Cost</code>. Self-hosted n8n adds honest DevOps maintenance overhead of <code>1.5 + 0.15 &times; Clients</code> hrs/mo for a shared outputs-only agency server (SUL-compliant) or <code>0.35 &times; Clients</code> hrs/mo for dedicated client VPS isolation. Workloads exceeding top published self-serve caps (500k Zapier tasks, 800k Make Teams credits, 50k n8n Cloud executions) scale linearly from the top tier rate and are tagged as Enterprise estimates.</li>
            <li><strong>Activepieces &amp; Pipedream Connect Benchmarks:</strong> Activepieces Cloud is modeled at <code>1 credit per standard flow run</code> (Plus $16/mo annual for 10k credits, Team $166/mo annual for 50k credits, $0.007/extra credit overage; BYOK required to avoid native AI credit markups; MIT License for self-hosted Community Edition). Pipedream Connect is modeled for embedded multi-tenant SaaS/MCP workloads (Startup $99/mo annual / $150/mo monthly including 100 external users + 10,000 compute credits where 1 credit = 30s at 256 MB RAM, plus $2/extra external user and $0.012/extra credit; standalone Pipedream Workflows is retired).</li>
          </ul>
          <h2>Official Sources Audited</h2>
          <ul>
            <li><a href="${escHtml(pricing.sources.zapier)}" target="_blank" rel="noopener noreferrer">Zapier Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.make)}" target="_blank" rel="noopener noreferrer">Make.com Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.n8n)}" target="_blank" rel="noopener noreferrer">n8n Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.n8nLicense)}" target="_blank" rel="noopener noreferrer">n8n Sustainable Use License (SUL) Documentation</a></li>
            <li><a href="${escHtml(pricing.sources.activepieces)}" target="_blank" rel="noopener noreferrer">Activepieces Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.pipedream)}" target="_blank" rel="noopener noreferrer">Pipedream Connect Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.openai)}" target="_blank" rel="noopener noreferrer">OpenAI API Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.anthropic)}" target="_blank" rel="noopener noreferrer">Anthropic Claude API Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.gemini)}" target="_blank" rel="noopener noreferrer">Google Gemini API Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.hetzner)}" target="_blank" rel="noopener noreferrer">Hetzner Cloud Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.hostinger)}" target="_blank" rel="noopener noreferrer">Hostinger n8n KVM VPS Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.digitalOcean)}" target="_blank" rel="noopener noreferrer">DigitalOcean Droplets Official Pricing</a></li>
            <li><a href="${escHtml(pricing.sources.railway)}" target="_blank" rel="noopener noreferrer">Railway Official Usage Pricing</a></li>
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
buildVpsSizingPage();
buildAgencyMarginPage();
buildPollingEstimatorPage();
buildMigrationRoiPage();
buildGuidesIndex();
buildGuidePages();
buildTemplatesPage();
buildTrustPages();
buildSupportFiles();

console.log(`Built ${allRoutes.length} pages into ${DIST}`);
