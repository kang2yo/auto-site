(function () {
  "use strict";

  const fmtMoney = (n) => {
    if (!Number.isFinite(n)) return "Custom";
    return "$" + n.toLocaleString("en-US", { minimumFractionDigits: n < 100 ? 2 : 0, maximumFractionDigits: n < 100 ? 2 : 0 });
  };

  const fmtNum = (n) => Math.round(n).toLocaleString("en-US");

  function matchTier(tiers, usage, key) {
    for (const tier of tiers) {
      if (usage <= tier[key]) return { tier, custom: false };
    }
    return { tier: tiers[tiers.length - 1], custom: true };
  }

  /* ------------------------------------------------------------------
   * 1. Main Automation Cost Calculator (Zapier vs Make vs n8n)
   * ------------------------------------------------------------------ */
  function initMainCalculator() {
    const root = document.getElementById("main-cost-calculator");
    if (!root || !window.STACKLEDGER_PRICING) return;

    const P = window.STACKLEDGER_PRICING;
    const L = window.STACKLEDGER_LINKS || {};

    const runsInput = document.getElementById("calc-runs");
    const stepsInput = document.getElementById("calc-steps");
    const pollInput = document.getElementById("calc-polling");
    const billingBtns = root.querySelectorAll("[data-billing]");
    const teamBtns = root.querySelectorAll("[data-team]");
    const copyLinkBtn = document.getElementById("calc-copy-link");

    const state = {
      runs: 5000,
      steps: 6,
      polling: 2000,
      billing: "annual",
      team: "solo"
    };

    // Hydrate from URL query params if present
    const params = new URLSearchParams(window.location.search);
    if (params.has("runs")) state.runs = Math.min(50000, Math.max(500, Number(params.get("runs")) || 5000));
    if (params.has("steps")) state.steps = Math.min(25, Math.max(2, Number(params.get("steps")) || 6));
    if (params.has("polling")) state.polling = Math.min(40000, Math.max(0, Number(params.get("polling")) || 2000));
    if (params.get("billing") === "monthly") state.billing = "monthly";
    if (params.get("team") === "team") state.team = "team";

    runsInput.value = state.runs;
    stepsInput.value = state.steps;
    pollInput.value = state.polling;

    function syncActiveButtons() {
      billingBtns.forEach((b) => b.classList.toggle("active", b.dataset.billing === state.billing));
      teamBtns.forEach((b) => b.classList.toggle("active", b.dataset.team === state.team));
    }

    function compute() {
      const { runs, steps, polling, billing, team } = state;
      const isAnnual = billing === "annual";
      const rateKey = isAnnual ? "annual" : "monthly";

      // Zapier: triggers/filters = 0 tasks; action steps = runs * steps
      const zapTasks = runs * steps;
      let zapCost = 0;
      let zapPlanLabel = "Free (100 tasks)";
      let zapCustom = false;
      if (zapTasks > P.zapier.freeLimit || team === "team") {
        const plan = P.zapier.plans[team];
        const matched = matchTier(plan.tiers, zapTasks, "tasks");
        zapCost = matched.tier[rateKey];
        zapCustom = matched.custom;
        zapPlanLabel = `${plan.label} (${fmtNum(matched.tier.tasks)} tasks${zapCustom ? "+" : ""})`;
      }

      // Make.com: every executed module (trigger + actions) + empty polling checks = credits
      const makeCredits = runs * (steps + 1) + polling;
      let makeCost = 0;
      let makePlanLabel = "Free (1k credits)";
      let makeCustom = false;
      if (makeCredits > P.make.freeLimit || team === "team") {
        const makePlanKey = team === "team" ? "team" : (makeCredits > 300000 ? "pro" : "solo");
        const plan = P.make.plans[makePlanKey];
        const matched = matchTier(plan.tiers, makeCredits, "credits");
        makeCost = matched.tier[rateKey];
        makeCustom = matched.custom;
        makePlanLabel = `${plan.label} (${fmtNum(matched.tier.credits)} credits${makeCustom ? "+" : ""})`;
      }

      // n8n Cloud: 1 full workflow run = 1 execution (regardless of step count)
      const n8nExecutions = runs;
      const matchedN8n = matchTier(P.n8nCloud.tiers, n8nExecutions, "executions");
      const n8nEur = isAnnual ? matchedN8n.tier.annualEur : matchedN8n.tier.monthlyEur;
      const n8nCost = n8nEur * P.eurToUsd;
      const n8nCustom = matchedN8n.custom;
      const n8nPlanLabel = `${matchedN8n.tier.label} (€${n8nEur}/mo · ${fmtNum(matchedN8n.tier.executions)} exec${n8nCustom ? "+" : ""})`;

      // n8n Self-Hosted: fixed VPS cost estimate
      const matchedVps = matchTier(P.n8nSelfHosted.tiers, n8nExecutions, "maxRuns");
      const vpsCost = matchedVps.tier.monthlyUsd;
      const vpsPlanLabel = `${matchedVps.tier.label} + Free CE`;

      // Update labels
      document.getElementById("val-runs").textContent = fmtNum(runs) + " / mo";
      document.getElementById("val-steps").textContent = steps + " actions";
      document.getElementById("val-polling").textContent = fmtNum(polling) + " polls";

      const items = [
        {
          id: "zapier",
          name: "Zapier",
          cost: zapCost,
          custom: zapCustom,
          usage: `${fmtNum(zapTasks)} tasks/mo`,
          plan: zapPlanLabel,
          cta: L.zapier
        },
        {
          id: "make",
          name: "Make.com",
          cost: makeCost,
          custom: makeCustom,
          usage: `${fmtNum(makeCredits)} credits/mo`,
          plan: makePlanLabel,
          cta: L.make
        },
        {
          id: "n8nCloud",
          name: "n8n Cloud",
          cost: n8nCost,
          custom: n8nCustom,
          usage: `${fmtNum(n8nExecutions)} executions/mo`,
          plan: n8nPlanLabel,
          cta: L.n8nCloud
        },
        {
          id: "n8nVps",
          name: "n8n Self-Hosted",
          cost: vpsCost,
          custom: false,
          usage: "Unlimited executions*",
          plan: vpsPlanLabel,
          cta: L.hostingerVps
        }
      ];

      // Find cheapest managed platform (excluding self-hosted for managed comparison)
      const managed = items.filter((i) => i.id !== "n8nVps");
      const bestManaged = managed.reduce((a, b) => (a.cost <= b.cost ? a : b));
      const bestOverall = items.reduce((a, b) => (a.cost <= b.cost ? a : b));
      const maxCost = Math.max(...items.map((i) => i.cost), 1);

      const annualSavingsVsZapier = Math.max(0, (zapCost - bestManaged.cost) * 12);
      const annualSavingsVps = Math.max(0, (zapCost - vpsCost) * 12);

      const bannerAmount = document.getElementById("savings-amount");
      const bannerSub = document.getElementById("savings-sub");
      if (zapCost > bestManaged.cost) {
        bannerAmount.textContent = fmtMoney(annualSavingsVsZapier) + " / year";
        bannerSub.textContent = `Switching from Zapier to ${bestManaged.name} saves ${fmtMoney(zapCost - bestManaged.cost)}/mo (or up to ${fmtMoney(annualSavingsVps)}/yr self-hosting n8n).`;
      } else {
        bannerAmount.textContent = fmtMoney(annualSavingsVps) + " / year";
        bannerSub.textContent = `For this workload, managed platforms are close in cost; self-hosting n8n remains the lowest infrastructure option at ~${fmtMoney(vpsCost)}/mo.`;
      }

      // Render cards
      const cardsEl = document.getElementById("calc-cards");
      cardsEl.innerHTML = items.map((item) => {
        const isBestManaged = item.id === bestManaged.id;
        const isLowestOverall = item.id === bestOverall.id;
        const badgeHtml = isBestManaged
          ? `<span class="badge badge-green">Best Managed</span>`
          : isLowestOverall
          ? `<span class="badge badge-amber">Lowest Infra</span>`
          : `<span class="badge badge-slate">${item.custom ? "Enterprise+" : "Standard"}</span>`;
        const linkObj = item.cta || { label: "Learn more", url: "#" };
        const relAttr = linkObj.isAffiliate ? 'rel="sponsored noopener noreferrer"' : 'rel="noopener noreferrer"';
        const btnClass = isBestManaged ? "btn btn-green btn-sm" : "btn btn-secondary btn-sm";
        return `
          <div class="platform-card ${isBestManaged ? "winner" : ""}">
            <div>
              <div class="platform-head">
                <span class="platform-name">${item.name}</span>
                ${badgeHtml}
              </div>
              <div class="price-figure" style="margin-top:10px;">${fmtMoney(item.cost)}${item.custom ? "+" : ""} <span class="price-unit">/mo</span></div>
              <div class="meta-line" style="margin-top:6px;">${item.usage}</div>
              <div class="control-hint">${item.plan}</div>
            </div>
            <a href="${linkObj.url}" target="_blank" ${relAttr} class="${btnClass}">${linkObj.label} &rarr;</a>
          </div>
        `;
      }).join("");

      // Render bar chart
      const barsEl = document.getElementById("calc-bars");
      barsEl.innerHTML = items.map((item) => {
        const pct = Math.max(4, Math.round((item.cost / maxCost) * 100));
        const fillClass = item.id === bestManaged.id || item.id === bestOverall.id ? "best" : (item.cost === maxCost && maxCost > 40 ? "high" : "");
        return `
          <div class="bar-row">
            <span>${item.name}</span>
            <div class="bar-track"><div class="bar-fill ${fillClass}" style="width:${pct}%"></div></div>
            <span class="bar-val">${fmtMoney(item.cost)}${item.custom ? "+" : ""}</span>
          </div>
        `;
      }).join("");

      // Update transparent math panel
      const mathEl = document.getElementById("calc-math");
      if (mathEl) {
        mathEl.innerHTML = `
          <ul>
            <li><strong>Zapier Tasks:</strong> ${fmtNum(runs)} runs &times; ${steps} action steps = <strong>${fmtNum(zapTasks)} tasks/mo</strong> (triggers &amp; filters billed at 0).</li>
            <li><strong>Make.com Credits:</strong> ${fmtNum(runs)} runs &times; (${steps} actions + 1 trigger) + ${fmtNum(polling)} empty polls = <strong>${fmtNum(makeCredits)} credits/mo</strong>.</li>
            <li><strong>n8n Cloud Executions:</strong> ${fmtNum(runs)} full workflow runs = <strong>${fmtNum(n8nExecutions)} executions/mo</strong> (step count does not multiply billing; EUR converted at ${P.eurToUsd} USD/EUR).</li>
            <li><strong>n8n Self-Hosted:</strong> Estimated ${vpsPlanLabel} at ~<strong>${fmtMoney(vpsCost)}/mo</strong> (excludes engineer maintenance time).</li>
          </ul>
        `;
      }
    }

    runsInput.addEventListener("input", () => { state.runs = Number(runsInput.value); compute(); });
    stepsInput.addEventListener("input", () => { state.steps = Number(stepsInput.value); compute(); });
    pollInput.addEventListener("input", () => { state.polling = Number(pollInput.value); compute(); });

    billingBtns.forEach((b) => b.addEventListener("click", () => {
      state.billing = b.dataset.billing;
      syncActiveButtons();
      compute();
    }));

    teamBtns.forEach((b) => b.addEventListener("click", () => {
      state.team = b.dataset.team;
      syncActiveButtons();
      compute();
    }));

    if (copyLinkBtn) {
      copyLinkBtn.addEventListener("click", () => {
        const url = new URL(window.location.href);
        url.searchParams.set("runs", state.runs);
        url.searchParams.set("steps", state.steps);
        url.searchParams.set("polling", state.polling);
        url.searchParams.set("billing", state.billing);
        url.searchParams.set("team", state.team);
        navigator.clipboard.writeText(url.toString()).then(() => {
          const orig = copyLinkBtn.textContent;
          copyLinkBtn.textContent = "Scenario URL Copied!";
          setTimeout(() => { copyLinkBtn.textContent = orig; }, 2000);
        });
      });
    }

    syncActiveButtons();
    compute();
  }

  /* ------------------------------------------------------------------
   * 2. Polling vs Webhook Credit Burn Estimator
   * ------------------------------------------------------------------ */
  function initPollingEstimator() {
    const root = document.getElementById("polling-estimator");
    if (!root) return;

    const scenariosEl = document.getElementById("poll-scenarios");
    const intervalEl = document.getElementById("poll-interval");
    const eventsEl = document.getElementById("poll-events");
    const rateEl = document.getElementById("poll-rate");

    function update() {
      const scenarios = Math.max(1, Number(scenariosEl.value) || 1);
      const intervalMin = Math.max(1, Number(intervalEl.value) || 5);
      const dailyEvents = Math.max(0, Number(eventsEl.value) || 0);
      const costPer10k = Math.max(1, Number(rateEl.value) || 12);

      const checksPerMonthPerScenario = (43200 / intervalMin);
      const totalChecks = checksPerMonthPerScenario * scenarios;
      const monthlyEvents = dailyEvents * 30;
      const wastedPolls = Math.max(0, totalChecks - monthlyEvents);
      const wastePct = totalChecks > 0 ? Math.min(100, Math.round((wastedPolls / totalChecks) * 100)) : 0;
      const monthlyWasteUsd = (wastedPolls / 10000) * costPer10k;

      document.getElementById("out-total-checks").textContent = fmtNum(totalChecks);
      document.getElementById("out-wasted-polls").textContent = fmtNum(wastedPolls);
      document.getElementById("out-waste-pct").textContent = wastePct + "%";
      document.getElementById("out-waste-usd").textContent = fmtMoney(monthlyWasteUsd) + " / mo";
      document.getElementById("out-waste-yr").textContent = fmtMoney(monthlyWasteUsd * 12) + " / yr";
    }

    [scenariosEl, intervalEl, eventsEl, rateEl].forEach((el) => el.addEventListener("input", update));
    update();
  }

  /* ------------------------------------------------------------------
   * 3. Migration ROI & Break-Even Calculator
   * ------------------------------------------------------------------ */
  function initMigrationRoi() {
    const root = document.getElementById("migration-roi-calc");
    if (!root) return;

    const currentSpendEl = document.getElementById("roi-current");
    const newSpendEl = document.getElementById("roi-new");
    const workflowsEl = document.getElementById("roi-workflows");
    const hoursPerWfEl = document.getElementById("roi-hours");
    const hourlyRateEl = document.getElementById("roi-rate");

    function update() {
      const current = Math.max(0, Number(currentSpendEl.value) || 0);
      const target = Math.max(0, Number(newSpendEl.value) || 0);
      const wfCount = Math.max(1, Number(workflowsEl.value) || 1);
      const hrs = Math.max(0.25, Number(hoursPerWfEl.value) || 1.5);
      const rate = Math.max(0, Number(hourlyRateEl.value) || 50);

      const monthlySavings = current - target;
      const totalHours = wfCount * hrs;
      const migrationCost = totalHours * rate;
      const netYear1 = monthlySavings * 12 - migrationCost;
      const breakEvenMonths = monthlySavings > 0 ? migrationCost / monthlySavings : Infinity;

      document.getElementById("roi-out-monthly").textContent = monthlySavings >= 0 ? fmtMoney(monthlySavings) + " / mo" : "-" + fmtMoney(Math.abs(monthlySavings)) + " / mo";
      document.getElementById("roi-out-cost").textContent = `${fmtMoney(migrationCost)} (${totalHours.toFixed(1)} hrs)`;
      document.getElementById("roi-out-breakeven").textContent = Number.isFinite(breakEvenMonths) ? `${breakEvenMonths.toFixed(1)} months` : "Never (no savings)";
      document.getElementById("roi-out-year1").textContent = netYear1 >= 0 ? "+" + fmtMoney(netYear1) : "-" + fmtMoney(Math.abs(netYear1));
    }

    [currentSpendEl, newSpendEl, workflowsEl, hoursPerWfEl, hourlyRateEl].forEach((el) => el.addEventListener("input", update));
    update();
  }

  /* ------------------------------------------------------------------
   * 4. Copy Code / Template Buttons
   * ------------------------------------------------------------------ */
  function initCopyButtons() {
    document.querySelectorAll("[data-copy-target]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.copyTarget);
        if (!target) return;
        navigator.clipboard.writeText(target.textContent).then(() => {
          const orig = btn.textContent;
          btn.textContent = "Copied!";
          setTimeout(() => { btn.textContent = orig; }, 1800);
        });
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initMainCalculator();
    initPollingEstimator();
    initMigrationRoi();
    initCopyButtons();
  });
})();
