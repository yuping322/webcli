# Kimi API Quick Start Guide

## 5-Minute Quick Start

### Step 1: Install Dependencies (1 min)

```bash
cd node_api/kimi_api
npm install
```

### Step 2: First Login (3 min)

```bash
node run-skill.js --login
```

The browser will open the Kimi login page:
1. Log in with your Kimi account
2. Complete all verification steps
3. Wait for the script to capture the session
4. You will see "✅ Login complete!"

### Step 3: Send Your First Message (1 min)

```bash
node run-skill.js --message "Hello, Kimi! Please introduce yourself."
```

Success! You can now use Kimi programmatically.

## Common Scenarios

### Scenario 1: Batch Questions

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

### Scenario 2: Read Prompt from File

Create `prompt.txt` with your prompt content, then:
```bash
node run-skill.js --file prompt.txt
```

### Scenario 3: Use Different Models

```bash
# Default 8K model
node run-skill.js --message "Write a quick sort algorithm"

# 32K context
node run-skill.js --message "Long document analysis..." --model moonshot-v1-32k

# 128K context
node run-skill.js --message "Very long document..." --model moonshot-v1-128k
```

### Scenario 4: Manage Conversations

```bash
# View recent conversations
node run-skill.js --list

# Search conversations
node run-skill.js --search "quantum"

# View specific conversation
node run-skill.js --show conv-abc123

# Delete conversation
node run-skill.js --delete conv-abc123
```

### Scenario 5: Use as OpenAI API

Start the server:
```bash
node server/openai-compatible-server.js
```

Then use it with any OpenAI-compatible client:
```javascript
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: "sk-kimi-proxy",
  baseURL: "http://localhost:3000/v1"
});

const completion = await openai.chat.completions.create({
  model: "moonshot-v1-8k",
  messages: [{ role: "user", content: "Hello" }]
});

console.log(completion.choices[0].message.content);
```

## Common Issues

### Q: Session expired?
```bash
node run-skill.js --login --force
```

### Q: How to check session validity?
```bash
node run-skill.js --validate
```

### Q: How to improve concurrency?
Use multi-account mode:
```bash
node run-skill.js --add-account "Account 1"
node run-skill.js --add-account "Account 2"
node run-skill.js --add-account "Account 3"
```

## Next Steps

- [Full Documentation](./README.md)
- [Usage Guide](./USAGE_GUIDE.md)
- [API Reference](./API_REFERENCE.md)
- [Multi-Account Management](./MULTI_ACCOUNT.md)
- [OpenAI Server](./OPENAI_SERVER.md)
