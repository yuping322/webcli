#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RiceQuantNotebookClient, createCodeCell } from './ricequant-notebook-client.js';
import { ensureRiceQuantNotebookSession } from './ensure-ricequant-notebook-session.js';
import { OUTPUT_ROOT } from '../paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    if (!current.startsWith('--')) continue;
    const key = current.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
      continue;
    }
    args[key] = next;
    index += 1;
  }
  return args;
}

function normalizeCellSource(cellSource) {
  return String(cellSource || 'print("hello")');
}

function getCellSourceText(cell) {
  if (!cell) return '';
  return Array.isArray(cell.source) ? cell.source.join('') : String(cell.source || '');
}

function findMarkerCellIndices(notebookContent, marker) {
  if (!marker) return [];
  return notebookContent.cells
    .map((cell, index) => ({ cell, index }))
    .filter(item => item.cell?.cell_type === 'code')
    .filter(item => getCellSourceText(item.cell).includes(marker))
    .map(item => item.index);
}

function upsertMarkedCell(notebookContent, marker, cellSource, appendCell) {
  if (!marker) {
    if (!appendCell) {
      return { targetCellIndex: null, appendedCellIndex: null };
    }
    notebookContent.cells.push(createCodeCell(cellSource));
    return {
      targetCellIndex: notebookContent.cells.length - 1,
      appendedCellIndex: notebookContent.cells.length - 1
    };
  }

  const matchedIndices = findMarkerCellIndices(notebookContent, marker);
  matchedIndices.slice(1).reverse().forEach(index => {
    notebookContent.cells.splice(index, 1);
  });

  const primaryIndex = matchedIndices[0];
  if (Number.isInteger(primaryIndex)) {
    notebookContent.cells[primaryIndex] = createCodeCell(cellSource);
    return { targetCellIndex: primaryIndex, appendedCellIndex: null };
  }

  if (!appendCell) {
    return { targetCellIndex: null, appendedCellIndex: null };
  }

  notebookContent.cells.push(createCodeCell(cellSource));
  return {
    targetCellIndex: notebookContent.cells.length - 1,
    appendedCellIndex: notebookContent.cells.length - 1
  };
}

function parseCellIndices(input, notebookContent) {
  if (!input || input === 'last') {
    return [notebookContent.cells.length - 1];
  }
  return String(input)
    .split(',')
    .map(item => item.trim())
    .map(item => (item === 'last' ? notebookContent.cells.length - 1 : Number(item)))
    .filter(Number.isInteger)
    .filter(index => index >= 0 && index < notebookContent.cells.length);
}

function resolveRunCellIndices(mode, notebookContent, explicitCellIndex) {
  if (mode === 'all') {
    return notebookContent.cells
      .map((cell, index) => ({ cell, index }))
      .filter(item => item.cell?.cell_type === 'code')
      .map(item => item.index);
  }
  return parseCellIndices(explicitCellIndex, notebookContent);
}

function summarizeExecution(result) {
  return {
    msg_id: result.msgId,
    websocket_session_id: result.websocketSessionId,
    execution_count: result.executionCount,
    status: result.reply?.status || 'unknown',
    text_output: result.textOutput,
    outputs: result.outputs
  };
}

function extractTaskNameFromStrategy(strategyPath, cellSource) {
  let firstLine = '';
  
  if (strategyPath && fs.existsSync(strategyPath)) {
    const content = fs.readFileSync(strategyPath, 'utf8');
    const lines = content.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('import') && !trimmed.startsWith('from')) {
        if (trimmed.startsWith('#') || trimmed.startsWith('"""') || trimmed.startsWith("'''")) {
          firstLine = trimmed.replace(/^#|^"""|^'''/, '').trim();
          break;
        }
      }
    }
  } else if (cellSource) {
    const lines = cellSource.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && (trimmed.startsWith('#') || trimmed.startsWith('"""') || trimmed.startsWith("'''"))) {
        firstLine = trimmed.replace(/^#|^"""|^'''/, '').trim();
        break;
      }
    }
  }
  
  if (firstLine) {
    let taskName = firstLine
      .replace(/\d{4}年\d{1,2}月\d{1,2}日?/g, '')
      .replace(/\d{4}年\d{1,2}月?/g, '')
      .replace(/\d{4}[\/\-]\d{1,2}[\/\-]?\d{0,2}/g, '')
      .replace(/\d{4}Q[1-4]/gi, '')
      .replace(/\d{4}H[1-2]/gi, '')
      .replace(/20\d{2}/g, '')
      .replace(/[到至\-~]+\s*\d*/g, '')
      .replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '')
      .slice(0, 12);
    
    if (taskName.length >= 2) {
      return taskName;
    }
  }
  
  if (strategyPath) {
    const fileName = path.basename(strategyPath, '.py');
    const timestamp = new Date().getTime().toString().slice(-6);
    return `${fileName.replace(/[^a-zA-Z0-9_\u4e00-\u9fa5]/g, '_')}_${timestamp}`.slice(0, 40);
  }
  
  const finalTimestamp = new Date().getTime().toString().slice(-6);
  return `策略测试_${finalTimestamp}`;
}

export function findRecentNotebook(outputRoot, notebookBaseName) {
  try {
    const files = fs.readdirSync(outputRoot)
      .filter(f => f.startsWith(`ricequant-notebook-result-${notebookBaseName}`) && f.endsWith('.json'))
      .map(f => ({
        file: f,
        path: path.join(outputRoot, f),
        time: fs.statSync(path.join(outputRoot, f)).mtime.getTime()
      }))
      .sort((a, b) => b.time - a.time);
    
    if (files.length === 0) return null;
    
    const recentFile = files[0];
    const data = JSON.parse(fs.readFileSync(recentFile.path, 'utf8'));
    
    if (!data.notebookPath || !data.notebookUrl) return null;
    
    return {
      notebookPath: data.notebookPath,
      notebookUrl: data.notebookUrl,
      resultFile: recentFile.path
    };
  } catch {
    return null;
  }
}

function isSessionError(error) {
  const message = String(error?.stack || error?.message || error || '');
  return /401|403|Unauthorized|Forbidden|session.*expired|cookie.*invalid|authentication|token.*invalid/i.test(message);
}

export async function runNotebookTest(options = {}) {
  let attemptCount = 0;
  const maxAttempts = 2;
  
  while (attemptCount < maxAttempts) {
    attemptCount++;
    
    try {
      const forceRefresh = attemptCount > 1;
      await ensureRiceQuantNotebookSession({
        sessionFile: options.sessionFile,
        notebookUrl: options.notebookUrl,
        outputRoot: options.outputRoot,
        forceRefresh,
        headed: options.headed,
        headless: options.headless
      });

      const result = await executeNotebookTest(options);
      return result;
    } catch (error) {
      if (isSessionError(error) && attemptCount < maxAttempts) {
        console.warn(`Session error detected, retrying with fresh session (attempt ${attemptCount + 1}/${maxAttempts})`);
        continue;
      }
      throw error;
    }
  }
}

export function encodeNotebookPath(notebookPath) {
  return String(notebookPath)
    .split('/')
    .filter(Boolean)
    .map(segment => encodeURIComponent(segment))
    .join('/');
}

async function executeNotebookTest(options = {}) {
  const client = new RiceQuantNotebookClient(options);
  const mode = options.mode === 'all' ? 'all' : 'partial';
  const appendCell = options.appendCell !== false;
  const cellSource = normalizeCellSource(options.cellSource);
  const timeoutMs = Number(options.timeoutMs || 600000);
  
  const strategyBaseName = extractTaskNameFromStrategy(options.strategy, cellSource);
  const notebookBaseName = options.notebookBaseName || strategyBaseName || 'strategy_run';
  
  const explicitNotebookId = options.notebookId || options['notebook-id'];
  const explicitCreateNew = options.createNew === true || options['create-new'] === true;

  let newNotebookPath = null;
  let newNotebookCreated = false;
  let reuseNotebook = false;

  if (explicitNotebookId) {
    client.notebookPath = explicitNotebookId;
    const encoded = encodeNotebookPath(explicitNotebookId);
    client.directNotebookUrl = `${client.origin}${client.baseUrl}notebooks/${encoded}`;
    console.warn(`Using specified notebook: ${explicitNotebookId}`);
  } else if (explicitCreateNew) {
    newNotebookPath = client.generateUniqueNotebookName(notebookBaseName);
    console.warn(`Creating new notebook: ${newNotebookPath}`);
    
    try {
      const createResult = await client.createNotebook({
        notebookPath: newNotebookPath,
        kernelName: options.kernelName || 'python3'
      });
      newNotebookCreated = true;
      console.warn(`New notebook created: ${createResult.notebookUrl}`);
      
      client.notebookPath = newNotebookPath;
      client.directNotebookUrl = createResult.notebookUrl;
    } catch (error) {
      if (error.message && error.message.includes('503')) {
        console.warn('Notebook server stopped, attempting to spawn...');
        try {
          const spawnUrl = `${client.origin}/research/hub/spawn/${client.userName || 'user_497381'}`;
          await client.spawnNotebook(spawnUrl);
          console.warn('Server spawned, retrying create notebook...');
          const createResult = await client.createNotebook({
            notebookPath: newNotebookPath,
            kernelName: options.kernelName || 'python3'
          });
          newNotebookCreated = true;
          console.warn(`New notebook created after spawn: ${createResult.notebookUrl}`);
          client.notebookPath = newNotebookPath;
          client.directNotebookUrl = createResult.notebookUrl;
        } catch (spawnError) {
          console.error(`Spawn failed: ${spawnError.message}`);
          console.warn('Falling back to existing notebook...');
        }
      } else {
        console.error(`Failed to create new notebook: ${error.message}`);
        console.warn('Falling back to existing notebook...');
      }
    }
  } else {
    const recentNotebook = findRecentNotebook(client.outputRoot, notebookBaseName);
    if (recentNotebook) {
      console.warn(`Auto: found recent notebook: ${recentNotebook.notebookPath}`);
      console.warn(`Reusing notebook: ${recentNotebook.notebookUrl}`);
      reuseNotebook = true;
      client.notebookPath = recentNotebook.notebookPath;
      client.directNotebookUrl = recentNotebook.notebookUrl;
    } else {
      console.warn(`Auto: no recent notebook found, using default.ipynb`);
      // Don't try to create new notebook, just use default.ipynb
      client.notebookPath = 'default.ipynb';
      client.directNotebookUrl = `${client.origin}${client.baseUrl}notebooks/default.ipynb`;
    }
  }

  const notebookModel = await client.getNotebookModel();
  const notebookContent = notebookModel.content;
  if (!notebookContent?.cells) {
    throw new Error('未获取到 notebook content.cells');
  }

  const upsertResult = upsertMarkedCell(
    notebookContent,
    options.cellMarker,
    cellSource,
    appendCell
  );
  const appendedCellIndex = upsertResult.appendedCellIndex;
  const managedCellIndex = upsertResult.targetCellIndex;
  if (Number.isInteger(managedCellIndex)) {
    await client.saveNotebook(notebookContent);
  }

  const session = await client.ensureSession({ kernelName: options.kernelName || 'python3' });
  const kernelId = session?.kernel?.id;
  if (!kernelId) {
    throw new Error('未能创建 kernel session');
  }

  const defaultCellIndex = options.cellIndex
    || (Number.isInteger(managedCellIndex) ? String(managedCellIndex) : null)
    || (appendCell ? 'last' : null);
  const targetCellIndices = resolveRunCellIndices(
    mode,
    notebookContent,
    defaultCellIndex
  );
  if (!targetCellIndices.length) {
    throw new Error('未解析到可执行的 cell 索引');
  }

  const executions = [];
  for (const cellIndex of targetCellIndices) {
    const cell = notebookContent.cells[cellIndex];
    if (!cell || cell.cell_type !== 'code') {
      continue;
    }

    const execution = await client.executeCode({
      kernelId,
      code: Array.isArray(cell.source) ? cell.source.join('') : String(cell.source || ''),
      timeoutMs
    });

    cell.execution_count = execution.executionCount;
    cell.outputs = execution.outputs;
    executions.push({
      cell_index: cellIndex,
      source: cell.source,
      ...summarizeExecution(execution)
    });
  }

  await client.saveNotebook(notebookContent);
  const notebookMetadata = await client.getNotebookMetadata();

  let shutdownResult = null;
  if (options.autoShutdown !== false) {
    try {
      console.warn(`Shutting down session: ${session.id}`);
      shutdownResult = await client.deleteSession(session.id);
      if (shutdownResult.success) {
        console.warn(`Session ${session.id} shut down successfully`);
      } else {
        console.warn(`Failed to shutdown session: ${shutdownResult.error}`);
      }
    } catch (error) {
      console.warn(`Shutdown error: ${error.message}`);
      shutdownResult = { success: false, sessionId: session.id, error: error.message };
    }
  }

  const notebookSnapshotPath = client.writeArtifact(`${notebookBaseName}`, notebookContent, 'ipynb');

  let deleteNotebookResult = null;
  if (newNotebookCreated && options.autoShutdown !== false) {
    try {
      console.warn(`Deleting notebook: ${client.notebookPath}`);
      deleteNotebookResult = await client.deleteNotebook();
      if (deleteNotebookResult.success) {
        console.warn(`Notebook ${client.notebookPath} deleted successfully`);
      } else {
        console.warn(`Failed to delete notebook: ${deleteNotebookResult.error}`);
      }
    } catch (error) {
      console.warn(`Delete notebook error: ${error.message}`);
      deleteNotebookResult = { success: false, notebookPath: client.notebookPath, error: error.message };
    }
  }

  const resultPayload = {
    capturedAt: new Date().toISOString(),
    notebookUrl: client.directNotebookUrl,
    notebookPath: client.notebookPath,
    kernelId,
    sessionId: session.id,
    appendedCellIndex,
    managedCellIndex,
    mode,
    targetCellIndices,
    notebookMetadata,
    executions,
    newNotebookCreated,
    reuseNotebook,
    strategyBaseName,
    shutdownResult,
    deleteNotebookResult,
    autoShutdown: options.autoShutdown !== false
  };
  const resultFile = client.writeArtifact(`${notebookBaseName}-result`, resultPayload, 'json');

  return {
    resultFile,
    notebookSnapshotPath,
    notebookUrl: client.directNotebookUrl,
    notebookPath: client.notebookPath,
    mode,
    appendedCellIndex,
    managedCellIndex,
    targetCellIndices,
    executions,
    session,
    newNotebookCreated,
    reuseNotebook,
    strategyBaseName,
    shutdownResult,
    deleteNotebookResult,
    autoShutdown: options.autoShutdown !== false
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const result = await runNotebookTest({
    sessionFile: args['session-file'],
    notebookUrl: args['notebook-url'],
    mode: args.mode,
    cellSource: args['cell-source'],
    cellIndex: args['cell-index'],
    cellMarker: args['cell-marker'],
    timeoutMs: args['timeout-ms'],
    kernelName: args['kernel-name'],
    appendCell: args['append-cell'] === 'false' ? false : true,
    autoShutdown: args['no-shutdown'] ? false : (args['auto-shutdown'] !== 'false')
  });

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(error => {
    console.error(error.stack || error.message);
    process.exit(1);
  });
}