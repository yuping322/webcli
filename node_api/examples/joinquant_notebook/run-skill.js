#!/usr/bin/env node
import fs from 'node:fs';
import { parseArgs, outputJSON, exitError } from '../../common/skill-cli.js';
import { runNotebookTest, findRecentNotebook } from '../request/test-joinquant-notebook.js';
import { JoinQuantClient, loadJson, encodeNotebookPath } from '../request/joinquant-client.js';
import { ensureJoinQuantSession } from '../request/ensure-joinquant-session.js';
import { OUTPUT_ROOT, SESSION_FILE, DEFAULT_NOTEBOOK_URL } from '../paths.js';

async function readCodeFile(codePath) {
  if (!codePath) return null;
  if (!fs.existsSync(codePath)) {
    throw new Error(`Code file not found: ${codePath}`);
  }
  return fs.readFileSync(codePath, 'utf8');
}

function getNotebookUrlFromSession(sessionFile) {
  try {
    if (fs.existsSync(sessionFile)) {
      const sessionData = loadJson(sessionFile);
      return sessionData.directNotebookUrl || sessionData.notebookUrl || DEFAULT_NOTEBOOK_URL;
    }
  } catch {
  }
  return DEFAULT_NOTEBOOK_URL;
}

function resolveNotebookUrl(args) {
  return args.notebookUrl || getNotebookUrlFromSession(args.sessionFile || SESSION_FILE);
}

async function ensureSession(options = {}) {
  const sessionFile = options.sessionFile || SESSION_FILE;
  const outputRoot = options.outputRoot || OUTPUT_ROOT;
  const notebookUrl = options.notebookUrl || getNotebookUrlFromSession(sessionFile);
  const headed = options.headed;

  await ensureJoinQuantSession({
    sessionFile,
    notebookUrl,
    outputRoot,
    forceRefresh: false,
    headed,
    headless: !headed
  });

  return loadJson(sessionFile);
}

async function runNotebook(args) {
  if (!args.code) {
    return { status: 'error', message: 'run-notebook requires --code <file.py>' };
  }
  let result = null;
  try {
    const code = await readCodeFile(args.code);
    const notebookUrl = resolveNotebookUrl(args);
    const sessionPayload = await ensureSession({
      sessionFile: args.sessionFile,
      notebookUrl,
      outputRoot: OUTPUT_ROOT,
      headed: args.headed
    });

    result = await runNotebookTest({
      sessionFile: args.sessionFile,
      notebookUrl,
      outputRoot: OUTPUT_ROOT,
      cellSource: code,
      mode: args.mode || 'partial',
      cellIndex: args.cellIndex,
      timeoutMs: args.timeout || 600000,
      kernelName: args.kernel || 'python3',
      appendCell: args.appendCell !== false,
      headed: args.headed,
      autoShutdown: args.noShutdown !== true,
      autoDeleteNotebook: args.noDelete !== true,
      notebookId: args.notebookId,
      'create-new': args.createNew
    });
  } catch (error) {
    return {
      status: 'error',
      message: error.message,
      notebook_id: result?.notebookPath || null,
      notebook_url: result?.notebookUrl || null,
      executions: result?.executions || []
    };
  }

  return {
    status: 'finished',
    notebook_id: result.notebookPath,
    notebook_url: result.notebookUrl,
    executions: result.executions,
    mode: result.mode,
    newNotebookCreated: result.newNotebookCreated,
    autoShutdown: result.autoShutdown,
    autoDeleteNotebook: result.autoDeleteNotebook
  };
}

async function createNotebook(args) {
  const code = await readCodeFile(args.code);
  const notebookUrl = resolveNotebookUrl(args);
  const sessionPayload = await ensureSession({
    sessionFile: args.sessionFile,
    notebookUrl,
    outputRoot: OUTPUT_ROOT,
    headed: args.headed
  });

  const client = new JoinQuantClient({
    sessionFile: args.sessionFile,
    notebookUrl,
    outputRoot: OUTPUT_ROOT
  });

  if (args.notebookId) {
    client.notebookPath = args.notebookId;
    client.directNotebookUrl = `${client.origin}${client.baseUrl}notebooks/${encodeNotebookPath(args.notebookId)}`;

    if (code) {
      const notebookModel = await client.getNotebookModel();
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
      notebook_id: args.notebookId,
      url: client.directNotebookUrl,
      reused: true
    };
  }

  const notebookBaseName = args.name || 'strategy_run';
  const notebookPath = client.generateUniqueNotebookName(notebookBaseName);

  const createResult = await client.createNotebook({
    notebookPath,
    kernelName: args.kernel || 'python3'
  });

  client.notebookPath = notebookPath;
  client.directNotebookUrl = createResult.notebookUrl;

  if (code) {
    const notebookModel = await client.getNotebookModel();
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
  try {
    if (!args.notebookId && !args.code && !args['create-new']) {
      return { status: 'error', message: 'execute-cell requires --notebook-id or --code' };
    }
    const code = await readCodeFile(args.code);
    const notebookUrl = resolveNotebookUrl(args);
    let autoCreatedNotebookPath = null;
    let autoDeleteNotebook = false;

    const sessionPayload = await ensureSession({
      sessionFile: args.sessionFile,
      notebookUrl,
      outputRoot: OUTPUT_ROOT,
      headed: args.headed
    });

    const client = new JoinQuantClient({
      sessionFile: args.sessionFile,
      notebookUrl,
      outputRoot: OUTPUT_ROOT
    });

    if (args.notebookId) {
      client.notebookPath = args.notebookId;
      client.directNotebookUrl = `${client.origin}${client.baseUrl}notebooks/${encodeNotebookPath(args.notebookId)}`;
      autoDeleteNotebook = false;
    } else if (args['create-new']) {
      const notebookBaseName = args.name || 'strategy_run';
      autoCreatedNotebookPath = client.generateUniqueNotebookName(notebookBaseName);
      autoDeleteNotebook = args.noDelete !== true;

      const createResult = await client.createNotebook({
        notebookPath: autoCreatedNotebookPath,
        kernelName: args.kernel || 'python3'
      });

      client.notebookPath = autoCreatedNotebookPath;
      client.directNotebookUrl = createResult.notebookUrl;

      if (code) {
        const notebookContent = {
          metadata: {
            kernelspec: {
              display_name: 'Python 3',
              language: 'python',
              name: args.kernel || 'python3'
            }
          },
          nbformat: 4,
          nbformat_minor: 4,
          cells: [{
            metadata: { trusted: true },
            cell_type: 'code',
            source: code,
            execution_count: null,
            outputs: []
          }]
        };
        await client.saveNotebook(notebookContent);
      }
    } else {
      const recentNotebook = findRecentNotebook(OUTPUT_ROOT, args.name || 'strategy_run');
      if (recentNotebook) {
        client.notebookPath = recentNotebook.notebookPath;
        client.directNotebookUrl = recentNotebook.notebookUrl;
        console.warn(`Auto: reusing notebook: ${recentNotebook.notebookPath}`);
      } else {
        const notebookBaseName = args.name || 'strategy_run';
        autoCreatedNotebookPath = client.generateUniqueNotebookName(notebookBaseName);
        autoDeleteNotebook = args.noDelete !== true;

        const createResult = await client.createNotebook({
          notebookPath: autoCreatedNotebookPath,
          kernelName: args.kernel || 'python3'
        });

        client.notebookPath = autoCreatedNotebookPath;
        client.directNotebookUrl = createResult.notebookUrl;

        if (code) {
          const notebookContent = {
            metadata: {
              kernelspec: {
                display_name: 'Python 3',
                language: 'python',
                name: args.kernel || 'python3'
              }
            },
            nbformat: 4,
            nbformat_minor: 4,
            cells: [{
              metadata: { trusted: true },
              cell_type: 'code',
              source: code,
              execution_count: null,
              outputs: []
            }]
          };
          await client.saveNotebook(notebookContent);
        }
      }
    }

    const notebookModel = await client.getNotebookModel();
    const notebookContent = notebookModel.content;
    if (!notebookContent?.cells) {
      return { status: 'error', message: 'Notebook has no cells', notebook_id: client.notebookPath };
    }

    const session = await client.ensureSession({ kernelName: args.kernel || 'python3' });
    const kernelId = session?.kernel?.id;
    if (!kernelId) {
      return { status: 'error', message: 'Failed to create kernel session', notebook_id: client.notebookPath };
    }

    const targetCellIndex = args.cellIndex !== undefined
      ? parseInt(args.cellIndex, 10)
      : (notebookContent.cells.length - 1);

    if (targetCellIndex < 0 || targetCellIndex >= notebookContent.cells.length) {
      return { status: 'error', message: `Invalid cell index: ${targetCellIndex}`, notebook_id: client.notebookPath };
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
    }

    if (autoCreatedNotebookPath && autoDeleteNotebook) {
      try {
        await client.deleteNotebook({ notebookPath: autoCreatedNotebookPath });
      } catch (e) {
      }
    }

    return {
      status: 'finished',
      notebook_id: client.notebookPath,
      cell_index: targetCellIndex,
      execution_count: execution.executionCount,
      outputs: execution.outputs,
      text_output: execution.textOutput,
      auto_created_notebook: !!autoCreatedNotebookPath,
      auto_deleted_notebook: autoCreatedNotebookPath && autoDeleteNotebook
    };
  } catch (error) {
    return {
      status: 'error',
      message: error.message,
      notebook_id: args?.notebookId || null
    };
  }
}

async function listNotebooks(args) {
  const notebookUrl = resolveNotebookUrl(args);
  const sessionPayload = await ensureSession({
    sessionFile: args.sessionFile,
    notebookUrl,
    outputRoot: OUTPUT_ROOT,
    headed: args.headed
  });

  const client = new JoinQuantClient({
    sessionFile: args.sessionFile,
    notebookUrl,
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
  try {
    if (!args.notebookId) {
      return { status: 'error', message: 'delete-notebook requires --notebook-id' };
    }

    const notebookUrl = resolveNotebookUrl(args);
    const sessionPayload = await ensureSession({
      sessionFile: args.sessionFile,
      notebookUrl,
      outputRoot: OUTPUT_ROOT,
      headed: args.headed
    });

    const client = new JoinQuantClient({
      sessionFile: args.sessionFile,
      notebookUrl,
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
        message: result.error || 'Failed to delete notebook',
        notebook_id: args.notebookId
      };
    }
  } catch (error) {
    return {
      status: 'error',
      message: error.message,
      notebook_id: args?.notebookId || null
    };
  }
}

async function main() {
  const args = parseArgs();

  if (args.help || !args.subcommand) {
    console.log(`
Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-notebook         Create, execute and get results (full lifecycle)
  create-notebook      Create a notebook (optionally with code cells)
  execute-cell         Execute a specific cell (auto-creates notebook if --notebook-id not provided)
  list-notebooks       List all notebooks/sessions
  delete-notebook      Delete a notebook

Notebook targeting (three-state):
  (none)               Auto: reuse recent notebook from output/, or create new
  --notebook-id <id>   Use existing notebook directly, skip auto-create
  --create-new         Force creating a brand new notebook

Options:
  --code <path>        Path to strategy file (.py)
  --notebook-id <id>   Notebook ID (use existing; skip auto-create)
  --create-new         Force create new notebook (overrides auto-reuse)
  --notebook-url <url> Notebook base URL (optional; derived from session if not provided)
  --name <name>        Notebook name prefix (default: strategy_run)
  --kernel <name>      Kernel name (default: python3)
  --cell-index <n>     Cell index(es), comma-separated for multiple (default: last)
  --mode <mode>        Execution mode: all, partial (default: partial)
  --timeout <ms>       Execution timeout in milliseconds (default: 600000)
  --no-shutdown         Don't shutdown kernel after execution
  --no-delete           Don't delete temporary notebook after execution
  --headed             Run browser in headed mode (for debug login)
  --help               Show this help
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
