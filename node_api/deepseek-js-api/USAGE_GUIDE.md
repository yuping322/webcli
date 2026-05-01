# Usage Guide

Comprehensive guide for using the DeepSeek JS API.

## CLI Reference

### Basic Commands

```bash
# Send a single message
node run-skill.js --message "Your question here"

# Read message from file
node run-skill.js --file path/to/prompt.txt

# Batch send multiple questions
node run-skill.js --batch path/to/questions.txt
```

### Model Selection

```bash
node run-skill.js --message "Hello" --model deepseek-reasoner
```

Available models:
- `deepseek-default` - Standard chat
- `deepseek-reasoner` - With thinking/reasoning chain
- `deepseek-search` - With web search capability

### Session Management

```bash
# Login (opens browser)
node run-skill.js --login

# Force re-login
node run-skill.js --login --force

# Validate current session
node run-skill.js --validate
```

### Conversation Management

```bash
# List conversations
node run-skill.js --list

# Search conversations
node run-skill.js --search "keyword"

# Show specific conversation
node run-skill.js --show <conversation-id>

# Delete conversation
node run-skill.js --delete <conversation-id>
```

### Multi-Account Management

```bash
# Add a new account
node run-skill.js --add-account

# List all configured accounts
node run-skill.js --list-accounts
```

### Server Mode

```bash
# Start the OpenAI-compatible server
node run-skill.js --server

# Start on a specific port
node run-skill.js --server --port 9000
```

## Programmatic Usage

### Using DeepSeekClient

```javascript
import { DeepSeekClient } from './src/deepseek-client.js';

const client = new DeepSeekClient();
const response = await client.sendMessage({
  message: 'Hello!',
  model: 'deepseek-reasoner',
  thinking: true,
  stream: false
});

console.log(response.content);
console.log(response.thinkingContent); // reasoning chain
```

### Using MessageSender

```javascript
import { sendMessage, sendBatchMessages } from './request/message-sender.js';

// Single message
await sendMessage('Hello!', { model: 'deepseek-reasoner' });

// Batch messages
await sendBatchMessages(['Q1?', 'Q2?'], { delay: 2000 });
```

## API Server Usage

### Start Server

```bash
node src/index.js
# Server starts on http://localhost:8000
```

### Endpoints

- `POST /v1/chat/completions` - Chat completions (OpenAI compatible)
- `GET /v1/models` - List available models
- `GET /health` - Health check

### OpenAI SDK Integration

```javascript
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: 'sk-deepseek',
  baseURL: 'http://localhost:8000/v1'
});

// Non-streaming
const response = await client.chat.completions.create({
  model: 'deepseek-reasoner',
  messages: [{ role: 'user', content: 'Hello!' }]
});

// Streaming
const stream = await client.chat.completions.create({
  model: 'deepseek-default',
  messages: [{ role: 'user', content: 'Tell me a story' }],
  stream: true
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content || '');
}
```

## Proxy Support

Set environment variables to use a proxy:

```bash
export HTTP_PROXY=http://127.0.0.1:7890
export HTTPS_PROXY=http://127.0.0.1:7890
```

Or add them to your `.env` file.

## History Logging

Conversation history is saved to `data/history-YYYY-MM-DD.jsonl` in JSONL format.
