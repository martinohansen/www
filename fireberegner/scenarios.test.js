const assert = require("node:assert/strict");
const {
  runScenarios,
  runHistoricalTest,
  runMonteCarloTest,
} = require("./scenarios.js");

const asOfDate = new Date(2026, 11, 15);
const plan = {
  currentAge: 30,
  retirementAge: 70,
  payoutYears: 20,
  desiredAnnualWithdrawal: 300000,
  ratePensionBalance: 500000,
  lifeAnnuityBalance: 0,
  ratePensionNonDeductibleBasis: 0,
  ageSavingsBalance: 50000,
  freeFundsBalance: 250000,
  freeFundsCostBasis: 250000,
  askBalance: 150000,
  annualRatePensionContribution: 60000,
  annualLifeAnnuityContribution: 0,
  annualAgeSavingsContribution: 9900,
  annualFreeFundsContribution: 50000,
  ageSavingsContributionLimit: 9900,
  pensionTax: 0.153,
  ratePensionContributionTaxRelief: 0.4,
  pensionWithdrawalTax: 0.37,
  askTax: 0.17,
  freeFundsInventoryShare: 0,
  returnRate: 0.07,
  inflationRate: 0.02,
  lifeAnnuityPayoutRate: 0.0322,
  defensiveReturnRate: 0.04,
  returnDeclineYears: 10,
  returnRecoveryYears: 15,
  loanInterestRate: 0.043,
  loanToValueLimit: 0.8,
  returnStrategy: "none",
  withdrawalAfterTax: true,
  contributionsFollowInflation: true,
  redirectPensionContributionsToFreeFunds: false,
};

function assertPathTest(rows, targets) {
  rows.forEach((row) => {
    assert.ok(row.successRate >= 0 && row.successRate <= 1);
    assert.ok(row.paths > 0);
    let previousAge = -Infinity;
    row.targetFireAges.forEach(({ target, fireAge, successRate }) => {
      if (fireAge === null) {
        return;
      }
      // Each target age holds in at least the target share of the paths.
      assert.ok(successRate >= target);
      assert.ok(fireAge >= previousAge);
      previousAge = fireAge;
    });
    assert.equal(row.targetFireAges.length, targets.length);
    assert.equal(row.bands.startAge, row.expectedFireAge);
    row.bands.wealth.forEach(({ low, median, high }) => {
      assert.ok(low <= median && median <= high);
    });
  });
}

const targets = [0.5, 0.9];
const historical = runHistoricalTest(plan, { targets }, asOfDate);
assert.equal(historical.length, 4);
assertPathTest(historical, targets);

const monteCarlo = runMonteCarloTest(
  plan,
  { targets, paths: 40, strategies: ["none", "securitiesLoan"] },
  asOfDate,
);
assert.deepEqual(
  monteCarlo.map((row) => row.strategy),
  ["none", "securitiesLoan"],
);
assertPathTest(monteCarlo, targets);
// The same seed gives the same paths.
assert.deepEqual(
  runMonteCarloTest(plan, { targets, paths: 40, strategies: ["none"] }, asOfDate)[0]
    .targetFireAges,
  monteCarlo[0].targetFireAges,
);

// A crash in the first FIRE year makes the expected plan cut spending.
const [crash] = runScenarios(plan, { strategies: ["none"] }, asOfDate);
assert.equal(crash.crashKept.holds, false);
assert.ok(crash.crashKept.spendingCut > 0);
assert.ok(crash.crashFireAge > crash.expectedFireAge);

const worldOptions = { strategies: ["none"], targets: [0.9] };
const [world] = runHistoricalTest(
  plan,
  { ...worldOptions, data: "world", from: 1900 },
  asOfDate,
);
const [worldSince1971] = runHistoricalTest(
  plan,
  { ...worldOptions, data: "world", from: 1971 },
  asOfDate,
);
assert.equal(world.paths - worldSince1971.paths, 1971 - 1900);
assert.throws(() => runHistoricalTest(plan, { data: "mars" }, asOfDate));

console.log("Scenario tests passed");
