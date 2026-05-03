# 全量 API 接口实机测试记录
> 测试时间: 2026-05-03 15:46:07
> 状态: 🔄 运行中...

## 一、纯 API 接口

## DeepSeek
命令: `node run-skill.js chat test 2>&1`
目录: `/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/deepseek-js-api`

**返回结果:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [deepseek] 正在验证缓存 Session...
✅ [deepseek] 缓存验证成功: deepseek-user
[DeepSeek] Sending message (thinking=false, search=false, stream=false)...
[Session] Created: fc761f5d-ab92-41ab-9b03-062fff0d0851
[PoW] Solved

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 DeepSeek 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
I understand you're asking for a test. However, I need a bit more context to assist you properly. Could you clarify what kind of test you need? For example:

- A **knowledge test** on a specific subject (e.g., math, science, history)?
- A **code test** (e.g., debugging, writing a function, algorithm challenge)?
- A **language proficiency test** (e.g., English, Chinese)?
- A **system or tool test** (e.g., checking if my responses work correctly)?
- Something else?

Once you provide more details, I’ll be happy to help. Otherwise, as a simple test: **What is 15 × 7?** (Answer: 105)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️ 耗时: 4.26s
🤖 模型: deepseek-default
🆔 消息 ID: msg-1777794372586

💬 回复:
I understand you're asking for a test. However, I need a bit more context to assist you properly. Could you clarify what kind of test you need? For example:

- A **knowledge test** on a specific subject (e.g., math, science, history)?
- A **code test** (e.g., debugging, writing a function, algorithm challenge)?
- A **language proficiency test** (e.g., English, Chinese)?
- A **system or tool test** (e.g., checking if my responses work correctly)?
- Something else?

Once you provide more details, I’ll be happy to help. Otherwise, as a simple test: **What is 15 × 7?** (Answer: 105)

```
---

## Doubao
命令: `node run-skill.js chat 'hello' 2>&1`
目录: `/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/doubao_api`

**返回结果:**
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 Doubao 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
! It's nice to connect with you. Whether you want to have a casual chat, ask questions about a specific topic (like knowledge, daily life, or creative ideas), or need help with tasks such as summarizing text, translating, or brainstorming, feel free to let me know what you have in mind. I’m here to assist you!
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 6.79s
🤖 模型: doubao-default
🆔 消息 ID: msg-1777794380582


```
---
## 二、浏览器类 AI 接口

## ChatGLM
命令: `node run-skill.js chat --message 'hello' 2>&1`
目录: `/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/chatglm`

**返回结果:**
```
