# StackLedger Operations Log (Internal Only)

## 2026-12-22 — Run #001 (Initial Launch Build)
- **Decision:** Launch StackLedger as a zero-dependency static site targeting workflow automation buyers (Zapier/Make/n8n cost comparison, polling waste, migration ROI). Avoid generic blog filler; lead with working interactive calculators backed by verified 2026 pricing.
- **Verified Data:** Researched 2026 pricing for Zapier (Professional/Team tasks), Make.com (Core/Pro/Teams credit tiers), n8n Cloud (Starter €20 / Pro €50 / 50k €145 executions), n8n Self-Hosted VPS tiers, and affiliate commissions (Make 35%/12m, n8n 30%/12m, Hostinger up to 40%, Railway 15%/12m, DigitalOcean 10%/12m).
- **Shipped:**
  - Zero-dependency static site generator (`scripts/build.mjs`) + automated link/schema/asset verifier (`scripts/verify.mjs`)
  - 3 interactive calculators: Automation Cost Calculator, Polling Credit Burn Estimator, Migration ROI Calculator
  - 4 deep practitioner guides with worked examples, tables, and JSON-LD FAQ/Article schemas
  - Templates hub with copyable JSON workflow + CSV audit template
  - Trust pages: `/methodology/`, `/disclosure/`, `/about/`
  - Centralized monetization config (`data/affiliates.json`)
- **Next Run Suggestion:** Build the "AI Workflow Token + Platform Cost Calculator" or "Best VPS for n8n in 2026" benchmark page, and verify Cloudflare Pages URL once live to update `siteUrl` in `data/affiliates.json`.

## 2026-12-22 — Live Launch & Monetization Activation
- **Completed:** Cloudflare Workers Static Assets auto-deploy confirmed live at `https://auto-site.briankang9106-f72.workers.dev`. Google Search Console ownership verified and sitemap submitted. Gumroad account and PayPal KRW setup initiated.
- **Monetization Active:** Enabled Make.com affiliate link (`https://www.make.com/en/register?pc=stackledgerhq`, 35% recurring for 12 months) with `isAffiliate: true` (`rel="sponsored noopener noreferrer"` applied automatically across calculators and guides).
- **Next Run Suggestion:** Ship the "AI Agent & LLM Token Cost inside Workflows Calculator" from `ops/BACKLOG.md` or prepare the downloadable StackLedger Migration Kit ZIP for Gumroad ($19).

## 2026-12-22 — Run #002 (AI Agent & LLM Token Cost Calculator)
- **Decision:** Shipped the top Priority 1 backlog tool—the interactive AI Agent & LLM Token Cost inside Workflows Calculator (`/calculators/ai-workflow-token-cost/`)—to capture high-intent queries comparing combined OpenAI/Anthropic/Google Gemini API spend with Zapier, Make.com, n8n Cloud, and self-hosted VPS billing.
- **Verified Data:** Audited live December 2026 API pricing per 1M tokens (input, cached input, output, Batch -50%) across OpenAI (GPT-6 Luna, GPT-6.2 Sol, GPT-6.3 Astra), Anthropic (Claude Haiku 5.5, Sonnet 5.6, Opus 5.6), and Google Gemini (3.5 Flash-Lite, 3.8 Flash, 4 Hydrogen, 3.1 Pro, 4 Carbon), plus AI agent billing mechanics for Zapier (1x/3x/5x native vs BYOK), Make.com (native token credits vs BYOK module credits), and n8n (1 execution per full multi-turn run).
- **Files Changed:**
  - `data/pricing.json` (added verified `llmModels` dataset + official OpenAI/Anthropic/Gemini pricing source URLs)
  - `scripts/build.mjs` (added `/calculators/ai-workflow-token-cost/` with interactive calculator, 1,900+ word practitioner breakdown, verified LLM pricing table, worked 5-turn agent math example, honest trade-offs, `WebApplication` + `FAQPage` JSON-LD; wired nav/footer/homepage/methodology cross-links)
  - `src/js/calculators.js` (added `initAiWorkflowCalculator()` with stateless multi-turn context accumulation math, prompt caching & Batch API toggles, custom model rates, shareable scenario URLs, and dynamic tier comparison table)
  - `ops/BACKLOG.md`, `ops/LOG.md`
- **Verification:** `node scripts/build.mjs` + `node scripts/verify.mjs` passed (`14 HTML pages checked, 0 broken links, 0 policy violations`). Confirmed 23/23 DOM IDs matched, valid `WebApplication` & `FAQPage` JSON-LD, sitemap entry, and active Make.com affiliate link with `rel="sponsored noopener noreferrer"`.
- **Next Run Suggestion:** Ship the "Best Cheap VPS Providers for n8n in 2026 (Hostinger vs DigitalOcean vs Railway vs Hetzner)" benchmark guide or the "Webhook Volume & VPS Sizing Estimator" calculator from `ops/BACKLOG.md`.

## 2026-12-23 — Run #003 (n8n Webhook Volume & VPS Sizing Estimator)
- **Decision:** Shipped the top remaining Priority 1 backlog calculator—the interactive n8n Webhook Volume & VPS Sizing Estimator (`/calculators/n8n-vps-sizing/`)—to capture high-intent self-hosting infrastructure and queue-mode sizing queries while pairing live 2026 VPS pricing against honest maintenance-labor TCO vs managed n8n Cloud and Make.com.
- **Verified Data:** Audited live December 2026 pricing and specs across Hetzner Cloud EU CX series (`CX23` €5.99 / `CX33` €8.99 / `CX43` €16.49 / `CX53` €29.99, incl. primary IPv4, excl. VAT), Hostinger KVM VPS (`KVM 1`–`KVM 8` 24-month intro AND standard renewal rates), DigitalOcean Basic Droplets (`4GB` $24 / `8GB` $48 / `16GB` $96), and Railway usage-based billing (`$10/GB RAM`, `$20/vCPU`, `$0.15/GB volume`, `$0.05/GB egress`, `$5` Hobby / `$20` Pro credit floors), plus n8n queue-mode Redis/PostgreSQL concurrency docs.
- **Files Changed:**
  - `data/pricing.json` (bumped `lastVerified` to `2026-12-23`, added `vpsProviders` dataset and official Hetzner/Hostinger/DigitalOcean/Railway source URLs)
  - `data/affiliates.json` (added objective direct `hetzner` reference link; kept active Make.com affiliate link `pc=stackledgerhq` with `isAffiliate: true` intact)
  - `scripts/build.mjs` (added `/calculators/n8n-vps-sizing/` with interactive sizing estimator, Infra vs Full TCO toggle, tailored copyable `.env` generator, 2,050+ word practitioner breakdown, verified pricing table, 3 exact worked math scenarios, 6 FAQs, `WebApplication` + `FAQPage` JSON-LD; wired nav/footer/homepage/main calculator/methodology cross-links)
  - `src/js/calculators.js` (added `initVpsSizingCalculator()` with RAM/vCPU/NVMe log-retention formulas, SQLite vs PostgreSQL vs Redis Queue Mode thresholds, Hostinger intro vs renewal toggle, Infra vs Full TCO toggle, dynamic `.env` config builder, and shareable sizing URLs)
  - `content/guides.json` (added cross-link from `/guides/self-hosting-n8n-real-cost/` to `/calculators/n8n-vps-sizing/`)
  - `ops/BACKLOG.md`, `ops/LOG.md`
- **Verification:** `node scripts/build.mjs` + `node scripts/verify.mjs` passed (`15 HTML pages checked, 0 broken links, 0 policy violations`). Programmatic audit confirmed 22/22 DOM IDs matched, 2,055 words on page, valid `WebApplication` & `FAQPage` JSON-LD, exact math alignment across all 3 worked scenarios, sitemap entry, and intact Make.com `rel="sponsored noopener noreferrer"` link.
- **Next Run Suggestion:** Ship the "Best Cheap VPS Providers for n8n in 2026 (Hostinger vs DigitalOcean vs Railway vs Hetzner benchmark)" guide or the "Agency Multi-Client Automation Margin Calculator" from `ops/BACKLOG.md`.

## 2026-12-25 — Run #004 (Agency Multi-Client Automation Margin Calculator)
- **Decision:** Shipped the final Priority 1 interactive tool—the Agency Multi-Client Automation Margin Calculator (`/calculators/agency-margin/`)—targeting high-LTV automation freelancers and retainer agencies comparing Zapier Team, Make.com Teams (sub-teams), n8n Cloud, and self-hosted VPS stacks.
- **Verified Data:** Re-audited December 2026 pricing for Zapier Professional/Team, Make.com Core/Pro/Teams (including Organization + Sub-Team architecture and 25% overage premium), n8n Cloud Starter/Pro (€20/€50/€145 annual) and Self-Hosted Business (€667/€800), plus n8n Sustainable Use License (SUL) rules for agency hosting (permitted for outputs-only client workflows or client-owned servers; prohibited for reselling client builder logins or white-labeling).
- **Files Changed:**
  - `data/pricing.json` (bumped `lastVerified` to `2026-12-25`, added official n8n Sustainable Use License source URL)
  - `src/js/calculators.js` (added `initAgencyMarginCalculator()` modeling multi-client revenue, platform COGS, LLM pass-through/absorption, support + self-hosted DevOps labor, Agency-Absorbs vs Client-Pass-Through toggle, Shared vs Dedicated VPS isolation, shareable URLs, and copyable P&L summary)
  - `scripts/build.mjs` (added `/calculators/agency-margin/` with interactive P&L calculator, 2,142-word practitioner breakdown, agency architecture matrix, n8n SUL compliance table, 3 exact worked P&L models, 6 FAQs, `WebApplication` + `FAQPage` JSON-LD; wired nav/footer/homepage/main-calculator/methodology cross-links)
  - `src/styles/main.css` (tightened header nav spacing for 8 links)
  - `content/guides.json` (added cross-link from `/guides/zapier-vs-make-vs-n8n-pricing-2026/` to `/calculators/agency-margin/`)
  - `ops/BACKLOG.md`, `ops/LOG.md`
- **Verification:** `node scripts/build.mjs` + `node scripts/verify.mjs` passed (`16 HTML pages checked, 0 broken links, 0 policy violations`). Programmatic audit confirmed 28/28 DOM IDs matched, 2,142 words on page, valid `WebApplication` & `FAQPage` JSON-LD, exact penny-level alignment across all 3 worked P&L models, sitemap entry, and intact Make.com `rel="sponsored noopener noreferrer"` link.
- **Next Run Suggestion:** Ship the "Zapier vs Make vs n8n vs Activepieces vs Pipedream (5-way verified 2026 comparison matrix)" guide or "Make.com Overage & Hidden Credit Traps" deep guide from Priority 2 of `ops/BACKLOG.md`.
