#!/usr/bin/env node
// Check every target-source directory under node_api/ against the contract
// documented in node_api/SKILL_GUIDE.md.
//
// Usage:
//   node node_api/_scripts/check-skill-conventions.mjs
//   node node_api/_scripts/check-skill-conventions.mjs --report node_api/_scripts/REPORT.md
//
// Exit codes:
//   0 - no critical violations (warnings only)
//   1 - at least one critical violation (missing required artifact)

import { readFileSync, readdirSync, statSync, existsSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const nodeApiRoot = resolve(here, '..');

// Directories at node_api/ root that are NOT target sources.
// Anything else at this level is treated as a candidate target source.
//
// openai_proxy is a gateway which aggregates the target sources; it has a
// different lifecycle and is intentionally checked by a separate convention.
// data_source is also a shared adapter layer, not a target-source directory.
const NON_TARGET_DIRS = new Set([
  'node_modules',
  '.git',
  '.sessions',
  '.pytest_cache',
  '.playwright-mcp',
  '.opencode',
  'output',
  'examples',
  'tests',
  '_archive',
  '_scripts',
  'common',
  'common_auth',
  'data_source',
  'test-results',
  'openai_proxy',
  'minimax_api',
]);

// Pollution patterns matched at <source>/ top level.
const POLLUTION_SCRIPT_PATTERNS = [
  /^run[-_].*\.(js|sh)$/i,
  /^test[-_].*\.(js|sh)$/i,
  /^debug[-_].*\.(js|sh)$/i,
  /^capture[-_].*\.(js|sh)$/i,
  /^explore-.*\.js$/i,
  /^verify-.*\.m?js$/i,
  /^check-.*\.m?js$/i,
  /^comprehensive-tests.*\.mjs$/i,
  /^run-skill.*\.bak/i,
  /^run-skill.*\.working/i,
  /^run-skill-.*\.js$/i,
];

const POLLUTION_DOC_PATTERNS = [
  /EXECUTION_RECORD/i,
  /TEST_RECORD/i,
  /TEST_RESULTS/i,
  /FULL_TEST/i,
  /CLI_TEST_EXECUTION/i,
  /CLI_EXECUTION_RECORD/i,
  /COMMAND_TEST/i,
];

// Files we expect to find at <source>/ top level (canonical).
const ALLOWED_TOP_LEVEL = new Set([
  '.env',
  '.env.example',
  '.gitignore',
  '.session.json',
  '.sessions',
  'README.md',
  'SKILL.md',
  'package.json',
  'package-lock.json',
  'paths.js',
  'run-skill.js',
  'vitest.config.js',
  'vitest.config.mjs',
  'vitest.config.ts',
  'jest.config.js',
  'jest.config.cjs',
  'babel.config.js',
]);

// Allowed top-level subdirectories.
const ALLOWED_TOP_DIRS = new Set([
  'browser',
  'request',
  'server',
  'src',
  'lib',
  'shared',
  'data',
  'data_source',
  'tests',
  'examples',
  'output',
  'coverage',
  'docs',
  'doc',
  'templates',
  'strategies',
  'bin',
  'utils',
  'node_modules',
  'archive',
  'fixtures',
  'commands',
  '__tests__',
  'test',
  'skills',
  'hot_industry_concept',
  'rotation_longterm',
]);

function listTopEntries(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).map((e) => ({
    name: e.name,
    isDir: e.isDirectory(),
    isFile: e.isFile(),
  }));
}

function isFile(filePath) {
  return existsSync(filePath) && statSync(filePath).isFile();
}

function isDirectory(dirPath) {
  return existsSync(dirPath) && statSync(dirPath).isDirectory();
}

function classifyPathsJs(sourceDir) {
  const p = join(sourceDir, 'paths.js');
  if (!isFile(p)) return { exists: false };
  const text = readFileSync(p, 'utf8');
  const usesFactory = /createPaths/.test(text) && /from\s+['"]\.\.\/common\/paths\.js['"]/.test(text);
  const exportsPATHS = /export\s+const\s+PATHS\b/.test(text);
  const exportsFlat = /export\s+const\s+(SESSION_FILE|OUTPUT_ROOT|SKILL_ROOT|DATA_DIR|DATA_ROOT|BROWSER_ROOT|REQUEST_ROOT|CONTRACT_FILE|RAW_CAPTURE_FILE)\b/.test(text);
  const pattern = (text.match(/pattern:\s*['"]([a-z]+)['"]/) || [])[1] || null;
  return { exists: true, usesFactory, exportsPATHS, exportsFlat, pattern, length: text.length };
}

function isPollutionScript(name) {
 return POLLUTION_SCRIPT_PATTERNS.some((re) => re.test(name));
}

function isPollutionDoc(name) {
  return POLLUTION_DOC_PATTERNS.some((re) => re.test(name));
}

function classifyTestDir(sourceDir) {
 const hasTests = isDirectory(join(sourceDir, 'tests'));
 const hasTestsFile = isFile(join(sourceDir, 'tests'));
 const hasTestsUnderscore = isDirectory(join(sourceDir, '__tests__'));
 const hasTestSingular = isDirectory(join(sourceDir, 'test'));
 if (hasTests) return { canonical: 'tests', kind: 'tests' };
 if (hasTestsFile) return { canonical: 'tests', kind: 'tests-file' };
 if (hasTestsUnderscore) return { canonical: '__tests__', kind: 'jest' };
 if (hasTestSingular) return { canonical: 'test', kind: 'singular' };
 return { canonical: null, kind: 'missing' };
}

function discoverTargets() {
 return listTopEntries(nodeApiRoot)
    .filter((e) => e.isDir && !NON_TARGET_DIRS.has(e.name) && !e.name.startsWith('.'))
    .map((e) => join(nodeApiRoot, e.name))
    .sort();
}

function audit(sourceDir) {
 const name = basename(sourceDir);
 const entries = listTopEntries(sourceDir);
 const topNames = entries.map((e) => e.name);

 const pathsMeta = classifyPathsJs(sourceDir);
 const testsMeta = classifyTestDir(sourceDir);
 const hasPackage = isFile(join(sourceDir, 'package.json'));
 const hasReadme = isFile(join(sourceDir, 'README.md'));
 const hasRunSkill = isFile(join(sourceDir, 'run-skill.js'));

 const pollutionScripts = topNames.filter((n) => isPollutionScript(n));
 const pollutionDocs = topNames.filter((n) => n.endsWith('.md') && isPollutionDoc(n));
 const bakFiles = topNames.filter((n) => /\.bak\d*$/.test(n) || n.endsWith('.working'));
 const extraMd = topNames.filter((n) => n.endsWith('.md') && !['README.md', 'SKILL.md'].includes(n));

 const allowed = new Set([...ALLOWED_TOP_LEVEL, ...ALLOWED_TOP_DIRS]);
 const unrecognizedTop = topNames.filter((n) => !allowed.has(n) && !n.startsWith('.'));

  // Required-artifact violations. The "PATHS + flat exports" combination is
  // allowed (and common during the migration period) so long as PATHS is
  // present — see SKILL_GUIDE §2.2.
  const critical = [];
  if (!pathsMeta.exists) critical.push('missing paths.js');
  if (pathsMeta.exists && !pathsMeta.usesFactory) critical.push('paths.js must use createPaths from ../common/paths.js');
  if (pathsMeta.exists && !pathsMeta.exportsPATHS) critical.push('paths.js must export PATHS object');
  if (!hasRunSkill) critical.push('missing run-skill.js');
  if (testsMeta.kind === 'missing') critical.push('missing tests/');
  if (testsMeta.kind === 'tests-file') critical.push('tests must be a directory');
  if (testsMeta.kind === 'jest') critical.push('uses __tests__/ — should rename to tests/');
  if (testsMeta.kind === 'singular') critical.push('uses test/ — should rename to tests/');

  // Soft warnings
  const warnings = [];
  if (pathsMeta.exportsFlat) warnings.push('keeps legacy flat exports (SESSION_FILE etc.) — safe to remove once downstream migrates to PATHS.xxx');
  if (!hasPackage) warnings.push('missing package.json (not picked up by workspaces)');
  if (!hasReadme) warnings.push('missing README.md');
  if (extraMd.length > 0) warnings.push(`has ${extraMd.length} non-canonical top-level .md file(s)`);
  if (bakFiles.length > 0) warnings.push(`has ${bakFiles.length} backup file(s) at top level`);
  if (pollutionScripts.length > 0) warnings.push(`has ${pollutionScripts.length} exploration script(s) at top level`);
  if (pollutionDocs.length > 0) warnings.push(`has ${pollutionDocs.length} execution-record .md at top level`);

 return {
    name,
    pathsMeta,
    testsMeta,
    hasPackage,
    hasReadme,
    hasRunSkill,
    pollutionScripts,
    pollutionDocs,
    bakFiles,
    extraMd,
    unrecognizedTop,
    critical,
    warnings,
 };
}

function check(cond) {
 return cond ? '✅' : '❌';
}

function checkWarn(cond) {
 return cond ? '✅' : '⚠️';
}

function renderTable(results) {
  const header = '| source | pkg | README | paths.js | run-skill.js | tests/ | pattern | critical | warnings |';
  const sep = '| --- | :---: | :---: | :---: | :---: | :---: | :---: | ---: | ---: |';
  const rows = results.map((r) => {
    const pathCell = r.pathsMeta.exists
      ? `${check(r.pathsMeta.usesFactory)} createPaths<br>${check(r.pathsMeta.exportsPATHS)} PATHS<br>${r.pathsMeta.exportsFlat ? '⚠️ flat' : '✅ only PATHS'}`
      : '❌ missing';
    const testsCell = r.testsMeta.kind === 'tests' ? '✅ tests/'
      : r.testsMeta.kind === 'tests-file' ? '❌ tests is file'
      : r.testsMeta.kind === 'jest' ? '⚠️ __tests__/'
      : r.testsMeta.kind === 'singular' ? '⚠️ test/'
      : '❌ missing';
    return `| \`${r.name}\` | ${check(r.hasPackage)} | ${check(r.hasReadme)} | ${pathCell} | ${check(r.hasRunSkill)} | ${testsCell} | ${r.pathsMeta.pattern ?? '—'} | ${r.critical.length} | ${r.warnings.length} |`;
 });
 return [header, sep, ...rows].join('\n');
}

function renderViolations(results) {
 const lines = [];
 const groups = {
    'missing paths.js': [],
    'paths.js does not use createPaths': [],
    'paths.js must use createPaths from ../common/paths.js': [],
    'paths.js does not export PATHS': [],
    'paths.js must export PATHS object': [],
    'paths.js mixes flat exports': [],
    'missing run-skill.js': [],
    'tests must be a directory': [],
    'missing tests/': [],
    'uses __tests__/': [],
    'uses test/': [],
 };
 for (const r of results) {
    for (const v of r.critical) {
      if (!groups[v]) groups[v] = [];
      groups[v].push(r.name);
    }
 }
 for (const [k, v] of Object.entries(groups)) {
    if (v.length > 0) lines.push(`- **${k}** (${v.length}): ${v.map((n) => '`' + n + '`').join(', ')}`);
 }
 return lines.length > 0 ? lines.join('\n') : '_No critical violations._';
}

function renderWarnings(results) {
 const lines = [];
 for (const r of results) {
    if (r.warnings.length === 0) continue;
    lines.push(`- \`${r.name}\` — ${r.warnings.join('; ')}`);
 }
 return lines.length > 0 ? lines.join('\n') : '_No warnings._';
}

function renderFixQueue(results) {
 // Scheme C fixes only hard contract violations. Warnings are reported above
 // as follow-up information and do not enter the mandatory repair queue.
 const sorted = [...results]
    .filter((r) => r.critical.length > 0)
    .sort((a, b) => b.critical.length - a.critical.length);
 if (sorted.length === 0) return '_No fix needed._';
 return sorted
    .map((r, i) => `${i + 1}. \`${r.name}\` — critical=${r.critical.length} — ${r.critical[0]}`)
    .join('\n');
}

function main() {
 const args = process.argv.slice(2);
 const reportArgIdx = args.indexOf('--report');
 const reportPath = reportArgIdx >= 0
    ? args[reportArgIdx + 1]
    : join(here, 'REPORT.md');

 const targets = discoverTargets();
 const results = targets.map(audit);

 const totalCritical = results.reduce((s, r) => s + r.critical.length, 0);
 const totalWarnings = results.reduce((s, r) => s + r.warnings.length, 0);
 const hardCompliant = results.filter((r) => r.critical.length === 0).length;

 const out = [];
 out.push('# node_api 目标源规范合规报告');
 out.push('');
 out.push(`> 生成于：${new Date().toISOString()}  `);
 out.push(`> 扫描目录：\`${nodeApiRoot}\`  `);
 out.push(`> 扫描目标源数：${results.length}  `);
 out.push(`> 三件套合规：${hardCompliant}/${results.length}  `);
 out.push(`> 关键违规总数：${totalCritical}  `);
 out.push(`> 警告总数：${totalWarnings}`);
 out.push('');
 out.push('## 1. 合规矩阵');
 out.push('');
 out.push(renderTable(results));
 out.push('');
 out.push('图例：✅ 通过；❌ 不通过（关键）；⚠️ 警告（需关注但非阻塞）');
 out.push('');
 out.push('## 2. 关键违规分组');
 out.push('');
 out.push(renderViolations(results));
 out.push('');
 out.push('## 3. 警告一览');
 out.push('');
 out.push(renderWarnings(results));
 out.push('');
 out.push('## 4. 三件套修复队列（按严重度排序）');
 out.push('');
 out.push(renderFixQueue(results));
 out.push('');
 out.push('## 5. 附：原始数据');
 out.push('');
 out.push('| source | 关键违规 | 警告 |');
 out.push('| --- | --- | --- |');
 for (const r of results) {
    out.push(`| \`${r.name}\` | ${r.critical.map((c) => '`' + c + '`').join('<br>') || '—'} | ${r.warnings.map((w) => '`' + w + '`').join('<br>') || '—'} |`);
 }

 const md = out.join('\n');

 // Console output: short summary + table
 console.log(`Scanned ${results.length} target sources. ${hardCompliant}/${results.length} satisfy the three-artifact contract. Critical: ${totalCritical}. Warnings: ${totalWarnings}.`);
 console.log('');
 console.log(renderTable(results));
 console.log('');
 console.log('Critical violations:');
 console.log(renderViolations(results));
 console.log('');
 console.log('Fix queue:');
 console.log(renderFixQueue(results));

 if (reportPath) {
    const abs = resolve(reportPath);
    writeFileSync(abs, md + '\n', 'utf8');
 console.log(`\nFull report written to ${abs}`);
 }

 process.exit(totalCritical > 0 ? 1 : 0);
}

main();
