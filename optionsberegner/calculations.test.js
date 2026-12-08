const assert = require("node:assert/strict");
const {
  salaryTax,
  extraSalaryTax,
  shareIncomeTax,
  calculate7P,
  calculate28,
  calculate16,
  shareValues,
} = require("./calculations.js");

function assertClose(actual, expected, tolerance = 0.01) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} differs from ${expected}`,
  );
}

const rates = { municipalRate: 0.25 };

// 600,000 kr.: AM 48,000, municipal 106,975, bottom 59,605.63.
assertClose(salaryTax(600000, rates), 214580.63);
assertClose(salaryTax(700000, rates), 256629.83);
// 800,000 kr. gives 62,100 kr. above the middle tax threshold.
assertClose(salaryTax(800000, rates), 303336.53);
assertClose(extraSalaryTax(600000, 100000, rates), 42049.2);

assertClose(shareIncomeTax(100000), 89600 * 0.27 + 10400 * 0.42);
assertClose(shareIncomeTax(100000, { married: true }), 27000);
assertClose(shareIncomeTax(-10000), -2700);

const inputs = {
  count: 1000,
  strike: 100,
  grantValue: 30,
  exercisePrice: 200,
  salePrice: 250,
  baseSalary: 600000,
  rates,
  married: false,
  limitRate: 0.1,
};

// Section 28: 100,000 kr. salary at exercise, 50,000 kr. share income at sale.
const p28 = calculate28(inputs);
assertClose(p28.salaryAtExercise, 100000);
assertClose(p28.taxAtExercise, 42049.2);
assertClose(p28.shareIncomeAtSale, 50000);
assertClose(p28.taxAtSale, 13500);
assertClose(p28.net, 150000 - 42049.2 - 13500);
assertClose(p28.cashAtExercise, 100000 + 42049.2);

// Section 16: 30,000 kr. salary at grant, 120,000 kr. share income at sale.
const p16 = calculate16(inputs);
assertClose(p16.salaryAtGrant, 30000);
assertClose(p16.shareIncomeAtSale, 120000);
assertClose(p16.taxAtSale, shareIncomeTax(120000));

// Section 7P within the limit: 30,000 kr. grant value is under 60,000 kr.
const p7 = calculate7P(inputs);
assertClose(p7.excessCount, 0);
assertClose(p7.taxAtExercise, 0);
assertClose(p7.shareIncomeAtSale, 150000);
assertClose(p7.taxAtSale, shareIncomeTax(150000));

// Section 7P above the limit: half of the grant value exceeds 10 % of salary,
// so half of the options are taxed under section 28.
const overLimit = calculate7P({ ...inputs, grantValue: 120 });
assertClose(overLimit.coveredCount, 500);
assertClose(overLimit.salaryAtExercise, 50000);
assertClose(overLimit.taxAtExercise, extraSalaryTax(600000, 50000, rates));
assertClose(overLimit.shareIncomeAtSale, 50000 * 1.5 + 25000);

// A price drop after exercise gives a share loss under section 28.
const drop = calculate28({ ...inputs, salePrice: 150 });
assertClose(drop.shareIncomeAtSale, -50000);
assertClose(drop.taxAtSale, -13500);

assert.deepEqual(shareValues(inputs), {
  exerciseValue: 200000,
  saleValue: 250000,
  gain: 150000,
});

console.log("optionsberegner calculations: ok");
