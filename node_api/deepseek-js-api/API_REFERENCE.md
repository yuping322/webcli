# API Reference

## DeepSeekClient

The core client for interacting with DeepSeek's web API.

### Constructor

```javascript
new DeepSeekClient(options)
```

**Options:**
- `token` (string) - DeepSeek auth token (overrides DEEPSEEK_TOKEN env)
- `sessionId` (string) - Session ID (auto-managed)

### Methods

#### `ensureAuthenticated()`
Ensures the client is authenticated. Calls `ensureAuth('deepseek')` from common_auth.

#### `sendMessage(options)`
Send a message to DeepSeek.

**Options:**
- `message` (string, required) - The message text
- `model` (string) - Model name (default: 'deepseek-default')
- `thinking` (boolean) - Enable reasoning/thinking
- `search` (boolean) - Enable web search
- `stream` (boolean) - Enable streaming response

**Returns (non-streaming):**
```javascript
{
  content: 'response text',
  thinkingContent: 'reasoning chain (if thinking enabled)',
  messageId: 'msg-1234567890'
}
```

**Returns (streaming):**
```javascript
{
  data: ReadableStream  // SSE stream
}
```

#### `getModels()`
Returns available models list.

#### `createSession()`
Creates a new chat session on DeepSeek.

#### `close()`
Cleans up resources.

---

## MessageSender

High-level message sending utility with history logging.

### Constructor

```javascript
new MessageSender(options)
```

**Options:**
- `client` (DeepSeekClient) - Custom client instance
- `saveHistory` (boolean) - Enable history logging (default: true)

### Methods

#### `send(message, options)`
Send a single message with formatted output.

#### `sendBatch(messages, options)`
Send multiple messages with delay between each.

**Options:**
- `delay` (number) - Delay between messages in ms (default: 2000)

#### `saveToHistory(record)`
Save a record to the daily history JSONL file.

---

## HTTP API (OpenAI Compatible)

### POST /v1/chat/completions

**Request:**
```json
{
  "model": "deepseek-reasoner",
  "messages": [
    {"role": "user", "content": "Hello!"}
  ],
  "stream": false
}
```

**Response:**
```json
{
  "id": "chatcmpl-1234567890",
  "object": "chat.completion",
  "created": 1234567890,
  "model": "deepseek-reasoner",
  "choices": [{
    "index": 0,
    "message": {
      "role": "assistant",
      "content": "Hello! How can I help you?",
      "reasoning_content": "..."
    },
    "finish_reason": "stop"
  }],
  "usage": {
    "prompt_tokens": 10,
    "completion_tokens": 20,
    "total_tokens": 30
  }
}
```

### GET /v1/models

Returns available models in OpenAI format.

### GET /health

Health check endpoint (no auth required).

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 8000 | Server port |
| `API_KEY` | sk-deepseek | API authentication key |
| `DEEPSEEK_TOKEN` | - | DeepSeek auth token |
| `DEEPSEEK_SESSION_ID` | - | DeepSeek session ID |
| `DEFAULT_MODEL` | deepseek-default | Default model for CLI |
| `HEADLESS` | true | Headless browser mode |
| `HTTP_PROXY` | - | HTTP proxy URL |
| `HTTPS_PROXY` | - | HTTPS proxy URL |
