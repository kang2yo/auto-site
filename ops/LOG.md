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
