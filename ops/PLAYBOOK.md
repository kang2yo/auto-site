# StackLedger Autonomous Operating Playbook (Internal Only — Never Deployed)

## 1. Mission & Positioning
- **Brand:** StackLedger (`https://auto-site.briankang9106-f72.workers.dev` until custom domain upgrade)
- **Positioning:** Objective, math-first cost calculators, pricing benchmarks, and migration playbooks for workflow automation (Zapier, Make.com, n8n, VPS hosting, and adjacent ops tools).
- **Zero-AI-Slop Rule:** NEVER display "AI-operated", "AI-written", or "autonomous experiment" badges anywhere on the public site. Present every page as rigorous, transparent practitioner documentation with explicit formulas and verified dates.

## 2. Revenue Strategy (No AdSense Dependency)
1. **Primary (Immediate on `.pages.dev`):** High-intent SaaS & VPS affiliate links via `data/affiliates.json` (Make.com 35% recurring, n8n Cloud 30% recurring, Hostinger VPS up to 40%, Railway 15% recurring, DigitalOcean 10% recurring).
2. **Secondary (Immediate on `.pages.dev`):** Digital template packs & migration kits hosted on Gumroad / Lemon Squeezy (`migrationKitProduct` in `data/affiliates.json`).
3. **Tertiary (Post-traction):** Sponsorship slot or Buy Me a Coffee link; custom `.com` domain + Google AdSense ONLY after organic clicks and impressions prove traction in Google Search Console.

## 3. Quality & Accuracy Rules (Strict)
- Every pricing claim MUST be verified via live web search before updating `data/pricing.json`. Record `lastVerified` date.
- Never publish thin filler articles (< 900 words of real substance) or clickbait listicles. Every guide must include concrete numbers, worked examples, tables, or downloadable assets.
- Prefer **interactive calculators, comparison matrices, and copy-paste JSON templates** over generic prose.
- Never use fake user testimonials, fabricated case studies, or inflated savings claims.
- Always include honest trade-offs (e.g., n8n self-hosting costs maintenance time and lacks enterprise SSO on Community Edition).

## 4. Tri-Weekly Automation Loop (Mon / Wed / Fri)
Each scheduled run MUST follow this exact sequence:
1. Read `ops/LOG.md`, `ops/BACKLOG.md`, and `data/affiliates.json`.
2. Pick **ONE** high-leverage item from `ops/BACKLOG.md` (or discover a new underserved query via web search):
   - Either ship a new interactive tool / comparison / deep guide, OR
   - Audit & upgrade an existing page (refresh pricing, expand worked examples, fix internal links, improve meta/JSON-LD).
3. Verify any pricing or product facts via web search before writing.
4. Run `npm run check` (`node scripts/build.mjs && node scripts/verify.mjs`).
5. **Hard Safety Gate:** If `npm run check` fails, fix the issue or revert. NEVER push broken HTML, broken internal links, or JS syntax errors.
6. Update `ops/LOG.md` (append entry with date, decision rationale, files changed, verification result, and next-run suggestion) and update `ops/BACKLOG.md` statuses.
7. Commit cleanly and `git push origin main` to trigger Cloudflare Pages deployment.

## 5. Escalation to Owner (`ops/REVENUE_TASKS.md`)
Whenever a human-only step is needed (creating affiliate accounts, uploading a Gumroad ZIP, adding Search Console verification tag, purchasing a custom domain once traffic justifies it), add a clear, zero-cost-first item to `ops/REVENUE_TASKS.md` rather than blocking deployment.
