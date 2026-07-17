const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "node_api/joinquant_strategy/request/joinquant-strategy-client.js");
let src = fs.readFileSync(filePath, "utf8");

// 1. Add retry param to request
src = src.replace(
  "async request(url, options = {}, retryCount = 0) {",
  "async request(url, options = {}, retryCount = 3) {"
);

// 2. Add retry logic before auto-detect JSON
src = src.replace(
  "    // Auto-detect JSON parsing\n    if (options.parseJson) {",
  `    // Retry on 50001
    if (typeof response === "string" && response.includes("50001") && retryCount > 0) {
      console.log("  JQ 50001 error, retrying in 30s...");
      await new Promise(r => setTimeout(r, 30000));
      return this.request(url, options, retryCount - 1);
    }
    
    // Auto-detect JSON parsing
    if (options.parseJson) {`
);

// 3. Add retry to saveStrategy
src = src.replace(
  "  async saveStrategy(algorithmId, name, code, context) {",
  "  async saveStrategy(algorithmId, name, code, context, retryCount = 3) {"
);

src = src.replace(
  '    if (result && result.status !== "0") {\n      throw new Error(`Failed to save strategy: ${result.msg || JSON.stringify(result)}`);\n    }',
  `    // Retry on 50001
    if (result && result.msg && result.msg.includes("50001") && retryCount > 0) {
      console.log("  JQ 50001 on save, retrying in 30s...");
      await new Promise(r => setTimeout(r, 30000));
      return this.saveStrategy(algorithmId, name, code, context, retryCount - 1);
    }
    if (result && result.status !== "0") {
      throw new Error(\`Failed to save strategy: \${result.msg || JSON.stringify(result)}\`);
    }`
);

// 4. Add retry to runBacktest
src = src.replace(
  "  async runBacktest(algorithmId, code, options, context) {",
  "  async runBacktest(algorithmId, code, options, context, retryCount = 3) {"
);

src = src.replace(
  '    if (buildResult.status !== "0") {\n      throw new Error(`Failed to start backtest: ${JSON.stringify(buildResult)}`);\n    }',
  `    // Retry on 50001
    if (buildResult.msg && buildResult.msg.includes("50001") && retryCount > 0) {
      console.log("  JQ 50001 on runBacktest, retrying in 30s...");
      await new Promise(r => setTimeout(r, 30000));
      return this.runBacktest(algorithmId, code, options, context, retryCount - 1);
    }
    if (buildResult.status !== "0") {
      throw new Error(\`Failed to start backtest: \${JSON.stringify(buildResult)}\`);
    }`
);

fs.writeFileSync(filePath, src, "utf8");
console.log("Written " + src.split("\n").length + " lines");

const { execSync } = require("child_process");
try {
  execSync("node --check " + filePath, { stdio: "pipe" });
  console.log("Syntax OK");
} catch(e) {
  console.log("Syntax error:");
  console.log(e.stderr.toString());
}
