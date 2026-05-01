# Kimi API 快速开始指南

## 5 分钟快速上手

### 第 1 步：安装依赖（1 分钟）

```bash
cd node_api/kimi_api
npm install
```

### 第 2 步：首次登录（3 分钟）

```bash
node run-skill.js --login
```

浏览器会自动打开 Kimi 登录页面：
1. 使用你的 Kimi 账号登录
2. 完成所有验证步骤
3. 等待脚本自动捕获 session
4. 看到 "✅ 登录完成！" 即成功

### 第 3 步：发送第一条消息（1 分钟）

```bash
node run-skill.js --message "你好，Kimi！请介绍一下你自己。"
```

成功！你已经可以程序化使用 Kimi 了。

## 常用场景

### 场景 1：批量提问

创建文件 `questions.txt`：
```
什么是量子计算？
什么是机器学习？
什么是区块链？
```

运行：
```bash
node run-skill.js --batch questions.txt
```

### 场景 2：从文件读取长提示词

```bash
node run-skill.js --file prompt.txt
```

### 场景 3：使用不同模型

```bash
# 默认 8K 模型
node run-skill.js --message "写一个快速排序算法"

# 32K 上下文
node run-skill.js --message "长文档分析..." --model moonshot-v1-32k

# 128K 上下文
node run-skill.js --message "超长文档..." --model moonshot-v1-128k
```

### 场景 4：管理对话历史

```bash
# 查看最近的对话
node run-skill.js --list

# 搜索对话
node run-skill.js --search "量子计算"

# 查看特定对话
node run-skill.js --show conv-abc123

# 删除对话
node run-skill.js --delete conv-abc123
```

### 场景 5：作为 OpenAI API 使用

启动服务器：
```bash
node server/openai-compatible-server.js
```

在你的代码中使用：
```javascript
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: "sk-kimi-proxy",
  baseURL: "http://localhost:3000/v1"
});

const completion = await openai.chat.completions.create({
  model: "moonshot-v1-8k",
  messages: [{ role: "user", content: "你好" }]
});

console.log(completion.choices[0].message.content);
```

## 常见问题

### Q: Session 失效了怎么办？
```bash
node run-skill.js --login --force
```

### Q: 如何查看 session 是否有效？
```bash
node run-skill.js --validate
```

### Q: 如何提高并发能力？
使用多账号：
```bash
node run-skill.js --add-account "账号1"
node run-skill.js --add-account "账号2"
```

## 下一步

- [完整文档](./README.md)
- [使用指南](./USAGE_GUIDE.md)
- [API 参考](./API_REFERENCE.md)
- [多账号管理](./MULTI_ACCOUNT.md)
- [OpenAI 服务器](./OPENAI_SERVER.md)
