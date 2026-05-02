# AI Chat API 手动测试命令

逐个运行以下命令，将输出追加到 `/docs/AI_CHAT_API_TEST_RESULT_2026-05-02.md`：

## 1. Baidu (文心一言)
```bash
cd baidu_api && node run-skill.js chat --message "你好" --no-stream 2>&1
```

## 2. Volcengine (豆包)
```bash
cd volcengine_api && node run-skill.js chat --message "你好" --no-stream 2>&1
```

## 3. Kimi
```bash
cd kimi_api && node run-skill.js --message "你好" --no-stream 2>&1
```

## 4. ChatGPT
```bash
cd chatgpt_api && node run-skill.js chat "你好" --no-stream 2>&1
```

## 5. DeepSeek
```bash
cd deepseek-js-api && node run-skill.js chat "你好" --no-stream 2>&1
```

## 6. Doubao
```bash
cd doubao_api && node run-skill.js chat "你好" --no-stream 2>&1
```

## 7. Gemini
```bash
cd gemini_api && node run-skill.js chat --message "你好" --no-stream 2>&1
```

## 8. ChatGLM
```bash
cd chatglm && node run-skill.js chat --message "你好" --no-stream 2>&1
```

## 9. Zhipu
```bash
cd zhipu-api && node run-skill.js chat --message "你好" --no-stream 2>&1
```
