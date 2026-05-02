# JoinQuant 登录测试记录

**测试时间**: 2026-05-02 18:04

---

## 测试 1: 统一认证自动登录

**时间**: 2026-05-02 18:04:30
**命令**: `node node_api/common_auth/login.js joinquant`

**执行环境**:
- 工作目录: `/Users/yuping/Downloads/git/newwebcli/webcli-final`
- 代理: `http://127.0.0.1:7897`

**执行输出**:
```
◇ injected env (0) from node_api/common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

🚀 启动 [joinquant] 登录流程 (方式: all)...
🔍 [joinquant] 正在验证缓存 Session...
✅ [joinquant] 缓存验证成功: JoinQuant User
✨ [joinquant] 完成！
```

**结果**: ✅ 成功
- 缓存 Session 验证成功
- 用户: JoinQuant User

---

## 测试 2: JoinQuant 数据 CLI 调用

**时间**: 2026-05-02 18:04:35
**命令**: `node data_source/joinquant/joinquant_data_cli.js get_trading_calendar --function get_trading_calendar '{"count":5}'`

**执行环境**:
- 工作目录: `/Users/yuping/Downloads/git/newwebcli/webcli-final`
- 代理: `http://127.0.0.1:7897`

**执行输出**:
```
◇ injected env (0) from node_api/common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔐 通过统一认证获取 JoinQuant 登录态...
🔍 [joinquant] 尝试从本地浏览器提取...
🛡️ [joinquant] 正在执行最终验证...
❌ [joinquant] 验证失败: 页面判定为未登录状态
🤖 [joinquant] 尝试执行浏览器自动化登录...
⚠️ [joinquant] 浏览器登录失败: 未发现聚宽账号凭证
{"function":"get_trading_calendar","error":"无法获取 [joinquant] 的有效会话。"}
```

**结果**: ❌ 失败
- 统一认证获取登录态失败
- 页面判定为未登录状态
- 浏览器自动化登录失败: 未发现聚宽账号凭证

---

## 问题分析

### 现象
1. `node node_api/common_auth/login.js joinquant` 显示登录成功，缓存 Session 验证通过
2. 但 CLI 调用时仍报错 "无法获取 [joinquant] 的有效会话"

### 可能原因
1. **Session 验证逻辑不一致**: 
   - `login.js` 的验证逻辑可能只检查 session 文件存在性
   - CLI 调用时的验证逻辑可能更严格，需要实际访问页面验证登录状态
   
2. **Session 文件与实际登录状态不同步**:
   - Session 文件可能存在但已过期
   - 或者 Session 文件中的 cookie 信息不完整

3. **浏览器自动化登录失败**:
   - "未发现聚宽账号凭证" 表示本地浏览器中没有保存的登录凭证
   - 需要手动登录一次聚宽网站来保存凭证

### 建议解决方案
1. 手动在浏览器中登录聚宽网站，保存登录凭证
2. 检查 Session 文件内容，确认 cookie 信息完整且未过期
3. 统一 `login.js` 和 CLI 的 session 验证逻辑

---

## Session 文件位置
- `/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/joinquant.json`

---

## 测试总结

| 测试项 | 命令 | 结果 | 说明 |
|--------|------|------|------|
| 自动登录 | `node node_api/common_auth/login.js joinquant` | ✅ 成功 | 缓存 Session 验证成功 |
| CLI 调用 | `node data_source/joinquant/joinquant_data_cli.js get_trading_calendar ...` | ❌ 失败 | 无法获取有效会话 |

**结论**: JoinQuant 自动登录流程存在 session 验证不一致的问题，需要进一步调试 session 文件和验证逻辑。
