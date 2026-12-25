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
   * 4B. n8n Webhook Volume & VPS Sizing Estimator
   * ------------------------------------------------------------------ */
  function initVpsSizingCalculator() {
    const root = document.getElementById("vps-sizing-calculator");
    if (!root || !window.STACKLEDGER_PRICING || !window.STACKLEDGER_PRICING.vpsProviders) return;

    const P = window.STACKLEDGER_PRICING;
    const L = window.STACKLEDGER_LINKS || {};
    const V = P.vpsProviders;

    const runsEl = document.getElementById("vps-runs");
    const concEl = document.getElementById("vps-concurrency");
    const payloadEl = document.getElementById("vps-payload");
    const retentionEl = document.getElementById("vps-retention");
    const maintHrsEl = document.getElementById("vps-maint-hours");
    const hourlyRateEl = document.getElementById("vps-hourly-rate");
    const archBtns = root.querySelectorAll("[data-arch-mode]");
    const hostingerBtns = root.querySelectorAll("[data-hostinger-rate]");
    const costViewBtns = root.querySelectorAll("[data-cost-view]");
    const copyLinkBtn = document.getElementById("vps-copy-link");

    const PAYLOAD_PROFILES = {
      light:  { label: "Light JSON",     ramGb: 0.045, cpu: 0.08, logKb: 40,  avgSec: 1.5, workerConc: 10 },
      medium: { label: "Medium CRM/AI",  ramGb: 0.110, cpu: 0.15, logKb: 180, avgSec: 4.0, workerConc: 10 },
      heavy:  { label: "Heavy Binary",   ramGb: 0.260, cpu: 0.30, logKb: 950, avgSec: 9.0, workerConc: 5  }
    };

    const state = {
      runs: 25000,
      concurrency: 8,
      payload: "medium",
      retention: 7,
      archMode: "auto",
      hostingerRate: "renewal",
      costView: "infra",
      maintHours: 1.5,
      hourlyRate: 75
    };

    const params = new URLSearchParams(window.location.search);
    if (params.has("runs")) state.runs = Math.min(500000, Math.max(1000, Number(params.get("runs")) || 25000));
    if (params.has("conc")) state.concurrency = Math.min(60, Math.max(1, Number(params.get("conc")) || 8));
    if (PAYLOAD_PROFILES[params.get("payload")]) state.payload = params.get("payload");
    if ([3, 7, 14, 30, 90].includes(Number(params.get("ret")))) state.retention = Number(params.get("ret"));
    if (params.get("arch") === "queue") state.archMode = "queue";
    if (params.get("hrate") === "intro") state.hostingerRate = "intro";
    if (params.get("view") === "tco") state.costView = "tco";
    if (params.has("mhrs")) state.maintHours = Math.min(20, Math.max(0, Number(params.get("mhrs")) || 0));
    if (params.has("rate")) state.hourlyRate = Math.min(300, Math.max(0, Number(params.get("rate")) || 0));

    runsEl.value = state.runs;
    concEl.value = state.concurrency;
    payloadEl.value = state.payload;
    retentionEl.value = String(state.retention);
    maintHrsEl.value = state.maintHours;
    hourlyRateEl.value = state.hourlyRate;

    function syncButtons() {
      archBtns.forEach((b) => b.classList.toggle("active", b.dataset.archMode === state.archMode));
      hostingerBtns.forEach((b) => b.classList.toggle("active", b.dataset.hostingerRate === state.hostingerRate));
      costViewBtns.forEach((b) => b.classList.toggle("active", b.dataset.costView === state.costView));
    }

    function pickStandard(val, steps) {
      for (const s of steps) {
        if (val <= s) return s;
      }
      return steps[steps.length - 1];
    }

    function matchVpsTier(tiers, reqVcpu, reqRam, reqDisk) {
      for (const t of tiers) {
        if (t.vcpu >= reqVcpu && t.ramGb >= reqRam && t.diskGb >= reqDisk) {
          return { tier: t, count: 1, cluster: false };
        }
      }
      const top = tiers[tiers.length - 1];
      const count = Math.max(
        1,
        Math.ceil(reqVcpu / top.vcpu),
        Math.ceil(reqRam / top.ramGb),
        Math.ceil(reqDisk / top.diskGb)
      );
      return { tier: top, count, cluster: count > 1 };
    }

    function compute() {
      const { runs, concurrency, payload, retention, archMode, hostingerRate, costView, maintHours, hourlyRate } = state;
      const prof = PAYLOAD_PROFILES[payload] || PAYLOAD_PROFILES.medium;
      const dailyRuns = runs / 30;

      // 1. Architecture determination
      const isQueue = archMode === "queue" || concurrency >= 15 || runs >= 80000 || (payload === "heavy" && concurrency >= 8);
      const usePostgres = isQueue || dailyRuns >= 500 || concurrency >= 4 || payload !== "light";
      const workerCount = isQueue ? Math.max(1, Math.ceil(concurrency / prof.workerConc)) : 0;

      // 2. RAM calculation (GB)
      const osDockerRam = 0.65;
      const mainRam = isQueue ? 0.55 : 0.60;
      const workerBaseRam = isQueue ? workerCount * 0.35 : 0;
      const burstRam = concurrency * prof.ramGb;
      const dbRam = usePostgres ? Math.min(4.0, Math.max(0.60, 0.50 + runs / 200000)) : 0.15;
      const redisRam = isQueue ? Math.min(1.0, Math.max(0.25, 0.25 + concurrency * 0.008)) : 0;
      const rawPeakRam = osDockerRam + mainRam + workerBaseRam + burstRam + dbRam + redisRam;
      const bufferedRam = rawPeakRam * 1.35;
      const recRam = pickStandard(bufferedRam, [4, 8, 16, 32]);

      // 3. vCPU calculation
      const baseCpu = isQueue ? 1.0 : (usePostgres ? 0.65 : 0.45);
      const rawCpu = baseCpu + concurrency * prof.cpu;
      const recVcpu = pickStandard(rawCpu, [2, 4, 8, 16]);

      // 4. Storage & Log Retention calculation (GB)
      const retainedRuns = dailyRuns * retention;
      const retainedLogGb = (retainedRuns * prof.logKb * 1.6) / (1024 * 1024);
      const unprunedYearGb = (runs * 12 * prof.logKb * 1.6) / (1024 * 1024);
      const rawDiskGb = 14 + retainedLogGb * 2.5;
      const recDisk = Math.max(40, Math.ceil(rawDiskGb / 10) * 10);

      // Update slider value pills
      document.getElementById("val-vps-runs").textContent = fmtNum(runs) + " / mo";
      document.getElementById("val-vps-concurrency").textContent = concurrency + " concurrent";

      // Architecture labels
      const archLabel = isQueue
        ? `Queue Mode (${workerCount} ${workerCount === 1 ? "Worker" : "Workers"} + Redis + PostgreSQL)`
        : (usePostgres ? "Single-Node + PostgreSQL" : "Single-Node + SQLite (Starter)");
      const dbLabel = isQueue ? `PG + Redis (${workerCount}w)` : (usePostgres ? "PostgreSQL" : "SQLite");

      document.getElementById("vps-arch-badge").textContent = archLabel;
      document.getElementById("vps-arch-title").textContent = `${recVcpu} vCPU · ${recRam} GB RAM · ${recDisk} GB NVMe`;
      document.getElementById("vps-spec-vcpu").textContent = `${recVcpu} vCPU`;
      document.getElementById("vps-spec-ram").textContent = `${recRam} GB`;
      document.getElementById("vps-spec-disk").textContent = `${recDisk} GB`;
      document.getElementById("vps-spec-db").textContent = dbLabel;

      // Disk warning callout
      const diskWarnEl = document.getElementById("vps-disk-warn");
      const monthsToFill40 = unprunedYearGb > 0 ? (26 / (unprunedYearGb / 12)) : 99;
      diskWarnEl.innerHTML =
        `<strong>Execution Log Storage Check:</strong> With <strong>${retention}-day pruning</strong> enabled, active execution logs require ~<strong>${retainedLogGb.toFixed(1)} GB</strong>. ` +
        `Without pruning, ${fmtNum(runs)} ${prof.label.toLowerCase()} runs/mo accumulate <strong>${unprunedYearGb.toFixed(0)} GB/year</strong>` +
        (monthsToFill40 < 12 ? ` — enough to fill a 40 GB root disk in ~<strong>${Math.max(0.5, monthsToFill40).toFixed(1)} months</strong>.` : `.`);

      // 5. Match 2026 Providers
      const opsLaborUsd = maintHours * hourlyRate;
      const paasLaborUsd = opsLaborUsd * 0.35; // Railway eliminates OS/Docker/SSL maintenance

      // Hetzner Cloud (EU)
      const hetzMatch = matchVpsTier(V.hetzner.tiers, recVcpu, recRam, recDisk);
      const hetzEur = hetzMatch.tier.monthlyEur * hetzMatch.count;
      const hetzInfra = hetzEur * P.eurToUsd;
      const hetzPlan = `${hetzMatch.count > 1 ? hetzMatch.count + "× " : ""}${hetzMatch.tier.label} (${hetzMatch.tier.vcpu * hetzMatch.count} vCPU / ${hetzMatch.tier.ramGb * hetzMatch.count} GB · €${hetzEur.toFixed(2)})`;

      // Hostinger KVM VPS
      const hostMatch = matchVpsTier(V.hostinger.tiers, recVcpu, recRam, recDisk);
      const hostUnitUsd = hostingerRate === "intro" ? hostMatch.tier.introUsd : hostMatch.tier.renewalUsd;
      const hostInfra = hostUnitUsd * hostMatch.count;
      const hostRateTag = hostingerRate === "intro" ? "24-mo intro" : "renewal";
      const hostPlan = `${hostMatch.count > 1 ? hostMatch.count + "× " : ""}${hostMatch.tier.label} (${hostMatch.tier.vcpu * hostMatch.count} vCPU / ${hostMatch.tier.ramGb * hostMatch.count} GB · ${hostRateTag})`;

      // DigitalOcean Basic Droplet
      const doMatch = matchVpsTier(V.digitalOcean.tiers, recVcpu, recRam, recDisk);
      const doInfra = doMatch.tier.monthlyUsd * doMatch.count;
      const doPlan = `${doMatch.count > 1 ? doMatch.count + "× " : ""}${doMatch.tier.label} (${doMatch.tier.vcpu * doMatch.count} vCPU / ${doMatch.tier.ramGb * doMatch.count} GB SSD)`;

      // Railway Usage-Based PaaS
      const rw = V.railway;
      const rwResidentRam = Math.max(1.25, rawPeakRam * 0.72);
      const rwAvgVcpu = Math.min(recVcpu, Math.max(0.10, (runs * prof.avgSec) / 2592000 * 1.8));
      const rwVolGb = Math.max(5, Math.ceil(retainedLogGb * 1.5 + 3));
      const rwEgressGb = Math.max(1, (runs * prof.logKb * 1.2) / (1024 * 1024));
      const rwUsage = rwResidentRam * rw.ramPerGbMonth + rwAvgVcpu * rw.vcpuPerMonth + rwVolGb * rw.storagePerGbMonth + rwEgressGb * rw.egressPerGb;
      const rwIsPro = runs >= 10000 || isQueue;
      const rwFloor = rwIsPro ? rw.proFloor : rw.hobbyFloor;
      const rwInfra = Math.max(rwFloor, rwUsage);
      const rwPlan = `${rwIsPro ? "Pro ($20 floor)" : "Hobby ($5 floor)"} · ~${rwResidentRam.toFixed(1)} GB RAM + ${rwAvgVcpu.toFixed(2)} avg vCPU`;

      // Managed Benchmark 1: n8n Cloud (Annual)
      const n8nMatch = matchTier(P.n8nCloud.tiers, runs, "executions");
      const n8nInfra = n8nMatch.tier.annualEur * P.eurToUsd;
      const n8nPlan = `${n8nMatch.tier.label} (€${n8nMatch.tier.annualEur}/mo · ${fmtNum(n8nMatch.tier.executions)} exec${n8nMatch.custom ? "+" : ""})`;

      // Managed Benchmark 2: Make.com (Annual, assuming 6 modules/run)
      const makeEstCredits = runs * 6;
      const makePlanKey = makeEstCredits > 300000 ? "pro" : "solo";
      const makePlanObj = P.make.plans[makePlanKey];
      const makeMatch = matchTier(makePlanObj.tiers, makeEstCredits, "credits");
      const makeInfra = makeMatch.tier.annual;
      const makePlan = `${makePlanObj.label} (${fmtNum(makeMatch.tier.credits)} credits${makeMatch.custom ? "+" : ""} · ~6 mod/run)`;

      const items = [
        {
          id: "hetzner",
          name: "Hetzner Cloud (EU)",
          kind: "vps",
          infra: hetzInfra,
          labor: opsLaborUsd,
          custom: hetzMatch.cluster,
          plan: hetzPlan,
          meta: `Self-hosted · ${hetzMatch.tier.diskGb * hetzMatch.count} GB NVMe · 20 TB`,
          cta: L.hetzner
        },
        {
          id: "hostinger",
          name: "Hostinger KVM VPS",
          kind: "vps",
          infra: hostInfra,
          labor: opsLaborUsd,
          custom: hostMatch.cluster,
          plan: hostPlan,
          meta: `1-click n8n Docker · ${hostMatch.tier.diskGb * hostMatch.count} GB NVMe`,
          cta: L.hostingerVps
        },
        {
          id: "digitalOcean",
          name: "DigitalOcean Droplet",
          kind: "vps",
          infra: doInfra,
          labor: opsLaborUsd,
          custom: doMatch.cluster,
          plan: doPlan,
          meta: `Global regions · ${doMatch.tier.diskGb * doMatch.count} GB SSD`,
          cta: L.digitalOcean
        },
        {
          id: "railway",
          name: "Railway (Managed PaaS)",
          kind: "paas",
          infra: rwInfra,
          labor: paasLaborUsd,
          custom: false,
          plan: rwPlan,
          meta: `Zero Linux admin · Usage-metered 24/7`,
          cta: L.railway
        },
        {
          id: "n8nCloud",
          name: "n8n Cloud (Managed)",
          kind: "managed",
          infra: n8nInfra,
          labor: 0,
          custom: n8nMatch.custom,
          plan: n8nPlan,
          meta: `Zero ops labor · ${n8nMatch.custom ? "Exceeds 50k tier (Enterprise)" : "Managed upgrades & SSL"}`,
          cta: L.n8nCloud
        },
        {
          id: "make",
          name: "Make.com (Managed)",
          kind: "managed",
          infra: makeInfra,
          labor: 0,
          custom: makeMatch.custom,
          plan: makePlan,
          meta: `Zero ops labor · Est. ${fmtNum(makeEstCredits)} credits/mo`,
          cta: L.make
        }
      ];

      const getDisplayCost = (item) => (costView === "tco" ? item.infra + item.labor : item.infra);

      const eligible = items.filter((i) => !i.custom);
      const bestOverall = (eligible.length ? eligible : items).reduce((a, b) => (getDisplayCost(a) <= getDisplayCost(b) ? a : b));
      const vpsOnly = items.filter((i) => i.kind === "vps");
      const bestVps = vpsOnly.reduce((a, b) => (a.infra <= b.infra ? a : b));
      const maxCost = Math.max(...items.map(getDisplayCost), 1);

      const archSubEl = document.getElementById("vps-arch-sub");
      if (costView === "tco") {
        archSubEl.textContent = `Lowest Full TCO (incl. ${maintHours}h × $${hourlyRate}/hr ops labor): ${bestOverall.name} at ~${fmtMoney(getDisplayCost(bestOverall))}/mo.`;
      } else {
        archSubEl.textContent = `Lowest VPS invoice: ${bestVps.name} at ${fmtMoney(bestVps.infra)}/mo (or ${fmtMoney(bestVps.infra + opsLaborUsd)}/mo including ${maintHours}h/mo ops labor).`;
      }

      // Render provider cards
      const cardsEl = document.getElementById("vps-provider-cards");
      cardsEl.innerHTML = items.map((item) => {
        const displayCost = getDisplayCost(item);
        const isWinner = item.id === bestOverall.id;
        const badgeHtml = isWinner
          ? `<span class="badge badge-green">${costView === "tco" ? "Lowest TCO" : "Lowest Infra"}</span>`
          : item.kind === "managed"
          ? `<span class="badge badge-amber">${item.custom ? "Enterprise+" : "Zero Ops"}</span>`
          : `<span class="badge badge-slate">${item.kind === "paas" ? "Managed PaaS" : "Self-Hosted"}</span>`;
        const linkObj = item.cta || { label: "View pricing", url: "#" };
        const relAttr = linkObj.isAffiliate ? 'rel="sponsored noopener noreferrer"' : 'rel="noopener noreferrer"';
        const btnClass = isWinner ? "btn btn-green btn-sm" : "btn btn-secondary btn-sm";
        const laborLine = costView === "tco" && item.labor > 0
          ? `<div class="control-hint" style="margin-top:2px;">Infra ${fmtMoney(item.infra)} + Ops labor ${fmtMoney(item.labor)}</div>`
          : "";
        return `
          <div class="platform-card ${isWinner ? "winner" : ""}">
            <div>
              <div class="platform-head">
                <span class="platform-name">${item.name}</span>
                ${badgeHtml}
              </div>
              <div class="price-figure" style="margin-top:10px;">${fmtMoney(displayCost)}${item.custom ? "+" : ""} <span class="price-unit">/mo</span></div>
              ${laborLine}
              <div class="meta-line" style="margin-top:6px;">${item.meta}</div>
              <div class="control-hint">${item.plan}</div>
            </div>
            <a href="${linkObj.url}" target="_blank" ${relAttr} class="${btnClass}">${linkObj.label} &rarr;</a>
          </div>
        `;
      }).join("");

      // Render bar chart
      const barsEl = document.getElementById("vps-bars");
      barsEl.innerHTML = items.map((item) => {
        const cost = getDisplayCost(item);
        const pct = Math.max(4, Math.round((cost / maxCost) * 100));
        const fillClass = item.id === bestOverall.id ? "best" : (cost === maxCost && maxCost > 50 ? "high" : "");
        return `
          <div class="bar-row">
            <span>${item.name.replace(" (Managed)", "").replace(" (Managed PaaS)", "")}</span>
            <div class="bar-track"><div class="bar-fill ${fillClass}" style="width:${pct}%"></div></div>
            <span class="bar-val">${fmtMoney(cost)}${item.custom ? "+" : ""}</span>
          </div>
        `;
      }).join("");

      // Generate tailored production .env snippet
      const maxOldSpaceMb = Math.min(8192, Math.max(1536, Math.round((recRam * 1024 * (isQueue ? 0.35 : 0.55)) / 256) * 256));
      const pruneMaxCount = Math.min(50000, Math.max(5000, Math.round(retainedRuns / 1000) * 1000));
      const envLines = [
        `# Tailored n8n Production Config — ${archLabel}`,
        `# Target VPS: ${recVcpu} vCPU / ${recRam} GB RAM / ${recDisk} GB NVMe`,
        `N8N_ENCRYPTION_KEY=replace-with-32-char-random-hex`,
        `NODE_OPTIONS=--max-old-space-size=${maxOldSpaceMb}`,
        `EXECUTIONS_DATA_PRUNE=true`,
        `EXECUTIONS_DATA_MAX_AGE=${retention * 24}`,
        `EXECUTIONS_DATA_PRUNE_MAX_COUNT=${pruneMaxCount}`,
        `EXECUTIONS_DATA_SAVE_ON_ERROR=all`,
        `EXECUTIONS_DATA_SAVE_ON_SUCCESS=${runs >= 50000 ? "none" : "all"}`
      ];
      if (usePostgres) {
        envLines.push(
          `DB_TYPE=postgresdb`,
          `DB_POSTGRESDB_HOST=postgres`,
          `DB_POSTGRESDB_PORT=5432`,
          `DB_POSTGRESDB_DATABASE=n8n`,
          `DB_POSTGRESDB_USER=n8n`,
          `DB_POSTGRESDB_PASSWORD=replace-with-strong-password`
        );
      } else {
        envLines.push(`DB_TYPE=sqlite`);
      }
      if (isQueue) {
        envLines.push(
          `EXECUTIONS_MODE=queue`,
          `QUEUE_BULL_REDIS_HOST=redis`,
          `QUEUE_BULL_REDIS_PORT=6379`,
          `# Run 1 main container:   n8n start`,
          `# Run ${workerCount} worker container(s): n8n worker --concurrency=${prof.workerConc}`
        );
      } else {
        envLines.push(
          `EXECUTIONS_MODE=regular`,
          `N8N_CONCURRENCY_PRODUCTION_LIMIT=${Math.max(5, concurrency)}`
        );
      }
      if (payload === "heavy") {
        envLines.push(`N8N_DEFAULT_BINARY_DATA_MODE=filesystem`);
      }
      document.getElementById("vps-env-output").textContent = envLines.join("\n");

      // Transparent math panel
      const mathEl = document.getElementById("vps-math");
      if (mathEl) {
        mathEl.innerHTML = `
          <ul>
            <li><strong>Peak Memory Budget:</strong> OS/Docker (${osDockerRam.toFixed(2)} GB) + Main (${mainRam.toFixed(2)} GB)${isQueue ? ` + ${workerCount} Worker base (${workerBaseRam.toFixed(2)} GB)` : ""} + Burst (${concurrency} &times; ${Math.round(prof.ramGb * 1000)} MB = ${burstRam.toFixed(2)} GB) + DB (${dbRam.toFixed(2)} GB)${isQueue ? ` + Redis (${redisRam.toFixed(2)} GB)` : ""} = <strong>${rawPeakRam.toFixed(2)} GB raw</strong> &times; 1.35 headroom = <strong>${bufferedRam.toFixed(2)} GB &rarr; ${recRam} GB VPS</strong>.</li>
            <li><strong>Peak vCPU Budget:</strong> Control/DB baseline (${baseCpu.toFixed(2)}) + Burst (${concurrency} &times; ${prof.cpu} = ${(concurrency * prof.cpu).toFixed(2)}) = <strong>${rawCpu.toFixed(2)} vCPU &rarr; ${recVcpu} vCPU tier</strong>.</li>
            <li><strong>Disk &amp; Log Retention:</strong> ${fmtNum(retainedRuns)} retained runs (${retention}d) &times; ${prof.logKb} KB &times; 1.6 PG overhead = <strong>${retainedLogGb.toFixed(2)} GB active logs</strong> + 14 GB OS/Docker + backup headroom &rarr; <strong>${recDisk} GB min NVMe</strong>.</li>
            <li><strong>Railway Usage Estimate:</strong> ~${rwResidentRam.toFixed(2)} GB resident RAM (&times;$10) + ~${rwAvgVcpu.toFixed(2)} avg active vCPU (&times;$20) + ${rwVolGb} GB volume (&times;$0.15) + ${rwEgressGb.toFixed(1)} GB egress (&times;$0.05) = ${fmtMoney(rwUsage)} (floor ${fmtMoney(rwFloor)}). Railway ops labor weighted at 35% of raw VPS labor (no Linux/SSL admin).</li>
            <li><strong>Ops Labor TCO:</strong> ${maintHours} hrs/mo &times; $${hourlyRate}/hr = <strong>${fmtMoney(opsLaborUsd)}/mo</strong> added to self-hosted VPS tiers in Full TCO mode ($0 added to n8n Cloud and Make.com).</li>
          </ul>
        `;
      }
    }

    runsEl.addEventListener("input", () => { state.runs = Number(runsEl.value); compute(); });
    concEl.addEventListener("input", () => { state.concurrency = Number(concEl.value); compute(); });
    payloadEl.addEventListener("change", () => { state.payload = payloadEl.value; compute(); });
    retentionEl.addEventListener("change", () => { state.retention = Number(retentionEl.value); compute(); });
    maintHrsEl.addEventListener("input", () => { state.maintHours = Math.max(0, Number(maintHrsEl.value) || 0); compute(); });
    hourlyRateEl.addEventListener("input", () => { state.hourlyRate = Math.max(0, Number(hourlyRateEl.value) || 0); compute(); });

    archBtns.forEach((b) => b.addEventListener("click", () => {
      state.archMode = b.dataset.archMode;
      syncButtons();
      compute();
    }));

    hostingerBtns.forEach((b) => b.addEventListener("click", () => {
      state.hostingerRate = b.dataset.hostingerRate;
      syncButtons();
      compute();
    }));

    costViewBtns.forEach((b) => b.addEventListener("click", () => {
      state.costView = b.dataset.costView;
      syncButtons();
      compute();
    }));

    if (copyLinkBtn) {
      copyLinkBtn.addEventListener("click", () => {
        const url = new URL(window.location.href);
        url.searchParams.set("runs", state.runs);
        url.searchParams.set("conc", state.concurrency);
        url.searchParams.set("payload", state.payload);
        url.searchParams.set("ret", state.retention);
        url.searchParams.set("arch", state.archMode);
        url.searchParams.set("hrate", state.hostingerRate);
        url.searchParams.set("view", state.costView);
        url.searchParams.set("mhrs", state.maintHours);
        url.searchParams.set("rate", state.hourlyRate);
        navigator.clipboard.writeText(url.toString()).then(() => {
          const orig = copyLinkBtn.textContent;
          copyLinkBtn.textContent = "Sizing URL Copied!";
          setTimeout(() => { copyLinkBtn.textContent = orig; }, 2000);
        });
      });
    }

    syncButtons();
    compute();
  }

  /* ------------------------------------------------------------------
   * 4C. Agency Multi-Client Automation Margin Calculator
   * ------------------------------------------------------------------ */
  function initAgencyMarginCalculator() {
    const root = document.getElementById("agency-margin-calculator");
    if (!root || !window.STACKLEDGER_PRICING || !window.STACKLEDGER_PRICING.vpsProviders) return;

    const P = window.STACKLEDGER_PRICING;
    const L = window.STACKLEDGER_LINKS || {};
    const hetzTiers = P.vpsProviders.hetzner.tiers;

    const clientsEl = document.getElementById("ag-clients");
    const retainerEl = document.getElementById("ag-retainer");
    const runsEl = document.getElementById("ag-runs");
    const stepsEl = document.getElementById("ag-steps");
    const pollingEl = document.getElementById("ag-polling");
    const supportHrsEl = document.getElementById("ag-support-hrs");
    const hourlyCostEl = document.getElementById("ag-hourly-cost");
    const llmSpendEl = document.getElementById("ag-llm-spend");
    const billingBtns = root.querySelectorAll("[data-ag-billing]");
    const payerBtns = root.querySelectorAll("[data-ag-payer]");
    const isolationBtns = root.querySelectorAll("[data-ag-isolation]");
    const copyLinkBtn = document.getElementById("ag-copy-link");
    const copySummaryBtn = document.getElementById("ag-copy-summary");

    const fmtSignedMoney = (n) => {
      if (!Number.isFinite(n)) return "Custom";
      const abs = Math.abs(n);
      const formatted = "$" + abs.toLocaleString("en-US", { minimumFractionDigits: abs < 100 ? 2 : 0, maximumFractionDigits: abs < 100 ? 2 : 0 });
      return n < 0 ? "-" + formatted : formatted;
    };

    const fmtExactMoney = (n) => {
      if (!Number.isFinite(n)) return "Custom";
      const abs = Math.abs(n);
      const formatted = "$" + abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return n < 0 ? "-" + formatted : formatted;
    };

    function estimateScaledTier(tiers, usage, unitKey, rateKey) {
      for (const tier of tiers) {
        if (usage <= tier[unitKey]) {
          return { tier, cost: tier[rateKey], custom: false };
        }
      }
      const top = tiers[tiers.length - 1];
      const cost = (usage / top[unitKey]) * top[rateKey];
      return { tier: top, cost, custom: true };
    }

    function pickHetznerForRuns(monthlyRuns) {
      // Maps aggregate monthly runs to Hetzner Cloud EU CX tiers (verified Dec 2026)
      if (monthlyRuns <= 20000) return { tier: hetzTiers[0], count: 1, eur: hetzTiers[0].monthlyEur };
      if (monthlyRuns <= 100000) return { tier: hetzTiers[1], count: 1, eur: hetzTiers[1].monthlyEur };
      if (monthlyRuns <= 350000) return { tier: hetzTiers[2], count: 1, eur: hetzTiers[2].monthlyEur };
      const count = Math.max(1, Math.ceil(monthlyRuns / 1000000));
      return { tier: hetzTiers[3], count, eur: hetzTiers[3].monthlyEur * count };
    }

    const state = {
      clients: 10,
      retainer: 950,
      runs: 4000,
      steps: 7,
      polling: 1500,
      supportHrs: 2.0,
      hourlyCost: 60,
      llmSpend: 25,
      billing: "annual",
      payer: "agency",
      isolation: "shared"
    };

    const params = new URLSearchParams(window.location.search);
    if (params.has("clients")) state.clients = Math.min(40, Math.max(1, Number(params.get("clients")) || 10));
    if (params.has("retainer")) state.retainer = Math.min(4000, Math.max(250, Number(params.get("retainer")) || 950));
    if (params.has("runs")) state.runs = Math.min(25000, Math.max(500, Number(params.get("runs")) || 4000));
    if (params.has("steps")) state.steps = Math.min(20, Math.max(2, Number(params.get("steps")) || 7));
    if (params.has("polling")) state.polling = Math.min(20000, Math.max(0, Number(params.get("polling")) || 1500));
    if (params.has("shrs")) state.supportHrs = Math.min(20, Math.max(0, Number(params.get("shrs")) || 0));
    if (params.has("rate")) state.hourlyCost = Math.min(250, Math.max(0, Number(params.get("rate")) || 0));
    if (params.has("llm")) state.llmSpend = Math.min(1000, Math.max(0, Number(params.get("llm")) || 0));
    if (params.get("billing") === "monthly") state.billing = "monthly";
    if (params.get("payer") === "client") state.payer = "client";
    if (params.get("iso") === "dedicated") state.isolation = "dedicated";

    clientsEl.value = state.clients;
    retainerEl.value = state.retainer;
    runsEl.value = state.runs;
    stepsEl.value = state.steps;
    pollingEl.value = state.polling;
    supportHrsEl.value = state.supportHrs;
    hourlyCostEl.value = state.hourlyCost;
    llmSpendEl.value = state.llmSpend;

    let latestSummaryText = "";

    function syncButtons() {
      billingBtns.forEach((b) => b.classList.toggle("active", b.dataset.agBilling === state.billing));
      payerBtns.forEach((b) => b.classList.toggle("active", b.dataset.agPayer === state.payer));
      isolationBtns.forEach((b) => b.classList.toggle("active", b.dataset.agIsolation === state.isolation));
    }

    function compute() {
      const { clients, retainer, runs, steps, polling, supportHrs, hourlyCost, llmSpend, billing, payer, isolation } = state;
      const isAnnual = billing === "annual";
      const rateKey = isAnnual ? "annual" : "monthly";
      const eurRateKey = isAnnual ? "annualEur" : "monthlyEur";
      const agencyAbsorbs = payer === "agency";

      const grossRevenue = clients * retainer;
      const totalRuns = clients * runs;
      const clientZapTasks = runs * steps;
      const totalZapTasks = clients * clientZapTasks;
      const clientMakeCredits = runs * (steps + 1) + polling;
      const totalMakeCredits = clients * clientMakeCredits;

      const baseSupportHours = clients * supportHrs;
      const baseSupportLabor = baseSupportHours * hourlyCost;
      const totalLlmSpend = clients * llmSpend;
      const agencyLlmCost = agencyAbsorbs ? totalLlmSpend : 0;

      // 1. Zapier
      let zapPlatformTotal = 0;
      let zapPlanNote = "";
      let zapCustom = false;
      if (agencyAbsorbs) {
        const z = estimateScaledTier(P.zapier.plans.team.tiers, totalZapTasks, "tasks", rateKey);
        zapPlatformTotal = z.cost;
        zapCustom = z.custom;
        zapPlanNote = z.custom
          ? `Team Enterprise est. (${fmtNum(totalZapTasks)} tasks)`
          : `Team (${fmtNum(z.tier.tasks)} tasks pooled)`;
      } else {
        const z = clientZapTasks <= P.zapier.freeLimit
          ? { cost: 0, tier: { tasks: P.zapier.freeLimit }, custom: false }
          : estimateScaledTier(P.zapier.plans.solo.tiers, clientZapTasks, "tasks", rateKey);
        zapPlatformTotal = z.cost * clients;
        zapCustom = z.custom;
        zapPlanNote = z.cost === 0
          ? "Client Free tier ($0/client)"
          : `Client Pro (${fmtMoney(z.cost)}/client · ${fmtNum(z.tier.tasks)} tasks${z.custom ? "+" : ""})`;
      }

      // 2. Make.com
      let makePlatformTotal = 0;
      let makePlanNote = "";
      let makeCustom = false;
      if (agencyAbsorbs) {
        const m = estimateScaledTier(P.make.plans.team.tiers, totalMakeCredits, "credits", rateKey);
        makePlatformTotal = m.cost;
        makeCustom = m.custom;
        makePlanNote = m.custom
          ? `Teams Enterprise est. (${fmtNum(totalMakeCredits)} credits)`
          : `Teams (${fmtNum(m.tier.credits)} credits · ${clients} sub-teams)`;
      } else {
        const makePlanKey = clientMakeCredits > 300000 ? "pro" : "solo";
        const m = clientMakeCredits <= P.make.freeLimit
          ? { cost: 0, tier: { credits: P.make.freeLimit }, custom: false }
          : estimateScaledTier(P.make.plans[makePlanKey].tiers, clientMakeCredits, "credits", rateKey);
        makePlatformTotal = m.cost * clients;
        makeCustom = m.custom;
        makePlanNote = m.cost === 0
          ? "Client Free tier ($0/client)"
          : `Client ${P.make.plans[makePlanKey].label} (${fmtMoney(m.cost)}/client · ${fmtNum(m.tier.credits)} cr${m.custom ? "+" : ""})`;
      }

      // 3. n8n Cloud
      let n8nCloudTotal = 0;
      let n8nCloudNote = "";
      let n8nCloudCustom = false;
      if (agencyAbsorbs) {
        const n = estimateScaledTier(P.n8nCloud.tiers, totalRuns, "executions", eurRateKey);
        n8nCloudTotal = n.cost * P.eurToUsd;
        n8nCloudCustom = n.custom;
        n8nCloudNote = n.custom
          ? `Pro/Enterprise est. (${fmtNum(totalRuns)} execs)`
          : `${n.tier.label} (€${n.tier[eurRateKey]}/mo · ${fmtNum(n.tier.executions)} execs)`;
      } else {
        const n = estimateScaledTier(P.n8nCloud.tiers, runs, "executions", eurRateKey);
        const perClientUsd = n.cost * P.eurToUsd;
        n8nCloudTotal = perClientUsd * clients;
        n8nCloudCustom = n.custom;
        n8nCloudNote = `Client ${n.tier.label} (${fmtMoney(perClientUsd)}/client · ${fmtNum(n.tier.executions)} execs${n.custom ? "+" : ""})`;
      }

      // 4. n8n Self-Hosted (Hetzner EU CX baseline + honest DevOps/patching labor)
      let vpsPlatformTotal = 0;
      let vpsInfraHours = 0;
      let vpsPlanNote = "";
      if (isolation === "shared") {
        const h = pickHetznerForRuns(totalRuns);
        vpsPlatformTotal = h.eur * P.eurToUsd;
        vpsInfraHours = 1.5 + 0.15 * clients;
        vpsPlanNote = `1× Hetzner ${h.tier.label}${h.count > 1 ? ` (×${h.count})` : ""} (${h.tier.vcpu * h.count} vCPU / ${h.tier.ramGb * h.count} GB) · +${vpsInfraHours.toFixed(1)}h ops`;
      } else {
        const h = pickHetznerForRuns(runs);
        const perClientVps = h.eur * P.eurToUsd;
        vpsPlatformTotal = perClientVps * clients;
        vpsInfraHours = 0.35 * clients;
        vpsPlanNote = `${clients}× Hetzner ${h.tier.label} (${fmtMoney(perClientVps)}/client) · +${vpsInfraHours.toFixed(1)}h ops`;
      }
      const vpsInfraLabor = vpsInfraHours * hourlyCost;

      const stacks = [
        {
          id: "zapier",
          name: "Zapier Team",
          platformTotal: zapPlatformTotal,
          infraHours: 0,
          infraLabor: 0,
          custom: zapCustom,
          plan: zapPlanNote,
          usageLabel: `${fmtNum(totalZapTasks)} tasks/mo`,
          cta: L.zapier
        },
        {
          id: "make",
          name: "Make.com Teams",
          platformTotal: makePlatformTotal,
          infraHours: 0,
          infraLabor: 0,
          custom: makeCustom,
          plan: makePlanNote,
          usageLabel: `${fmtNum(totalMakeCredits)} credits/mo`,
          cta: L.make
        },
        {
          id: "n8nCloud",
          name: "n8n Cloud",
          platformTotal: n8nCloudTotal,
          infraHours: 0,
          infraLabor: 0,
          custom: n8nCloudCustom,
          plan: n8nCloudNote,
          usageLabel: `${fmtNum(totalRuns)} execs/mo`,
          cta: L.n8nCloud
        },
        {
          id: "n8nVps",
          name: isolation === "shared" ? "n8n Self-Hosted (Shared)" : "n8n Self-Hosted (Per-Client)",
          platformTotal: vpsPlatformTotal,
          infraHours: vpsInfraHours,
          infraLabor: vpsInfraLabor,
          custom: false,
          plan: vpsPlanNote,
          usageLabel: `Unlimited* (${fmtNum(totalRuns)} runs)`,
          cta: L.hetzner || L.hostingerVps
        }
      ].map((s) => {
        const agencyPlatformCost = agencyAbsorbs ? s.platformTotal : 0;
        const clientDirectToolCost = agencyAbsorbs ? 0 : (s.platformTotal + totalLlmSpend) / clients;
        const totalHours = baseSupportHours + s.infraHours;
        const totalLabor = baseSupportLabor + s.infraLabor;
        const totalAgencyCost = agencyPlatformCost + agencyLlmCost + totalLabor;
        const netProfit = grossRevenue - totalAgencyCost;
        const netMarginPct = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;
        const profitPerClient = netProfit / clients;
        const effectiveHourly = totalHours > 0 ? (grossRevenue - agencyPlatformCost - agencyLlmCost) / totalHours : 0;
        const clientTotalTco = retainer + clientDirectToolCost;
        return {
          ...s,
          agencyPlatformCost,
          clientDirectToolCost,
          totalHours,
          totalLabor,
          totalAgencyCost,
          netProfit,
          netMarginPct,
          profitPerClient,
          effectiveHourly,
          clientTotalTco
        };
      });

      const bestStack = stacks.reduce((a, b) => (a.netProfit >= b.netProfit ? a : b));
      const managedStacks = stacks.filter((s) => s.id !== "n8nVps");
      const bestManaged = managedStacks.reduce((a, b) => (a.netProfit >= b.netProfit ? a : b));
      const zapStack = stacks[0];
      const makeStack = stacks[1];
      const annualLiftVsZap = (bestStack.netProfit - zapStack.netProfit) * 12;

      // Update slider display values
      document.getElementById("val-ag-clients").textContent = clients + (clients === 1 ? " client" : " clients");
      document.getElementById("val-ag-retainer").textContent = fmtMoney(retainer) + " / mo";
      document.getElementById("val-ag-runs").textContent = fmtNum(runs) + " / client";
      document.getElementById("val-ag-steps").textContent = steps + " actions";
      document.getElementById("val-ag-polling").textContent = fmtNum(polling) + " polls";

      // Update top highlight banner
      document.getElementById("ag-top-label").textContent = agencyAbsorbs
        ? `Highest Net Profit Stack: ${bestStack.name}`
        : `Client-Paid Mode · Best Agency Net Profit: ${bestStack.name}`;
      document.getElementById("ag-top-profit").textContent = `${fmtSignedMoney(bestStack.netProfit)} / mo (${bestStack.netMarginPct.toFixed(1)}% margin)`;
      if (agencyAbsorbs) {
        document.getElementById("ag-top-sub").textContent =
          `${fmtSignedMoney(bestStack.netProfit * 12)}/yr net profit across ${clients} clients` +
          (annualLiftVsZap > 0
            ? ` — +${fmtMoney(annualLiftVsZap)}/yr more profit than Zapier Team (Make.com Teams saves ${fmtMoney(Math.max(0, (makeStack.netProfit - zapStack.netProfit) * 12))}/yr with zero server ops).`
            : `.`);
      } else {
        const clientSav = zapStack.clientTotalTco - bestManaged.clientTotalTco;
        document.getElementById("ag-top-sub").textContent =
          `Clients pay software directly, so your managed margin is ${bestManaged.netMarginPct.toFixed(1)}% (${fmtSignedMoney(bestManaged.netProfit)}/mo). ` +
          `Moving clients from Zapier to ${bestManaged.name} lowers their direct bill by ~${fmtMoney(Math.max(0, clientSav))}/client/mo.`;
      }

      // KPI strip
      document.getElementById("ag-kpi-rev").textContent = fmtMoney(grossRevenue);
      document.getElementById("ag-kpi-volume").textContent = fmtNum(totalRuns) + " runs";
      document.getElementById("ag-kpi-margin").textContent = bestStack.netMarginPct.toFixed(1) + "%";
      document.getElementById("ag-kpi-perclient").textContent = fmtSignedMoney(bestStack.profitPerClient);

      // SUL compliance & ops callout
      const sulEl = document.getElementById("ag-sul-callout");
      if (isolation === "shared") {
        sulEl.innerHTML =
          `<strong>n8n Sustainable Use License (SUL) Check — Shared Agency Server:</strong> Permitted for building &amp; running client automations on your own server as long as clients receive <em>outputs only</em> (no client logins to edit workflows). ` +
          `Includes <strong>${vpsInfraHours.toFixed(1)} hrs/mo</strong> (${fmtMoney(vpsInfraLabor)}/mo) of server patching, backup, and credential hygiene labor.`;
      } else {
        sulEl.innerHTML =
          `<strong>Dedicated VPS Per Client Isolation:</strong> Deploys <strong>${clients} isolated Hetzner servers</strong> so each client owns their execution data &amp; credentials (clients may also log into their own internal n8n server under SUL). ` +
          `Adds <strong>${vpsInfraHours.toFixed(1)} hrs/mo</strong> (${fmtMoney(vpsInfraLabor)}/mo) of multi-server maintenance overhead.`;
      }

      // Platform cards
      const cardsEl = document.getElementById("ag-cards");
      cardsEl.innerHTML = stacks.map((s) => {
        const isBest = s.id === bestStack.id;
        const isBestManaged = s.id === bestManaged.id;
        let badgeHtml = `<span class="badge badge-slate">${s.netMarginPct.toFixed(1)}% Net</span>`;
        if (s.netProfit < 0) {
          badgeHtml = `<span class="badge badge-amber">Negative Margin</span>`;
        } else if (isBest) {
          badgeHtml = `<span class="badge badge-green">Highest Profit · ${s.netMarginPct.toFixed(1)}%</span>`;
        } else if (isBestManaged && s.id !== bestStack.id) {
          badgeHtml = `<span class="badge badge-green">Best Managed · ${s.netMarginPct.toFixed(1)}%</span>`;
        }
        const linkObj = s.cta || { label: "Explore", url: "#" };
        const relAttr = linkObj.isAffiliate ? 'rel="sponsored noopener noreferrer"' : 'rel="noopener noreferrer"';
        const btnClass = isBest || (s.id === "make" && isBestManaged) ? "btn btn-green btn-sm" : "btn btn-secondary btn-sm";
        const perClientPlatform = s.agencyPlatformCost / clients;
        const perClientLabor = s.totalLabor / clients;
        return `
          <div class="platform-card ${isBest ? "winner" : ""}">
            <div>
              <div class="platform-head">
                <span class="platform-name">${s.name}</span>
                ${badgeHtml}
              </div>
              <div class="price-figure" style="margin-top:10px;">${fmtSignedMoney(s.netProfit)} <span class="price-unit">/mo net</span></div>
              <div class="meta-line" style="margin-top:6px;">
                ${fmtSignedMoney(s.profitPerClient)}/client profit &middot; ${s.effectiveHourly > 0 ? fmtMoney(s.effectiveHourly) + "/hr eff." : "—"}
              </div>
              <div class="control-hint">
                ${agencyAbsorbs
                  ? `COGS/client: ${fmtExactMoney(perClientPlatform)} platform + ${fmtExactMoney(llmSpend)} LLM + ${fmtExactMoney(perClientLabor)} labor`
                  : `Agency labor: ${fmtExactMoney(perClientLabor)}/client · Client pays ${fmtExactMoney(s.clientDirectToolCost)}/mo tools`}
              </div>
              <div class="control-hint">${s.plan}</div>
            </div>
            <a href="${linkObj.url}" target="_blank" ${relAttr} class="${btnClass}">${linkObj.label} &rarr;</a>
          </div>
        `;
      }).join("");

      // Net profit bar chart
      const maxProfit = Math.max(...stacks.map((s) => Math.max(0, s.netProfit)), 1);
      const barsEl = document.getElementById("ag-bars");
      barsEl.innerHTML = stacks.map((s) => {
        const pct = s.netProfit <= 0 ? 4 : Math.max(6, Math.round((s.netProfit / maxProfit) * 100));
        const isBest = s.id === bestStack.id;
        return `
          <div class="bar-row">
            <div class="bar-label">${s.name}</div>
            <div class="bar-track"><div class="bar-fill ${isBest ? "best" : ""}" style="width:${pct}%;"></div></div>
            <div class="bar-amount">${fmtSignedMoney(s.netProfit)}/mo (${s.netMarginPct.toFixed(0)}%)</div>
          </div>
        `;
      }).join("");

      // Detailed P&L table
      const tbodyEl = document.getElementById("ag-table-body");
      tbodyEl.innerHTML = stacks.map((s) => {
        const isBest = s.id === bestStack.id;
        return `
          <tr${isBest ? ' style="background:var(--green-bg);"' : ""}>
            <td><strong>${s.name}</strong><div class="control-hint" style="margin:2px 0 0;">${s.usageLabel}</div></td>
            <td class="num">${agencyAbsorbs ? fmtExactMoney(s.agencyPlatformCost) : "$0.00"}<div class="control-hint" style="margin:2px 0 0;">${agencyAbsorbs ? fmtExactMoney(s.agencyPlatformCost / clients) + "/cl" : "Client: " + fmtExactMoney(s.platformTotal / clients)}</div></td>
            <td class="num">${fmtExactMoney(agencyLlmCost)}</td>
            <td class="num">${fmtExactMoney(s.totalLabor)}<div class="control-hint" style="margin:2px 0 0;">${s.totalHours.toFixed(1)} hrs</div></td>
            <td class="num"><strong>${fmtExactMoney(s.netProfit)}</strong></td>
            <td class="num"><strong>${s.netMarginPct.toFixed(1)}%</strong></td>
            <td class="num">${fmtSignedMoney(s.netProfit * 12)}</td>
          </tr>
        `;
      }).join("");

      // Transparent math panel
      const mathEl = document.getElementById("ag-math");
      if (mathEl) {
        mathEl.innerHTML = `
          <ul>
            <li><strong>Agency Gross Revenue:</strong> ${clients} clients &times; ${fmtMoney(retainer)}/mo = <strong>${fmtMoney(grossRevenue)}/mo</strong> (${fmtMoney(grossRevenue * 12)}/yr).</li>
            <li><strong>Aggregate Monthly Volume:</strong> ${fmtNum(totalRuns)} n8n executions, ${fmtNum(totalZapTasks)} Zapier tasks (${runs} &times; ${steps} &times; ${clients}), and ${fmtNum(totalMakeCredits)} Make.com credits ((${runs} &times; ${steps + 1} + ${polling}) &times; ${clients}).</li>
            <li><strong>Base Client Support Labor:</strong> ${clients} clients &times; ${supportHrs} hrs &times; $${hourlyCost}/hr = <strong>${fmtExactMoney(baseSupportLabor)}/mo</strong>.</li>
            <li><strong>Self-Hosted n8n Ops Overhead:</strong> ${isolation === "shared"
              ? `1.5 base hrs + (0.15 &times; ${clients} clients) = <strong>${vpsInfraHours.toFixed(2)} extra hrs/mo</strong> (${fmtExactMoney(vpsInfraLabor)}/mo)`
              : `0.35 hrs &times; ${clients} isolated servers = <strong>${vpsInfraHours.toFixed(2)} extra hrs/mo</strong> (${fmtExactMoney(vpsInfraLabor)}/mo)`} for Docker updates, backups, and incident recovery.</li>
            <li><strong>Enterprise Extrapolation:</strong> Workloads above published self-serve caps (500k Zapier tasks, 800k Make Teams credits, 50k n8n Cloud executions) are scaled linearly from the top published tier rate and marked as Enterprise estimates.</li>
          </ul>
        `;
      }

      // Build copyable executive summary
      latestSummaryText = [
        `StackLedger Agency Automation Margin Summary (${P.lastVerified})`,
        `Clients: ${clients} | Retainer: ${fmtMoney(retainer)}/mo | Gross Revenue: ${fmtMoney(grossRevenue)}/mo`,
        `Workload/Client: ${fmtNum(runs)} runs, ${steps} actions, ${fmtNum(polling)} polls | Billing: ${billing} | Payer: ${agencyAbsorbs ? "Agency Absorbs" : "Client Pass-Through"}`,
        `Support Labor: ${supportHrs} hrs/client @ $${hourlyCost}/hr | LLM Spend: $${llmSpend}/client`,
        `---`,
        ...stacks.map((s) => `${s.name}: Net Profit ${fmtExactMoney(s.netProfit)}/mo (${s.netMarginPct.toFixed(1)}% margin) | Platform COGS ${fmtExactMoney(s.agencyPlatformCost)} | Labor ${fmtExactMoney(s.totalLabor)} | Annual Net ${fmtSignedMoney(s.netProfit * 12)}`),
        `---`,
        `Best Stack: ${bestStack.name} (${fmtSignedMoney(bestStack.netProfit * 12)}/yr net profit)`
      ].join("\n");
    }

    clientsEl.addEventListener("input", () => { state.clients = Number(clientsEl.value); compute(); });
    retainerEl.addEventListener("input", () => { state.retainer = Number(retainerEl.value); compute(); });
    runsEl.addEventListener("input", () => { state.runs = Number(runsEl.value); compute(); });
    stepsEl.addEventListener("input", () => { state.steps = Number(stepsEl.value); compute(); });
    pollingEl.addEventListener("input", () => { state.polling = Number(pollingEl.value); compute(); });
    supportHrsEl.addEventListener("input", () => { state.supportHrs = Math.max(0, Number(supportHrsEl.value) || 0); compute(); });
    hourlyCostEl.addEventListener("input", () => { state.hourlyCost = Math.max(0, Number(hourlyCostEl.value) || 0); compute(); });
    llmSpendEl.addEventListener("input", () => { state.llmSpend = Math.max(0, Number(llmSpendEl.value) || 0); compute(); });

    billingBtns.forEach((b) => b.addEventListener("click", () => {
      state.billing = b.dataset.agBilling;
      syncButtons();
      compute();
    }));

    payerBtns.forEach((b) => b.addEventListener("click", () => {
      state.payer = b.dataset.agPayer;
      syncButtons();
      compute();
    }));

    isolationBtns.forEach((b) => b.addEventListener("click", () => {
      state.isolation = b.dataset.agIsolation;
      syncButtons();
      compute();
    }));

    if (copyLinkBtn) {
      copyLinkBtn.addEventListener("click", () => {
        const url = new URL(window.location.href);
        url.searchParams.set("clients", state.clients);
        url.searchParams.set("retainer", state.retainer);
        url.searchParams.set("runs", state.runs);
        url.searchParams.set("steps", state.steps);
        url.searchParams.set("polling", state.polling);
        url.searchParams.set("shrs", state.supportHrs);
        url.searchParams.set("rate", state.hourlyCost);
        url.searchParams.set("llm", state.llmSpend);
        url.searchParams.set("billing", state.billing);
        url.searchParams.set("payer", state.payer);
        url.searchParams.set("iso", state.isolation);
        navigator.clipboard.writeText(url.toString()).then(() => {
          const orig = copyLinkBtn.textContent;
          copyLinkBtn.textContent = "Scenario URL Copied!";
          setTimeout(() => { copyLinkBtn.textContent = orig; }, 2000);
        });
      });
    }

    if (copySummaryBtn) {
      copySummaryBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(latestSummaryText).then(() => {
          const orig = copySummaryBtn.textContent;
          copySummaryBtn.textContent = "P&L Summary Copied!";
          setTimeout(() => { copySummaryBtn.textContent = orig; }, 2000);
        });
      });
    }

    syncButtons();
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
    initVpsSizingCalculator();
    initAgencyMarginCalculator();
    initPollingEstimator();
    initMigrationRoi();
    initCopyButtons();
    initVisualPolish();
  });
})();
