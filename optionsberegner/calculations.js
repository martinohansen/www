(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.OptionCalculations = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  // Danish rates and limits for the 2027 income year.
  const TAX_2027 = Object.freeze({
    laborMarketRate: 0.08,
    personalAllowance: 55700,
    bottomRate: 0.1201,
    middleRate: 0.075,
    middleThreshold: 673900,
    topRate: 0.075,
    topThreshold: 800500,
    topTopRate: 0.05,
    topTopThreshold: 2668200,
    // The ceiling covers municipal, bottom and middle tax, but not church tax.
    taxCeiling: 0.4457,
    employmentDeductionRate: 0.1275,
    employmentDeductionMax: 65200,
    jobDeductionRate: 0.045,
    jobDeductionFloor: 242100,
    jobDeductionMax: 3200,
    shareIncomeThreshold: 89600,
    shareIncomeLowRate: 0.27,
    shareIncomeHighRate: 0.42,
  });

  const REGIME = Object.freeze({
    p7: "7P",
    p28: "28",
    p16: "16",
  });

  function positive(value) {
    return Math.max(0, value);
  }

  // Tax on a full year of AM-income (salary) for an employee with no other
  // income or deductions. Returns the total of AM-bidrag and income tax.
  function salaryTax(grossSalary, { municipalRate, churchRate = 0 }, tax = TAX_2027) {
    const gross = positive(grossSalary);
    const laborMarket = gross * tax.laborMarketRate;
    const personalIncome = gross - laborMarket;
    const employmentDeduction = Math.min(
      gross * tax.employmentDeductionRate,
      tax.employmentDeductionMax,
    );
    const jobDeduction = Math.min(
      positive(gross - tax.jobDeductionFloor) * tax.jobDeductionRate,
      tax.jobDeductionMax,
    );
    const taxableIncome = personalIncome - employmentDeduction - jobDeduction;

    const middleRate = Math.min(
      tax.middleRate,
      positive(tax.taxCeiling - municipalRate - tax.bottomRate),
    );
    const municipal =
      positive(taxableIncome - tax.personalAllowance) * (municipalRate + churchRate);
    const bottom = positive(personalIncome - tax.personalAllowance) * tax.bottomRate;
    const middle = positive(personalIncome - tax.middleThreshold) * middleRate;
    const top = positive(personalIncome - tax.topThreshold) * tax.topRate;
    const topTop = positive(personalIncome - tax.topTopThreshold) * tax.topTopRate;

    return laborMarket + municipal + bottom + middle + top + topTop;
  }

  // Extra salary tax when `extra` is added on top of the base salary in the
  // same income year.
  function extraSalaryTax(baseSalary, extra, rates, tax = TAX_2027) {
    return salaryTax(baseSalary + extra, rates, tax) - salaryTax(baseSalary, rates, tax);
  }

  // Tax on share income for one year with no other share income. A loss is
  // valued at the low rate, which assumes it can be offset in full.
  function shareIncomeTax(gain, { married = false } = {}, tax = TAX_2027) {
    const threshold = tax.shareIncomeThreshold * (married ? 2 : 1);
    if (gain <= 0) {
      return gain * tax.shareIncomeLowRate;
    }
    return (
      Math.min(gain, threshold) * tax.shareIncomeLowRate +
      positive(gain - threshold) * tax.shareIncomeHighRate
    );
  }

  function emptyResult(regime) {
    return {
      regime,
      salaryAtGrant: 0,
      salaryAtExercise: 0,
      shareIncomeAtSale: 0,
      taxAtGrant: 0,
      taxAtExercise: 0,
      taxAtSale: 0,
    };
  }

  function finish(result, inputs) {
    const { count, strike, salePrice } = inputs;
    const totalTax = result.taxAtGrant + result.taxAtExercise + result.taxAtSale;
    const gain = count * (salePrice - strike);
    return {
      ...result,
      totalTax,
      gain,
      net: gain - totalTax,
      effectiveRate: gain > 0 ? totalTax / gain : null,
      cashAtExercise: count * strike + result.taxAtGrant + result.taxAtExercise,
    };
  }

  // Section 28: the spread at exercise is salary. The later price change is
  // share income with the exercise price as the cost basis.
  function calculate28(inputs, count = inputs.count) {
    const { strike, exercisePrice, salePrice, baseSalary, rates, married } = inputs;
    const result = emptyResult(REGIME.p28);
    result.salaryAtExercise = count * positive(exercisePrice - strike);
    result.taxAtExercise = extraSalaryTax(baseSalary, result.salaryAtExercise, rates);
    result.shareIncomeAtSale =
      count * (salePrice - strike) - result.salaryAtExercise;
    result.taxAtSale = shareIncomeTax(result.shareIncomeAtSale, { married });
    return finish(result, { ...inputs, count });
  }

  // Section 16: the option value at grant is salary. The cost basis of the
  // shares is the strike plus that taxed value.
  function calculate16(inputs) {
    const { count, strike, salePrice, grantValue, baseSalary, rates, married } = inputs;
    const result = emptyResult(REGIME.p16);
    result.salaryAtGrant = count * grantValue;
    result.taxAtGrant = extraSalaryTax(baseSalary, result.salaryAtGrant, rates);
    result.shareIncomeAtSale = count * (salePrice - strike - grantValue);
    result.taxAtSale = shareIncomeTax(result.shareIncomeAtSale, { married });
    return finish(result, inputs);
  }

  // Section 7P: nothing is taxed before the sale, and the whole gain is share
  // income. Options whose grant value exceeds the salary limit fall under
  // section 28 instead.
  function calculate7P(inputs) {
    const { count, strike, exercisePrice, salePrice, grantValue, baseSalary, limitRate } =
      inputs;
    const limit = baseSalary * limitRate;
    const totalGrantValue = count * grantValue;
    const coveredCount =
      totalGrantValue > limit ? (count * limit) / totalGrantValue : count;
    const excessCount = count - coveredCount;

    const excess = calculate28(inputs, excessCount);
    const result = emptyResult(REGIME.p7);
    result.salaryAtExercise = excess.salaryAtExercise;
    result.taxAtExercise = excess.taxAtExercise;
    result.shareIncomeAtSale =
      coveredCount * (salePrice - strike) + excess.shareIncomeAtSale;
    result.taxAtSale = shareIncomeTax(result.shareIncomeAtSale, {
      married: inputs.married,
    });
    result.coveredCount = coveredCount;
    result.excessCount = excessCount;
    result.limit = limit;
    return finish(result, inputs);
  }

  function shareValues({ count, strike, exercisePrice, salePrice }) {
    return {
      exerciseValue: count * exercisePrice,
      saleValue: count * salePrice,
      gain: count * (salePrice - strike),
    };
  }

  function calculateAll(inputs) {
    return [calculate7P(inputs), calculate28(inputs), calculate16(inputs)];
  }

  return {
    TAX_2027,
    REGIME,
    salaryTax,
    extraSalaryTax,
    shareIncomeTax,
    calculate7P,
    calculate28,
    calculate16,
    calculateAll,
    shareValues,
  };
});
