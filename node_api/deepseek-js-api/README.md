# DeepSeek JS API

An OpenAI-compatible API proxy for DeepSeek's web chat interface. Send messages to DeepSeek via CLI, programmatic API, or OpenAI SDK.

## Features

- OpenAI-compatible HTTP API server
- CLI tool for quick interaction
- Streaming and non-streaming responses
- Proof-of-Work (PoW) challenge solving (WASM-based)
- Proxy support (HTTP/HTTPS)
- Session management via common_auth
- Conversation history logging (JSONL format)

## Quick Start

```bash
# Install dependencies
npm install

# Login to DeepSeek
node run-skill.js --login

# Send a message
node run-skill.js --message "Hello, DeepSeek!"

# Start the API server
node src/index.js
```

## CLI Usage

```bash
node run-skill.js --message "What is JavaScript closure?"
node run-skill.js --file prompt.txt
node run-skill.js --batch questions.txt
node run-skill.js --model deepseek-reasoner --message "Explain quantum computing"
node run-skill.js --login
node run-skill.js --validate
node run-skill.js --server
```

## API Server

Start the server:

```bash
node src/index.js
# or
npm start
```

Then use it with any OpenAI SDK:

```javascript
import OpenAI from 'openai';
const openai = new OpenAI({
  apiKey: 'sk-deepseek',
  baseURL: 'http://localhost:8000/v1'
});

const response = await openai.chat.completions.create({
  model: 'deepseek-reasoner',
  messages: [{ role: 'user', content: 'Hello!' }]
});
```

## Available Models

- `deepseek-default` - Standard DeepSeek model
- `deepseek-reasoner` - DeepSeek with thinking/reasoning enabled
- `deepseek-search` - DeepSeek with web search enabled

## Environment Variables

See `.env.example` for all options.

## Project Structure

```
deepseek-js-api/
  run-skill.js              CLI entry point
  paths.js                  Path constants
  src/
    index.js                Server entry point
    deepseek-client.js      Core DeepSeek API client
    pow-solver.js           PoW challenge solver (WASM)
    proxy-fetch.js          HTTP proxy support
  request/
    ensure-session.js       Session management
    message-sender.js       Message sending utility
  server/
    openai-compatible-server.js   OpenAI-compatible server
  tests/                    Test files
  examples/                 Example files
  data/                     Data storage (gitignored)
```

## License

MIT
