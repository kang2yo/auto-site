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
   * 4. AI Agent & LLM Token Cost inside Workflows Calculator
   * ------------------------------------------------------------------ */
  function initAiWorkflowCalculator() {
    const root = document.getElementById("ai-workflow-calculator");
    if (!root || !window.STACKLEDGER_PRICING) return;

    const P = window.STACKLEDGER_PRICING;
    const L = window.STACKLEDGER_LINKS || {};
    const models = P.llmModels || [];

    const modelSel = document.getElementById("ai-model");
    const customWrap = document.getElementById("ai-custom-rates");
    const customInEl = document.getElementById("ai-custom-in");
    const customOutEl = document.getElementById("ai-custom-out");
    const modelNoteEl = document.getElementById("ai-model-note");
    const runsEl = document.getElementById("ai-runs");
    const turnsEl = document.getElementById("ai-turns");
    const sysEl = document.getElementById("ai-sys-tokens");
    const inEl = document.getElementById("ai-in-tokens");
    const outEl = document.getElementById("ai-out-tokens");
    const extraEl = document.getElementById("ai-extra-steps");
    const cacheBtns = root.querySelectorAll("[data-ai-cache]");
    const batchBtns = root.querySelectorAll("[data-ai-batch]");
    const billingBtns = root.querySelectorAll("[data-ai-billing]");
    const copyLinkBtn = document.getElementById("ai-copy-link");

    const state = {
      model: modelSel.value || "anthropic-claude-sonnet-5-6",
      customIn: 1.50,
      customOut: 7.50,
      runs: 5000,
      turns: 3,
      sysTokens: 1500,
      inTokens: 800,
      outTokens: 400,
      extraSteps: 3,
      cache: "off",
      batch: "realtime",
      billing: "annual"
    };

    // Hydrate from URL query params
    const params = new URLSearchParams(window.location.search);
    if (params.has("model")) {
      const m = params.get("model");
      if (m === "custom" || models.some((item) => item.id === m)) state.model = m;
    }
    if (params.has("cin")) state.customIn = Math.min(100, Math.max(0, Number(params.get("cin")) || 1.50));
    if (params.has("cout")) state.customOut = Math.min(200, Math.max(0, Number(params.get("cout")) || 7.50));
    if (params.has("runs")) state.runs = Math.min(50000, Math.max(500, Number(params.get("runs")) || 5000));
    if (params.has("turns")) state.turns = Math.min(12, Math.max(1, Number(params.get("turns")) || 3));
    if (params.has("sys")) state.sysTokens = Math.min(100000, Math.max(0, Number(params.get("sys")) || 1500));
    if (params.has("in")) state.inTokens = Math.min(100000, Math.max(50, Number(params.get("in")) || 800));
    if (params.has("out")) state.outTokens = Math.min(32000, Math.max(20, Number(params.get("out")) || 400));
    if (params.has("extra")) state.extraSteps = Math.min(30, Math.max(0, Number(params.get("extra")) || 3));
    if (params.get("cache") === "on") state.cache = "on";
    if (params.get("batch") === "batch") state.batch = "batch";
    if (params.get("billing") === "monthly") state.billing = "monthly";

    modelSel.value = state.model;
    customInEl.value = state.customIn;
    customOutEl.value = state.customOut;
    runsEl.value = state.runs;
    turnsEl.value = state.turns;
    sysEl.value = state.sysTokens;
    inEl.value = state.inTokens;
    outEl.value = state.outTokens;
    extraEl.value = state.extraSteps;

    function syncActiveButtons() {
      cacheBtns.forEach((b) => b.classList.toggle("active", b.dataset.aiCache === state.cache));
      batchBtns.forEach((b) => b.classList.toggle("active", b.dataset.aiBatch === state.batch));
      billingBtns.forEach((b) => b.classList.toggle("active", b.dataset.aiBilling === state.billing));
      customWrap.style.display = state.model === "custom" ? "grid" : "none";
    }

    function getActiveModel() {
      if (state.model === "custom") {
        return {
          id: "custom",
          provider: "Custom",
          name: "Custom Model",
          tier: "Custom",
          inputPer1M: Math.max(0, Number(state.customIn) || 0),
          cachedInputPer1M: Math.max(0, (Number(state.customIn) || 0) * 0.1),
          outputPer1M: Math.max(0, Number(state.customOut) || 0),
          note: "Custom $/1M rates (assumes 90% cached input discount when caching is enabled)."
        };
      }
      return models.find((m) => m.id === state.model) || models[0];
    }

    function computeLlmCostForModel(modelObj, totalInputTokens, uncachedInputTokens, cachedInputTokens, totalOutputTokens, useCache, useBatch) {
      const batchMult = useBatch ? 0.5 : 1.0;
      const inM = totalInputTokens / 1e6;
      const uncachedM = uncachedInputTokens / 1e6;
      const cachedM = cachedInputTokens / 1e6;
      const outM = totalOutputTokens / 1e6;

      const inputCost = useCache
        ? (uncachedM * modelObj.inputPer1M + cachedM * modelObj.cachedInputPer1M)
        : (inM * modelObj.inputPer1M);
      const outputCost = outM * modelObj.outputPer1M;
      return (inputCost + outputCost) * batchMult;
    }

    function fmtMillions(tokens) {
      if (tokens >= 1e6) return (tokens / 1e6).toFixed(1) + "M";
      if (tokens >= 1e3) return Math.round(tokens / 1e3) + "K";
      return String(Math.round(tokens));
    }

    function compute() {
      const activeModel = getActiveModel();
      const runs = Math.max(1, Number(state.runs) || 5000);
      const turns = Math.max(1, Number(state.turns) || 1);
      const S = Math.max(0, Number(state.sysTokens) || 0);
      const I = Math.max(0, Number(state.inTokens) || 0);
      const O = Math.max(0, Number(state.outTokens) || 0);
      const extraSteps = Math.max(0, Number(state.extraSteps) || 0);
      const useCache = state.cache === "on";
      const useBatch = state.batch === "batch";
      const isAnnual = state.billing === "annual";
      const rateKey = isAnnual ? "annual" : "monthly";

      // Multi-turn stateless context accumulation per run
      const historyInputPerRun = ((turns * (turns - 1)) / 2) * (I + O);
      const totalInputPerRun = turns * (S + I) + historyInputPerRun;
      const totalOutputPerRun = turns * O;

      // With prompt caching: 70% of Turn-1 static system prompt + all repeated turns' system prompts & prior history hit cache
      const uncachedInputPerRun = 0.3 * S + turns * I;
      const cachedInputPerRun = Math.max(0, totalInputPerRun - uncachedInputPerRun);

      const monthlyInputTokens = runs * totalInputPerRun;
      const monthlyUncachedTokens = runs * uncachedInputPerRun;
      const monthlyCachedTokens = runs * cachedInputPerRun;
      const monthlyOutputTokens = runs * totalOutputPerRun;

      const llmCost = computeLlmCostForModel(
        activeModel,
        monthlyInputTokens,
        monthlyUncachedTokens,
        monthlyCachedTokens,
        monthlyOutputTokens,
        useCache,
        useBatch
      );
      const llmUncachedCost = computeLlmCostForModel(
        activeModel,
        monthlyInputTokens,
        monthlyUncachedTokens,
        monthlyCachedTokens,
        monthlyOutputTokens,
        false,
        useBatch
      );
      const llmCachedCost = computeLlmCostForModel(
        activeModel,
        monthlyInputTokens,
        monthlyUncachedTokens,
        monthlyCachedTokens,
        monthlyOutputTokens,
        true,
        useBatch
      );
      const potentialCacheSavings = Math.max(0, llmUncachedCost - llmCachedCost);

      // Platform fees (BYOK)
      // 1. Zapier: 1 task per LLM turn + 1 task per non-AI action step
      const zapTasks = runs * (turns + extraSteps);
      let zapFee = 0;
      let zapPlanLabel = "Free (100 tasks)";
      let zapCustom = false;
      if (zapTasks > P.zapier.freeLimit) {
        const matched = matchTier(P.zapier.plans.solo.tiers, zapTasks, "tasks");
        zapFee = matched.tier[rateKey];
        zapCustom = matched.custom;
        zapPlanLabel = `Professional (${fmtNum(matched.tier.tasks)} tasks${zapCustom ? "+" : ""})`;
      }

      // 2. Make.com (BYOK): 1 trigger + LLM turns + extra action modules
      const makeCredits = runs * (1 + turns + extraSteps);
      let makeFee = 0;
      let makePlanLabel = "Free (1k credits)";
      let makeCustom = false;
      if (makeCredits > P.make.freeLimit) {
        const makePlanKey = makeCredits > 300000 ? "pro" : "solo";
        const plan = P.make.plans[makePlanKey];
        const matched = matchTier(plan.tiers, makeCredits, "credits");
        makeFee = matched.tier[rateKey];
        makeCustom = matched.custom;
        makePlanLabel = `${plan.label} (${fmtNum(matched.tier.credits)} credits${makeCustom ? "+" : ""})`;
      }

      // 3. n8n Cloud: 1 execution per full workflow run regardless of turns or steps
      const matchedN8n = matchTier(P.n8nCloud.tiers, runs, "executions");
      const n8nEur = isAnnual ? matchedN8n.tier.annualEur : matchedN8n.tier.monthlyEur;
      const n8nFee = n8nEur * P.eurToUsd;
      const n8nCustom = matchedN8n.custom;
      const n8nPlanLabel = `${matchedN8n.tier.label} (€${n8nEur}/mo · ${fmtNum(matchedN8n.tier.executions)} exec${n8nCustom ? "+" : ""})`;

      // 4. n8n Self-Hosted: flat VPS estimate
      const matchedVps = matchTier(P.n8nSelfHosted.tiers, runs, "maxRuns");
      const vpsFee = matchedVps.tier.monthlyUsd;
      const vpsPlanLabel = `${matchedVps.tier.label} + Free CE`;

      // Update labels & hero banner
      document.getElementById("ai-val-runs").textContent = fmtNum(runs) + " / mo";
      document.getElementById("ai-val-turns").textContent = turns + (turns === 1 ? " turn" : " turns");
      modelNoteEl.textContent = activeModel.note;

      document.getElementById("ai-llm-total").textContent = fmtMoney(llmCost) + " / mo";
      const per1kLlm = (llmCost / runs) * 1000;
      document.getElementById("ai-llm-sub").textContent = `${activeModel.provider} ${activeModel.name} · ${fmtMoney(per1kLlm)} per 1,000 runs (${useCache ? "Caching ON" : "Caching OFF"}${useBatch ? " · Batch -50%" : ""})`;
      document.getElementById("ai-token-volume").textContent = `${fmtMillions(monthlyInputTokens)} in / ${fmtMillions(monthlyOutputTokens)} out`;

      const cacheNoteEl = document.getElementById("ai-cache-savings");
      if (potentialCacheSavings > 0.5) {
        cacheNoteEl.textContent = useCache
          ? `Saving ${fmtMoney(potentialCacheSavings)}/mo via prompt caching`
          : `Tip: Prompt caching saves ~${fmtMoney(potentialCacheSavings)}/mo`;
      } else {
        cacheNoteEl.textContent = `${fmtNum(totalInputPerRun)} in / ${fmtNum(totalOutputPerRun)} out per run`;
      }

      const stacks = [
        {
          id: "zapier",
          name: "Zapier + LLM",
          platformFee: zapFee,
          total: zapFee + llmCost,
          custom: zapCustom,
          usage: `${fmtNum(zapTasks)} tasks/mo`,
          plan: zapPlanLabel,
          cta: L.zapier
        },
        {
          id: "make",
          name: "Make.com + LLM",
          platformFee: makeFee,
          total: makeFee + llmCost,
          custom: makeCustom,
          usage: `${fmtNum(makeCredits)} credits/mo`,
          plan: makePlanLabel,
          cta: L.make
        },
        {
          id: "n8nCloud",
          name: "n8n Cloud + LLM",
          platformFee: n8nFee,
          total: n8nFee + llmCost,
          custom: n8nCustom,
          usage: `${fmtNum(runs)} executions/mo`,
          plan: n8nPlanLabel,
          cta: L.n8nCloud
        },
        {
          id: "n8nVps",
          name: "n8n Self-Hosted + LLM",
          platformFee: vpsFee,
          total: vpsFee + llmCost,
          custom: false,
          usage: "Unlimited executions*",
          plan: vpsPlanLabel,
          cta: L.hostingerVps
        }
      ];

      const managed = stacks.filter((s) => s.id !== "n8nVps");
      const bestManaged = managed.reduce((a, b) => (a.total <= b.total ? a : b));
      const bestOverall = stacks.reduce((a, b) => (a.total <= b.total ? a : b));
      const maxTotal = Math.max(...stacks.map((s) => s.total), 1);

      // Render 4 stack cards
      const cardsEl = document.getElementById("ai-stack-cards");
      cardsEl.innerHTML = stacks.map((s) => {
        const isBestManaged = s.id === bestManaged.id;
        const isLowestOverall = s.id === bestOverall.id;
        const badgeHtml = isBestManaged
          ? `<span class="badge badge-green">Best Managed</span>`
          : isLowestOverall
          ? `<span class="badge badge-amber">Lowest Total</span>`
          : `<span class="badge badge-slate">${s.custom ? "Enterprise+" : "Standard"}</span>`;
        const linkObj = s.cta || { label: "Learn more", url: "#" };
        const relAttr = linkObj.isAffiliate ? 'rel="sponsored noopener noreferrer"' : 'rel="noopener noreferrer"';
        const btnClass = isBestManaged ? "btn btn-green btn-sm" : "btn btn-secondary btn-sm";
        const llmShare = s.total > 0 ? Math.round((llmCost / s.total) * 100) : 0;
        const per1kTotal = (s.total / runs) * 1000;
        return `
          <div class="platform-card ${isBestManaged ? "winner" : ""}">
            <div>
              <div class="platform-head">
                <span class="platform-name">${s.name}</span>
                ${badgeHtml}
              </div>
              <div class="price-figure" style="margin-top:10px;">${fmtMoney(s.total)}${s.custom ? "+" : ""} <span class="price-unit">/mo</span></div>
              <div class="meta-line" style="margin-top:6px;">Platform ${fmtMoney(s.platformFee)} + LLM ${fmtMoney(llmCost)} (${llmShare}% AI)</div>
              <div class="control-hint">${s.plan} &middot; ${fmtMoney(per1kTotal)} / 1k runs</div>
            </div>
            <a href="${linkObj.url}" target="_blank" ${relAttr} class="${btnClass}">${linkObj.label} &rarr;</a>
          </div>
        `;
      }).join("");

      // Render combined bar chart
      const barsEl = document.getElementById("ai-stack-bars");
      barsEl.innerHTML = stacks.map((s) => {
        const pct = Math.max(4, Math.round((s.total / maxTotal) * 100));
        const fillClass = s.id === bestManaged.id || s.id === bestOverall.id ? "best" : (s.total === maxTotal && maxTotal > 60 ? "high" : "");
        return `
          <div class="bar-row">
            <span>${s.name.replace(" + LLM", "")}</span>
            <div class="bar-track"><div class="bar-fill ${fillClass}" style="width:${pct}%"></div></div>
            <span class="bar-val">${fmtMoney(s.total)}${s.custom ? "+" : ""}</span>
          </div>
        `;
      }).join("");

      // Render Model Tier Comparison Table (Budget / Fast / Balanced / Flagship benchmarks)
      const tierCompareEl = document.getElementById("ai-tier-compare");
      const benchmarkIds = [
        "openai-gpt-6-luna",
        "google-gemini-3-8-flash",
        "anthropic-claude-sonnet-5-6",
        "anthropic-claude-opus-5-6",
        "openai-gpt-6-3-astra"
      ];
      const benchmarks = benchmarkIds
        .map((id) => models.find((m) => m.id === id))
        .filter(Boolean);

      tierCompareEl.innerHTML = benchmarks.map((m) => {
        const cost = computeLlmCostForModel(
          m,
          monthlyInputTokens,
          monthlyUncachedTokens,
          monthlyCachedTokens,
          monthlyOutputTokens,
          useCache,
          useBatch
        );
        const diff = cost - llmCost;
        const diffStr = Math.abs(diff) < 0.05
          ? "Selected"
          : (diff < 0 ? `-${fmtMoney(Math.abs(diff))}/mo` : `+${fmtMoney(diff)}/mo`);
        const isCurrent = m.id === activeModel.id;
        return `
          <tr${isCurrent ? ' style="background:var(--green-bg);"' : ""}>
            <td><strong>${m.provider} ${m.name}</strong> <span class="badge badge-slate">${m.tier}</span></td>
            <td class="num">${fmtMoney(cost)}/mo</td>
            <td class="num">${fmtMoney((cost / runs) * 1000)}</td>
            <td class="num">${diffStr}</td>
          </tr>
        `;
      }).join("");

      // Transparent math breakdown
      const mathEl = document.getElementById("ai-calc-math");
      if (mathEl) {
        mathEl.innerHTML = `
          <ul>
            <li><strong>Per-Run Input Accumulation (${turns} turns):</strong> ${turns} &times; (${fmtNum(S)} system + ${fmtNum(I)} fresh) + ${fmtNum(historyInputPerRun)} accumulated history = <strong>${fmtNum(totalInputPerRun)} input tokens/run</strong>.</li>
            <li><strong>Monthly Token Totals:</strong> <strong>${fmtMillions(monthlyInputTokens)} input tokens</strong>${useCache ? ` (${fmtMillions(monthlyUncachedTokens)} uncached + ${fmtMillions(monthlyCachedTokens)} cached)` : ""} and <strong>${fmtMillions(monthlyOutputTokens)} output tokens</strong> across ${fmtNum(runs)} runs.</li>
            <li><strong>${activeModel.provider} ${activeModel.name} Rates:</strong> $${activeModel.inputPer1M.toFixed(2)}/1M input, $${activeModel.cachedInputPer1M.toFixed(3).replace(/0$/, "")}/1M cached input, $${activeModel.outputPer1M.toFixed(2)}/1M output${useBatch ? " &times; 0.50 Batch discount" : ""} = <strong>${fmtMoney(llmCost)}/mo</strong>.</li>
            <li><strong>Platform Metering (BYOK):</strong> Zapier counts ${turns + extraSteps} tasks/run (${fmtNum(zapTasks)}/mo); Make counts ${1 + turns + extraSteps} credits/run (${fmtNum(makeCredits)}/mo); n8n Cloud counts 1 execution/run (${fmtNum(runs)}/mo).</li>
          </ul>
        `;
      }
    }

    modelSel.addEventListener("change", () => { state.model = modelSel.value; syncActiveButtons(); compute(); });
    customInEl.addEventListener("input", () => { state.customIn = Number(customInEl.value); compute(); });
    customOutEl.addEventListener("input", () => { state.customOut = Number(customOutEl.value); compute(); });
    runsEl.addEventListener("input", () => { state.runs = Number(runsEl.value); compute(); });
    turnsEl.addEventListener("input", () => { state.turns = Number(turnsEl.value); compute(); });
    sysEl.addEventListener("input", () => { state.sysTokens = Number(sysEl.value); compute(); });
    inEl.addEventListener("input", () => { state.inTokens = Number(inEl.value); compute(); });
    outEl.addEventListener("input", () => { state.outTokens = Number(outEl.value); compute(); });
    extraEl.addEventListener("input", () => { state.extraSteps = Number(extraEl.value); compute(); });

    cacheBtns.forEach((b) => b.addEventListener("click", () => {
      state.cache = b.dataset.aiCache;
      syncActiveButtons();
      compute();
    }));

    batchBtns.forEach((b) => b.addEventListener("click", () => {
      state.batch = b.dataset.aiBatch;
      syncActiveButtons();
      compute();
    }));

    billingBtns.forEach((b) => b.addEventListener("click", () => {
      state.billing = b.dataset.aiBilling;
      syncActiveButtons();
      compute();
    }));

    if (copyLinkBtn) {
      copyLinkBtn.addEventListener("click", () => {
        const url = new URL(window.location.href);
        url.searchParams.set("model", state.model);
        if (state.model === "custom") {
          url.searchParams.set("cin", state.customIn);
          url.searchParams.set("cout", state.customOut);
        } else {
          url.searchParams.delete("cin");
          url.searchParams.delete("cout");
        }
        url.searchParams.set("runs", state.runs);
        url.searchParams.set("turns", state.turns);
        url.searchParams.set("sys", state.sysTokens);
        url.searchParams.set("in", state.inTokens);
        url.searchParams.set("out", state.outTokens);
        url.searchParams.set("extra", state.extraSteps);
        url.searchParams.set("cache", state.cache);
        url.searchParams.set("batch", state.batch);
        url.searchParams.set("billing", state.billing);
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
   * 5. Copy Code / Template Buttons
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

  /* ------------------------------------------------------------------
   * 6. Visual Polish: Scroll Progress Bar, Header Depth & Reveal Motion
   * ------------------------------------------------------------------ */
  function initVisualPolish() {
    // Reading/scroll progress bar
    const bar = document.createElement("div");
    bar.className = "scroll-progress";
    document.body.prepend(bar);

    const header = document.querySelector(".site-header");
    let ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const doc = document.documentElement;
        const max = doc.scrollHeight - doc.clientHeight;
        const pct = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
        bar.style.width = pct.toFixed(1) + "%";
        if (header) header.classList.toggle("is-scrolled", window.scrollY > 12);
        ticking = false;
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // Respect reduced motion
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    const targets = Array.from(document.querySelectorAll("main .section, main article.card, main .grid-3 > .card, main .table-wrap, main .callout, main details"));
    if (!targets.length) return;

    document.documentElement.classList.add("reveal-ready");
    targets.forEach((el, idx) => {
      el.classList.add("reveal");
      el.style.setProperty("--reveal-delay", `${(idx % 3) * 70}ms`);
    });

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -32px 0px" });

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        el.classList.add("is-visible");
      } else {
        io.observe(el);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initMainCalculator();
    initAiWorkflowCalculator();
    initPollingEstimator();
    initMigrationRoi();
    initCopyButtons();
    initVisualPolish();
  });
})();
