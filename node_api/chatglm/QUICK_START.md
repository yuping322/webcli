# 快速开始

## 1. 安装依赖

```bash
cd node_api/chatglm
npm install
```

## 2. 登录

```bash
# 浏览器登录
node run-skill.js login

# 或强制重新登录
node run-skill.js login --force
```

## 3. 发送第一条消息

```bash
node run-skill.js chat --message "你好，请介绍一下自己"
```

## 4. 使用特定模型

```bash
node run-skill.js chat --message "写个快排" --model glm-5.1
```

## 5. 从文件读取

```bash
echo "解释什么是机器学习" > prompt.txt
node run-skill.js chat --file prompt.txt
```

## 6. 批量发送

```bash
# 创建 batch.txt
cat > batch.txt << EOF
什么是人工智能
解释一下神经网络
Python 和 JavaScript 的区别
EOF

# 批量发送
node run-skill.js batch batch.txt --delay 3000
```

## 7. 启动服务器

```bash
node run-skill.js serve --port 8002
```

然后可以使用 OpenAI SDK:

```javascript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: 'sk-chatglm',
  baseURL: 'http://localhost:8002/v1'
});

const response = await openai.chat.completions.create({
  model: 'glm-5.1',
  messages: [{ role: 'user', content: '你好' }]
});
```

## 8. 查看历史

```bash
node run-skill.js history --limit 10
```

## 9. 多账号管理

```bash
# 添加账号
node run-skill.js account add "工作账号"

# 列出账号
node run-skill.js account list

# 设置负载均衡策略
node run-skill.js account set-strategy weighted

# 查看统计
node run-skill.js account stats
```
