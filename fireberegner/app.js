(function () {
  const form = document.querySelector("#fire-form");
  const errorBox = document.querySelector("#error");
  const results = document.querySelector("#results");
  const tableBody = document.querySelector("#projection-body");
  const chart = document.querySelector("#wealth-chart");
  const inflationState = document.querySelector("#inflation-state");
  const pensionRedirectState = document.querySelector(
    "#pension-redirect-state",
  );
  const withdrawalTaxState = document.querySelector("#withdrawal-tax-state");
  const loanInterestRateField = document.querySelector(
    "#loan-interest-rate-field",
  );
  const loanToValueField = document.querySelector("#loan-to-value-field");
  const freeFundsCostBasisField = document.querySelector(
    "#free-funds-cost-basis-field",
  );
  const freeFundsCostBasisInput = form.elements.freeFundsCostBasis;
  const defensiveReturnField = document.querySelector(
    "#defensive-return-field",
  );
  const returnDeclineYearsField = document.querySelector(
    "#return-decline-years-field",
  );
  const returnRecoveryYearsField = document.querySelector(
    "#return-recovery-years-field",
  );
  const ageSavingsRedirectMessage = document.querySelector(
    "#age-savings-redirect-message",
  );
  const ratePensionSplitMessage = document.querySelector(
    "#rate-pension-split-message",
  );
  const lifeAnnuityLimitMessage = document.querySelector(
    "#life-annuity-limit-message",
  );
  const optimizeButton = document.querySelector("#optimize-contributions");
  const optimizeButtonLabel = optimizeButton.querySelector("span");
  const optimizationResult = document.querySelector("#optimization-result");
  const optimizationSection = document.querySelector("#optimization-section");
  const optimizationResultOnlyElements = [
    ...document.querySelectorAll("[data-optimization-result-only]"),
  ];
  const optimizationHeading = document.querySelector("#optimization-heading");
  const optimizationStatus = document.querySelector("#optimization-status");
  const optimizationNote = document.querySelector("#optimization-note");
  const optimizationMethod = document.querySelector("#optimization-method");
  const applyOptimizationButton = document.querySelector("#apply-optimization");
  const contributionLockButtons = [
    ...document.querySelectorAll("[data-lock-contribution]"),
  ];
  const savePlanCodeButton = document.querySelector("#save-plan-code");
  const loadPlanCodeButton = document.querySelector("#load-plan-code");
  const planCodeDialog = document.querySelector("#plan-code-dialog");
  const closePlanCodeDialogButton = document.querySelector(
    "#close-plan-code-dialog",
  );
  const savedPlanCode = document.querySelector("#saved-plan-code");
  const copyPlanCodeButton = document.querySelector("#copy-plan-code");
  const copyPlanCodeStatus = document.querySelector(
    "#copy-plan-code-status",
  );
  const planCodeInput = document.querySelector("#plan-code-input");
  const applyPlanCodeButton = document.querySelector("#apply-plan-code");
  const planCodeError = document.querySelector("#plan-code-error");
  const planCodeStatus = document.querySelector("#plan-code-status");
  const storePlanForm = document.querySelector("#store-plan-form");
  const storedPlanName = document.querySelector("#stored-plan-name");
  const storedPlansList = document.querySelector("#stored-plans");
  const storedPlansEmpty = document.querySelector("#stored-plans-empty");
  const storedPlansStatus = document.querySelector("#stored-plans-status");
  const storePlanError = document.querySelector("#store-plan-error");
  const { calculateFire, optimizeAnnualContributions } =
    window.FireCalculations;
  const { encodePlan, decodePlan } = window.FirePlanCode;
  let latestOptimization = null;
  let activeOptimizationJob = null;
  let nextOptimizationJobId = 1;
  let planCodeReturnFocus = null;
  const inputLocale =
    document.documentElement.lang || navigator.language || "da-DK";
  const inputNumber = new Intl.NumberFormat(inputLocale, {
    maximumFractionDigits: 0,
  });
  const inputNumberParts = inputNumber.formatToParts(12345.6);
  const inputGroupSeparator =
    inputNumberParts.find((part) => part.type === "group")?.value || ".";
  const inputDecimalSeparator =
    inputNumberParts.find((part) => part.type === "decimal")?.value || ",";
  const formattedNumberInputs = [
    ...form.querySelectorAll("[data-number-format='integer']"),
  ];
  const nativeNumberInputs = [...form.querySelectorAll("input[type='number']")];

  const currency = new Intl.NumberFormat("da-DK", {
    style: "currency",
    currency: "DKK",
    maximumFractionDigits: 0,
  });
  const percent = new Intl.NumberFormat("da-DK", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const years = new Intl.NumberFormat("da-DK", {
    maximumFractionDigits: 1,
  });
  const ages = new Intl.NumberFormat("da-DK", {
    maximumFractionDigits: 0,
  });
  const compactNumber = new Intl.NumberFormat("da-DK", {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const dateFormat = new Intl.DateTimeFormat("da-DK", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  function parseLocalizedNumber(value) {
    let normalized = String(value).trim();
    normalized = normalized.split(inputGroupSeparator).join("");
    normalized = normalized.replace(/\s/g, "");
    normalized = normalized.split(inputDecimalSeparator).join(".");
    normalized = normalized.replace(/[^0-9.-]/g, "");
    return normalized ? Number(normalized) : Number.NaN;
  }

  function readNumber(name, divisor = 1) {
    const input = form.elements[name];
    if (input.dataset.numberFormat) {
      return parseLocalizedNumber(input.value) / divisor;
    }
    // Number("") is 0, which would pass validation as a real value. A
    // disabled field is not used by the plan, so it may stay empty.
    if (!input.value.trim() && !input.disabled) {
      return Number.NaN;
    }
    return Number(input.value) / divisor;
  }

  function formatNumberInput(input, preserveCaret = false) {
    if (!input.value.trim()) {
      return;
    }

    const caret = input.selectionStart ?? input.value.length;
    const digitsBeforeCaret = input.value
      .slice(0, caret)
      .replace(/\D/g, "").length;
    const value = parseLocalizedNumber(input.value);
    if (!Number.isFinite(value)) {
      return;
    }

    input.value = inputNumber.format(Math.max(0, Math.round(value)));
    if (!preserveCaret) {
      return;
    }

    let nextCaret = input.value.length;
    let digitCount = 0;
    for (let index = 0; index < input.value.length; index += 1) {
      if (/\d/.test(input.value[index])) {
        digitCount += 1;
      }
      if (digitCount === digitsBeforeCaret) {
        nextCaret = index + 1;
        break;
      }
    }
    input.setSelectionRange(nextCaret, nextCaret);
  }

  function changeNumberInput(input, direction) {
    const currentValue = parseLocalizedNumber(input.value);
    const startingValue = Number.isFinite(currentValue) ? currentValue : 0;
    const nextValue = Math.max(
      0,
      Math.round(startingValue + direction * 10000),
    );
    input.value = inputNumber.format(nextValue);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }

  function changeNativeNumberInput(input, direction) {
    if (direction > 0) {
      input.stepUp();
    } else {
      input.stepDown();
    }
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }

  function addNumberSteppers(input) {
    const stepper = document.createElement("span");
    const field = input.closest(".field");
    const inputSuffix = input.closest(".input-suffix");
    const inputUnit = inputSuffix?.querySelector("b")?.textContent.trim();
    const inputUnitLabel = inputUnit === "%" ? "procent" : inputUnit;
    const isFormattedAmount = input.matches("[data-number-format='integer']");
    const fieldLabel =
      field?.querySelector("span")?.textContent.trim().replace(/\s+i$/, "") ||
      "beløbet";
    const groupLabel = field
      ?.closest("fieldset")
      ?.querySelector("legend")
      ?.textContent.trim();
    const controlLabel =
      groupLabel && groupLabel !== "Din plan"
        ? `${fieldLabel} under ${groupLabel}`
        : fieldLabel;

    stepper.className = "amount-stepper";
    input.setAttribute(
      "aria-label",
      inputUnitLabel ? `${fieldLabel} i ${inputUnitLabel}` : fieldLabel,
    );

    [
      {
        direction: 1,
        label: `Forøg ${controlLabel}${isFormattedAmount ? " med 10.000 kr." : ""}`,
        path: "M1 4 4.5 1 8 4",
      },
      {
        direction: -1,
        label: `Sænk ${controlLabel}${isFormattedAmount ? " med 10.000 kr." : ""}`,
        path: "M1 1 4.5 4 8 1",
      },
    ].forEach(({ direction, label, path }) => {
      const button = document.createElement("button");
      button.className = "amount-step-button";
      button.type = "button";
      button.tabIndex = -1;
      button.setAttribute("aria-label", label);
      button.title = label;
      button.innerHTML = `<svg viewBox="0 0 9 5" aria-hidden="true"><path d="${path}" /></svg>`;
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (isFormattedAmount) {
          changeNumberInput(input, direction);
        } else {
          changeNativeNumberInput(input, direction);
        }
      });
      stepper.append(button);
    });

    if (inputSuffix) {
      inputSuffix.append(stepper);
    } else {
      const wrapper = document.createElement("span");
      wrapper.className = "stepper-input";
      input.before(wrapper);
      wrapper.append(input, stepper);
    }

    if (isFormattedAmount) {
      input.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
          return;
        }
        event.preventDefault();
        changeNumberInput(input, event.key === "ArrowUp" ? 1 : -1);
      });
    }
  }

  function readInputs() {
    return {
      currentAge: readNumber("currentAge"),
      retirementAge: readNumber("retirementAge"),
      payoutYears: readNumber("payoutYears"),
      desiredAnnualWithdrawal: readNumber("desiredAnnualWithdrawal"),
      ratePensionBalance: readNumber("ratePensionBalance"),
      lifeAnnuityBalance: readNumber("lifeAnnuityBalance"),
      ratePensionNonDeductibleBasis: readNumber(
        "ratePensionNonDeductibleBasis",
      ),
      ageSavingsBalance: readNumber("ageSavingsBalance"),
      freeFundsBalance: readNumber("freeFundsBalance"),
      freeFundsCostBasis: readNumber("freeFundsCostBasis"),
      askBalance: readNumber("askBalance"),
      annualRatePensionContribution: readNumber(
        "annualRatePensionContribution",
      ),
      annualLifeAnnuityContribution: readNumber(
        "annualLifeAnnuityContribution",
      ),
      annualAgeSavingsContribution: readNumber("annualAgeSavingsContribution"),
      annualFreeFundsContribution: readNumber("annualFreeFundsContribution"),
      ageSavingsContributionLimit: readNumber("ageSavingsContributionLimit"),
      pensionTax: readNumber("pensionTax", 100),
      ratePensionContributionTaxRelief: readNumber(
        "ratePensionContributionTaxRelief",
        100,
      ),
      pensionWithdrawalTax: readNumber("pensionWithdrawalTax", 100),
      askTax: readNumber("askTax", 100),
      freeFundsInventoryShare: readNumber("freeFundsInventoryShare", 100),
      returnRate: readNumber("returnRate", 100),
      annualCostRate: readNumber("annualCostRate", 100),
      inflationRate: readNumber("inflationRate", 100),
      lifeAnnuityPayoutRate: readNumber("lifeAnnuityPayoutRate", 100),
      defensiveReturnRate: readNumber("defensiveReturnRate", 100),
      returnStrategy: form.elements.returnStrategy.value,
      returnDeclineYears: readNumber("returnDeclineYears"),
      returnRecoveryYears: readNumber("returnRecoveryYears"),
      loanInterestRate: readNumber("loanInterestRate", 100),
      loanToValueLimit: readNumber("loanToValueLimit", 100),
      withdrawalAfterTax: form.elements.withdrawalAfterTax.checked,
      contributionsFollowInflation:
        form.elements.contributionsFollowInflation.checked,
      redirectPensionContributionsToFreeFunds:
        form.elements.redirectPensionContributionsToFreeFunds.checked,
      optimizationLocks: Object.fromEntries(
        contributionLockButtons.map((button) => [
          button.dataset.lockContribution,
          button.getAttribute("aria-pressed") === "true",
        ]),
      ),
    };
  }

  const planPercentageFields = new Set([
    "pensionTax",
    "ratePensionContributionTaxRelief",
    "pensionWithdrawalTax",
    "askTax",
    "freeFundsInventoryShare",
    "returnRate",
    "annualCostRate",
    "inflationRate",
    "lifeAnnuityPayoutRate",
    "defensiveReturnRate",
    "loanInterestRate",
    "loanToValueLimit",
  ]);

  function setPlanCodeStatus(message) {
    planCodeStatus.textContent = message;
    planCodeStatus.hidden = !message;
  }

  function setPlanCodeError(message) {
    planCodeError.textContent = message;
    planCodeError.hidden = !message;
  }

  function setCopyPlanCodeStatus(message) {
    copyPlanCodeStatus.textContent = message;
    copyPlanCodeStatus.hidden = !message;
  }

  // Saved plans hold plan codes instead of raw inputs, so loading one uses
  // the same validation and version checks as a pasted code.
  const STORED_PLANS_KEY = "fireberegner.storedPlans";
  const storedPlanDateFormat = new Intl.DateTimeFormat("da-DK", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  function setStoredPlansStatus(message) {
    storedPlansStatus.textContent = message;
    storedPlansStatus.hidden = !message;
  }

  function setStorePlanError(message) {
    storePlanError.textContent = message;
    storePlanError.hidden = !message;
  }

  function readStoredPlans() {
    try {
      const plans = JSON.parse(localStorage.getItem(STORED_PLANS_KEY));
      return Array.isArray(plans)
        ? plans.filter(
            (plan) =>
              typeof plan?.name === "string" && typeof plan?.code === "string",
          )
        : [];
    } catch (_error) {
      return [];
    }
  }

  function writeStoredPlans(plans) {
    try {
      localStorage.setItem(STORED_PLANS_KEY, JSON.stringify(plans));
      return true;
    } catch (_error) {
      return false;
    }
  }

  const STORAGE_BLOCKED = "Browseren tillader ikke, at input bliver gemt.";

  function renderStoredPlans() {
    const plans = readStoredPlans();
    storedPlansEmpty.hidden = plans.length > 0;
    storedPlansList.replaceChildren(
      ...plans.map((plan) => {
        const item = document.createElement("li");
        item.className = "stored-plan";

        const details = document.createElement("div");
        details.className = "stored-plan-details";
        const name = document.createElement("strong");
        name.textContent = plan.name;
        const savedAt = document.createElement("span");
        const date = new Date(plan.savedAt);
        savedAt.textContent = Number.isNaN(date.getTime())
          ? ""
          : `Gemt ${storedPlanDateFormat.format(date)}`;
        details.append(name, savedAt);

        const loadButton = document.createElement("button");
        loadButton.type = "button";
        loadButton.className = "plan-code-primary-action";
        loadButton.textContent = "Indlæs";
        loadButton.setAttribute("aria-label", `Indlæs ${plan.name}`);
        loadButton.addEventListener("click", () => loadStoredPlan(plan));

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "stored-plan-delete";
        deleteButton.textContent = "Slet";
        deleteButton.setAttribute("aria-label", `Slet ${plan.name}`);
        deleteButton.addEventListener("click", () => deleteStoredPlan(plan));

        item.append(details, loadButton, deleteButton);
        return item;
      }),
    );
  }

  function storeCurrentPlan(event) {
    event.preventDefault();
    setStorePlanError("");
    setCopyPlanCodeStatus("");
    const name = storedPlanName.value.trim();

    if (!name) {
      setStorePlanError("Giv dine input et navn, før du gemmer dem.");
      storedPlanName.focus();
      return;
    }

    let code;
    try {
      const inputs = readInputs();
      calculateFire(inputs);
      code = encodePlan(inputs);
    } catch (error) {
      setStorePlanError(error.message);
      return;
    }

    const plans = readStoredPlans();
    const replaced = plans.some((plan) => plan.name === name);
    const others = plans.filter((plan) => plan.name !== name);
    const stored = { name, code, savedAt: new Date().toISOString() };

    if (writeStoredPlans([stored, ...others])) {
      storedPlanName.value = "";
      renderStoredPlans();
      setCopyPlanCodeStatus(
        replaced ? `${name} er opdateret.` : `${name} er gemt.`,
      );
    } else {
      setStorePlanError(STORAGE_BLOCKED);
    }
  }

  function loadStoredPlan(plan) {
    setPlanCodeError("");

    try {
      applyPlanCode(plan.code);
      setPlanCodeStatus(`${plan.name} er indlæst.`);
    } catch (error) {
      setPlanCodeError(error.message);
    }
  }

  function deleteStoredPlan(plan) {
    if (!window.confirm(`Vil du slette ${plan.name}?`)) {
      return;
    }

    setPlanCodeError("");
    const plans = readStoredPlans().filter(
      (stored) => stored.name !== plan.name,
    );
    if (writeStoredPlans(plans)) {
      renderStoredPlans();
      setStoredPlansStatus(`${plan.name} er slettet.`);
      (storedPlansList.querySelector("button") ?? storedPlanName).focus();
    } else {
      setPlanCodeError(STORAGE_BLOCKED);
    }
  }

  function formatPlanPercentage(value) {
    return String(Number((value * 100).toFixed(10)));
  }

  function refreshSavedPlanCode() {
    const inputs = readInputs();
    calculateFire(inputs);
    savedPlanCode.value = encodePlan(inputs);
    copyPlanCodeButton.disabled = false;
  }

  function openPlanCodeDialog(mode) {
    planCodeReturnFocus =
      mode === "save" ? savePlanCodeButton : loadPlanCodeButton;
    setPlanCodeStatus("");
    setPlanCodeError("");
    setCopyPlanCodeStatus("");
    setStoredPlansStatus("");
    setStorePlanError("");
    storedPlanName.value = "";
    renderStoredPlans();
    planCodeInput.value = "";
    savedPlanCode.value = "";
    copyPlanCodeButton.disabled = true;

    try {
      refreshSavedPlanCode();
    } catch (error) {
      setPlanCodeError(error.message);
    }

    planCodeDialog.showModal();
    window.requestAnimationFrame(() => {
      const firstStoredPlan = storedPlansList.querySelector("button");
      if (mode === "save") {
        storedPlanName.focus();
      } else if (mode === "load") {
        (firstStoredPlan ?? planCodeInput).focus();
      } else {
        closePlanCodeDialogButton.focus();
      }
    });
  }

  function closePlanCodeDialog() {
    planCodeDialog.close();
    planCodeReturnFocus?.focus();
  }

  async function copySavedPlanCode() {
    if (!savedPlanCode.value) {
      return;
    }

    setCopyPlanCodeStatus("");
    let copied = false;

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(savedPlanCode.value);
        copied = true;
      } catch (_error) {
        copied = false;
      }
    }

    if (!copied) {
      savedPlanCode.focus();
      savedPlanCode.select();
      try {
        copied = document.execCommand("copy");
      } catch (_error) {
        copied = false;
      }
    }

    setCopyPlanCodeStatus(
      copied
        ? "Koden er kopieret."
        : "Koden kunne ikke kopieres automatisk. Markér og kopiér den manuelt.",
    );
  }

  function applyPlanInputs(inputs) {
    cancelActiveOptimization();
    Object.entries(inputs).forEach(([name, value]) => {
      const input = form.elements[name];

      if (input.type === "checkbox") {
        input.checked = value;
      } else if (planPercentageFields.has(name)) {
        input.value = formatPlanPercentage(value);
      } else {
        input.value = String(value);
        if (input.matches("[data-number-format='integer']")) {
          formatNumberInput(input);
        }
      }
    });

    hideOptimizationResult();
    renderInflationState();
    renderPensionRedirectState();
    renderWithdrawalTaxState();
    renderFreeFundsTaxation();
    renderReturnStrategyState();
    update();
  }

  function applyPlanCode(code) {
    const inputs = decodePlan(code);
    calculateFire(inputs);
    applyPlanInputs(inputs);
    closePlanCodeDialog();
  }

  function loadPlanCode() {
    setPlanCodeError("");

    try {
      applyPlanCode(planCodeInput.value);
      setPlanCodeStatus("Input indlæst.");
    } catch (error) {
      setPlanCodeError(error.message);
      planCodeInput.focus();
      planCodeInput.select();
    }
  }

  function toggleContributionLock(button) {
    cancelActiveOptimization();
    const locked = button.getAttribute("aria-pressed") !== "true";
    const row = button.closest(".optimization-row");
    const fieldLabel = button.dataset.lockLabel;
    const label = locked
      ? `Lås ${fieldLabel} op i optimeringen`
      : `Lås ${fieldLabel} i optimeringen`;

    button.setAttribute("aria-pressed", String(locked));
    button.setAttribute("aria-label", label);
    button.title = label;
    row.classList.toggle("optimization-row-locked", locked);
    hideOptimizationResult();
  }

  function lockedContributionNote(locks) {
    const labels = {
      annualRatePensionContribution: "ratepension",
      annualLifeAnnuityContribution: "livrente",
      annualAgeSavingsContribution: "aldersopsparing",
      annualFreeFundsContribution: "frie midler",
    };
    const lockedLabels = Object.entries(locks ?? {})
      .filter(([, locked]) => locked)
      .map(([key]) => labels[key]);

    return lockedLabels.length > 0
      ? ` Låst i optimeringen: ${lockedLabels.join(", ")}.`
      : "";
  }

  function markContributionLimit(name, exceeded, limit) {
    const input = form.elements[name];
    const field = input.closest(".field");

    field.classList.toggle("limit-exceeded", exceeded);
    if (exceeded) {
      input.title = `Indbetalingen overskrider loftet på ${currency.format(limit)}`;
    } else {
      input.removeAttribute("title");
    }
  }

  function setText(id, value) {
    document.querySelector(`#${id}`).textContent = value;
  }

  function renderInflationState() {
    inflationState.textContent = form.elements.contributionsFollowInflation
      .checked
      ? "Følger inflationen"
      : "Følger ikke inflationen";
  }

  function setFieldEnabled(field, input, enabled) {
    field.classList.toggle("field-disabled", !enabled);
    field.setAttribute("aria-disabled", String(!enabled));
    input.disabled = !enabled;
    field.querySelectorAll(".amount-step-button").forEach((button) => {
      button.disabled = !enabled;
    });
  }

  function renderReturnStrategyState() {
    const strategy = form.elements.returnStrategy.value;
    const usesLoan = strategy === "securitiesLoan";
    const usesVariableReturn = strategy !== "none" && !usesLoan;
    const usesRecovery = strategy === "riskTent";

    setFieldEnabled(
      defensiveReturnField,
      form.elements.defensiveReturnRate,
      usesVariableReturn,
    );
    setFieldEnabled(
      returnDeclineYearsField,
      form.elements.returnDeclineYears,
      usesVariableReturn,
    );
    setFieldEnabled(
      returnRecoveryYearsField,
      form.elements.returnRecoveryYears,
      usesRecovery,
    );
    setFieldEnabled(
      loanInterestRateField,
      form.elements.loanInterestRate,
      usesLoan,
    );
    setFieldEnabled(
      loanToValueField,
      form.elements.loanToValueLimit,
      usesLoan,
    );
    form.elements.defensiveReturnRate.max = form.elements.returnRate.value;
  }

  function renderPensionRedirectState() {
    pensionRedirectState.textContent = form.elements
      .redirectPensionContributionsToFreeFunds.checked
      ? "Omdirigeres"
      : "Omdirigeres ikke";
  }

  function renderProjectionTableState() {
    setText(
      "projection-note",
      "Datoerne er årlige beregningstidspunkter fra dagens dato. Afkast viser det formuevægtede gennemsnit af det forventede afkast på tværs af alle viste depoter før skat og inflation frem mod næste dato. Livrentedepot viser også efter pensionsstart den beregnede værdi bag de fremtidige udbetalinger. Samlet depotværdi inkluderer livrenten; den frie slutreserve gør ikke. Brutto-udbetaling viser hævninger og livrente før skat. Netto-udbetaling viser beløbet efter beregnet skat. Lagerskat viser skatten af årets positive afkast på den lagerbeskattede andel af frie midler og er trukket fra formuen frem mod næste dato. Effektiv skat viser skatten på årets samlede udbetaling som procent af udbetalingen før skat. Lagerskat indgår ikke i denne procentsats. Med lån i frie midler viser Netto-udb. det beløb, du kan bruge, inklusive lån og fratrukket afdrag. Optag/afdrag viser årets nye lån som positivt beløb og afdrag inklusive modregnet rentefradrag som negativt beløb. Belåningsgrad viser lånet som andel af de frie midler efter årets hævninger.",
    );
  }

  function renderWithdrawalTaxState() {
    withdrawalTaxState.textContent = form.elements.withdrawalAfterTax.checked
      ? "Efter skat"
      : "Før skat";
  }

  function renderFreeFundsTaxation() {
    const inventoryShare = readNumber("freeFundsInventoryShare", 100);
    const isFullyInventoryTaxed = inventoryShare >= 1;
    const isFullyRealizationTaxed = inventoryShare <= 0;

    freeFundsCostBasisInput.disabled = isFullyInventoryTaxed;
    freeFundsCostBasisInput.required = !isFullyInventoryTaxed;
    freeFundsCostBasisField.classList.toggle(
      "field-disabled",
      isFullyInventoryTaxed,
    );
    freeFundsCostBasisField.setAttribute(
      "aria-disabled",
      String(isFullyInventoryTaxed),
    );
    freeFundsCostBasisField
      .querySelectorAll(".amount-step-button")
      .forEach((button) => {
        button.disabled = isFullyInventoryTaxed;
      });
    freeFundsCostBasisField.querySelector("i").title = isFullyInventoryTaxed
      ? "Den samlede købspris bruges ikke, når alle frie midler er lagerbeskattede."
      : "Det samlede beløb, du betalte for de investeringer i frie midler, som du stadig ejer.";
    setText(
      "total-free-funds-tax-label",
      isFullyInventoryTaxed
        ? "Samlet lagerbeskatning af frie midler"
        : isFullyRealizationTaxed
          ? "Samlet skat på hævninger fra frie midler"
          : "Samlet skat på frie midler",
    );
    setText(
      "effective-free-funds-tax-label",
      isFullyRealizationTaxed
        ? "Effektiv skat på hævninger fra frie midler"
        : "Effektiv skat af beskattet afkast på frie midler",
    );
    renderProjectionTableState();
  }

  function hideOptimizationResult() {
    latestOptimization = null;
    optimizationResult.classList.remove("optimization-has-result");
    optimizationSection.classList.remove("optimization-has-result");
    optimizationResultOnlyElements.forEach((element) => {
      element.hidden = true;
    });
    optimizationHeading.textContent = "";
    optimizationNote.textContent =
      "Finder den fordeling af de årlige indbetalinger, der giver den tidligste FIRE-alder. Lås de beløb, der ikke må ændres.";
    applyOptimizationButton.disabled = true;
    optimizeButtonLabel.textContent = "Beregn anbefaling";
  }

  function signedAmount(amount) {
    const rounded = Math.round(amount);
    if (rounded === 0) {
      return "±0";
    }
    return `${rounded > 0 ? "+" : "−"}${inputNumber.format(Math.abs(rounded))}`;
  }

  function optimizationStatusText(status, current, recommended) {
    if (status === "improved" && current.fireAge !== null) {
      return `${ages.format(current.fireAge - recommended.fireAge)} år tidligere`;
    }
    return {
      improved: "Før blev FIRE ikke nået",
      "lower-cost": "Samme FIRE-alder til en lavere pris",
      "larger-reserve": "Samme FIRE-alder og pris med en større reserve",
      "current-optimal": "Din fordeling er allerede den bedste",
      "limits-applied": "De ulåste beløb holder sig under 2026-lofterne",
    }[status];
  }

  function renderOptimizationPreview(inputs, calculation) {
    setText(
      "optimization-current-rate",
      currency.format(inputs.annualRatePensionContribution),
    );
    setText(
      "optimization-current-life-annuity",
      currency.format(inputs.annualLifeAnnuityContribution),
    );
    setText(
      "optimization-current-age-savings",
      currency.format(inputs.annualAgeSavingsContribution),
    );
    setText(
      "optimization-current-free",
      currency.format(inputs.annualFreeFundsContribution),
    );
    const deductiblePensionContribution =
      Math.min(
        inputs.annualRatePensionContribution,
        calculation.ratePensionContributionLimit,
      ) +
      Math.min(
        inputs.annualLifeAnnuityContribution,
        calculation.lifeAnnuityContributionLimit,
      );
    setText(
      "optimization-current-net-cost",
      currency.format(calculation.annualNetContributionBudget),
    );
    setText(
      "optimization-current-tax-saving",
      currency.format(
        deductiblePensionContribution *
          calculation.ratePensionContributionTaxRelief,
      ),
    );
    setText(
      "optimization-current-reserve",
      currency.format(calculation.finalReserveAfterTax),
    );
    hideOptimizationResult();
  }

  function fireAgeLabel(fireAge) {
    return fireAge === null ? "Ikke opnået" : `${ages.format(fireAge)} år`;
  }

  function renderOptimization(optimization) {
    latestOptimization = optimization;
    optimizationResult.hidden = false;
    optimizationResult.removeAttribute("aria-busy");

    if (optimization.status === "unachievable") {
      hideOptimizationResult();
      optimizationHeading.textContent = "Ingen fordeling kan nå FIRE";
      applyOptimizationButton.disabled = true;
      optimizationNote.textContent =
        `Det nuværende årlige nettobudget kan ikke finansiere hele planen. Prøv at øge budgettet, sænke den ønskede hævning eller låse færre indbetalinger.${lockedContributionNote(optimization.lockedContributions)}`;
      return;
    }

    latestOptimization = optimization;
    optimizationResult.classList.add("optimization-has-result");
    optimizationSection.classList.add("optimization-has-result");
    optimizationResultOnlyElements.forEach((element) => {
      element.hidden = false;
    });

    const {
      current,
      recommended,
      annualNetBudget,
      precision,
      evaluatedCandidates,
      lockedContributions,
    } = optimization;
    const lockNote = lockedContributionNote(lockedContributions);
    const contributionIds = [
      ["rate", "annualRatePensionContribution"],
      ["life-annuity", "annualLifeAnnuityContribution"],
      ["age-savings", "annualAgeSavingsContribution"],
      ["free", "annualFreeFundsContribution"],
    ];
    const detailIds = [
      ["net-cost", "annualNetCost"],
      ["tax-saving", "annualPensionTaxSaving"],
      ["reserve", "finalReserveAfterTax"],
    ];

    optimizationHeading.textContent =
      recommended.fireAge === null
        ? "FIRE nås ikke"
        : `FIRE fra ${fireAgeLabel(recommended.fireAge)}`;
    optimizationStatus.textContent = optimizationStatusText(
      optimization.status,
      current,
      recommended,
    );
    applyOptimizationButton.disabled =
      optimization.status === "current-optimal";

    contributionIds.forEach(([id, key]) => {
      const locked = lockedContributions?.[key];
      setText(
        `optimization-recommended-${id}`,
        locked ? "Låst" : currency.format(recommended[key]),
      );
      setText(
        `optimization-change-${id}`,
        locked ? "" : signedAmount(recommended[key] - current[key]),
      );
    });
    detailIds.forEach(([id, key]) => {
      setText(`optimization-current-${id}`, currency.format(current[key]));
      setText(
        `optimization-recommended-${id}`,
        currency.format(recommended[key]),
      );
    });
    setText(
      "optimization-change-net-cost",
      `(${signedAmount(recommended.annualNetCost - current.annualNetCost)})`,
    );

    const objectiveNote =
      "FIRE-året prioriteres først. Blandt fordelinger med det tidligste FIRE-år vælges den laveste årlige pris efter skattebesparelsen.";
    const limitNote =
      optimization.status === "limits-applied"
        ? " Din nuværende fordeling overskrider et privat 2026-loft, så de ulåste beløb er flyttet under lofterne."
        : "";
    optimizationMethod.textContent = `${objectiveNote} Der blev beregnet ${inputNumber.format(evaluatedCandidates)} gyldige kombinationer i trin på ${currency.format(precision)} inden for din nuværende årlige pris på ${currency.format(annualNetBudget)}${limitNote}${lockNote}`;
  }

  function workerRequest(worker, message, expectedType) {
    return new Promise((resolve, reject) => {
      function cleanup() {
        worker.removeEventListener("message", handleMessage);
        worker.removeEventListener("error", handleError);
      }

      function handleMessage(event) {
        if (event.data.jobId !== message.jobId) {
          return;
        }

        cleanup();
        if (event.data.type === "error") {
          reject(new Error(event.data.message));
          return;
        }
        if (event.data.type !== expectedType) {
          reject(new Error("Optimeringen returnerede et ugyldigt svar."));
          return;
        }
        resolve(event.data);
      }

      function handleError() {
        cleanup();
        reject(new Error("Optimeringens worker stoppede uventet."));
      }

      worker.addEventListener("message", handleMessage);
      worker.addEventListener("error", handleError);
      worker.postMessage(message);
    });
  }

  function cancelActiveOptimization() {
    activeOptimizationJob?.cancel();
  }

  function serializedCandidateKey(candidate) {
    return [
      candidate.annualRatePensionContribution,
      candidate.annualLifeAnnuityContribution,
      candidate.annualAgeSavingsContribution,
      candidate.annualFreeFundsContribution,
    ]
      .map((value) => value.toFixed(4))
      .join(":");
  }

  function compareSerializedEvaluations(first, second) {
    return (
      (first.fireTime ?? Number.POSITIVE_INFINITY) -
        (second.fireTime ?? Number.POSITIVE_INFINITY) ||
      first.annualNetCost - second.annualNetCost ||
      second.finalReserveAfterTax - first.finalReserveAfterTax ||
      first.distance - second.distance ||
      second.candidate.annualFreeFundsContribution -
        first.candidate.annualFreeFundsContribution ||
      serializedCandidateKey(first.candidate).localeCompare(
        serializedCandidateKey(second.candidate),
      )
    );
  }

  function bestSerializedEvaluations(results, limit) {
    return results
      .flatMap((result) => result.bestEvaluations ?? [result.best])
      .filter(Boolean)
      .sort(compareSerializedEvaluations)
      .slice(0, limit);
  }

  async function optimizeAnnualContributionsInWorkers(inputs) {
    const workerCount = 4;
    const jobId = nextOptimizationJobId;
    nextOptimizationJobId += 1;
    const workers = [];
    let rejectCancellation;
    const cancellation = new Promise((_resolve, reject) => {
      rejectCancellation = reject;
    });
    const job = {
      jobId,
      cancel() {
        const error = new Error("Optimeringen blev annulleret.");
        error.name = "AbortError";
        rejectCancellation(error);
      },
    };
    activeOptimizationJob = job;

    try {
      for (let index = 0; index < workerCount; index += 1) {
        workers.push(new Worker("./optimization-worker.js?v=20261216-1"));
      }

      const calculationTime = Date.now();
      async function runSearch(searchOptions, resultLimit = 1) {
        const phaseOne = await Promise.race([
          Promise.all(
            workers.map((worker, partitionIndex) =>
              workerRequest(
                worker,
                {
                  type: "phase-one",
                  jobId,
                  inputs,
                  calculationTime,
                  searchOptions,
                  resultLimit,
                  partitionIndex,
                  partitionCount: workerCount,
                },
                "phase-one-complete",
              ),
            ),
          ),
          cancellation,
        ]);
        const finiteFireTimes = phaseOne
          .map((result) => result.best?.fireTime)
          .filter((fireTime) => Number.isFinite(fireTime));
        const targetFireTime =
          finiteFireTimes.length > 0 ? Math.min(...finiteFireTimes) : null;
        let phaseResults = phaseOne;

        if (targetFireTime !== null) {
          phaseResults = await Promise.race([
            Promise.all(
              workers.map((worker) =>
                workerRequest(
                  worker,
                  {
                    type: "phase-two",
                    jobId,
                    targetFireTime,
                    resultLimit,
                  },
                  "phase-two-complete",
                ),
              ),
            ),
            cancellation,
          ]);
        }

        return {
          phaseOne,
          phaseResults,
          targetFireTime,
          evaluatedCandidates: phaseResults.reduce(
            (total, result) => total + result.evaluatedCandidates,
            0,
          ),
        };
      }

      const refinementBeamWidth = 8;
      const coarse = await runSearch(
        {
          pensionStep: 10000,
          ageSavingsStep: 2000,
          freeFundsStep: 10000,
        },
        refinementBeamWidth,
      );
      let selectedSearch = coarse;
      let evaluatedCandidates = coarse.evaluatedCandidates;

      if (coarse.targetFireTime !== null) {
        const refinementCenters = [
          ...bestSerializedEvaluations(
            coarse.phaseOne,
            refinementBeamWidth,
          ),
          ...bestSerializedEvaluations(
            coarse.phaseResults,
            refinementBeamWidth,
          ),
        ].map(({ candidate }) => ({
          totalPension:
            candidate.annualRatePensionContribution +
            candidate.annualLifeAnnuityContribution,
          ageSavings: candidate.annualAgeSavingsContribution,
          radius: 5000,
        }));
        selectedSearch = await runSearch({
          step: 1000,
          refinementCenters,
        });
        evaluatedCandidates += selectedSearch.evaluatedCandidates;
      }

      const evaluations = selectedSearch.phaseResults
        .map((result) => result.best)
        .filter(Boolean);
      const completed = await Promise.race([
        workerRequest(
          workers[0],
          {
            type: "finalize",
            jobId,
            evaluations,
            evaluatedCandidates,
          },
          "complete",
        ),
        cancellation,
      ]);
      completed.optimization.searchMethod = "adaptive-coarse-to-fine";
      return completed.optimization;
    } finally {
      workers.forEach((worker) => worker.terminate());
      if (activeOptimizationJob === job) {
        activeOptimizationJob = null;
      }
    }
  }

  async function runContributionOptimization() {
    optimizeButton.disabled = true;
    optimizeButtonLabel.textContent = "Optimerer…";
    optimizationResult.setAttribute("aria-busy", "true");

    try {
      const inputs = readInputs();
      await new Promise((resolve) => window.setTimeout(resolve, 0));
      const optimization =
        typeof Worker === "function"
          ? await optimizeAnnualContributionsInWorkers(inputs)
          : optimizeAnnualContributions(inputs);
      renderOptimization(optimization);
      errorBox.hidden = true;
    } catch (error) {
      if (error.name !== "AbortError") {
        hideOptimizationResult();
        errorBox.textContent = error.message;
        errorBox.hidden = false;
      }
    } finally {
      optimizeButton.disabled = false;
      optimizeButtonLabel.textContent = latestOptimization
        ? "Beregn igen"
        : "Beregn anbefaling";
      optimizationResult.removeAttribute("aria-busy");
    }
  }

  function applyOptimization() {
    const recommended = latestOptimization?.recommended;

    if (!recommended) {
      return;
    }

    [
      "annualRatePensionContribution",
      "annualLifeAnnuityContribution",
      "annualAgeSavingsContribution",
      "annualFreeFundsContribution",
    ].forEach((name) => {
      if (latestOptimization.lockedContributions?.[name]) {
        return;
      }
      form.elements[name].value = inputNumber.format(
        Math.round(recommended[name]),
      );
    });

    update();
    optimizationStatus.textContent = "Planen bruger nu fordelingen";
    applyOptimizationButton.disabled = true;
  }

  function loanCellsMarkup(row) {
    const loanChange =
      row.loanDraw - row.loanRepayment - row.loanInterestCreditUsed;
    return `
        <td>${row.loanBalance > 0.01 ? currency.format(row.loanBalance) : "—"}</td>
        <td>${Math.abs(loanChange) > 0.01 ? currency.format(loanChange) : "—"}</td>
        <td>${row.loanToValue === null ? "—" : percent.format(row.loanToValue)}</td>`;
  }

  function rowMarkup(row, freeFundsInventoryShare, showsLoan) {
    const inventoryTax =
      freeFundsInventoryShare > 0 && row.phase !== "Slut"
        ? currency.format(row.annualFreeFundsTax)
        : "—";
    const effectiveTax = row.withdrawal
      ? percent.format(row.effectiveWithdrawalTaxRate)
      : "—";
    const spending = row.netWithdrawal + row.loanDraw - row.loanRepayment;
    const returnRate = Number.isFinite(row.averageReturnRate)
      ? percent.format(row.averageReturnRate)
      : "—";

    return `
      <tr data-phase="${row.phase}">
        <td>${dateFormat.format(row.date)}</td>
        <td>${ages.format(row.age)}</td>
        <td>${row.phase}</td>
        <td class="projection-return">${returnRate}</td>
        <td>${currency.format(row.ratePension)}</td>
        <td>${currency.format(row.lifeAnnuityDepotValue)}</td>
        <td>${row.lifeAnnuityWithdrawal ? currency.format(row.lifeAnnuityWithdrawal) : "—"}</td>
        <td>${currency.format(row.ageSavings)}</td>
        <td>${currency.format(row.freeFunds)}</td>
        <td>${currency.format(row.ask)}</td>
        <td>${currency.format(row.totalDepotValue)}</td>
        <td>${row.contribution ? currency.format(row.contribution) : "—"}</td>
        <td>${row.withdrawal ? currency.format(row.withdrawal) : "—"}</td>
        <td>${spending ? currency.format(spending) : "—"}</td>${showsLoan ? loanCellsMarkup(row) : ""}
        <td>${inventoryTax}</td>
        <td>${effectiveTax}</td>
        <td>${row.withdrawalSource}</td>
      </tr>`;
  }

  let latestProjection = null;

  // The CSV holds the year table as plain numbers, so a spreadsheet can
  // calculate with it. It uses semicolons and decimal commas, which Danish
  // spreadsheet settings read as numbers.
  function projectionCsv({ rows, freeFundsInventoryShare, showsLoan }) {
    const kroner = (value) => String(Math.round(value));
    const points = (rate) =>
      Number.isFinite(rate) ? (rate * 100).toFixed(2).replace(".", ",") : "";
    const isoDate = (date) =>
      [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");
    const columns = [
      ["Dato", (row) => isoDate(row.date)],
      ["Alder", (row) => String(row.age)],
      ["Fase", (row) => row.phase],
      ["Afkast %", (row) => points(row.averageReturnRate)],
      ["Ratepension", (row) => kroner(row.ratePension)],
      ["Livrentedepot", (row) => kroner(row.lifeAnnuityDepotValue)],
      ["Livrenteudb.", (row) => kroner(row.lifeAnnuityWithdrawal)],
      ["Aldersopsparing", (row) => kroner(row.ageSavings)],
      ["Frie midler", (row) => kroner(row.freeFunds)],
      ["Aktiesparekonto", (row) => kroner(row.ask)],
      ["Samlet depotværdi", (row) => kroner(row.totalDepotValue)],
      ["Indbetaling", (row) => kroner(row.contribution)],
      ["Brutto-udb.", (row) => kroner(row.withdrawal)],
      [
        "Netto-udb.",
        (row) => kroner(row.netWithdrawal + row.loanDraw - row.loanRepayment),
      ],
      ...(showsLoan
        ? [
            ["Lån", (row) => kroner(row.loanBalance)],
            [
              "Optag/afdrag",
              (row) =>
                kroner(
                  row.loanDraw - row.loanRepayment - row.loanInterestCreditUsed,
                ),
            ],
            [
              "Belåningsgrad %",
              (row) => (row.loanToValue === null ? "" : points(row.loanToValue)),
            ],
          ]
        : []),
      [
        "Lagerskat",
        (row) =>
          freeFundsInventoryShare > 0 && row.phase !== "Slut"
            ? kroner(row.annualFreeFundsTax)
            : "",
      ],
      [
        "Effektiv skat %",
        (row) => (row.withdrawal ? points(row.effectiveWithdrawalTaxRate) : ""),
      ],
      ["Udb. fra", (row) => (row.withdrawalSource === "—" ? "" : row.withdrawalSource)],
    ];
    const cell = (value) =>
      /[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
    return [
      columns.map(([title]) => cell(title)).join(";"),
      ...rows.map((row) =>
        columns.map(([, value]) => cell(value(row) ?? "")).join(";"),
      ),
    ].join("\r\n");
  }

  function downloadProjection(event) {
    // The button sits in the summary, so a click must not fold the table.
    event.preventDefault();
    if (!latestProjection) {
      return;
    }
    // The byte order mark lets spreadsheets read æ, ø and å as UTF-8.
    const blob = new Blob(["\ufeff", projectionCsv(latestProjection)], {
      type: "text/csv;charset=utf-8",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "fire-op-og-nedsparing.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function pointPath(points) {
    return points
      .map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`)
      .join(" ");
  }

  function areaPath(points, baseline) {
    if (!points.length) {
      return "";
    }

    return `${pointPath(points)} L${points[points.length - 1].x},${baseline} L${points[0].x},${baseline} Z`;
  }

  function setPhaseWidth(element, years, totalYears) {
    element.hidden = years <= 0;
    const percentage = years > 0 ? (years / totalYears) * 100 : 0;
    element.style.flex = `0 0 ${percentage}%`;
  }

  function setPhaseGroupWidth(element, years, totalYears) {
    const percentage = (years / totalYears) * 100;
    element.style.flex = `0 0 ${percentage}%`;
  }

  function renderPhases(calculation, inputs) {
    const currentAge = calculation.planRows[0].age;
    const fireAge = calculation.fireRow
      ? calculation.fireRow.age
      : inputs.retirementAge;
    const pensionStopAge = calculation.pensionStopRow
      ? Math.min(calculation.pensionStopRow.age, fireAge)
      : fireAge;
    const finalAge = calculation.finalRow.age;
    const totalYears = Math.max(1, finalAge - currentAge);
    const pensionSavingYears = Math.max(0, pensionStopAge - currentAge);
    const freeFundsOnlyYears = Math.max(0, fireAge - pensionStopAge);
    const fireYears = calculation.fireRow
      ? Math.max(0, inputs.retirementAge - fireAge)
      : 0;
    const pensionYears = Math.max(0, finalAge - inputs.retirementAge);
    const savingYears = Math.max(0, fireAge - currentAge);
    const drawdownYears = Math.max(0, finalAge - fireAge);

    setPhaseGroupWidth(
      document.querySelector("#phase-group-saving"),
      savingYears,
      totalYears,
    );
    setPhaseGroupWidth(
      document.querySelector("#phase-group-drawdown"),
      drawdownYears,
      totalYears,
    );

    const phases = [
      {
        element: document.querySelector("#phase-saving-pension"),
        years: pensionSavingYears,
      },
      {
        element: document.querySelector("#phase-saving-free"),
        years: freeFundsOnlyYears,
      },
      { element: document.querySelector("#phase-fire"), years: fireYears },
      {
        element: document.querySelector("#phase-pension"),
        years: pensionYears,
      },
    ];

    phases.forEach(({ element, years }) => {
      setPhaseWidth(element, years, totalYears);
    });

    const firstVisiblePhase = phases.find(({ years }) => years > 0)?.element;
    phases.forEach(({ element, years }) => {
      const connector = element.querySelector(".phase-connector");
      connector.hidden = years <= 0 || element === firstVisiblePhase;
    });
    setText(
      "phase-saving-pension-ages",
      `${ages.format(currentAge)} – ${ages.format(pensionStopAge)} år`,
    );
    setText(
      "phase-saving-free-ages",
      `${ages.format(pensionStopAge)} – ${ages.format(fireAge)} år`,
    );
    setText(
      "phase-fire-ages",
      `${ages.format(fireAge)} – ${inputs.retirementAge} år`,
    );
    setText(
      "phase-pension-ages",
      `${inputs.retirementAge} – ${ages.format(finalAge)} år`,
    );
  }

  function renderChart(calculation, inputs) {
    const width = 1120;
    const height = 236;
    const margin = { top: 4, right: 76, bottom: 44, left: 76 };
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    const plotBottom = margin.top + plotHeight;
    const rows = calculation.planRows;
    const minAge = rows[0].age;
    const maxAge = rows[rows.length - 1].age;
    const fireAge = calculation.fireRow
      ? calculation.fireRow.age
      : inputs.retirementAge;
    const pensionStopAge = calculation.pensionStopRow
      ? Math.min(calculation.pensionStopRow.age, fireAge)
      : fireAge;
    // A life annuity in payout has no balance. The chart shows the value
    // behind its future payments, as the year table does.
    const pensionValue = (row) =>
      row.ratePension + row.lifeAnnuityDepotValue + row.ageSavings;
    const freeFundsValue = (row) => row.freeFunds + row.ask;
    const showsLoan = calculation.securitiesLoanEnabled;
    const rawMax = Math.max(
      ...rows.map((row) =>
        Math.max(pensionValue(row), freeFundsValue(row), row.loanBalance),
      ),
      1,
    );
    const magnitude = 10 ** Math.floor(Math.log10(rawMax));
    const yMax = Math.ceil(rawMax / magnitude) * magnitude;
    const xForAge = (age) =>
      margin.left + ((age - minAge) / Math.max(1, maxAge - minAge)) * plotWidth;
    const yForValue = (value) => plotBottom - (value / yMax) * plotHeight;
    const pensionPoints = rows.map((row) => ({
      age: row.age,
      x: xForAge(row.age).toFixed(2),
      y: yForValue(pensionValue(row)).toFixed(2),
    }));
    const freeFundsPoints = rows.map((row) => ({
      age: row.age,
      x: xForAge(row.age).toFixed(2),
      y: yForValue(freeFundsValue(row)).toFixed(2),
    }));
    const loanPoints = rows.map((row) => ({
      age: row.age,
      x: xForAge(row.age).toFixed(2),
      y: yForValue(row.loanBalance).toFixed(2),
    }));
    const tooltipHeight = showsLoan ? 100 : 84;
    const totalRowY = showsLoan ? 77 : 61;
    const yTicks = Array.from({ length: 5 }, (_, index) => (yMax / 4) * index);
    const axisRows = rows.filter(
      (row, index) => index === 0 || row.age !== rows[index - 1].age,
    );
    const phaseRects = [
      {
        className: "chart-phase-saving-pension",
        from: minAge,
        to: pensionStopAge,
      },
      {
        className: "chart-phase-saving-free",
        from: pensionStopAge,
        to: fireAge,
      },
      {
        className: "chart-phase-fire",
        from: fireAge,
        to: inputs.retirementAge,
      },
      {
        className: "chart-phase-pension",
        from: inputs.retirementAge,
        to: maxAge,
      },
    ]
      .filter((phase) => phase.to > phase.from)
      .map(
        (phase) =>
          `<rect class="${phase.className}" x="${xForAge(phase.from)}" y="${margin.top}" width="${xForAge(phase.to) - xForAge(phase.from)}" height="${plotHeight}" />`,
      )
      .join("");
    const gridLines = yTicks
      .map((value) => {
        const y = yForValue(value);
        return `<line class="chart-grid-line" x1="${margin.left}" x2="${width - margin.right}" y1="${y}" y2="${y}" />`;
      })
      .join("");
    const yAxisLabels = yTicks
      .map((value) => {
        const y = yForValue(value);
        return `<text class="chart-axis-label" x="${margin.left - 12}" y="${y + 4}" text-anchor="end">${compactNumber.format(value)} kr.</text>`;
      })
      .join("");
    const boundaries = [pensionStopAge, fireAge, inputs.retirementAge]
      .filter(
        (age, index, ages) =>
          age > minAge && age < maxAge && ages.indexOf(age) === index,
      )
      .map(
        (age) =>
          `<line class="chart-boundary" x1="${xForAge(age)}" x2="${xForAge(age)}" y1="${margin.top}" y2="${plotBottom}" />`,
      )
      .join("");
    const yearAxis = axisRows
      .map((row, index) => {
        const x = xForAge(row.age);
        const nowLabel =
          index === 0
            ? `<text class="chart-now-label" x="${x}" y="${plotBottom + 29}">nu</text>`
            : "";
        return `
          <line class="chart-year-tick" x1="${x}" x2="${x}" y1="${plotBottom}" y2="${plotBottom + 4}" />
          <text class="chart-year-label" x="${x}" y="${plotBottom + 14}">${row.age}</text>
          ${nowLabel}`;
      })
      .join("");
    chart.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Pension og frie midler fra ${ages.format(minAge)} til ${ages.format(maxAge)} år" aria-describedby="wealth-chart-description">
        <desc id="wealth-chart-description">Grafen viser pension og frie midler${showsLoan ? " og lånets hovedstol" : ""} for hvert år. Hold markøren over grafen for at se beløbene og den samlede formue.</desc>
        <defs>
          <clipPath id="chart-plot-clip">
            <rect x="${margin.left}" y="${margin.top}" width="${plotWidth}" height="${plotHeight}" rx="10" />
          </clipPath>
        </defs>
        <rect class="chart-plot-surface" x="${margin.left}" y="${margin.top}" width="${plotWidth}" height="${plotHeight}" rx="10" />
        <g clip-path="url(#chart-plot-clip)">
          ${phaseRects}
          <path class="chart-area-pension" d="${areaPath(pensionPoints, plotBottom)}" />
          <path class="chart-area-free-funds" d="${areaPath(freeFundsPoints, plotBottom)}" />
          ${gridLines}
          ${boundaries}
          <path class="chart-line-pension" d="${pointPath(pensionPoints)}" />
          <path class="chart-line-free-funds" d="${pointPath(freeFundsPoints)}" />
          ${showsLoan ? `<path class="chart-line-loan" d="${pointPath(loanPoints)}" />` : ""}
        </g>
        ${yAxisLabels}
        ${yearAxis}
        <rect class="chart-hover-target" x="${margin.left}" y="${margin.top}" width="${plotWidth}" height="${plotHeight}" tabindex="0" role="img" aria-label="Vis beløb for et bestemt år" />
        <g class="chart-hover-layer" style="display: none" aria-hidden="true">
          <line class="chart-hover-line" x1="0" x2="0" y1="${margin.top}" y2="${plotBottom}" />
          <circle class="chart-hover-point-pension" cx="0" cy="0" r="4" />
          <circle class="chart-hover-point-free-funds" cx="0" cy="0" r="4" />
          ${showsLoan ? '<circle class="chart-hover-point-loan" cx="0" cy="0" r="4" />' : ""}
          <g class="chart-tooltip">
            <rect class="chart-tooltip-box" width="184" height="${tooltipHeight}" rx="6" />
            <text id="chart-tooltip-title" class="chart-tooltip-title" x="10" y="17"></text>
            <text class="chart-tooltip-label" x="10" y="36">Pension</text>
            <text id="chart-tooltip-pension" class="chart-tooltip-value" x="174" y="36"></text>
            <text class="chart-tooltip-label" x="10" y="52">Frie midler</text>
            <text id="chart-tooltip-free-funds" class="chart-tooltip-value" x="174" y="52"></text>
            ${
              showsLoan
                ? `<text class="chart-tooltip-label" x="10" y="68">Lån</text>
            <text id="chart-tooltip-loan" class="chart-tooltip-value" x="174" y="68"></text>`
                : ""
            }
            <line class="chart-tooltip-total-rule" x1="10" x2="174" y1="${totalRowY}" y2="${totalRowY}" />
            <text class="chart-tooltip-label" x="10" y="${totalRowY + 15}">${showsLoan ? "Formue minus lån" : "Samlet formue"}</text>
            <text id="chart-tooltip-total" class="chart-tooltip-value" x="174" y="${totalRowY + 15}"></text>
          </g>
        </g>
      </svg>`;

    const svg = chart.querySelector("svg");
    const hoverTarget = svg.querySelector(".chart-hover-target");
    const hoverLayer = svg.querySelector(".chart-hover-layer");
    const hoverLine = svg.querySelector(".chart-hover-line");
    const hoverPensionPoint = svg.querySelector(".chart-hover-point-pension");
    const hoverFreeFundsPoint = svg.querySelector(
      ".chart-hover-point-free-funds",
    );
    const hoverLoanPoint = svg.querySelector(".chart-hover-point-loan");
    const tooltip = svg.querySelector(".chart-tooltip");
    let activeIndex = 0;

    function showYear(index) {
      activeIndex = Math.max(0, Math.min(rows.length - 1, index));
      const row = rows[activeIndex];
      const pensionPoint = pensionPoints[activeIndex];
      const freeFundsPoint = freeFundsPoints[activeIndex];
      const x = Number(pensionPoint.x);
      const pensionY = Number(pensionPoint.y);
      const freeFundsY = Number(freeFundsPoint.y);
      const tooltipWidth = 184;
      const tooltipX =
        x > width - margin.right - tooltipWidth - 16
          ? x - tooltipWidth - 12
          : x + 12;
      const tooltipY = margin.top + 8;

      hoverLine.setAttribute("x1", x);
      hoverLine.setAttribute("x2", x);
      hoverPensionPoint.setAttribute("cx", x);
      hoverPensionPoint.setAttribute("cy", pensionY);
      hoverFreeFundsPoint.setAttribute("cx", x);
      hoverFreeFundsPoint.setAttribute("cy", freeFundsY);
      if (showsLoan) {
        hoverLoanPoint.setAttribute("cx", x);
        hoverLoanPoint.setAttribute("cy", loanPoints[activeIndex].y);
        svg.querySelector("#chart-tooltip-loan").textContent = currency.format(
          row.loanBalance,
        );
      }
      const netBalance = row.totalDepotValue - row.loanBalance;
      tooltip.setAttribute("transform", `translate(${tooltipX} ${tooltipY})`);
      svg.querySelector("#chart-tooltip-title").textContent =
        `${row.date.getFullYear()} · ${ages.format(row.age)} år`;
      svg.querySelector("#chart-tooltip-pension").textContent = currency.format(
        pensionValue(row),
      );
      svg.querySelector("#chart-tooltip-free-funds").textContent =
        currency.format(freeFundsValue(row));
      svg.querySelector("#chart-tooltip-total").textContent =
        currency.format(netBalance);
      const loanLabel = showsLoan
        ? ` Lån ${currency.format(row.loanBalance)} Formue minus lån`
        : " Samlet formue";
      hoverTarget.setAttribute(
        "aria-label",
        `${row.date.getFullYear()}, ${ages.format(row.age)} år. Pension ${currency.format(pensionValue(row))} Frie midler ${currency.format(freeFundsValue(row))}${loanLabel} ${currency.format(netBalance)}`,
      );
      hoverLayer.style.display = "block";
    }

    function showPointerYear(event) {
      const rect = svg.getBoundingClientRect();
      const viewBoxX = ((event.clientX - rect.left) / rect.width) * width;
      const progress = Math.max(
        0,
        Math.min(1, (viewBoxX - margin.left) / plotWidth),
      );
      const targetAge = minAge + progress * (maxAge - minAge);
      const nearestIndex = rows.reduce(
        (bestIndex, row, index) =>
          Math.abs(row.age - targetAge) <
          Math.abs(rows[bestIndex].age - targetAge)
            ? index
            : bestIndex,
        0,
      );
      showYear(nearestIndex);
    }

    hoverTarget.addEventListener("pointermove", showPointerYear);
    hoverTarget.addEventListener("pointerdown", showPointerYear);
    hoverTarget.addEventListener("pointerleave", () => {
      hoverLayer.style.display = "none";
    });
    hoverTarget.addEventListener("focus", () => showYear(activeIndex));
    hoverTarget.addEventListener("blur", () => {
      hoverLayer.style.display = "none";
    });
    hoverTarget.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
        return;
      }
      event.preventDefault();
      if (event.key === "Home") {
        showYear(0);
      } else if (event.key === "End") {
        showYear(rows.length - 1);
      } else {
        showYear(activeIndex + (event.key === "ArrowRight" ? 1 : -1));
      }
    });
  }

  const HISTORY_WORKER_URL = "./scenario-worker.js?v=20261218-2";
  const resultAges = document.querySelector("#result-heading");
  const holdsPlaceholder = "Holder i … ud af 10 forløb";
  let historyWorker = null;
  let historyJobId = 0;
  let historyTimer = null;

  // The word for an age follows how many of ten paths it holds in.
  const HOLDS_WORDS = [
    "Dristig",
    "Dristig",
    "Dristig",
    "Optimistisk",
    "Optimistisk",
    "Realistisk",
    "Pragmatisk",
    "Pragmatisk",
    "Forsigtig",
    "Forsigtig",
    "Forsigtig",
  ];

  // 0 and 10 of 10 are kept for no path and every path, so a share that
  // rounds to them still shows that some paths fail or hold.
  function pathsOfTen(share) {
    const rounded = Math.round(share * 10);
    return share > 0 && share < 1 ? Math.min(9, Math.max(1, rounded)) : rounded;
  }

  function showHolds(prefix, share) {
    const paths = pathsOfTen(share);
    setText(`${prefix}-label`, HOLDS_WORDS[paths]);
    setText(`${prefix}-holds`, `Holder i ${paths} ud af 10 forløb`);
  }

  function showHistory(row, expectedAge) {
    showHolds("result-fire", row.successRate);
    const target = row.targetFireAges[0];
    if (target.fireAge === null) {
      setText("result-careful-label", "Forsigtig");
      setText("result-careful-age", "—");
      setText(
        "result-careful-holds",
        "Holder ikke i 9 ud af 10 forløb før pension",
      );
      return;
    }
    // When the expected age already holds in 9 of 10 paths, the careful age
    // is the expected age, so it never comes before it.
    const careful =
      row.successRate >= target.target
        ? { age: expectedAge, share: row.successRate }
        : { age: target.fireAge, share: target.successRate };
    setText("result-careful-age", `${ages.format(careful.age)} år`);
    showHolds("result-careful", careful.share);
  }

  // The centered historical test can take a second, so it runs in a worker once the
  // form has been quiet for a moment. The expected age shows at once. The
  // last history result stays, dimmed, until the new one arrives, so the
  // card keeps its height while the test runs.
  function renderHistory(inputs, fire) {
    clearTimeout(historyTimer);
    historyWorker?.terminate();
    historyWorker = null;
    document.querySelector("#result-careful").hidden = !fire;
    resultAges.classList.toggle("is-updating", Boolean(fire));
    if (!fire) {
      setText("result-fire-label", "Forventet");
      setText("result-fire-holds", "");
      setText("result-careful-age", "");
      return;
    }
    if (!document.querySelector("#result-careful-age").textContent) {
      setText("result-fire-label", "…");
      setText("result-careful-label", "…");
      setText("result-fire-holds", holdsPlaceholder);
      setText("result-careful-age", "…");
      setText("result-careful-holds", holdsPlaceholder);
    }
    historyTimer = setTimeout(() => {
      const jobId = (historyJobId += 1);
      const worker = new Worker(HISTORY_WORKER_URL);
      historyWorker = worker;
      worker.addEventListener("message", ({ data }) => {
        if (data.jobId !== jobId || data.type === "progress") {
          return;
        }
        worker.terminate();
        historyWorker = null;
        resultAges.classList.remove("is-updating");
        if (data.type === "error") {
          setText("result-careful-age", "—");
          return;
        }
        showHistory(data.rows[0], fire.age);
      });
      worker.postMessage({
        jobId,
        test: "centeredHistorical",
        inputs,
        options: {
          data: "world",
          from: 1900,
          strategies: [inputs.returnStrategy],
          targets: [0.9],
        },
        calculationTime: Date.now(),
      });
    }, 300);
  }

  function render(calculation, inputs) {
    const stop = calculation.pensionStopRow;
    const fire = calculation.fireRow;

    setText(
      "result-fire-age",
      fire ? `${ages.format(fire.age)} år` : "Ikke nået",
    );
    renderHistory(inputs, fire);
    setText(
      "result-withdrawal",
      inputs.withdrawalAfterTax
        ? `${currency.format(inputs.desiredAnnualWithdrawal)} om året efter skat`
        : `${currency.format(inputs.desiredAnnualWithdrawal)} om året før skat`,
    );
    setText(
      "result-final-balance",
      currency.format(calculation.finalRow.totalBalance),
    );
    setText("result-final-age", ages.format(calculation.finalRow.age));
    setText(
      "result-pension-stop-age",
      stop ? `${ages.format(stop.age)} år` : "—",
    );
    setText(
      "result-pension-stop-label",
      stop ? "Stop pensionsindbetaling" : "Fortsæt pensionsindbetaling",
    );
    setText(
      "result-pension-stop-note",
      stop
        ? stop.coastFinanced
          ? "Pensionen kan vokse videre uden nye indbetalinger."
          : "Den samlede formue finansierer planen uden nye indbetalinger."
        : "Pensionsmålet er ikke nået før pensionsalderen.",
    );
    setText(
      "result-fire-milestone-age",
      fire ? `${ages.format(fire.age)} år` : "—",
    );
    setText(
      "result-fire-milestone-label",
      fire ? "Start FIRE" : "FIRE-målet er ikke nået",
    );
    setText(
      "result-fire-milestone-note",
      fire
        ? calculation.loanShare > 0
          ? `Frie midler og lån finansierer de næste ${years.format(fire.bridgeYears)} år.`
          : `Frie midler finansierer de næste ${years.format(fire.bridgeYears)} år.`
        : "De valgte indbetalinger finansierer ikke hele FIRE-perioden.",
    );
    setText("result-retirement-age", `${inputs.retirementAge} år`);
    setText(
      "result-retirement-note",
      calculation.isFullyFunded
        ? `Pension og eventuelle frie midler finansierer perioden frem til ${ages.format(calculation.finalRow.age)} år.`
        : calculation.firstShortfallDate
          ? `Formuen dækker ikke den ønskede hævning fra ${dateFormat.format(calculation.firstShortfallDate)}.`
          : "Formuen dækker ikke den ønskede hævning gennem hele perioden.",
    );

    renderPhases(calculation, inputs);
    renderChart(calculation, inputs);

    setText("current-age", `${calculation.currentAge} år`);
    const realReturn = (growthReturn, defensiveReturn) =>
      calculation.returnStrategy === "none" ||
      calculation.returnStrategy === "securitiesLoan"
        ? percent.format(growthReturn)
        : `${percent.format(defensiveReturn)} – ${percent.format(growthReturn)}`;
    setText(
      "real-pension-return",
      realReturn(
        calculation.realPensionReturn,
        calculation.defensiveRealPensionReturn,
      ),
    );
    setText(
      "real-ask-return",
      realReturn(
        calculation.realAskReturn,
        calculation.defensiveRealAskReturn,
      ),
    );
    setText(
      "real-free-return",
      realReturn(
        calculation.realFreeFundsReturn,
        calculation.defensiveRealFreeFundsReturn,
      ),
    );
    setText(
      "total-free-funds-tax",
      currency.format(calculation.totalFreeFundsTax),
    );
    setText(
      "total-pension-withdrawal-tax",
      currency.format(calculation.totalPensionWithdrawalTax),
    );
    setText(
      "effective-free-funds-tax-rate",
      percent.format(calculation.effectiveFreeFundsTaxRate),
    );
    setText(
      "annual-net-contribution-budget",
      currency.format(calculation.annualNetContributionBudget),
    );
    setText(
      "age-savings-contribution-limit",
      currency.format(calculation.ageSavingsContributionLimit),
    );
    setText(
      "life-annuity-balance-at-retirement",
      currency.format(calculation.lifeAnnuityBalanceAtRetirement),
    );
    setText(
      "life-annuity-annual-income",
      currency.format(calculation.lifeAnnuityAnnualIncome),
    );
    setText(
      "life-annuity-conversion-rate",
      percent.format(calculation.lifeAnnuityConversionRate),
    );
    setText(
      "life-annuity-expected-age",
      `${years.format(calculation.lifeAnnuityExpectedAgeAtDeath)} år`,
    );
    setText(
      "required-at-retirement",
      calculation.requiredAtRetirement === null
        ? "—"
        : currency.format(calculation.requiredAtRetirement),
    );
    setText(
      "pension-target-today",
      calculation.pensionTargetToday === null
        ? "—"
        : currency.format(calculation.pensionTargetToday),
    );
    setText(
      "pension-stop-age",
      stop ? `${ages.format(stop.age)} år` : "Ikke nået",
    );
    setText("pension-stop-date", stop ? dateFormat.format(stop.date) : "—");
    setText(
      "pension-at-stop",
      stop
        ? currency.format(stop.ratePension + stop.lifeAnnuity + stop.ageSavings)
        : "—",
    );
    setText(
      "pension-target-at-stop",
      stop ? currency.format(calculation.pensionTargetAtStop) : "—",
    );
    setText(
      "fire-age",
      fire ? `${ages.format(fire.age)} år` : "Ikke nået før pension",
    );
    setText("fire-date", fire ? dateFormat.format(fire.date) : "—");
    setText(
      "bridge-years",
      fire ? `${years.format(fire.bridgeYears)} år` : "—",
    );
    setText("free-at-fire", fire ? currency.format(fire.freeFunds) : "—");
    setText("ask-at-fire", fire ? currency.format(fire.ask) : "—");
    setText(
      "bridge-withdrawal",
      fire ? currency.format(fire.possibleBridgeWithdrawal) : "—",
    );
    setText("final-date", dateFormat.format(calculation.finalRow.date));
    setText(
      "final-balance",
      currency.format(calculation.finalRow.totalBalance),
    );
    setText(
      "final-pension",
      currency.format(
        calculation.finalRow.ratePension +
          calculation.finalRow.lifeAnnuity +
          calculation.finalRow.ageSavings,
      ),
    );
    setText(
      "final-free-funds",
      currency.format(
        calculation.finalRow.freeFunds + calculation.finalRow.ask,
      ),
    );

    const showsLoan = calculation.securitiesLoanEnabled;
    document
      .querySelectorAll("[data-loan-column], [data-loan-figure]")
      .forEach((element) => {
        element.hidden = !showsLoan;
      });
    setText("loan-share", percent.format(calculation.loanShare));
    setText(
      "max-loan-balance",
      currency.format(calculation.maxLoanBalance),
    );
    setText(
      "max-loan-to-value",
      calculation.maxLoanToValue === null
        ? "—"
        : percent.format(calculation.maxLoanToValue),
    );
    setText(
      "total-loan-interest",
      currency.format(calculation.totalLoanInterest),
    );
    tableBody.innerHTML = calculation.planRows
      .map((row) =>
        rowMarkup(row, inputs.freeFundsInventoryShare, showsLoan),
      )
      .join("");
    latestProjection = {
      rows: calculation.planRows,
      freeFundsInventoryShare: inputs.freeFundsInventoryShare,
      showsLoan,
    };
    markContributionLimit(
      "annualAgeSavingsContribution",
      calculation.ageSavingsContributionLimitExceeded,
      calculation.ageSavingsContributionLimit,
    );
    markContributionLimit(
      "annualLifeAnnuityContribution",
      calculation.lifeAnnuityContributionLimitExceeded,
      calculation.lifeAnnuityContributionLimit,
    );
    ageSavingsRedirectMessage.hidden =
      calculation.annualAgeSavingsContributionRedirected <= 0;
    ageSavingsRedirectMessage.textContent =
      calculation.annualAgeSavingsContributionRedirected > 0
        ? `${currency.format(calculation.annualAgeSavingsContributionRedirected)} over loftet flyttes til frie midler i beregningen.`
        : "";
    ratePensionSplitMessage.hidden =
      calculation.annualNonDeductibleRatePensionContribution <= 0;
    ratePensionSplitMessage.textContent =
      calculation.annualNonDeductibleRatePensionContribution > 0
        ? `${currency.format(calculation.annualDeductibleRatePensionContribution)} får fradrag. ${currency.format(calculation.annualNonDeductibleRatePensionContribution)} over rateloftet regnes som hovedstol uden fradrag. Flytter dit pensionsselskab beløbet til livrente, skal du indtaste det under Livrente i stedet.`
        : "";
    lifeAnnuityLimitMessage.hidden =
      !calculation.lifeAnnuityContributionLimitExceeded;
    lifeAnnuityLimitMessage.textContent =
      calculation.lifeAnnuityContributionLimitExceeded
        ? `Kun ${currency.format(calculation.lifeAnnuityContributionLimit)} af livrenteindbetalingen får den angivne skattebesparelse i den enkle private model.`
        : "";
    errorBox.hidden = true;
    results.hidden = false;
  }

  function update(event) {
    if (event) {
      event.preventDefault();
    }

    try {
      const inputs = readInputs();
      const calculation = calculateFire(inputs);
      render(calculation, inputs);
      if (!latestOptimization) {
        renderOptimizationPreview(inputs, calculation);
      }
      // Some plan changes, such as an applied allocation or a loaded plan
      // code, set the form without input events. The debug panel listens
      // for this event instead.
      window.dispatchEvent(new Event("fireplanupdate"));
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.hidden = false;
      results.hidden = true;
    }
  }

  form.addEventListener("submit", update);
  form.addEventListener("input", (event) => {
    cancelActiveOptimization();
    setPlanCodeStatus("");
    hideOptimizationResult();
    if (event.target.matches("[data-number-format='integer']")) {
      formatNumberInput(event.target, true);
    }
    if (event.target === form.elements.contributionsFollowInflation) {
      renderInflationState();
    }
    if (
      event.target === form.elements.redirectPensionContributionsToFreeFunds
    ) {
      renderPensionRedirectState();
    }
    if (event.target === form.elements.withdrawalAfterTax) {
      renderWithdrawalTaxState();
    }
    if (event.target.name === "freeFundsInventoryShare") {
      renderFreeFundsTaxation();
    }
    if (
      event.target === form.elements.returnStrategy ||
      event.target === form.elements.returnRate
    ) {
      renderReturnStrategyState();
    }
    update(event);
  });
  optimizeButton.addEventListener("click", runContributionOptimization);
  // The debug panel reads the plan from the form without changing it.
  window.FireApp = Object.freeze({ readInputs });
  applyOptimizationButton.addEventListener("click", applyOptimization);
  document
    .querySelector("#download-projection")
    .addEventListener("click", downloadProjection);
  contributionLockButtons.forEach((button) => {
    button.addEventListener("click", () => toggleContributionLock(button));
  });
  savePlanCodeButton.addEventListener("click", () =>
    openPlanCodeDialog("save"),
  );
  loadPlanCodeButton.addEventListener("click", () =>
    openPlanCodeDialog("load"),
  );
  closePlanCodeDialogButton.addEventListener("click", () =>
    closePlanCodeDialog(),
  );
  copyPlanCodeButton.addEventListener("click", copySavedPlanCode);
  applyPlanCodeButton.addEventListener("click", loadPlanCode);
  storePlanForm.addEventListener("submit", storeCurrentPlan);
  planCodeDialog.addEventListener("click", (event) => {
    if (event.target === planCodeDialog) {
      closePlanCodeDialog();
    }
  });
  planCodeDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closePlanCodeDialog();
  });
  planCodeDialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closePlanCodeDialog();
    }
  });

  formattedNumberInputs.forEach((input) => {
    formatNumberInput(input);
    addNumberSteppers(input);
  });
  nativeNumberInputs.forEach((input) => addNumberSteppers(input));
  renderInflationState();
  renderPensionRedirectState();
  renderWithdrawalTaxState();
  renderFreeFundsTaxation();
  renderReturnStrategyState();

  update();
})();
