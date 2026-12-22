# Owner Action Queue (Zero-Cost First)

All items below are $0 upfront. Complete them at your own pace and drop the resulting URLs/IDs into `data/affiliates.json` (or paste them in chat).

## Step 1 — Go Live Now (Required Once, $0)
1. **Cloudflare Pages Connection:**
   - Dashboard -> `Workers & Pages` -> `Create` -> `Pages` -> `Connect to Git`
   - Select repository: `kang2yo/auto-site`
   - Branch: `main`
   - Framework preset: `None`
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Deploy and share the live `https://<project>.pages.dev` URL so we can update `data/affiliates.json` (`siteUrl`) and canonical/sitemap links.

## Step 2 — Search Indexing (Free, Recommended Within Week 1)
2. **Google Search Console:**
   - Add your live `.pages.dev` URL property
   - Submit `https://<project>.pages.dev/sitemap.xml`

## Step 3 — Revenue Activation (All Free to Join, Zero Upfront Cost)
3. **Make.com Affiliate Program (35% recurring for 12 months):**
   - Self-serve signup: https://www.make.com/en/partners/affiliates
   - Paste your referral link into `data/affiliates.json` -> `links.make.url` and set `"isAffiliate": true`
4. **n8n Affiliate Program (30% recurring for 12 months via PartnerStack):**
   - Apply at: https://n8n.io/affiliates/
   - Paste link into `data/affiliates.json` -> `links.n8nCloud.url` and set `"isAffiliate": true`
5. **VPS Hosting Affiliates (for Self-Hosted n8n traffic):**
   - Hostinger (up to 40%): https://www.hostinger.com/affiliates
   - Railway (15% recurring): https://railway.com/affiliate
   - DigitalOcean (10% recurring): https://www.digitalocean.com/partners/affiliates
6. **Digital Product Storefront (Optional, $0 until a sale happens):**
   - Create a free Gumroad or Lemon Squeezy account to host the upcoming StackLedger Migration Kit ($19).

## Step 4 — Only After Real Traffic Proves Out
7. **Custom Domain + AdSense:** Do NOT buy a domain yet. Revisit only once Search Console shows consistent impressions/clicks or affiliate conversions.
