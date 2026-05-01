# Quick Start Guide

Get started with DeepSeek JS API in 5 minutes.

## 1. Install Dependencies

```bash
cd node_api/deepseek-js-api
npm install
```

## 2. Login to DeepSeek

```bash
node run-skill.js --login
```

This will open a browser for you to log into your DeepSeek account. After login, your session will be saved for future use.

## 3. Send Your First Message

```bash
node run-skill.js --message "What is the meaning of life?"
```

## 4. Try Different Models

```bash
# Default model
node run-skill.js --message "Write a poem" --model deepseek-default

# With reasoning/thinking
node run-skill.js --message "Solve this math problem" --model deepseek-reasoner

# With web search
node run-skill.js --message "Latest news about AI" --model deepseek-search
```

## 5. Use the API Server

Start the server:

```bash
node src/index.js
```

Test it with curl:

```bash
curl http://localhost:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-deepseek" \
  -d '{"model":"deepseek-default","messages":[{"role":"user","content":"Hello!"}]}'
```

## Common Tasks

### Read prompt from file
```bash
node run-skill.js --file examples/example-prompt.txt
```

### Batch questions
```bash
node run-skill.js --batch examples/batch-questions.txt
```

### Verify session
```bash
node run-skill.js --validate
```
