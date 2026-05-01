# ZhipuAI API 快速开始指南

## 5 分钟快速上手

### 第 1 步：安装依赖（1 分钟）

```bash
cd node_api/zhipu-api
npm install
```

### 第 2 步：登录（2 分钟）

**方式一：浏览器登录**

```bash
node run-skill.js --login
```

浏览器会自动打开智谱AI登录页面，登录后 session 会自动保存。

**方式二：API Key**

```bash
export ZHIPUAI_API_KEY=your-api-key-here
```

> 💡 从 https://open.bigmodel.cn/ 获取 API Key

### 第 3 步：发送第一条消息（1 分钟）

```bash
node run-skill.js --message "你好，请介绍一下你自己。"
```

成功！你已经可以通过程序使用智谱AI了。

## 常用场景

### 场景 1：批量提问

创建 `questions.txt`：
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

创建 `prompt.txt`：
```
请帮我分析以下代码的性能问题：

[你的代码]

请给出优化建议。
```

运行：
```bash
node run-skill.js --file prompt.txt
```

### 场景 3：使用思考过程

```bash
node run-skill.js --message "1+1等于几，请一步一步思考" --thinking
```

### 场景 4：使用不同模型

```bash
node run-skill.js --message "写一个快速排序" --model glm-5.1
node run-skill.js --message "写一个快速排序" --model glm-4.5-air
node run-skill.js --message "写一个快速排序" --model glm-4.7-flash
```

### 场景 5：多账号负载均衡

```bash
# 添加多个账号
node run-skill.js --add-account "主账号"
node run-skill.js --add-account "备用账号"

# 查看账号状态
node run-skill.js --list-accounts

# 启动多账号服务器
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js
```

### 场景 6：作为 OpenAI API 使用

启动服务器：
```bash
node server/openai-compatible-server.js
```

在你的代码中使用：
```javascript
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: "sk-zhipu",
  baseURL: "http://localhost:8001/v1"
});

const completion = await openai.chat.completions.create({
  model: "glm-5.1",
  messages: [{ role: "user", content: "你好" }]
});

console.log(completion.choices[0].message.content);
```

现在任何支持 OpenAI API 的工具都可以使用智谱AI了！

## 常见问题

### Q: Session 失效了怎么办？

```bash
# 重新登录
node run-skill.js --login --force

# 或使用 API Key
export ZHIPUAI_API_KEY=your-key-here
```

### Q: 如何查看认证是否有效？

```bash
node run-skill.js --validate
```

### Q: 如何查看可用模型？

```bash
node run-skill.js --models
```

### Q: 如何自定义温度和最大 tokens？

```bash
node run-skill.js --message "你好" --temperature 0.7 --max-tokens 2048
```

### Q: 可以同时使用智谱AI和其他服务吗？

可以！分别启动不同端口：

```bash
# Terminal 1 - 智谱AI
cd zhipu-api
PORT=8001 node server/openai-compatible-server.js

# Terminal 2 - ChatGPT
cd chatgpt_api
PORT=3000 node server/openai-compatible-server.js
```

### Q: 如何提高并发能力？

使用多账号负载均衡：

```bash
# 添加多个账号
node run-skill.js --add-account "账号1"
node run-skill.js --add-account "账号2"
node run-skill.js --add-account "账号3"

# 启动多账号服务器
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js
```

## 下一步

- 📖 阅读 [完整文档](./README.md)
- 🔧 查看 [使用指南](./USAGE_GUIDE.md)
- 📚 了解 [API 参考](./API_REFERENCE.md)
- 🔄 学习 [多账号管理](./MULTI_ACCOUNT.md)
- 🌐 探索 [OpenAI 服务器](./OPENAI_SERVER.md)

## 获取帮助

```bash
node run-skill.js --help
```

---

**祝你使用愉快！** 🎉