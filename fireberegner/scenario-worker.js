// Runs the scenario tests off the main thread for the result card and the
// debug panel.
importScripts(
  "./life-annuity.js?v=20260905-2",
  "./calculations.js?v=20261216-1",
  "./historical-returns.js?v=20261215-1",
  "./world-returns.js?v=20261215-1",
  "./scenarios.js?v=20261215-6",
);

const TESTS = {
  crash: FireScenarios.runScenarios,
  historical: FireScenarios.runHistoricalTest,
  monteCarlo: FireScenarios.runMonteCarloTest,
};

self.addEventListener("message", ({ data }) => {
  const { jobId, test, inputs, options, calculationTime } = data;
  try {
    const startedAt = performance.now();
    const rows = TESTS[test](
      inputs,
      {
        ...options,
        onProgress: (progress) =>
          self.postMessage({ type: "progress", jobId, progress }),
      },
      new Date(calculationTime),
    );
    self.postMessage({
      type: "result",
      jobId,
      rows,
      milliseconds: performance.now() - startedAt,
    });
  } catch (error) {
    self.postMessage({ type: "error", jobId, message: error.message });
  }
});
