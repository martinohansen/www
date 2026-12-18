// A floating debug panel for testing the return strategies against other
// returns. It shows only when the page URL has ?debug. It reruns the model
// comparison whenever the plan changes, so the result is ready without a
// click. Its settings are not part of the plan code.
(function () {
  if (!new URLSearchParams(window.location.search).has("debug")) {
    return;
  }

  const STRATEGIES = [
    ["none", "Fast afkast"],
    ["declining", "Nedtrapning"],
    ["riskTent", "Obligationstelt"],
    ["securitiesLoan", "Lån i frie midler"],
  ];
  const BAND_COLORS = {
    none: "#3b6e8f",
    declining: "#8a6d1f",
    riskTent: "#2f7d4f",
    securitiesLoan: "#a8432f",
  };
  const kr = new Intl.NumberFormat("da-DK", {
    style: "currency",
    currency: "DKK",
    maximumFractionDigits: 0,
  });
  const compactKr = new Intl.NumberFormat("da-DK", {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const pct = new Intl.NumberFormat("da-DK", {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const decimal = new Intl.NumberFormat("da-DK", { maximumFractionDigits: 2 });
  const MODELS = [
    {
      test: "historical",
      label: "Historie fra FIRE",
      note: "Planlagt afkast før FIRE. Fra FIRE de historiske afkast, så niveauet kommer fra historien.",
    },
    {
      test: "centeredHistorical",
      label: "Centreret historie",
      note: "Bruges på resultatkortet. Dit planlagte afkast hvert år fra i dag plus det historiske års afvigelse fra gennemsnittet.",
    },
    {
      test: "centeredMonteCarlo",
      label: "Centreret Monte Carlo",
      note: "Dit planlagte afkast som median plus tilfældige udsving med historiens størrelse og sammenhæng.",
    },
  ];
  const SERIES_COLORS = { stocks: "#3b6e8f", bonds: "#2f7d4f", plan: "#1d2b24" };

  const style = document.createElement("style");
  style.textContent = `
    .debug-panel {
      background: color-mix(in srgb, var(--surface, #fff) var(--debug-cover, 80%), transparent);
      border: 1px solid var(--line, #ddd); border-radius: 12px;
      box-shadow: 0 8px 28px rgb(0 0 0 / 18%); box-sizing: border-box;
      color: var(--ink, #142321); font: 13px/1.4 system-ui, sans-serif;
      max-height: calc(100vh - 32px); max-width: calc(100vw - 32px);
      min-width: 320px; overflow: auto; position: fixed; resize: both;
      right: 16px; top: 16px; width: min(640px, calc(100vw - 32px)); z-index: 1000;
    }
    .debug-head {
      align-items: center; cursor: move; display: flex; gap: 8px;
      padding: 8px 10px 8px 14px; touch-action: none; user-select: none;
    }
    .debug-head strong { font-size: 13px; }
    .debug-head span { color: var(--muted, #666); flex: 1; font-size: 12px; }
    .debug-head label { align-items: center; color: var(--muted, #666); display: inline-flex; font-size: 12px; gap: 4px; }
    .debug-head input[type="range"] { width: 80px; }
    .debug-head button {
      background: transparent; border: 1px solid var(--line, #ccc); border-radius: 6px;
      color: inherit; cursor: pointer; font: 600 12px/1 system-ui, sans-serif;
      padding: 5px 8px;
    }
    .debug-body { padding: 0 14px 14px; }
    .debug-body[hidden] { display: none; }
    .debug-current td { font-weight: 600; }
    .debug-details > summary { cursor: pointer; font-weight: 600; margin-top: 12px; }
    .debug-panel h2 { font-size: 16px; margin: 0 0 4px; }
    .debug-panel h3 { font-size: 13px; margin: 16px 0 6px; }
    .debug-panel p { color: var(--muted, #666); margin: 0 0 8px; }
    .debug-grid {
      display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    }
    .debug-grid label { display: grid; gap: 2px; }
    .debug-grid input, .debug-panel select {
      border: 1px solid var(--line, #ccc); border-radius: 6px; font: inherit;
      padding: 5px 7px;
    }
    .debug-row { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; margin: 8px 0; }
    .debug-row label { align-items: center; display: inline-flex; gap: 4px; }
    .debug-button {
      background: var(--green, #2f7d4f); border: 0; border-radius: 6px; color: #fff;
      cursor: pointer; font: 600 13px/1 system-ui, sans-serif; padding: 9px 12px;
    }
    .debug-button[aria-pressed="true"] { outline: 2px solid #1d2b24; }
    .debug-status { min-height: 1.4em; }
    .debug-table-wrap { overflow-x: auto; }
    .debug-panel table { border-collapse: collapse; min-width: 0; width: 100%; }
    .debug-panel th, .debug-panel td {
      border-bottom: 1px solid var(--line, #eee); padding: 5px 6px;
      text-align: left; vertical-align: top;
    }
    .debug-panel th { font-weight: 600; white-space: nowrap; }
    .debug-chart svg { display: block; height: auto; width: 100%; }
    .debug-legend { display: flex; flex-wrap: wrap; gap: 12px; }
    .debug-legend span { align-items: center; display: inline-flex; gap: 4px; }
    .debug-legend i { border-radius: 2px; display: inline-block; height: 10px; width: 14px; }
    .debug-models td:first-child { white-space: nowrap; }
    .debug-model-notes { color: var(--muted, #666); font-size: 12px; margin: 6px 0 0; padding-left: 18px; }
  `;
  document.head.append(style);

  const panel = document.createElement("aside");
  panel.className = "debug-panel";
  panel.setAttribute("aria-label", "Debug af strategier");
  panel.innerHTML = `
    <div class="debug-head">
      <strong>Modeller</strong>
      <span id="debug-summary-status" aria-live="polite"></span>
      <label title="Gennemsigtighed">Gennemsigtig
        <input id="debug-see-through" type="range" min="0" max="90" step="5" value="20" />
      </label>
      <button type="button" id="debug-collapse" aria-expanded="true">Skjul</button>
    </div>
    <div class="debug-body" id="debug-body-wrap">
    <p id="debug-summary-note"></p>
    <div class="debug-table-wrap"><table class="debug-models"><thead><tr id="debug-summary-head"></tr></thead><tbody id="debug-summary-body"></tbody></table></div>
    <ul class="debug-model-notes" id="debug-model-notes"></ul>
    <details class="debug-details" id="debug-numbers">
    <summary>Tal og afkast</summary>
    <p id="debug-stats-status" aria-live="polite"></p>
    <div class="debug-table-wrap"><table><thead><tr>
      <th></th><th>Real</th><th>+ din inflation</th><th>Udsving</th><th>I modellen</th>
    </tr></thead><tbody id="debug-stats-body"></tbody></table></div>
    <p id="debug-stats-note"></p>
    <div class="debug-row">
      <label>Vis <select id="debug-returns-view">
        <option value="growth">Vækst af 1 kr.</option>
        <option value="annual">Årligt afkast</option>
      </select></label>
      <label>Del <select id="debug-returns-part">
        <option value="stocks">Aktier og forventet afkast</option>
        <option value="bonds">Obligationer og defensivt afkast</option>
      </select></label>
    </div>
    <p id="debug-returns-note"></p>
    <div class="debug-chart" id="debug-returns-chart"></div>
    <div class="debug-legend" id="debug-returns-legend"></div>
    </details>
    <details class="debug-details">
    <summary>Flere test og parametre</summary>
    <p>
      Testene bruger planen i formularen. Kursfald, Historisk og Monte Carlo
      giver planen andre afkast fra den FIRE-alder, testen undersøger.
      Afkastene rammer kun aktiedelen. Aktieandelen er (afkast −
      obligationsafkast) / (forventet afkast − obligationsafkast). De
      centrerede test giver udsving fra i dag omkring det planlagte afkast.
      Motoren kender hele forløbet på forhånd, så en mangel viser sig som et
      lavere forbrug i alle år.
    </p>
    <div class="debug-row">
      <button class="debug-button" type="button" data-test="crash">Kursfald</button>
      <button class="debug-button" type="button" data-test="historical">Historisk</button>
      <button class="debug-button" type="button" data-test="monteCarlo">Monte Carlo</button>
      <button class="debug-button" type="button" data-test="centeredHistorical">Centreret historie</button>
      <button class="debug-button" type="button" data-test="centeredMonteCarlo">Centreret Monte Carlo</button>
      <label><input type="checkbox" id="debug-auto" checked /> Kør igen, når noget ændres</label>
    </div>
    <p class="debug-status" id="debug-status" aria-live="polite"></p>
    <h3>Parametre</h3>
    <div class="debug-grid">
      <label>Kursfald i første FIRE-år (%)<input id="debug-crash" type="number" min="0" max="100" step="1" value="30" /></label>
      <label>Lavere aktieafkast fra FIRE (point)<input id="debug-lower" type="number" min="0" step="0.1" value="2" /></label>
      <label>Obligationsafkast (%)<input id="debug-bond" type="number" step="0.1" value="3" /></label>
      <label>Aktieudsving i ikke-centreret Monte Carlo (%)<input id="debug-volatility" type="number" min="0" step="1" value="16" /></label>
      <label>Monte Carlo-forløb<input id="debug-paths" type="number" min="10" step="100" value="500" /></label>
      <label>Startværdi for tilfældighed<input id="debug-seed" type="number" min="1" step="1" value="1" /></label>
      <label>Succesmål (%)<input id="debug-targets" type="text" value="50, 75, 90" /></label>
      <label>Historiske data<select id="debug-data">
        <option value="us">USA 1928–2023</option>
        <option value="world-1900" selected>Verden 1900–2020</option>
        <option value="world-1971">Verden 1971–2020</option>
      </select></label>
    </div>
    <div class="debug-row" id="debug-strategies"></div>
    <h3>Resultat</h3>
    <div class="debug-table-wrap"><table><thead><tr id="debug-head"></tr></thead><tbody id="debug-body"></tbody></table></div>
    <div id="debug-chart-section" hidden>
      <h3>Forløb fra den forventede FIRE-alder</h3>
      <div class="debug-row">
        <label>Vis <select id="debug-metric">
          <option value="wealth">Formue minus lån</option>
          <option value="spending">Årligt forbrug</option>
        </select></label>
        <label>Strategi <select id="debug-chart-strategy">
          <option value="all">Alle valgte</option>
          ${STRATEGIES.map(([key, label]) => `<option value="${key}"${key === "none" ? " selected" : ""}>${label}</option>`).join("")}
        </select></label>
      </div>
      <p>Båndet viser de midterste 80 % af forløbene. Den fulde linje er
      medianen. Den stiplede linje er planen med det forventede afkast.</p>
      <div class="debug-chart" id="debug-chart"></div>
      <div class="debug-legend" id="debug-legend"></div>
    </div>
    </details>
    </div>
  `;
  document.body.append(panel);
  // The browser's resize handle sits in the lower right corner. The panel is
  // placed from its left edge, so that corner follows the pointer.
  Object.assign(panel.style, {
    left: `${panel.getBoundingClientRect().left}px`,
    right: "auto",
  });

  const $ = (selector) => panel.querySelector(selector);
  const status = $("#debug-status");
  const strategyRow = $("#debug-strategies");
  strategyRow.innerHTML = STRATEGIES.map(
    ([key, label]) =>
      `<label><input type="checkbox" value="${key}" checked /> ${label}</label>`,
  ).join("");

  const workers = {};
  let jobId = 0;
  let activeTest = null;
  let lastResult = null;
  let lastStats = null;
  let debounceTimer = null;

  function percentValue(selector) {
    return Number($(selector).value) / 100;
  }

  const HISTORICAL_DATA = {
    us: { data: "us" },
    "world-1900": { data: "world", from: 1900 },
    "world-1971": { data: "world", from: 1971 },
  };

  function options() {
    return {
      ...HISTORICAL_DATA[$("#debug-data").value],
      crash: percentValue("#debug-crash"),
      lower: percentValue("#debug-lower"),
      bondReturn: percentValue("#debug-bond"),
      volatility: percentValue("#debug-volatility"),
      paths: Math.max(10, Math.round(Number($("#debug-paths").value))),
      seed: Math.max(1, Math.round(Number($("#debug-seed").value))),
      targets: $("#debug-targets")
        .value.split(/[,;\s]+/)
        .map(Number)
        .filter((value) => value > 0 && value <= 100)
        .map((value) => value / 100),
      strategies: [...strategyRow.querySelectorAll("input:checked")].map(
        (input) => input.value,
      ),
    };
  }

  function age(value) {
    return value === null ? "Ikke før pension" : `${value} år`;
  }

  function crashOutcome(outcome) {
    // The DKK currency format ends with "kr.", which also ends the sentence.
    const text = outcome.holds
      ? `Holder. Reserve ${kr.format(outcome.reserve)}`
      : `Forbruget falder ${pct.format(outcome.spendingCut)} i snit, ` +
        `laveste år ${kr.format(outcome.lowestSpending)}`;
    return outcome.forcedSales > 0
      ? `${text} Tvangssalg ${kr.format(outcome.forcedSales)}`
      : text;
  }

  function renderTable(test, rows, targets) {
    const pathTest = test !== "crash";
    const headers = pathTest
      ? [
          "Strategi",
          "Forventet FIRE",
          "Holder ved forventet FIRE",
          ...targets.map((target) => `FIRE ved ${pct.format(target)}`),
          "Forbruget falder ved fejl (median)",
          "Værste forløb",
          "Tvangssalg",
          test.endsWith("istorical") ? "Startår" : "Forløb",
        ]
      : [
          "Strategi",
          "Forventet FIRE",
          "Kursfald, samme plan",
          "Kursfald, ny plan",
          "Lavere afkast, samme plan",
          "Lavere afkast, ny plan",
        ];
    const cells = (row) => {
      if (!pathTest) {
        return row.crashKept
          ? [
              crashOutcome(row.crashKept),
              age(row.crashFireAge),
              crashOutcome(row.lowerKept),
              age(row.lowerFireAge),
            ]
          : [];
      }
      const worst = row.worst
        ? pct.format(row.worst.spendingCut) +
          (row.worst.label ? ` (${row.worst.label})` : "")
        : "–";
      return [
        pct.format(row.successRate),
        ...row.targetFireAges.map(({ fireAge }) => age(fireAge)),
        row.medianFailureCut === null ? "–" : pct.format(row.medianFailureCut),
        worst,
        pct.format(row.forcedSaleRate),
        String(row.paths),
      ];
    };
    $("#debug-head").replaceChildren(...headers.map((text) => element("th", text)));
    $("#debug-body").replaceChildren(
      ...rows.map((row) => {
        const tr = document.createElement("tr");
        tr.append(
          ...[row.label, age(row.expectedFireAge), ...cells(row)].map((text) =>
            element("td", text),
          ),
        );
        return tr;
      }),
    );
  }

  function renderChart() {
    const section = $("#debug-chart-section");
    const chartStrategy = $("#debug-chart-strategy").value;
    const rows = lastResult?.rows.filter(
      (row) =>
        row.bands && (chartStrategy === "all" || row.strategy === chartStrategy),
    );
    if (!rows?.length) {
      section.hidden = true;
      return;
    }
    section.hidden = false;
    const metric = $("#debug-metric").value;
    const width = 680;
    const height = 280;
    const margin = { top: 10, right: 12, bottom: 26, left: 56 };
    const series = rows.map((row) => ({
      row,
      points: row.bands[metric].map((band, index) => ({
        age: row.bands.startAge + index,
        ...band,
      })),
      expected:
        metric === "wealth"
          ? row.expectedPath.map(({ age, wealth }) => ({ age, value: wealth }))
          : [],
    }));
    const allPoints = series.flatMap(({ points }) => points);
    const minAge = Math.min(...allPoints.map((point) => point.age));
    const maxAge = Math.max(...allPoints.map((point) => point.age));
    const maxValue = Math.max(
      ...allPoints.map((point) => point.high),
      ...series.flatMap(({ expected }) => expected.map((point) => point.value)),
      metric === "spending" ? lastResult.desired : 0,
    );
    const x = (value) =>
      margin.left +
      ((value - minAge) / Math.max(1, maxAge - minAge)) *
        (width - margin.left - margin.right);
    const y = (value) =>
      height -
      margin.bottom -
      (Math.max(0, value) / (maxValue || 1)) *
        (height - margin.top - margin.bottom);
    const line = (points, key) =>
      points.map((point, index) => `${index ? "L" : "M"}${x(point.age)},${y(point[key])}`).join("");

    const ticks = [0, 0.25, 0.5, 0.75, 1].map((share) => share * maxValue);
    const parts = ticks.map(
      (value) =>
        `<line x1="${margin.left}" x2="${width - margin.right}" y1="${y(value)}" y2="${y(value)}" stroke="#e5e5e5" />` +
        `<text x="${margin.left - 6}" y="${y(value) + 4}" text-anchor="end" font-size="11" fill="#666">${compactKr.format(value)}</text>`,
    );
    for (let value = Math.ceil(minAge / 5) * 5; value <= maxAge; value += 5) {
      parts.push(
        `<text x="${x(value)}" y="${height - 8}" text-anchor="middle" font-size="11" fill="#666">${value}</text>`,
      );
    }
    if (metric === "spending") {
      parts.push(
        `<line x1="${margin.left}" x2="${width - margin.right}" y1="${y(lastResult.desired)}" y2="${y(lastResult.desired)}" stroke="#1d2b24" stroke-dasharray="4 3" />`,
      );
    }
    series.forEach(({ row, points, expected }) => {
      const color = BAND_COLORS[row.strategy];
      const area =
        points.map((point, index) => `${index ? "L" : "M"}${x(point.age)},${y(point.high)}`).join("") +
        [...points].reverse().map((point) => `L${x(point.age)},${y(point.low)}`).join("") +
        "Z";
      parts.push(`<path d="${area}" fill="${color}" fill-opacity="0.12" />`);
      parts.push(`<path d="${line(points, "median")}" fill="none" stroke="${color}" stroke-width="2" />`);
      if (expected.length) {
        parts.push(
          `<path d="${line(expected, "value")}" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="5 4" />`,
        );
      }
    });
    $("#debug-chart").innerHTML =
      `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Forløb pr. alder">${parts.join("")}</svg>`;
    $("#debug-legend").innerHTML =
      series
        .map(
          ({ row }) =>
            `<span><i style="background:${BAND_COLORS[row.strategy]}"></i>${row.label}</span>`,
        )
        .join("") +
      (metric === "spending"
        ? '<span><i style="background:#1d2b24"></i>Ønsket forbrug (stiplet)</span>'
        : "");
  }

  // Each channel has one worker. A new job on a channel stops the job that
  // runs there, so a slow test never shows a result for an old plan.
  function startJob(channel, test, currentOptions, statusNode, onResult) {
    let inputs;
    try {
      inputs = window.FireApp.readInputs();
    } catch (error) {
      statusNode.textContent = error.message;
      return;
    }
    workers[channel]?.terminate();
    const worker = new Worker("./scenario-worker.js?v=20261218-2");
    workers[channel] = worker;
    const currentJob = (jobId += 1);
    statusNode.textContent = "Beregner …";
    worker.addEventListener("message", ({ data }) => {
      if (data.jobId !== currentJob) {
        return;
      }
      if (data.type === "progress") {
        statusNode.textContent = `Beregner … ${pct.format(data.progress)}`;
        return;
      }
      worker.terminate();
      if (data.type === "error") {
        statusNode.textContent = data.message;
        return;
      }
      statusNode.textContent = `Beregnet på ${(data.milliseconds / 1000).toFixed(1).replace(".", ",")} s.`;
      onResult(data.rows, inputs);
    });
    worker.postMessage({
      jobId: currentJob,
      test,
      inputs,
      options: currentOptions,
      calculationTime: Date.now(),
    });
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  // The summary compares the models for every chosen strategy. Each model
  // runs in its own worker, so a fast model shows before a slow one.
  function runSummary() {
    const currentOptions = options();
    const inputs = safeInputs();
    if (!inputs) {
      return;
    }
    $("#debug-summary-status").textContent = "";
    const data = $("#debug-data");
    $("#debug-summary-note").textContent =
      `${data.options[data.selectedIndex].text}. Fed: strategien i formularen. ` +
      "Holder: andelen af forløb, hvor planen holder ved den forventede alder. " +
      "Procentkolonnerne: den tidligste alder, hvor planen holder i den andel af forløbene.";
    const valueCount = 3 + currentOptions.targets.length;
    $("#debug-summary-head").replaceChildren(
      ...["Strategi", "Model", "Forventet", "Holder", ...currentOptions.targets.map((target) => pct.format(target)), "Forløb"]
        .map((text) => element("th", text)),
    );
    $("#debug-model-notes").replaceChildren(
      ...MODELS.map((model) => {
        const item = element("li", `${model.label}: ${model.note} `);
        const time = element("span", "");
        item.append(time);
        model.time = time;
        return item;
      }),
    );
    const chosen = STRATEGIES.filter(([key]) => currentOptions.strategies.includes(key));
    const rows = new Map();
    $("#debug-summary-body").replaceChildren(
      ...chosen.flatMap(([strategy, label]) =>
        MODELS.map((model, index) => {
          const tr = document.createElement("tr");
          tr.classList.toggle("debug-current", strategy === inputs.returnStrategy);
          if (index === 0) {
            const name = element("td", label);
            name.rowSpan = MODELS.length;
            tr.append(name);
          }
          tr.append(element("td", model.label));
          const pending = element("td", "…");
          pending.colSpan = valueCount;
          tr.append(pending);
          rows.set(`${model.test}:${strategy}`, tr);
          return tr;
        }),
      ),
    );
    MODELS.forEach((model) => {
      startJob(
        `summary-${model.test}`,
        model.test,
        currentOptions,
        model.time,
        (results) => {
          model.time.textContent = `(${model.time.textContent.replace("Beregnet på ", "")})`;
          results.forEach((row) => {
            const tr = rows.get(`${model.test}:${row.strategy}`);
            tr.lastElementChild.remove();
            tr.append(
              ...[
                age(row.expectedFireAge),
                pct.format(row.successRate),
                ...row.targetFireAges.map(({ fireAge }) => age(fireAge)),
                String(row.paths),
              ].map((text) => element("td", text)),
            );
          });
        },
      );
    });
    startJob("stats", "stats", currentOptions, $("#debug-stats-status"), (stats, statInputs) => {
      lastStats = { stats, inputs: statInputs };
      $("#debug-stats-status").textContent = "";
      renderStats();
      renderReturnsChart();
    });
  }

  function safeInputs() {
    try {
      return window.FireApp.readInputs();
    } catch (error) {
      $("#debug-summary-status").textContent = error.message;
      return null;
    }
  }

  const withInflation = (real, inputs) => (1 + real) * (1 + inputs.inflationRate) - 1;

  function renderStats() {
    const { stats, inputs } = lastStats;
    const row = (label, values) => {
      const tr = document.createElement("tr");
      tr.append(element("th", label), ...values.map((text) => element("td", text)));
      return tr;
    };
    const defensive = ["declining", "riskTent"].includes(inputs.returnStrategy)
      ? `Dit defensive afkast: ${pct.format(inputs.defensiveReturnRate)}`
      : "Bruges ikke af strategien";
    $("#debug-stats-body").replaceChildren(
      row("Aktier", [
        pct.format(stats.stockStats.geometricMean),
        pct.format(withInflation(stats.stockStats.geometricMean, inputs)),
        pct.format(stats.stockStats.standardDeviation),
        `Dit forventede afkast: ${pct.format(inputs.returnRate)}`,
      ]),
      row("Obligationer", [
        pct.format(stats.bondStats.geometricMean),
        pct.format(withInflation(stats.bondStats.geometricMean, inputs)),
        pct.format(stats.bondStats.standardDeviation),
        defensive,
      ]),
    );
    $("#debug-stats-note").textContent =
      `${stats.firstYear}–${stats.firstYear + stats.stocks.length - 1}. ` +
      "Real: gennemsnitlig årlig vækst efter inflation (geometrisk). Udsving: standardafvigelse pr. år. " +
      `Din inflation er ${pct.format(inputs.inflationRate)}. ` +
      `Sammenhæng mellem aktie- og obligationsudsving: ${decimal.format(stats.logCorrelation)}. ` +
      `Omkostninger på ${pct.format(inputs.annualCostRate ?? 0)} trækkes fra alle afkast i alle modeller. ` +
      "Centreret historie bruger alle startår. Et forløb, der når det sidste år, fortsætter fra det første.";
  }

  // The chart shows the historical returns with the plan's inflation next to
  // the centered returns that the centered models put into the plan.
  function renderReturnsChart() {
    if (!lastStats) {
      return;
    }
    const { stats, inputs } = lastStats;
    const view = $("#debug-returns-view").value;
    const part = $("#debug-returns-part").value;
    const real = part === "stocks" ? stats.stocks : stats.bonds;
    const average = (part === "stocks" ? stats.stockStats : stats.bondStats).geometricMean;
    const planned = part === "stocks" ? inputs.returnRate : inputs.defensiveReturnRate;
    const historical = real.map((value) => withInflation(value, inputs));
    const centered = real.map((value) => (1 + planned) * ((1 + value) / (1 + average)) - 1);
    const years = real.map((_value, index) => stats.firstYear + index);
    const color = SERIES_COLORS[part];
    const plannedLabel = part === "stocks" ? "dit forventede afkast" : "dit defensive afkast";
    const growth = (returns) => {
      let value = 1;
      return [1, ...returns.map((rate) => (value *= 1 + rate))];
    };
    const series =
      view === "growth"
        ? [
            { label: "Historisk", values: growth(historical), opacity: 0.45 },
            { label: "Centreret", values: growth(centered), opacity: 1 },
            { label: `Fast ${plannedLabel}`, values: growth(real.map(() => planned)), dash: true },
          ]
        : [
            { label: "Historisk", values: historical, opacity: 0.45 },
            { label: "Centreret", values: centered, opacity: 1 },
            { label: `Fast ${plannedLabel}`, values: real.map(() => planned), dash: true },
          ];
    const xs = view === "growth" ? [years[0], ...years.map((year) => year + 1)] : years;
    $("#debug-returns-note").textContent =
      view === "growth"
        ? "Logaritmisk akse. Centreret vokser med dit afkast over hele perioden, men med historiens udsving undervejs."
        : `Centreret er hvert historisk år flyttet, så gennemsnittet bliver ${plannedLabel}.`;

    const width = 680;
    const height = 260;
    const margin = { top: 10, right: 12, bottom: 26, left: 56 };
    const transform = view === "growth" ? Math.log : (value) => value;
    const all = series.flatMap(({ values }) => values.map(transform));
    const low = Math.min(...all, view === "growth" ? 0 : -0.1);
    const high = Math.max(...all);
    const x = (year) =>
      margin.left + ((year - xs[0]) / (xs.at(-1) - xs[0])) * (width - margin.left - margin.right);
    const y = (value) =>
      height - margin.bottom -
      ((transform(value) - low) / (high - low || 1)) * (height - margin.top - margin.bottom);
    const parts = [];
    const ticks =
      view === "growth"
        ? Array.from({ length: Math.floor(high / Math.log(10)) + 1 }, (_v, index) => 10 ** index)
        : [-0.4, -0.2, 0, 0.2, 0.4, 0.6].filter((value) => value >= low && value <= high);
    ticks.forEach((value) => {
      parts.push(
        `<line x1="${margin.left}" x2="${width - margin.right}" y1="${y(value)}" y2="${y(value)}" stroke="#e5e5e5" />`,
        `<text x="${margin.left - 6}" y="${y(value) + 4}" text-anchor="end" font-size="11" fill="#666">${view === "growth" ? compactKr.format(value) : pct.format(value)}</text>`,
      );
    });
    for (let year = Math.ceil(xs[0] / 20) * 20; year <= xs.at(-1); year += 20) {
      parts.push(
        `<text x="${x(year)}" y="${height - 8}" text-anchor="middle" font-size="11" fill="#666">${year}</text>`,
      );
    }
    series.forEach(({ values, opacity = 1, dash }) => {
      const d = values.map((value, index) => `${index ? "L" : "M"}${x(xs[index])},${y(value)}`).join("");
      parts.push(
        `<path d="${d}" fill="none" stroke="${dash ? SERIES_COLORS.plan : color}" stroke-opacity="${opacity}" stroke-width="${dash ? 1.5 : 2}"${dash ? ' stroke-dasharray="5 4"' : ""} />`,
      );
    });
    $("#debug-returns-chart").innerHTML =
      `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Historiske og centrerede afkast">${parts.join("")}</svg>`;
    $("#debug-returns-legend").innerHTML = series
      .map(
        ({ label, opacity = 1, dash }) =>
          `<span><i style="background:${dash ? SERIES_COLORS.plan : color};opacity:${opacity}"></i>${label}</span>`,
      )
      .join("");
  }

  function run(test) {
    activeTest = test;
    panel.querySelectorAll("[data-test]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.test === test));
    });
    const currentOptions = options();
    startJob("details", test, currentOptions, status, (rows, inputs) => {
      lastResult = { test, rows, desired: inputs.desiredAnnualWithdrawal };
      renderTable(test, rows, currentOptions.targets);
      renderChart();
    });
  }

  function scheduleRerun() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      runSummary();
      if (activeTest && $("#debug-auto").checked && $(".debug-details").open) {
        run(activeTest);
      }
    }, 600);
  }

  const bodyWrap = $("#debug-body-wrap");
  const collapse = $("#debug-collapse");
  collapse.addEventListener("click", () => {
    bodyWrap.hidden = !bodyWrap.hidden;
    // A height set by resizing would keep a collapsed panel tall.
    panel.style.height = "";
    collapse.setAttribute("aria-expanded", String(!bodyWrap.hidden));
    collapse.textContent = bodyWrap.hidden ? "Vis" : "Skjul";
  });

  // Dragging the header moves the panel off the part of the page under test.
  // The panel moves with a transform once per frame and gets its new place
  // when the drag ends, so the page is not laid out on every pointer move.
  const head = $(".debug-head");
  head.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, input, label")) {
      return;
    }
    const box = panel.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    let shiftX = 0;
    let shiftY = 0;
    let frame = 0;
    head.setPointerCapture(event.pointerId);
    panel.style.willChange = "transform";
    const move = (moveEvent) => {
      shiftX = Math.min(Math.max(-box.left, moveEvent.clientX - startX), window.innerWidth - box.right);
      shiftY = Math.min(Math.max(-box.top, moveEvent.clientY - startY), window.innerHeight - 40 - box.top);
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        panel.style.transform = `translate(${shiftX}px, ${shiftY}px)`;
      });
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      Object.assign(panel.style, {
        left: `${box.left + shiftX}px`,
        top: `${box.top + shiftY}px`,
        transform: "",
        willChange: "",
      });
      head.removeEventListener("pointermove", move);
      head.removeEventListener("pointerup", stop);
      head.removeEventListener("pointercancel", stop);
    };
    head.addEventListener("pointermove", move);
    head.addEventListener("pointerup", stop);
    head.addEventListener("pointercancel", stop);
  });

  // The see-through setting is kept between visits.
  const seeThrough = $("#debug-see-through");
  const setSeeThrough = (value) => {
    seeThrough.value = value;
    panel.style.setProperty("--debug-cover", `${100 - Number(value)}%`);
  };
  setSeeThrough(localStorage.getItem("fire-debug-see-through") ?? seeThrough.value);
  seeThrough.addEventListener("input", () => {
    setSeeThrough(seeThrough.value);
    localStorage.setItem("fire-debug-see-through", seeThrough.value);
  });

  panel.querySelectorAll("[data-test]").forEach((button) => {
    button.addEventListener("click", () => run(button.dataset.test));
  });
  $("#debug-metric").addEventListener("change", renderChart);
  $("#debug-returns-view").addEventListener("change", renderReturnsChart);
  $("#debug-returns-part").addEventListener("change", renderReturnsChart);
  $("#debug-chart-strategy").addEventListener("change", renderChart);
  panel.addEventListener("change", (event) => {
    if (event.target.closest(".debug-grid, #debug-strategies")) {
      scheduleRerun();
    }
  });
  window.addEventListener("fireplanupdate", scheduleRerun);
  window.addEventListener("load", runSummary);
})();
