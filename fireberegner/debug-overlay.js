// A floating debug panel for testing the return strategies against other
// returns. It shows only when the page URL has ?debug. It reruns the
// historical test whenever the plan changes, so the result is ready without
// a click. Its settings are not part of the plan code.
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

  const style = document.createElement("style");
  style.textContent = `
    .debug-panel {
      background: color-mix(in srgb, var(--surface, #fff) 80%, transparent);
      border: 1px solid var(--line, #ddd); border-radius: 12px;
      bottom: 16px; box-shadow: 0 8px 28px rgb(0 0 0 / 18%); box-sizing: border-box;
      color: var(--ink, #142321); font: 13px/1.4 system-ui, sans-serif;
      max-height: calc(100vh - 32px); overflow-y: auto; position: fixed;
      right: 16px; width: min(560px, calc(100vw - 32px)); z-index: 1000;
    }
    .debug-head {
      align-items: center; cursor: move; display: flex; gap: 8px;
      padding: 8px 10px 8px 14px; touch-action: none; user-select: none;
    }
    .debug-head strong { font-size: 13px; }
    .debug-head span { color: var(--muted, #666); flex: 1; font-size: 12px; }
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
  `;
  document.head.append(style);

  const panel = document.createElement("aside");
  panel.className = "debug-panel";
  panel.setAttribute("aria-label", "Debug af strategier");
  panel.innerHTML = `
    <div class="debug-head">
      <strong>Historisk test</strong>
      <span id="debug-summary-status" aria-live="polite"></span>
      <button type="button" id="debug-collapse" aria-expanded="true">Skjul</button>
    </div>
    <div class="debug-body" id="debug-body-wrap">
    <p id="debug-summary-note"></p>
    <div class="debug-table-wrap"><table><thead><tr id="debug-summary-head"></tr></thead><tbody id="debug-summary-body"></tbody></table></div>
    <details class="debug-details">
    <summary>Flere test og parametre</summary>
    <p>
      Testene bruger planen i formularen. Planen går på FIRE ved den alder,
      testen undersøger, og får derefter andre afkast. Afkastene rammer kun
      aktiedelen. Aktieandelen er (afkast − obligationsafkast) / (forventet
      afkast − obligationsafkast). Motoren kender hele forløbet på forhånd, så
      en mangel viser sig som et lavere forbrug i alle år.
    </p>
    <div class="debug-row">
      <button class="debug-button" type="button" data-test="crash">Kursfald</button>
      <button class="debug-button" type="button" data-test="historical">Historisk</button>
      <button class="debug-button" type="button" data-test="monteCarlo">Monte Carlo</button>
      <label><input type="checkbox" id="debug-auto" checked /> Kør igen, når noget ændres</label>
    </div>
    <p class="debug-status" id="debug-status" aria-live="polite"></p>
    <h3>Parametre</h3>
    <div class="debug-grid">
      <label>Kursfald i første FIRE-år (%)<input id="debug-crash" type="number" min="0" max="100" step="1" value="30" /></label>
      <label>Lavere aktieafkast fra FIRE (point)<input id="debug-lower" type="number" min="0" step="0.1" value="2" /></label>
      <label>Obligationsafkast (%)<input id="debug-bond" type="number" step="0.1" value="3" /></label>
      <label>Aktieudsving i Monte Carlo (%)<input id="debug-volatility" type="number" min="0" step="1" value="16" /></label>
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
          test === "historical" ? "Startår" : "Forløb",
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
    const worker = new Worker("./scenario-worker.js?v=20261216-2");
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

  function runSummary() {
    const currentOptions = options();
    const data = $("#debug-data");
    $("#debug-summary-note").textContent =
      `${data.options[data.selectedIndex].text}. FIRE-alderen, hvor planen ` +
      "holder i den viste andel af de historiske forløb. Fed: strategien i formularen.";
    startJob(
      "summary",
      "historical",
      currentOptions,
      $("#debug-summary-status"),
      (rows, inputs) => renderSummary(rows, currentOptions.targets, inputs),
    );
  }

  function renderSummary(rows, targets, inputs) {
    $("#debug-summary-head").replaceChildren(
      ...["Strategi", "Forventet", "Holder", ...targets.map((target) => pct.format(target))]
        .map((text) => element("th", text)),
    );
    $("#debug-summary-body").replaceChildren(
      ...rows.map((row) => {
        const tr = document.createElement("tr");
        tr.classList.toggle("debug-current", row.strategy === inputs.returnStrategy);
        tr.append(
          ...[
            row.label,
            age(row.expectedFireAge),
            pct.format(row.successRate),
            ...row.targetFireAges.map(({ fireAge }) => age(fireAge)),
          ].map((text) => element("td", text)),
        );
        return tr;
      }),
    );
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
    collapse.setAttribute("aria-expanded", String(!bodyWrap.hidden));
    collapse.textContent = bodyWrap.hidden ? "Vis" : "Skjul";
  });

  // Dragging the header moves the panel off the part of the page under test.
  const head = $(".debug-head");
  head.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) {
      return;
    }
    const box = panel.getBoundingClientRect();
    const dx = event.clientX - box.left;
    const dy = event.clientY - box.top;
    head.setPointerCapture(event.pointerId);
    const move = (moveEvent) => {
      const left = Math.min(Math.max(0, moveEvent.clientX - dx), window.innerWidth - box.width);
      const top = Math.min(Math.max(0, moveEvent.clientY - dy), window.innerHeight - 40);
      Object.assign(panel.style, { left: `${left}px`, top: `${top}px`, right: "auto", bottom: "auto" });
    };
    const stop = () => {
      head.removeEventListener("pointermove", move);
      head.removeEventListener("pointerup", stop);
    };
    head.addEventListener("pointermove", move);
    head.addEventListener("pointerup", stop);
  });

  panel.querySelectorAll("[data-test]").forEach((button) => {
    button.addEventListener("click", () => run(button.dataset.test));
  });
  $("#debug-metric").addEventListener("change", renderChart);
  $("#debug-chart-strategy").addEventListener("change", renderChart);
  panel.addEventListener("change", (event) => {
    if (event.target.closest(".debug-grid, #debug-strategies")) {
      scheduleRerun();
    }
  });
  document.querySelector("form")?.addEventListener("input", scheduleRerun);
  document.querySelector("form")?.addEventListener("change", scheduleRerun);
  window.addEventListener("load", runSummary);
})();
