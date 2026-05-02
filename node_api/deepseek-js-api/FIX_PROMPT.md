# DeepSeek CLI 修复提示词

## 问题诊断

运行 `node run-skill.js <command>` 时出现以下问题：

1. **缺少 login/account 子命令处理**
   - `run-skill.js` 的帮助文本包含 `login` 和 `account` 子命令
   - 但 `main()` 函数的 switch 语句中没有 `case 'login'` 和 `case 'account'`
   - 导致运行 `deepseek login` 或 `deepseek account` 时无法执行

2. **ConversationManager 缺少方法**
   - `tests/conversation-manager.test.js` 测试了 `createConversation()` 和 `addMessage()`
   - 但 `request/conversation-manager.js` 中这两个方法不存在
   - 导致 `npm test` 失败

3. **DeepSeekClient 构造函数空字符串问题**
   - `new DeepSeekClient()` 时 `this.token` 被赋值为空字符串 `''`（当 `process.env.DEEPSEEK_TOKEN` 为空字符串时）
   - 但测试期望 `client.token` 为 `undefined`

## 修复方案

### 修复1: run-skill.js 添加 login/account 处理

```javascript
// 在 help() 函数中确认包含 login/account 说明
// 在 main() 的 switch 中添加:
case 'login':
  result = await handleLogin();
  break;
case 'account':
  result = await handleAccount();
  break;

// 添加 handleLogin() 函数:
async function handleLogin() {
  try {
    const { ensureAuth } = await import('../common_auth/auto-login.js');
    const auth = await ensureAuth('deepseek');
    return {
      status: 'success',
      message: '登录成功',
      user: auth.user || 'deepseek-user',
      token: auth.token ? '已获取' : '未获取',
      cookiesCount: auth.cookies?.length || 0
    };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

// 添加 handleAccount() 函数:
async function handleAccount() {
  try {
    const { loadAuth } = await import('../common_auth/auto-login.js');
    const auth = loadAuth('deepseek');
    if (!auth || !auth.cookies || auth.cookies.length === 0) {
      return { status: 'error', message: '未找到有效 session，请先运行: deepseek login' };
    }
    return {
      status: 'success',
      account: {
        user: auth.user || 'deepseek-user',
        token: auth.token || null,
        cookiesCount: auth.cookies.length,
        sessionFile: auth.sessionFile
      }
    };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
}

// 在 formatOutput() 中添加 account 格式化:
if (result.account) {
  const a = result.account;
  let output = '账户信息\n';
  output += `用户: ${a.user}\n`;
  output += `Token: ${a.token || '未设置'}\n`;
  output += `Cookies: ${a.cookiesCount}\n`;
  if (a.sessionFile) output += `Session: ${a.sessionFile}\n`;
  return output;
}
```

### 修复2: conversation-manager.js 添加缺失方法

```javascript
// 在 searchConversations() 之后添加:
createConversation(title, model = 'deepseek-default') {
  const local = this._loadLocal();
  const conv = {
    id: 'conv-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
    title: title || '未命名对话',
    model,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messageCount: 0,
    messages: []
  };
  local.push(conv);
  this._saveLocal(local);
  return conv;
}

addMessage(conversationId, role, content) {
  const local = this._loadLocal();
  const conv = local.find(c => c.id === conversationId);
  if (!conv) return null;
  const msg = {
    role,
    content,
    timestamp: new Date().toISOString()
  };
  if (!conv.messages) conv.messages = [];
  conv.messages.push(msg);
  conv.messageCount = conv.messages.length;
  conv.updatedAt = new Date().toISOString();
  this._saveLocal(local);
  return msg;
}
```

### 修复3: deepseek-client.js 构造函数

```javascript
// 将:
this.token = options.token || process.env.DEEPSEEK_TOKEN;
this.sessionId = options.sessionId || process.env.DEEPSEEK_SESSION_ID;

// 改为:
this.token = options.token || process.env.DEEPSEEK_TOKEN || undefined;
this.sessionId = options.sessionId || process.env.DEEPSEEK_SESSION_ID || undefined;
```

## 验证步骤

1. 运行 `node run-skill.js --help` 确认帮助文本包含 login/account
2. 运行 `node run-skill.js login` 测试登录
3. 运行 `node run-skill.js account` 测试账户信息
4. 运行 `./node_modules/.bin/vitest run` 确认所有测试通过
5. 运行 `node run-skill.js models` 测试模型列表
6. 运行 `node run-skill.js history` 测试历史列表

## 注意事项

- chat/batch/continue 命令需要有效的 DeepSeek API token，如果没有登录会显示 "Missing Token" 错误
- 需要先运行 `node run-skill.js login` 获取有效的 session 和 token
- 如果本地浏览器没有登录 DeepSeek，login 命令会尝试自动提取或使用手动方式
