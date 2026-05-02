# Volcengine API 修复提示词

## 问题诊断

当前 Volcengine API 全量测试失败，核心根因：
- `sites/volcengine.js` 的 `verifySession` 使用 `fetch` 直接调用 REST API 端点
- 火山引擎平台对该端点返回 HTML SPA 壳子（`<!DOCTYPE html>...`），而非 JSON
- 导致 `ensureAuth('volcengine')` 始终返回 `Invalid response format (not JSON)`
- 进而所有依赖认证的 CLI 命令（account/history/chat/show/delete）全部失败

## 修复指令

1. **修改 `sites/volcengine.js` 的 `verifySession` 方法**
   - 放弃直接 fetch REST API 的验证方式
   - 改为轻量级验证：检查 cookies 中是否包含平台关键认证标识（如 `vcloudWebId`、`s_v_web_id` 等）
   - 如果 cookie 非空且包含域内有效 cookie，直接返回 `success: true`
   - 保留原有 fetch 验证作为降级方案（仅在非 HTML 返回时生效）

2. **确保 `volcengine-client.js` 的 API 调用层正常工作**
   - `getConversations` / `getConversation` / `deleteConversation` 已使用 `proxyFetch` 和正确 headers
   - 但火山引擎的 REST API 可能也需要 CSRF token，需观察修复后的实际返回
   - 如 REST API 仍不可靠，改为使用 Playwright 浏览器方式调用（参考 `sendMessage` 的实现模式）

3. **运行全量测试并记录**
   - 依次执行：validate → account → models → history → chat → show → delete
   - 每个命令的真实 stdout/stderr 记录到 `doc/FULL_TEST_RESULT.md`
   - 原始 JSON 记录到 `doc/raw-results.jsonl`

4. **输出规范**
   - 修复后所有查询/发送类命令应返回 `success: true`
   - 如有命令失败，在 RESULT 中标注 `⚠️ 待修复` 并记录错误信息
