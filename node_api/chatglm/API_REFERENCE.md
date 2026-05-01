# API 参考

## CLI 命令

### login
```bash
chatglm login [--force]
```
登录 ChatGLM 账号。使用 `--force` 强制重新登录。

### chat
```bash
chatglm chat --message <text> [options]
```
发送消息。

选项：
- `--model <name>` - 模型名称 (默认: glm-5.1)
- `--temperature <v>` - 温度 0-2 (默认: 1.0)
- `--max-tokens <n>` - 最大 tokens (默认: 1024)
- `--thinking` - 启用思考过程
- `--json` - JSON 输出

### batch
```bash
chatglm batch <file> [options]
```
批量发送消息。

选项：
- `--model <name>` - 模型
- `--delay <ms>` - 消息间隔 (默认: 2000)

### history
```bash
chatglm history [options]
```
查看历史。

选项：
- `--limit <n>` - 返回数量
- `--offset <n>` - 起始偏移
- `--search <query>` - 搜索

### models
```bash
chatglm models
```
列出可用模型。

### serve
```bash
chatglm serve [--port <n>]
```
启动 HTTP 服务器 (默认端口: 8002)。

## HTTP API

### POST /v1/chat/completions
OpenAI 兼容接口。

请求体：
```json
{
  "model": "glm-5.1",
  "messages": [
    { "role": "user", "content": "你好" }
  ],
  "stream": false
}
```

响应：
```json
{
  "id": "chatcmpl-xxx",
  "object": "chat.completion",
  "model": "glm-5.1",
  "choices": [{
    "message": { "role": "assistant", "content": "你好！" }
  }]
}
```

### GET /v1/models
列出可用模型。

### GET /health
健康检查。
