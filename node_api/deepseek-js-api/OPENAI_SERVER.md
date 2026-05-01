# OpenAI-Compatible Server

DeepSeek JS API includes an OpenAI-compatible HTTP server that allows you to use DeepSeek with any OpenAI SDK or tool.

## Starting the Server

### Via CLI

```bash
node run-skill.js --server
```

### Via direct script

```bash
node src/index.js
# or
npm start
```

### Via the server entry point

```bash
node server/openai-compatible-server.js
# or
npm run server
```

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 8000 | Server port |
| `API_KEY` | sk-deepseek | API key for authentication |

## Endpoints

### POST /v1/chat/completions

Main chat completion endpoint. Supports both streaming and non-streaming.

**Request body:**
```json
{
  "model": "deepseek-reasoner",
  "messages": [{"role": "user", "content": "Hello!"}],
  "stream": false,
  "temperature": 0.7,
  "max_tokens": 2048
}
```

**Model mapping:**
- `deepseek-default` -> Standard chat (no thinking, no search)
- `deepseek-reasoner` -> Enables thinking/reasoning chain
- `deepseek-search` -> Enables web search
- Any model name containing "reasoner" -> reasoning mode
- Any model name containing "search" -> search mode

### GET /v1/models

Returns available models.

### GET /health

Health check (no authentication required).

## Using with OpenAI SDK

### Node.js (OpenAI v4+)

```javascript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: 'sk-deepseek',
  baseURL: 'http://localhost:8000/v1'
});

// Non-streaming
const completion = await openai.chat.completions.create({
  model: 'deepseek-reasoner',
  messages: [{ role: 'user', content: 'Explain quantum computing' }]
});
console.log(completion.choices[0].message.content);
console.log(completion.choices[0].message.reasoning_content);

// Streaming
const stream = await openai.chat.completions.create({
  model: 'deepseek-default',
  messages: [{ role: 'user', content: 'Tell me a story' }],
  stream: true,
});
for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content || '');
}
```

### Python (OpenAI v1+)

```python
from openai import OpenAI

client = OpenAI(
    api_key="sk-deepseek",
    base_url="http://localhost:8000/v1"
)

response = client.chat.completions.create(
    model="deepseek-reasoner",
    messages=[{"role": "user", "content": "Hello!"}]
)
print(response.choices[0].message.content)
```

### curl

```bash
curl http://localhost:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-deepseek" \
  -d '{
    "model": "deepseek-reasoner",
    "messages": [{"role": "user", "content": "Hello!"}]
  }'
```

### Streaming with curl

```bash
curl -N http://localhost:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-deepseek" \
  -d '{
    "model": "deepseek-default",
    "messages": [{"role": "user", "content": "Hello!"}],
    "stream": true
  }'
```

## Rate Limiting

The server does not enforce rate limiting by default. Consider using a reverse proxy (e.g., nginx) for production deployments.

## Security

- All endpoints except `/health` require API key authentication
- API key is sent via `Authorization: Bearer <key>` header
- Default API key is `sk-deepseek` - change it in production
- CORS headers are set to allow all origins
