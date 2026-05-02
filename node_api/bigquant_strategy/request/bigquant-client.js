/**
 * BigQuant Notebook Client
 * 对齐 joinquant_notebook 的接口风格
 *
 * 核心 API（从 aiflow-aistudio-extension 源码逆向）：
 *   POST /bigapis/aistudio/v1/studios/{id}/instances  激活 Studio
 *   GET  /bigapis/aiflow/v1/resourcespecs             查询可用资源（过滤 usable:true）
 *   POST /bigapis/aiflow/v1/tasks                     创建 task
 *   POST /bigapis/aiflow/v1/taskruns {state:"trigger"} 触发执行
 *   GET  /bigapis/aiflow/v1/logs/{runId}              读取日志
 *   GET  /bigapis/aiflow/v1/tasks/{taskId}            读取 notebook outputs
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';
import { OUTPUT_ROOT } from '../paths.js';
import { SecureHttpClient, USER_AGENT, SEC_CH_UA } from '../../common/http-security.js';

const ORIGIN = 'https://bigquant.com';

function ensureDir(p) {
  mkdirSync(path.dirname(p), { recursive: true });
}

function toOutputText(output) {
  if (!output) return '';
  if (output.output_type === 'stream') {
    return Array.isArray(output.text) ? output.text.join('') : String(output.text || '');
  }
  if (output.output_type === 'error') {
    return `${output.ename || 'Error'}: ${output.evalue || ''}`.trim();
  }
  if (output.output_type === 'execute_result' || output.output_type === 'display_data') {
    if (output.data?.['text/plain']) {
      return Array.isArray(output.data['text/plain'])
        ? output.data['text/plain'].join('')
        : String(output.data['text/plain']);
    }
    return JSON.stringify(output.data || {});
  }
  return '';
}

export class BigQuantClient {
  constructor(session, options = {}) {
    this.session = session;
    if (!session || !session.cookies) {
      throw new Error('无效的 session：缺少 cookies');
    }
    this.cookieHeader = session.cookies
      .filter(c => c.domain && c.domain.includes('bigquant.com'))
      .map(c => `${c.name}=${c.value}`)
      .join('; ');
    if (!this.cookieHeader) {
      console.warn('[BigQuantClient] 警告：未找到 bigquant.com 域名的 cookie');
    }

    // 增强 userId 提取：支持多种 cookie 名和 JWT 格式
    this.userId = session.userId || session.user || this._extractUserIdFromCookies(session.cookies);
    if (!this.userId) {
      console.warn('[BigQuantClient] 警告：无法从 session 提取 userId，部分 API 可能不可用');
    }
    this.studioId = options.studioId || process.env.BIGQUANT_STUDIO_ID || this.userId;
    this.outputRoot = options.outputRoot || OUTPUT_ROOT;
    this._resourceSpecId = options.resourceSpecId || process.env.BIGQUANT_RESOURCE_SPEC_ID || null;
    
    // Initialize secure HTTP client
    this.secureClient = new SecureHttpClient({
      baseUrl: ORIGIN,
      maxRequestsPerMinute: 10,
      sessionValidator: async () => {
        return this.cookieHeader && this.cookieHeader.length > 0;
      }
    });
  }

  // ── HTTP 基础 ────────────────────────────────────────────────────

  buildHeaders(extra = {}) {
    return {
      'User-Agent': USER_AGENT,
      'Accept': 'application/json, */*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br, zstd',
      'Content-Type': 'application/json',
      'sec-ch-ua': SEC_CH_UA,
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"macOS"',
      'sec-fetch-dest': 'empty',
      'sec-fetch-mode': 'cors',
      'sec-fetch-site': 'same-origin',
      'Cookie': this.cookieHeader,
      ...extra
    };
  }

  async request(method, url, body = null, retryCount = 0) {
    const fullUrl = url.startsWith('http') ? url : `${ORIGIN}${url}`;
    
    // Use secure client for the request
    // retryCount is extra retries, so maxRetries should be retryCount + 1 to allow at least 1 attempt
    const response = await this.secureClient.request(fullUrl, {
      method,
      headers: this.buildHeaders(),
      body: body !== null ? JSON.stringify(body) : undefined,
      timeout: 30000,
      maxRetries: Math.max(retryCount + 1, 1)
    });

    try { return JSON.parse(response); } catch { return response; }
  }

  // ── 资源规格 ─────────────────────────────────────────────────────

  /**
   * 查询可用资源规格，自动选择 usable:true 的免费资源
   * 对应扩展源码: filter(e => e.usable)
   */
  async getUsableResourceSpec() {
    if (this._resourceSpecId) return this._resourceSpecId;

    const result = await this.request('GET', '/bigapis/aiflow/v1/resourcespecs');
    const specs = result.data || [];

    // 优先选 usable:true 的
    const usable = specs.filter(s => s.usable);
    if (usable.length > 0) {
      const spec = usable[0];
      console.warn(`[Resource] 使用资源: ${spec.name} (${spec.id})`);
      this._resourceSpecId = spec.id;
      return spec.id;
    }

    // 没有 usable 的，用 userresourcespecs 的默认值
    const userSpec = await this.request('GET', '/bigapis/aistudio/v1/userresourcespecs');
    const specId = userSpec.data?.id;
    if (specId) {
      console.warn(`[Resource] 使用用户默认资源: ${userSpec.data?.name} (${specId})`);
      this._resourceSpecId = specId;
      return specId;
    }

    throw new Error('没有可用的资源规格，请在 BigQuant 页面手动选择一个免费资源后重试');
  }

  // ── Studio ───────────────────────────────────────────────────────

  async activateStudio() {
    try {
      const result = await this.request('POST', `/bigapis/aistudio/v1/studios/${this.studioId}/instances`, {
        aistudio_version: 300
      }, 0); // No retries for studio activation
      const status = result?.data?.status;
      console.warn(`[Studio] 状态: ${status}`);
      return status;
    } catch (e) {
      // HTTP 400 is expected - API may have changed, but tasks still work without activation
      if (e.message.includes('HTTP 400')) {
        console.warn('[Studio] 激活API返回400，跳过（任务仍可正常执行）');
        return 'skipped';
      }
      console.warn('[Studio] 激活失败（可能已激活）:', e.message.slice(0, 80));
    }
  }

  // ── Task ─────────────────────────────────────────────────────────

  async createTask(name, notebookJson, config = {}) {
    const resourceSpecId = await this.getUsableResourceSpec();

    const result = await this.request('POST', '/bigapis/aiflow/v1/tasks', {
      space_id: '00000000-0000-0000-0000-000000000000',
      creator: this.userId,
      name,
      task_type: 'run_once',
      labels: { in_labels: [], out_labels: [] },
      conf: {
        file_type: 'ipynb',
        trade_mode: 0,
        timezone: 'Asia/Shanghai',
        task_source: 'aistudio',
        scheduled_time: '',
        aistudio_version: 300,
        envs: {
          isBackTest: true,
          strategy_params: {
            capital_base: String(config.capital || 100000),
            start_date: config.startDate || '2023-01-01',
            end_date: config.endDate || '2023-12-31',
            benchmark: config.benchmark || '000300.XSHG',
            frequency: config.frequency || 'day'
          }
        },
        retries: 0,
        resource_options: { id: resourceSpecId, cpu: 1, gpu: 0, memory: 6 },
        task_tune_parameters: []
      },
      data: { code: JSON.stringify(notebookJson) },
      priority: 10,
      deployment_id: '00000000-0000-0000-0000-000000000000',
      strategy_type: 0
    });

    const taskId = result.data?.id;
    if (!taskId) throw new Error('创建 task 失败: ' + JSON.stringify(result));
    return taskId;
  }

  async getTask(taskId) {
    return this.request('GET', `/bigapis/aiflow/v1/tasks/${taskId}`);
  }

  async listTasks(options = {}) {
    const constraints = encodeURIComponent(JSON.stringify({
      space_id: '00000000-0000-0000-0000-000000000000',
      creator: this.userId
    }));
    const size = options.size || 50;
    return this.request('GET', `/bigapis/aiflow/v1/tasks?constraints=${constraints}&page=1&size=${size}&exclude_fields=data&order_by=-created_at`);
  }

  // ── TaskRun ──────────────────────────────────────────────────────

  /**
   * 触发执行 — state:"trigger" 是关键
   */
  async triggerTask(taskId) {
    const result = await this.request('POST', '/bigapis/aiflow/v1/taskruns', {
      task_id: taskId,
      state: 'trigger',
      queue: 'manual'
    });
    const runId = result.data?.id;
    if (!runId) throw new Error('触发失败: ' + JSON.stringify(result));
    return runId;
  }

  // ── 日志 ─────────────────────────────────────────────────────────

  async getLogs(runId, count = 200) {
    const result = await this.request('GET', `/bigapis/aiflow/v1/logs/${runId}?count=${count}`);
    return result.data?.logs || [];
  }

  // ── Notebook Outputs ─────────────────────────────────────────────

  async getNotebookOutputs(taskId) {
    const task = await this.getTask(taskId);
    const codeStr = task.data?.data?.code;
    if (!codeStr) return [];
    try {
      const notebook = JSON.parse(codeStr);
      return (notebook.cells || []).flatMap(cell => cell.outputs || []);
    } catch { return []; }
  }

  // ── 轮询 ─────────────────────────────────────────────────────────

  async waitForCompletion(taskId, timeoutMs = 300000) {
    const start = Date.now();
    let attempts = 0;
    const terminalStates = ['completed', 'success', 'succeeded', 'done', 'failed', 'error', 'cancelled'];
    const successStates = ['completed', 'success', 'succeeded', 'done'];
    const failureStates = ['failed', 'error', 'cancelled'];

    while (Date.now() - start < timeoutMs) {
      await this.sleep(3000);
      attempts++;

      let state;
      try {
        const task = await this.getTask(taskId);
        state = task.data?.last_run?.state || task.data?.state;
      } catch (e) {
        state = `fetch-error: ${e.message?.slice(0, 30) || 'unknown'}`;
      }
      process.stdout.write(`\r    [${attempts}] 状态: ${state || 'unknown'}...`);

      if (successStates.includes(state)) {
        console.warn('\n    ✓ 执行成功!');
        return { success: true, state };
      }
      if (failureStates.includes(state)) {
        console.warn(`\n    ✗ 执行失败: ${state}`);
        return { success: false, state };
      }
      if (terminalStates.includes(state)) {
        console.warn(`\n    ✗ 执行终止: ${state}`);
        return { success: false, state };
      }
    }

    console.warn('\n    ⚠ 超时');
    return { success: false, state: 'timeout' };
  }

  // ── Notebook 构建 ────────────────────────────────────────────────

  buildNotebook(code) {
    return {
      metadata: {
        kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' },
        language_info: { name: 'python', version: '3.8.0' }
      },
      nbformat: 4,
      nbformat_minor: 4,
      cells: [{
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: code.split('\n').map((l, i, a) => i < a.length - 1 ? l + '\n' : l)
      }]
    };
  }

  // ── 内部工具 ────────────────────────────────────────────────────

  _extractUserIdFromCookies(cookies) {
    if (!cookies || !Array.isArray(cookies)) return null;

    // 尝试多种可能的 JWT / user ID cookie
    const candidates = ['bigjwt', 'jwt', 'user_id', 'biguid', 'uid', 'userId'];
    for (const name of candidates) {
      const cookie = cookies.find(c => c.name === name);
      if (cookie && cookie.value) {
        // 如果是 JWT 格式
        if (cookie.value.includes('.')) {
          try {
            const parts = cookie.value.split('.');
            if (parts.length === 3) {
              const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
              const uid = payload.user?.id || payload.sub || payload.userId || payload.id;
              if (uid) return String(uid);
            }
          } catch { /* not JWT */ }
        }
        return cookie.value;
      }
    }
    return null;
  }

  // ── 工具 ─────────────────────────────────────────────────────────

  writeArtifact(baseName, data, extension = 'json') {
    const filePath = path.join(this.outputRoot, `${baseName}-${Date.now()}.${extension}`);
    ensureDir(filePath);
    const content = extension === 'json' ? JSON.stringify(data, null, 2) : String(data);
    writeFileSync(filePath, content, 'utf8');
    return filePath;
  }

  sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}
