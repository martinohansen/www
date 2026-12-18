const assert = require("node:assert/strict");
const { calculateFire } = require("./calculations.js");

const asOfDate = new Date(2026, 7, 4);
const inputs = {
  currentAge: 32,
  retirementAge: 70,
  payoutYears: 15,
  desiredAnnualWithdrawal: 300000,
  ratePensionBalance: 500000,
  lifeAnnuityBalance: 0,
  ageSavingsBalance: 50000,
  freeFundsBalance: 250000,
  freeFundsCostBasis: 250000,
  askBalance: 150000,
  annualRatePensionContribution: 60000,
  annualLifeAnnuityContribution: 0,
  annualAgeSavingsContribution: 9400,
  annualFreeFundsContribution: 60000,
  pensionTax: 0.153,
  pensionWithdrawalTax: 0.37,
  askTax: 0.17,
  returnRate: 0.07,
  inflationRate: 0.02,
  withdrawalAfterTax: true,
};

function assertClose(actual, expected, tolerance = 0.01) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} differs from ${expected}`,
  );
}

const withoutLoan = calculateFire(inputs, asOfDate);
const withLoan = calculateFire(
  { ...inputs, returnStrategy: "securitiesLoan" },
  asOfDate,
);

// A loan too small to move the FIRE date is not taken.
const unneededLoan = calculateFire(
  {
    ...inputs,
    returnStrategy: "securitiesLoan",
    loanToValueLimit: 0.3,
  },
  asOfDate,
);
assert.equal(unneededLoan.loanShare, 0);
assert.equal(unneededLoan.maxLoanBalance, 0);
assert.equal(unneededLoan.maxLoanToValue, null);

// Borrowing against free funds lets pension payouts fund part of the FIRE
// years, so FIRE starts earlier.
assert.ok(withLoan.fireRow.age < withoutLoan.fireRow.age);
assert.ok(withLoan.isFullyFunded);
assert.ok(withLoan.loanShare > 0 && withLoan.loanShare <= 1);
assert.ok(withLoan.maxLoanBalance > 0);
assert.ok(withLoan.maxLoanToValue > 0 && withLoan.maxLoanToValue <= 0.8 + 1e-9);

const drawdownRows = withLoan.planRows.filter(
  (row) => row.phase === "FIRE" || row.phase === "Pension",
);
drawdownRows.forEach((row) => {
  const spending = row.netWithdrawal + row.loanDraw - row.loanRepayment;
  assert.ok(spending + 0.01 >= inputs.desiredAnnualWithdrawal);
  if (row.loanToValue !== null) {
    assert.ok(row.loanToValue <= 0.8 + 1e-9);
  }
  if (row.phase === "FIRE") {
    assert.equal(row.loanRepayment, 0);
  } else {
    assert.equal(row.loanDraw, 0);
  }
});
assert.ok(drawdownRows.some((row) => row.loanDraw > 0));
assert.ok(drawdownRows.some((row) => row.loanInterestCreditUsed > 0));

// The loan is repaid with the last payout.
assertClose(withLoan.finalRow.loanBalance, 0);

// A loan that grows faster than the collateral triggers a forced sale.
const marginCall = calculateFire(
  {
    ...inputs,
    returnStrategy: "securitiesLoan",
    loanInterestRate: 0.12,
  },
  asOfDate,
);
marginCall.planRows.forEach((row) => {
  if (row.loanToValue !== null) {
    assert.ok(row.loanToValue <= 0.8 + 1e-6);
  }
});

// A forced sale is taxed on top of the gain from the same year's
// withdrawal, so the 27 % bracket is used once a year.
function shareIncomeTax(gain) {
  return Math.min(gain, 79400) * 0.27 + Math.max(0, gain - 79400) * 0.42;
}
const forcedSale = calculateFire(
  { ...inputs, returnStrategy: "securitiesLoan" },
  asOfDate,
  { fireYear: 20, loanShare: 0.5 },
);
const forcedSaleRows = forcedSale.planRows.filter(
  (row) => row.marginCallSale > 0 && row.realizedFreeFundsGain > 0,
);
assert.ok(forcedSaleRows.length > 0);
forcedSaleRows.forEach((row) => {
  const gainShare = 1 - row.freeFundsCostBasis / row.freeFunds;
  const forcedSaleGain = row.marginCallSale * gainShare;
  assertClose(
    row.marginCallTax,
    shareIncomeTax(row.realizedFreeFundsGain + forcedSaleGain) -
      shareIncomeTax(row.realizedFreeFundsGain),
    1,
  );
});

assert.throws(
  () =>
    calculateFire(
      { ...inputs, returnStrategy: "securitiesLoan", loanToValueLimit: 0 },
      asOfDate,
    ),
  /maksimale belåningsgrad/,
);
assert.throws(
  () =>
    calculateFire(
      { ...inputs, returnStrategy: "securitiesLoan", loanInterestRate: -0.01 },
      asOfDate,
    ),
  /Lånerenten/,
);
// The lending value has no upper limit.
calculateFire(
  { ...inputs, returnStrategy: "securitiesLoan", loanToValueLimit: 1.5 },
  asOfDate,
);

console.log("Loan tests passed");
