# ZhipuAI API Quick Start Guide

## 5-Minute Quick Start

### Step 1: Install (1 min)

```bash
cd node_api/zhipu-api
npm install
```

### Step 2: Authenticate (2 min)

**Option A: Browser Login**

```bash
node run-skill.js --login
```

**Option B: API Key**

```bash
export ZHIPUAI_API_KEY=your-api-key-here
```

> Get your API key from https://open.bigmodel.cn/

### Step 3: Send Your First Message (1 min)

```bash
node run-skill.js --message "Hello, please introduce yourself."
```

## Common Scenarios

### Batch Questions

Create `questions.txt`:
```
What is quantum computing?
What is machine learning?
What is blockchain?
```

Run:
```bash
node run-skill.js --batch questions.txt
```

### Read from File

```bash
node run-skill.js --file prompt.txt
```

### Use Different Models

```bash
node run-skill.js --message "Write a quicksort" --model glm-5.1
node run-skill.js --message "Write a quicksort" --model glm-4.5-air
node run-skill.js --message "Write a quicksort" --model glm-4.7-flash
```

### Start OpenAI Compatible Server

```bash
node server/openai-compatible-server.js
```

### Use with OpenAI SDK

```javascript
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: "sk-zhipu",
  baseURL: "http://localhost:8001/v1"
});

const completion = await openai.chat.completions.create({
  model: "glm-5.1",
  messages: [{ role: "user", content: "Hello" }]
});
```

### Multi-Account Load Balancing

```bash
# Add accounts
node run-skill.js --add-account "Account 1"
node run-skill.js --add-account "Account 2"

# Start server with load balancing
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js
```

## Troubleshooting

```bash
# Validate authentication
node run-skill.js --validate

# List available models
node run-skill.js --models

# Re-login
node run-skill.js --login --force
```

## Next Steps

- 📖 [Full Documentation](./README.md)
- 🔧 [Usage Guide](./USAGE_GUIDE.md)
- 📚 [API Reference](./API_REFERENCE.md)
- 🔄 [Multi-Account](./MULTI_ACCOUNT.md)
- 🌐 [OpenAI Server](./OPENAI_SERVER.md)