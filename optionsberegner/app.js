(function () {
  const { calculateAll, shareValues } = window.OptionCalculations;
  const form = document.getElementById("inputs");
  const tbody = document.querySelector("#results-table tbody");
  const limitNote = document.getElementById("limit-note");
  const marriedState = document.getElementById("married-state");
  const split = document.getElementById("split");
  const equation = document.querySelector(".equation");
  const valueOutputs = {
    exerciseValue: document.getElementById("exercise-value"),
    saleValue: document.getElementById("sale-value"),
    strikeCost: document.getElementById("strike-cost"),
    gain: document.getElementById("gain-value"),
  };

  const money = new Intl.NumberFormat("da-DK", { maximumFractionDigits: 0 });
  const millions = [2, 1].map(
    (digits) =>
      new Intl.NumberFormat("da-DK", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }),
  );
  const percent = new Intl.NumberFormat("da-DK", {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const inputNumber = new Intl.NumberFormat("da-DK", { maximumFractionDigits: 0 });
  const GROUP = ".";
  const DECIMAL = ",";

  const ROWS = [
    { key: "taxAtGrant", label: "Skat ved tildeling" },
    { key: "taxAtExercise", label: "Skat ved udnyttelse" },
    { key: "taxAtSale", label: "Skat ved salg" },
    { key: "totalTax", label: "Samlet skat", strong: true },
    { key: "net", label: "Gevinst efter skat", strong: true, best: "max" },
    { key: "effectiveRate", label: "Skat i % af gevinsten", format: "percent" },
    { key: "cashAtExercise", label: "Kontanter ved udnyttelse", hint: "strike + skat betalt før salg" },
  ];

  function parseLocalizedNumber(value) {
    const normalized = String(value)
      .trim()
      .split(GROUP)
      .join("")
      .replace(/\s/g, "")
      .split(DECIMAL)
      .join(".")
      .replace(/[^0-9.-]/g, "");
    return normalized ? Number(normalized) : Number.NaN;
  }

  // Groups the integer part while the user types. A decimal part is kept as
  // typed, so an input such as "12," is not lost before the next digit.
  function formatNumberInput(input) {
    const raw = input.value;
    if (!raw.trim()) return;

    const caret = input.selectionStart ?? raw.length;
    const digitsBeforeCaret = raw.slice(0, caret).replace(/[^\d]/g, "").length;
    const allowDecimal = input.dataset.numberFormat === "decimal";
    const [integerPart, ...decimalParts] = raw.split(DECIMAL);
    const integerDigits = integerPart.replace(/\D/g, "");
    let next = integerDigits ? inputNumber.format(Number(integerDigits)) : "0";
    if (allowDecimal && decimalParts.length > 0) {
      next += DECIMAL + decimalParts.join("").replace(/\D/g, "");
    }
    if (next === raw) return;
    input.value = next;

    let nextCaret = next.length;
    let digits = 0;
    for (let index = 0; index < next.length; index += 1) {
      if (/\d/.test(next[index])) digits += 1;
      if (digits === digitsBeforeCaret) {
        nextCaret = index + 1;
        break;
      }
    }
    if (digitsBeforeCaret === 0) nextCaret = 0;
    input.setSelectionRange(nextCaret, nextCaret);
  }

  function formatStepped(input, value) {
    if (input.dataset.numberFormat === "decimal") {
      return new Intl.NumberFormat("da-DK", { maximumFractionDigits: 2 }).format(value);
    }
    return inputNumber.format(value);
  }

  function changeNumberInput(input, direction) {
    const current = parseLocalizedNumber(input.value);
    const step = Number(input.dataset.step) || 1;
    const start = Number.isFinite(current) ? current : 0;
    input.value = formatStepped(input, Math.max(0, start + direction * step));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }

  function changeNativeNumberInput(input, direction) {
    if (direction > 0) input.stepUp();
    else input.stepDown();
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }

  // The step buttons are left out of the tab order, so Tab moves from field
  // to field. The keyboard uses the arrow keys instead.
  function addNumberSteppers(input) {
    const label = input
      .closest(".field")
      ?.querySelector("span")
      ?.firstChild?.textContent.trim();
    const isFormatted = Boolean(input.dataset.numberFormat);
    const stepper = document.createElement("span");
    stepper.className = "amount-stepper";

    [
      { direction: 1, verb: "Forøg", path: "M1 4 4.5 1 8 4" },
      { direction: -1, verb: "Sænk", path: "M1 1 4.5 4 8 1" },
    ].forEach(({ direction, verb, path }) => {
      const button = document.createElement("button");
      button.className = "amount-step-button";
      button.type = "button";
      button.tabIndex = -1;
      button.setAttribute("aria-label", `${verb} ${label}`);
      button.title = `${verb} ${label}`;
      button.innerHTML = `<svg viewBox="0 0 9 5" aria-hidden="true"><path d="${path}" /></svg>`;
      button.addEventListener("click", (event) => {
        event.preventDefault();
        if (isFormatted) changeNumberInput(input, direction);
        else changeNativeNumberInput(input, direction);
      });
      stepper.append(button);
    });
    input.closest(".input-suffix").append(stepper);

    if (isFormatted) {
      input.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        changeNumberInput(input, event.key === "ArrowUp" ? 1 : -1);
      });
    }
  }

  function number(name) {
    const input = form.elements[name];
    const value = input.dataset.numberFormat
      ? parseLocalizedNumber(input.value)
      : Number.parseFloat(input.value);
    return Number.isFinite(value) ? value : 0;
  }

  function readInputs() {
    return {
      count: number("count"),
      strike: number("strike"),
      grantValue: number("grantValue"),
      exercisePrice: number("exercisePrice"),
      salePrice: number("salePrice"),
      baseSalary: number("baseSalary"),
      rates: {
        municipalRate: number("municipalRate") / 100,
        churchRate: number("churchRate") / 100,
      },
      limitRate: number("limitRate"),
      married: form.elements.married.checked,
    };
  }

  function formatValue(value, format) {
    if (value === null) return "–";
    if (format === "percent") return percent.format(value);
    return `${money.format(Math.round(value))} kr.`;
  }

  let equationValues = null;

  // The equation must stay on one line. It tries kroner first, then
  // millions with fewer and fewer decimals. Only if nothing fits does it
  // become one row per amount, where kroner always fit.
  const EQUATION_FORMATS = [
    formatValue,
    ...millions.map(
      (format) => (value) => `${format.format(value / 1_000_000)} mio. kr.`,
    ),
  ];

  function fitEquation() {
    if (!equationValues) return;
    const write = (format) => {
      for (const [key, output] of Object.entries(valueOutputs)) {
        output.textContent = format(equationValues[key]);
      }
    };

    equation.classList.remove("stacked");
    for (const format of EQUATION_FORMATS) {
      write(format);
      if (equation.scrollWidth <= equation.clientWidth) return;
    }
    write(formatValue);
    equation.classList.add("stacked");
  }

  const REGIME_LABELS = { "7P": "§ 7P", 28: "§ 28", 16: "§ 16" };

  // Each bar splits the sale value into the strike paid, the tax and what is
  // left. Negative parts, such as a tax credit on a loss, are drawn as zero.
  function renderSplit(results, values) {
    split.replaceChildren(
      ...results.map((result) => {
        const parts = [
          ["strike", values.strikeCost],
          ["tax", result.totalTax],
          ["net", result.net],
        ].map(([name, amount]) => [name, Math.max(0, amount)]);
        const total = parts.reduce((sum, [, amount]) => sum + amount, 0);

        const label = document.createElement("span");
        label.className = "split-label";
        label.textContent = REGIME_LABELS[result.regime];

        const bar = document.createElement("span");
        bar.className = "split-bar";
        for (const [name, amount] of parts) {
          if (amount <= 0 || total <= 0) continue;
          const segment = document.createElement("span");
          segment.className = `segment-${name}`;
          segment.style.flexGrow = String(amount / total);
          segment.title = formatValue(amount);
          bar.append(segment);
        }

        const net = document.createElement("span");
        net.className = "split-net";
        net.textContent = formatValue(result.net);
        return [label, bar, net];
      }).flat(),
    );
  }

  function render() {
    const inputs = readInputs();
    const results = calculateAll(inputs);
    marriedState.textContent = inputs.married ? "Gift" : "Ugift";

    const values = {
      ...shareValues(inputs),
      strikeCost: inputs.count * inputs.strike,
    };
    equationValues = values;
    fitEquation();
    renderSplit(results, values);

    tbody.replaceChildren(
      ...ROWS.map((row) => {
        const tr = document.createElement("tr");
        if (row.strong) tr.className = "strong";
        const th = document.createElement("th");
        th.scope = "row";
        th.textContent = row.label;
        if (row.hint) {
          const small = document.createElement("small");
          small.textContent = row.hint;
          th.append(small);
        }
        tr.append(th);

        const best =
          row.best === "max" ? Math.max(...results.map((r) => r[row.key])) : null;
        for (const result of results) {
          const td = document.createElement("td");
          td.textContent = formatValue(result[row.key], row.format);
          if (best !== null && result[row.key] === best) td.className = "best";
          tr.append(td);
        }
        return tr;
      }),
    );

    const p7 = results[0];
    limitNote.hidden = p7.excessCount <= 0;
    if (p7.excessCount > 0) {
      limitNote.textContent =
        `Loftet for § 7P er ${money.format(p7.limit)} kr. ` +
        `${money.format(p7.coveredCount)} optioner er under § 7P, og ` +
        `${money.format(p7.excessCount)} beskattes efter § 28.`;
    }
  }

  form.querySelectorAll("[data-number-format]").forEach((input) => {
    input.addEventListener("input", () => formatNumberInput(input));
  });
  form.querySelectorAll(".input-suffix input").forEach(addNumberSteppers);
  form.addEventListener("input", render);
  window.addEventListener("resize", fitEquation);
  // The first fit can run with the fallback font, which is wider than
  // Instrument Sans and would leave the amounts in millions.
  document.fonts?.ready.then(fitEquation);
  form.addEventListener("submit", (event) => event.preventDefault());
  render();
})();
