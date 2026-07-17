const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "node_api/joinquant_strategy/run-skill.js");
let src = fs.readFileSync(filePath, "utf8");

// ====== 1. Add helper functions after the sleep import ======
src = src.replace(
  `import { sleep } from './utils/cli.js';`,
  `import { sleep } from './utils/cli.js';

/** Check if JQ API response is a concurrency-limit error */
function isConcurrencyError(errMsg) {
  return errMsg.includes('\u5e76\u884c\u7f16\u8bd1\u6216\u56de\u6d4b\u6570\u91cf\u6700\u591a2\u4e2a') || errMsg.includes('\u5e76\u884c');
}

/** Check if stats data has meaningful backtest results */
function hasBacktestResults(statsData) {
  if (!statsData || typeof statsData !== 'object') return false;
  const keys = Object.keys(statsData);
  if (keys.length === 0) return false;
  const resultKeys = ['annual_return', 'annual_algo_return', 'algorithm_return', 'total_return', 'sharpe', 'max_drawdown', 'win_ratio', 'trading_days', 'report_done_seconds'];
  return resultKeys.some(k => keys.includes(k));
}`
);

// ====== 2. Add submitOnly function before main() ======
const submitFn = `

/**
 * submit-only: submit all pending tasks, retry on concurrency limit, no wait.
 */
async function submitOnly(args) {
  const configPath = args.config || args.c || path.join(process.cwd(), "batch-config.json");
  if (!fs.existsSync(configPath)) exitError("Config not found: " + configPath);
  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const stateFile = config.state_file || path.join(path.dirname(configPath), ".batch-state.json");
  const resultsFile = config.results_file || path.join(path.dirname(configPath), ".batch-results.ndjson");
  const def = config.defaults || {};
  const start = def.start || "2023-01-01";
  const end = def.end || "2025-12-31";
  const defaultCapital = def.capital || "1000000";
  const frequency = def.freq || "day";
  const concurrency = parseInt(args.concurrency || def.concurrency || "2", 10);
  const submitDelay = parseInt(args["submit-delay"] || def.submit_delay_ms || "10000", 10);
  const tasks = [];
  for (const s of config.strategies) {
    if (!s.algorithmId) { console.log("  SKIP: " + s.name + " has no algorithmId"); continue; }
    for (const ver of s.versions) {
      const fileMap = { strategy: "strategy.py", v2: "v2.py", v3: "v3.py" };
      const fileName = fileMap[ver] || ver + ".py";
      const filePath = path.join(config.run_dir, s.name, fileName);
      if (!fs.existsSync(filePath)) { console.log("  SKIP: " + s.name + "/" + fileName + " not found"); continue; }
      tasks.push({ key: s.name + "__" + ver, name: s.name, version: ver, file: filePath, algorithmId: s.algorithmId, capital: s.capital || defaultCapital });
    }
  }
  console.log(""); console.log("=== Submit-Only: " + tasks.length + " tasks ===");
  console.log("State: " + stateFile);
  let state = { completed: {}, running: {}, submitted: {} };
  if (fs.existsSync(stateFile)) {
    try { state = JSON.parse(fs.readFileSync(stateFile, "utf8")); console.log("State loaded: " + Object.keys(state.completed).length + " done, " + Object.keys(state.running).length + " running"); }
    catch { console.log("State file corrupt, starting fresh"); }
  }
  const toSubmit = tasks.filter(t => !state.completed[t.key] && !state.running[t.key]);
  console.log("To submit: " + toSubmit.length + " tasks");
  if (toSubmit.length === 0) { console.log("Nothing to submit!"); return; }
  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();
  const runningMap = new Map();
  const startMs = Date.now();
  for (const [key, info] of Object.entries(state.running)) {
    if (info.backtestId) {
      try { const ctx = await client.getStrategyContext(info.algorithmId); runningMap.set(key, { ...info, context: ctx }); } catch {}
    }
  }
  let submitIdx = 0, submitted = 0, retries = 0;
  while (submitIdx < toSubmit.length || runningMap.size > 0) {
    while (runningMap.size < concurrency && submitIdx < toSubmit.length) {
      const t = toSubmit[submitIdx]; submitIdx++;
      console.log("[" + submitIdx + "/" + toSubmit.length + "] " + t.name + " " + t.version + "...");
      try {
        const code = fs.readFileSync(t.file, "utf8");
        const ctx = await client.getStrategyContext(t.algorithmId);
        await client.saveStrategy(t.algorithmId, t.name + "_" + t.version, code, ctx);
        const buildResult = await client.runBacktest(t.algorithmId, code, { startTime: start, endTime: end, baseCapital: t.capital, frequency }, ctx);
        const backtestId = buildResult.backtestId;
        console.log("  - backtestId: " + backtestId);
        const runInfo = { ...t, backtestId, submittedAt: Date.now() };
        state.running[t.key] = runInfo; runningMap.set(t.key, { ...runInfo, context: ctx });
        submitted++;
        fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
        fs.appendFileSync(resultsFile, JSON.stringify({ type: "submit", key: t.key, name: t.name, version: t.version, algorithmId: t.algorithmId, backtestId, time: new Date().toISOString() }) + "\\n");
        await sleep(submitDelay);
      } catch (err) {
        if (isConcurrencyError(err.message)) {
          console.log("  - Slot full, retrying..."); submitIdx--; retries++;
          if (runningMap.size >= concurrency) break;
          await sleep(20000);
        } else {
          console.error("  - " + err.message);
          state.completed[t.key] = { status: "submit-error", error: err.message, time: new Date().toISOString() };
        }
      }
    }
    if (runningMap.size === 0 && submitIdx >= toSubmit.length) break;
    if (runningMap.size >= concurrency || retries > 0) {
      await sleep(30000);
      for (const [key, r] of runningMap) {
        try {
          const stats = await client.getBacktestStats(r.backtestId, r.context);
          if (hasBacktestResults(stats?.data)) {
            console.log("  [DONE] " + r.name + " " + r.version + " - slot freed");
            state.completed[key] = { status: "done", backtestId: r.backtestId, version: r.version, time: new Date().toISOString() };
            delete state.running[key]; runningMap.delete(key);
            fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
          }
        } catch {}
      }
      retries = 0;
    } else {
      await sleep(5000);
    }
  }
  const elapsed = ((Date.now() - startMs) / 1000 / 60).toFixed(1);
  console.log(""); console.log("=== Submit Complete (" + elapsed + " min) ===");
  console.log("Submitted: " + submitted + ", Running: " + runningMap.size + ", Total tracked: " + Object.keys(state.running).length);
  console.log("State: " + stateFile);
  outputJSON({ status: "submitted", total: submitted, running: Object.keys(state.running).length });
}

async function main() {`;

src = src.replace("async function main() {", submitFn);

// ====== 3. Add submit case to switch ======
src = src.replace(
  "      case 'run-backtest':",
  "      case 'run-backtest':" +
  "\n        await runBacktest(args);" +
  "\n        break;" +
  "\n      case 'submit':" +
  "\n        await submitOnly(args);" +
  "\n        break;"
);
// Remove the old runBacktest case that follows
src = src.replace(
  "        await runBacktest(args);\n        break;\n      case 'submit':\n        await submitOnly(args);\n        break;\n        await runBacktest(args);\n        break;\n      case 'wait':",
  "      case 'wait':"
);

// ====== 4. Add submit to help text ======
src = src.replace(
  "  resume-batch         Persistent batch runner (interrupt/resume safe)",
  "  submit               Submit all pending backtests (no-wait, handles concurrency)\n  resume-batch         Persistent batch runner (interrupt/resume safe)"
);

// ====== 5. Fix concurrency help ======
src = src.replace(
  "  --concurrency <n>    Parallel backtests (default: 2)",
  "  --concurrency <n>    Parallel backtests (default: 2, max: 2 for JQ free tier)"
);

fs.writeFileSync(filePath, src, "utf8");
const lineCount = src.split("\n").length;
console.log("Written " + lineCount + " lines");

const { execSync } = require("child_process");
try {
  execSync("node --check " + filePath, { stdio: "pipe" });
  console.log("Syntax OK");
} catch(e) {
  console.log("SYNTAX ERROR:");
  console.log(e.stderr.toString());
}
