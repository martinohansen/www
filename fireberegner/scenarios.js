// Tests a plan against a crash and against a lower return for every return
// strategy. The tests are an experiment and are not part of the plan code.
//
// The crash and the lower return hit only the equity part of a portfolio.
// The equity share of a year is (return - bond return) / (expected return -
// bond return), so the expected return is 100 % equities and the defensive
// return of a strategy is a smaller equity share.
(function (root, factory) {
  const isModule = typeof module === "object" && module.exports;
  const api = factory(
    isModule ? require("./calculations.js") : root.FireCalculations,
    isModule
      ? require("./historical-returns.js")
      : root.FireHistoricalReturns,
    isModule ? require("./world-returns.js") : root.FireWorldReturns,
  );

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }

  root.FireScenarios = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (
  { calculateFire },
  usReturns,
  worldReturns,
) {
  const STRATEGIES = Object.freeze([
    { strategy: "none", label: "Fast afkast" },
    { strategy: "declining", label: "Nedtrapning" },
    { strategy: "riskTent", label: "Obligationstelt" },
    { strategy: "securitiesLoan", label: "Lån i frie midler" },
  ]);

  function runScenarios(
    plan,
    { crash = 0.3, lower = 0.02, bondReturn = 0.03, strategies = null } = {},
    calculationDate = new Date(),
  ) {
    function equityShare(plannedReturn) {
      const share =
        (plannedReturn - bondReturn) / (plan.returnRate - bondReturn);
      return Math.min(1, Math.max(0, share));
    }

    const crashed = (plannedReturn) => {
      const share = equityShare(plannedReturn);
      return share * -crash + (1 - share) * bondReturn;
    };
    const lowered = (plannedReturn) =>
      plannedReturn - equityShare(plannedReturn) * lower;

    const run = (inputs, options = {}) =>
      calculateFire(inputs, calculationDate, {
        includeBridgeCapacity: false,
        ...options,
      });
    const fireAge = (result) => result.fireRow?.age ?? null;

    // The engine knows every future return, so a shortfall is spread over all
    // drawdown years as lower spending instead of an empty account.
    function outcome(result, inputs) {
      const spending = result.planRows
        .filter((row) => row.phase === "FIRE" || row.phase === "Pension")
        .map(
          (row) =>
            (inputs.withdrawalAfterTax ? row.netWithdrawal : row.withdrawal) +
            row.loanDraw -
            row.loanRepayment,
        );
      return {
        holds: result.isFullyFunded,
        spendingCut:
          1 -
          spending.reduce((total, amount) => total + amount, 0) /
            spending.length /
            inputs.desiredAnnualWithdrawal,
        lowestSpending: Math.min(...spending),
        reserve: result.finalReserveAfterTax,
        forcedSales: result.planRows.reduce(
          (total, row) => total + row.marginCallSale,
          0,
        ),
      };
    }

    // The earliest FIRE year whose plan survives a crash in its first FIRE
    // year.
    function crashProofFireAge(inputs, fromYear) {
      const lastYear = inputs.retirementAge - inputs.currentAge;
      for (let year = fromYear; year <= lastYear; year += 1) {
        const result = run(inputs, {
          fireYear: year,
          adjustReturn: (y, r) => (y === year ? crashed(r) : r),
        });
        if (result.isFullyFunded) {
          return inputs.currentAge + year;
        }
      }
      return null;
    }

    return selectedStrategies(strategies).map(({ strategy, label }) => {
      const inputs = { ...plan, returnStrategy: strategy };
      const base = run(inputs);
      const expectedFireAge = fireAge(base);
      if (expectedFireAge === null) {
        return { strategy, label, expectedFireAge };
      }

      const fireYear = expectedFireAge - plan.currentAge;
      // The plan was made on the expected path, so the loan keeps its
      // planned share of each FIRE withdrawal, and the pension contributions
      // stop in the planned year.
      const keptPlan = {
        fireYear,
        loanShare: base.loanShare ?? null,
        pensionStopYear: plannedStopYear(base),
      };
      return {
        strategy,
        label,
        expectedFireAge,
        crashKept: outcome(
          run(inputs, {
            ...keptPlan,
            adjustReturn: (y, r) => (y === fireYear ? crashed(r) : r),
          }),
          inputs,
        ),
        crashFireAge: crashProofFireAge(inputs, fireYear),
        lowerKept: outcome(
          run(inputs, {
            ...keptPlan,
            adjustReturn: (y, r) => (y >= fireYear ? lowered(r) : r),
          }),
          inputs,
        ),
        lowerFireAge: fireAge(
          run(inputs, { adjustReturn: (_y, r) => lowered(r) }),
        ),
      };
    });
  }

  function median(values) {
    if (values.length === 0) {
      return null;
    }
    const sorted = [...values].sort((first, second) => first - second);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;
  }

  // A small seeded generator gives every strategy the same random paths, so
  // differences come from the strategy and not from the draw.
  function seededRandom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function standardNormal(random) {
    const u = Math.max(random(), Number.EPSILON);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
  }

  function percentile(sorted, fraction) {
    return sorted[Math.round(fraction * (sorted.length - 1))];
  }

  // The year the expected plan stops paying into the pension. A plan that
  // never stops gets a year after the last saving year.
  function plannedStopYear(result) {
    return result.pensionCoastRow
      ? result.pensionCoastRow.age - result.currentAge
      : Number.POSITIVE_INFINITY;
  }

  function selectedStrategies(strategies) {
    return strategies
      ? STRATEGIES.filter(({ strategy }) => strategies.includes(strategy))
      : STRATEGIES;
  }

  // Runs each strategy on many return paths. pathsFor(years) returns paths
  // of that many years, each { label, stocks, bonds }. Besides the result at
  // the expected FIRE age, the test finds the earliest FIRE age that holds in
  // each target share of the paths.
  //
  // By default a path starts in the FIRE year, the years before FIRE get the
  // planned return, and the path holds nominal returns. With fromToday, a
  // path starts in the first plan year, and blend(plannedReturn, path, index,
  // inputs) turns the planned return and the path into the year's return.
  function runPathTest(
    plan,
    pathsFor,
    {
      bondReturn = 0.03,
      targets = [0.5, 0.75, 0.9],
      strategies = null,
      onProgress = null,
      fromToday = false,
      blend = null,
    } = {},
    calculationDate = new Date(),
  ) {
    function equityShare(plannedReturn) {
      const share =
        (plannedReturn - bondReturn) / (plan.returnRate - bondReturn);
      return Math.min(1, Math.max(0, share));
    }
    const yearReturn =
      blend ??
      ((plannedReturn, path, index) => {
        const share = equityShare(plannedReturn);
        return share * path.stocks[index] + (1 - share) * path.bonds[index];
      });

    const lastFireYear = plan.retirementAge - plan.currentAge;
    const finalYear = lastFireYear + plan.payoutYears;
    const run = (inputs, options = {}) =>
      calculateFire(inputs, calculationDate, {
        includeBridgeCapacity: false,
        ...options,
      });
    const chosen = selectedStrategies(strategies);
    let finishedStrategies = 0;
    let pathsFromToday = null;
    const pathsFrom = (fireYear) =>
      fromToday
        ? (pathsFromToday ??= pathsFor(finalYear))
        : pathsFor(finalYear - fireYear);

    function evaluateFireYear(inputs, fireYear, recordBands) {
      // The plan for the FIRE year is made on the expected path. On every
      // path, the loan keeps that plan's share of each FIRE withdrawal, and
      // the pension contributions stop in the planned year.
      const expected = run(inputs, { fireYear });
      const plannedLoanShare = expected.loanShare ?? null;
      const plannedPensionStopYear = plannedStopYear(expected);
      const wealthByYear = [];
      const spendingByYear = [];
      const results = pathsFrom(fireYear).map((path) => {
        const result = run(inputs, {
          fireYear,
          loanShare: plannedLoanShare,
          pensionStopYear: plannedPensionStopYear,
          adjustReturn: (year, plannedReturn) => {
            if (fromToday) {
              return yearReturn(plannedReturn, path, year, inputs);
            }
            if (year < fireYear) {
              return plannedReturn;
            }
            return yearReturn(plannedReturn, path, year - fireYear, inputs);
          },
        });
        const drawdownRows = result.planRows.filter(
          (row) => row.phase === "FIRE" || row.phase === "Pension",
        );
        const spending = drawdownRows.map(
          (row) =>
            (inputs.withdrawalAfterTax ? row.netWithdrawal : row.withdrawal) +
            row.loanDraw -
            row.loanRepayment,
        );
        if (recordBands) {
          drawdownRows.forEach((row, index) => {
            (wealthByYear[index] ??= []).push(row.totalBalance - row.loanBalance);
            (spendingByYear[index] ??= []).push(spending[index]);
          });
        }
        return {
          label: path.label,
          holds: result.isFullyFunded,
          spendingCut:
            1 -
            spending.reduce((total, amount) => total + amount, 0) /
              spending.length /
              inputs.desiredAnnualWithdrawal,
          forcedSale: result.planRows.some((row) => row.marginCallSale > 0),
        };
      });

      const failures = results.filter((result) => !result.holds);
      const worst = results.reduce((first, second) =>
        second.spendingCut > first.spendingCut ? second : first,
      );
      const band = (values) =>
        values.map((yearValues) => {
          const sorted = [...yearValues].sort((x, y) => x - y);
          return {
            low: percentile(sorted, 0.1),
            median: percentile(sorted, 0.5),
            high: percentile(sorted, 0.9),
          };
        });
      return {
        fireAge: plan.currentAge + fireYear,
        paths: results.length,
        successRate: (results.length - failures.length) / results.length,
        medianFailureCut: median(failures.map((result) => result.spendingCut)),
        worst: worst.holds ? null : worst,
        forcedSaleRate:
          results.filter((result) => result.forcedSale).length /
          results.length,
        bands: recordBands
          ? {
              startAge: plan.currentAge + fireYear,
              wealth: band(wealthByYear),
              spending: band(spendingByYear),
            }
          : null,
      };
    }

    return chosen.map(({ strategy, label }) => {
      const inputs = { ...plan, returnStrategy: strategy };
      const base = run(inputs);
      const expectedFireYear = base.fireRow
        ? base.fireRow.age - plan.currentAge
        : lastFireYear;
      const evaluations = new Map();
      const evaluate = (fireYear) => {
        if (!evaluations.has(fireYear)) {
          evaluations.set(
            fireYear,
            evaluateFireYear(inputs, fireYear, fireYear === expectedFireYear),
          );
        }
        return evaluations.get(fireYear);
      };

      const atExpected = evaluate(expectedFireYear);
      // The share of paths that hold grows with a later FIRE year, so a
      // bisection finds the earliest year that reaches each target.
      const targetFireAges = targets.map((target) => {
        if (evaluate(lastFireYear).successRate < target) {
          return { target, fireAge: null };
        }
        let unfunded = -1;
        let funded = lastFireYear;
        while (funded - unfunded > 1) {
          const middle = Math.floor((unfunded + funded) / 2);
          if (evaluate(middle).successRate >= target) {
            funded = middle;
          } else {
            unfunded = middle;
          }
        }
        return { target, fireAge: plan.currentAge + funded, ...evaluate(funded) };
      });

      finishedStrategies += 1;
      onProgress?.(finishedStrategies / chosen.length);
      return {
        strategy,
        label,
        expectedFireAge: base.fireRow?.age ?? null,
        expectedPath: base.planRows
          .filter((row) => row.phase === "FIRE" || row.phase === "Pension")
          .map((row) => ({
            age: row.age,
            wealth: row.totalBalance - row.loanBalance,
          })),
        ...atExpected,
        targetFireAges: targetFireAges.map(({ bands, ...rest }) => rest),
      };
    });
  }

  // Real annual returns of each data set. A test can limit a data set to
  // the years from `from` to `to`.
  const HISTORICAL_DATA = Object.freeze({
    us: {
      firstYear: usReturns.firstYear,
      stocks: usReturns.stocks.map(
        (value, index) => (1 + value) / (1 + usReturns.inflation[index]) - 1,
      ),
      bonds: usReturns.bonds.map(
        (value, index) => (1 + value) / (1 + usReturns.inflation[index]) - 1,
      ),
    },
    world: {
      firstYear: worldReturns.firstYear,
      stocks: worldReturns.realStocks,
      bonds: worldReturns.realBonds,
    },
  });

  // The years of a data set from `from` to `to`, with real returns.
  function historicalPeriod(data, from = -Infinity, to = Infinity) {
    const series = HISTORICAL_DATA[data];
    if (!series) {
      throw new Error(`Ukendt datasæt: ${data}`);
    }
    const lastYear = series.firstYear + series.stocks.length - 1;
    const firstYear = Math.max(series.firstYear, from);
    const offset = firstYear - series.firstYear;
    const count = Math.min(lastYear, to) - firstYear + 1;
    return {
      firstYear,
      stocks: series.stocks.slice(offset, offset + count),
      bonds: series.bonds.slice(offset, offset + count),
    };
  }

  function geometricMean(returns) {
    return (
      Math.exp(
        returns.reduce((total, value) => total + Math.log(1 + value), 0) /
          returns.length,
      ) - 1
    );
  }

  function standardDeviation(values) {
    const mean = values.reduce((total, value) => total + value, 0) / values.length;
    return Math.sqrt(
      values.reduce((total, value) => total + (value - mean) ** 2, 0) /
        (values.length - 1),
    );
  }

  function correlation(first, second) {
    const mean = (values) =>
      values.reduce((total, value) => total + value, 0) / values.length;
    const firstMean = mean(first);
    const secondMean = mean(second);
    const covariance = mean(
      first.map(
        (value, index) => (value - firstMean) * (second[index] - secondMean),
      ),
    );
    return (
      (covariance * first.length) /
      (first.length - 1) /
      (standardDeviation(first) * standardDeviation(second))
    );
  }

  // Averages and swings of a data set's real returns, and the yearly series.
  function historicalStats({ data = "us", from, to } = {}) {
    const period = historicalPeriod(data, from, to);
    if (period.stocks.length < 2) {
      throw new Error("Datasættet skal have mindst to år.");
    }
    const describe = (returns) => {
      const logs = returns.map((value) => Math.log(1 + value));
      return {
        geometricMean: geometricMean(returns),
        arithmeticMean:
          returns.reduce((total, value) => total + value, 0) / returns.length,
        standardDeviation: standardDeviation(returns),
        logStandardDeviation: standardDeviation(logs),
      };
    };
    return {
      ...period,
      stockStats: describe(period.stocks),
      bondStats: describe(period.bonds),
      logCorrelation: correlation(
        period.stocks.map((value) => Math.log(1 + value)),
        period.bonds.map((value) => Math.log(1 + value)),
      ),
    };
  }

  // The equity share of a planned return. The expected return is the risky
  // part of the plan and the defensive return is the safe part, so a planned
  // return between them mixes the swings of both.
  function riskyShare(plannedReturn, inputs) {
    if (!["declining", "riskTent"].includes(inputs.returnStrategy)) {
      return 1;
    }
    const defensive = inputs.defensiveReturnRate ?? 0.04;
    const spread = inputs.returnRate - defensive;
    if (spread <= 1e-9) {
      return 1;
    }
    return Math.min(1, Math.max(0, (plannedReturn - defensive) / spread));
  }

  // A centered path holds each year's growth factor relative to the average
  // year, so the plan keeps its own level and gets the swings of the path.
  function centeredReturn(plannedReturn, path, index, inputs) {
    const share = riskyShare(plannedReturn, inputs);
    return (
      (1 + plannedReturn) *
        (1 + share * path.stocks[index] + (1 - share) * path.bonds[index]) -
      1
    );
  }

  // Every start year of the data set gives a path from the first plan year.
  // A path that passes the last year continues from the first year, so each
  // start year gives a full path.
  function runCenteredHistoricalTest(
    plan,
    { data = "us", from = -Infinity, to = Infinity, ...options } = {},
    calculationDate = new Date(),
  ) {
    const period = historicalPeriod(data, from, to);
    const centered = (returns) => {
      const average = geometricMean(returns);
      return returns.map((value) => (1 + value) / (1 + average) - 1);
    };
    const stocks = centered(period.stocks);
    const bonds = centered(period.bonds);
    const pathsFor = (years) =>
      stocks.map((_value, start) => {
        const index = (year) => (start + year) % stocks.length;
        return {
          label: String(period.firstYear + start),
          stocks: Array.from({ length: years }, (_unused, year) => stocks[index(year)]),
          bonds: Array.from({ length: years }, (_unused, year) => bonds[index(year)]),
        };
      });
    return runPathTest(
      plan,
      pathsFor,
      { ...options, fromToday: true, blend: centeredReturn },
      calculationDate,
    );
  }

  // Random years whose swings, and the link between stock and bond swings,
  // match the data set. The median year has the planned return.
  function runCenteredMonteCarloTest(
    plan,
    { paths = 1000, seed = 1, data = "us", from, to, ...options } = {},
    calculationDate = new Date(),
  ) {
    const stats = historicalStats({ data, from, to });
    const stockSwing = stats.stockStats.logStandardDeviation;
    const bondSwing = stats.bondStats.logStandardDeviation;
    const link = stats.logCorrelation;
    const pathsFor = (years) => {
      const random = seededRandom(seed);
      return Array.from({ length: paths }, () => {
        const stocks = [];
        const bonds = [];
        for (let year = 0; year < years; year += 1) {
          const first = standardNormal(random);
          const second =
            link * first + Math.sqrt(1 - link ** 2) * standardNormal(random);
          stocks.push(Math.exp(stockSwing * first) - 1);
          bonds.push(Math.exp(bondSwing * second) - 1);
        }
        return { label: null, stocks, bonds };
      });
    };
    return runPathTest(
      plan,
      pathsFor,
      { ...options, fromToday: true, blend: centeredReturn },
      calculationDate,
    );
  }

  // Every start year with enough later years gives a path from the FIRE
  // year. Real returns are made nominal with the plan's inflation, so they
  // match the engine's inflation assumption.
  function runHistoricalTest(
    plan,
    { data = "us", from = -Infinity, to = Infinity, ...options } = {},
    calculationDate = new Date(),
  ) {
    const period = historicalPeriod(data, from, to);
    const count = period.stocks.length;
    const toPlanNominal = (real) => (1 + real) * (1 + plan.inflationRate) - 1;
    const pathsFor = (years) =>
      Array.from({ length: Math.max(0, count - years + 1) }, (_value, start) => ({
        label: String(period.firstYear + start),
        stocks: period.stocks.slice(start, start + years).map(toPlanNominal),
        bonds: period.bonds.slice(start, start + years).map(toPlanNominal),
      }));
    return runPathTest(plan, pathsFor, options, calculationDate);
  }

  // Stock returns are lognormal with the plan's expected return as the
  // median year. Bonds keep the bond return.
  function runMonteCarloTest(
    plan,
    { volatility = 0.16, paths = 1000, seed = 1, ...options } = {},
    calculationDate = new Date(),
  ) {
    const bondReturn = options.bondReturn ?? 0.03;
    const pathsFor = (years) => {
      const random = seededRandom(seed);
      return Array.from({ length: paths }, (_value, index) => ({
        label: null,
        stocks: Array.from(
          { length: years },
          () =>
            Math.exp(
              Math.log(1 + plan.returnRate) +
                volatility * standardNormal(random),
            ) - 1,
        ),
        bonds: Array(years).fill(bondReturn),
      }));
    };
    return runPathTest(plan, pathsFor, options, calculationDate);
  }

  return {
    runScenarios,
    runHistoricalTest,
    runMonteCarloTest,
    runCenteredHistoricalTest,
    runCenteredMonteCarloTest,
    historicalStats,
  };
});
