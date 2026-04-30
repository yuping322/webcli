#!/usr/bin/env node
import fs from 'node:fs';
import { parseArgs, outputJSON, exitError } from '../common/skill-cli.js';
import { runNotebookTest } from './request/test-joinquant-notebook.js';
import { JoinQuantClient } from './request/joinquant-client.js';
import { ensureJoinQuantSession } from './request/ensure-joinquant-session.js';
import { OUTPUT_ROOT, SESSION_FILE } from './paths.js';

async function readCodeFile(codePath) {
  if (!codePath) return null;
  if (!fs.existsSync(codePath)) {
    exitError(`Code file not found: ${codePath}`);
  }
  return fs.readFileSync(codePath, 'utf8');
}

async function ensureSession(options = {}) {
  const sessionFile = options.sessionFile || SESSION_FILE;
  const outputRoot = options.outputRoot || OUTPUT_ROOT;
  const notebookUrl = options.notebookUrl;
  const headed = options.headed;

  await ensureJoinQuantSession({
    sessionFile,
    notebookUrl,
    outputRoot,
    forceRefresh: false,
    headed,
    headless: !headed
  });

  const { loadJson } = await import('./request/joinquant-client.js');
  return loadJson(sessionFile);
}

async function runNotebook(args) {
  const code = await readCodeFile(args.code);
  const sessionPayload = await ensureSession({
    sessionFile: args.sessionFile,
    notebookUrl: args.notebookUrl,
    outputRoot: OUTPUT_ROOT,
    headed: args.headed
  });

  const result = await runNotebookTest({
    sessionFile: args.sessionFile,
    notebookUrl: args.notebookUrl,
    outputRoot: OUTPUT_ROOT,
    cellSource: code,
    mode: args.mode || 'partial',
    cellIndex: args.cellIndex,
    timeoutMs: args.timeout || 600000,
    kernelName: args.kernel || 'python3',
    appendCell: args.appendCell !== false,
    headed: args.headed,
    autoShutdown: args.autoShutdown !== false,
    autoDeleteNotebook: args.autoDeleteNotebook !== false
  });

  return {
    status: 'finished',
    notebook_id: result.notebookPath,
    notebook_url: result.notebookUrl,
    executions: result.executions,
    mode: result.mode,
    ...result
  };
}

async function createNotebook(args) {
  const code = await readCodeFile(args.code);
  const sessionPayload = await ensureSession({
    sessionFile: args.sessionFile,
    notebookUrl: args.notebookUrl,
    outputRoot: OUTPUT_ROOT,
    headed: args.headed
  });

  const client = new JoinQuantClient({
    sessionFile: args.sessionFile,
    notebookUrl: args.notebookUrl,
    outputRoot: OUTPUT_ROOT
  });

  const notebookBaseName = args.name || 'strategy_run';
  const notebookPath = client.generateUniqueNotebookName(notebookBaseName);

  const createResult = await client.createNotebook({
    notebookPath,
    kernelName: args.kernel || 'python3'
  });

  if (code) {
    const notebookModel = await client.getNotebookModel({ notebookPath });
    const notebookContent = notebookModel.content;
    notebookContent.cells.push({
      metadata: { trusted: true },
      cell_type: 'code',
      source: code,
      execution_count: null,
      outputs: []
    });
    await client.saveNotebook(notebookContent);
  }

  return {
    status: 'finished',
    notebook_id: notebookPath,
    url: createResult.notebookUrl
  };
}

async function executeCell(args) {
  if (!args.notebookId) {
    exitError('execute-cell requires --notebook-id');
  }

  const code = await readCodeFile(args.code);
  const sessionPayload = await ensureSession({
    sessionFile: args.sessionFile,
    notebookUrl: args.notebookUrl,
    outputRoot: OUTPUT_ROOT,
    headed: args.headed
  });

  const client = new JoinQuantClient({
    sessionFile: args.sessionFile,
    notebookUrl: args.notebookUrl,
    outputRoot: OUTPUT_ROOT
  });

  client.notebookPath = args.notebookId;
  client.directNotebookUrl = `${client.origin}${client.baseUrl}notebooks/${encodeNotebookPath(args.notebookId)}`;

  const notebookModel = await client.getNotebookModel();
  const notebookContent = notebookModel.content;
  if (!notebookContent?.cells) {
    exitError('Notebook has no cells');
  }

  const session = await client.ensureSession({ kernelName: args.kernel || 'python3' });
  const kernelId = session?.kernel?.id;
  if (!kernelId) {
    exitError('Failed to create kernel session');
  }

  const targetCellIndex = args.cellIndex !== undefined
    ? parseInt(args.cellIndex, 10)
    : (notebookContent.cells.length - 1);

  if (targetCellIndex < 0 || targetCellIndex >= notebookContent.cells.length) {
    exitError(`Invalid cell index: ${targetCellIndex}`);
  }

  const cell = notebookContent.cells[targetCellIndex];
  const executeCode = code || (Array.isArray(cell.source) ? cell.source.join('') : String(cell.source || ''));

  const execution = await client.executeCode({
    kernelId,
    code: executeCode,
    timeoutMs: args.timeout || 600000
  });

  cell.execution_count = execution.executionCount;
  cell.outputs = execution.outputs;
  await client.saveNotebook(notebookContent);

  try {
    await client.deleteSession(session.id);
  } catch (e) {
    // ignore shutdown errors
  }

  return {
    status: 'finished',
    notebook_id: args.notebookId,
    cell_index: targetCellIndex,
    execution_count: execution.executionCount,
    outputs: execution.outputs,
    text_output: execution.textOutput
  };
}

async function listNotebooks(args) {
  const sessionPayload = await ensureSession({
    sessionFile: args.sessionFile,
    notebookUrl: args.notebookUrl,
    outputRoot: OUTPUT_ROOT,
    headed: args.headed
  });

  const client = new JoinQuantClient({
    sessionFile: args.sessionFile,
    notebookUrl: args.notebookUrl,
    outputRoot: OUTPUT_ROOT
  });

  const sessions = await client.listSessions();

  return {
    status: 'finished',
    notebooks: sessions.map(s => ({
      id: s.path,
      name: s.name || s.path,
      kernel: s.kernel?.name,
      session_id: s.id
    }))
  };
}

async function deleteNotebook(args) {
  if (!args.notebookId) {
    exitError('delete-notebook requires --notebook-id');
  }

  const sessionPayload = await ensureSession({
    sessionFile: args.sessionFile,
    notebookUrl: args.notebookUrl,
    outputRoot: OUTPUT_ROOT,
    headed: args.headed
  });

  const client = new JoinQuantClient({
    sessionFile: args.sessionFile,
    notebookUrl: args.notebookUrl,
    outputRoot: OUTPUT_ROOT
  });

  client.notebookPath = args.notebookId;
  client.directNotebookUrl = `${client.origin}${client.baseUrl}notebooks/${encodeNotebookPath(args.notebookId)}`;

  const result = await client.deleteNotebook();

  if (result.success) {
    return {
      status: 'finished',
      notebook_id: args.notebookId
    };
  } else {
    return {
      status: 'error',
      message: result.error || 'Failed to delete notebook'
    };
  }
}

function encodeNotebookPath(notebookPath) {
  return String(notebookPath)
    .split('/')
    .filter(Boolean)
    .map(segment => encodeURIComponent(segment))
    .join('/');
}

async function main() {
  const args = parseArgs();

  if (args.help || !args.subcommand) {
    console.log(`
Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-notebook         Create, execute and get results
  create-notebook     Create a notebook
  execute-cell         Execute a specific cell
  list-notebooks       List all notebooks
  delete-notebook     Delete a notebook

Options:
  --code <path>        Path to strategy file (.py)
  --notebook-id <id>   Notebook ID
  --start <date>      Start date (YYYY-MM-DD)
  --end <date>        End date (YYYY-MM-DD)
  --capital <num>     Initial capital
  --freq <freq>       Frequency: day, minute
  --benchmark <id>    Benchmark index
  --name <name>       Notebook name
  --kernel <name>     Kernel name (default: python3)
  --cell-index <n>    Cell index to execute
  --timeout <ms>      Timeout in milliseconds
  --headed            Run browser in headed mode
  --help              Show this help
`);
    process.exit(0);
  }

  switch (args.subcommand) {
    case 'run-notebook': {
      const result = await runNotebook(args);
      outputJSON(result);
      break;
    }
    case 'create-notebook': {
      const result = await createNotebook(args);
      outputJSON(result);
      break;
    }
    case 'execute-cell': {
      const result = await executeCell(args);
      outputJSON(result);
      break;
    }
    case 'list-notebooks': {
      const result = await listNotebooks(args);
      outputJSON(result);
      break;
    }
    case 'delete-notebook': {
      const result = await deleteNotebook(args);
      outputJSON(result);
      break;
    }
    default:
      exitError(`Unknown subcommand: ${args.subcommand}`);
  }
}

main().catch(e => exitError(e.message));
