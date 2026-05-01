# Baidu ERNIE Bot API 快速开始指南

## 5 分钟快速上手

### 第 1 步：安装依赖

```bash
cd baidu_api
npm install
npx playwright install chromium
```

### 第 2 步：首次登录

```bash
node run-skill.js --login
```

浏览器会自动打开百度登录页面：
1. 使用你的百度账号登录
2. 完成验证步骤
3. 等待脚本自动捕获 session
4. 看到 "✅ 登录完成" 即成功

### 第 3 步：发送第一条消息

```bash
node run-skill.js --message "你好，文心一言！请介绍一下你自己"
```

### 第 4 步：启动 OpenAI 兼容服务器

```bash
node server/openai-compatible-server.js
```

## 常用场景

### 场景 1：批量提问

```bash
node run-skill.js --batch questions.txt
```

### 场景 2：指定模型

```bash
node run-skill.js --message "写一段代码" --model ERNIE-X1
```

### 场景 3：验证登录状态

```bash
node run-skill.js --validate
```

### 场景 4：管理多账号

```bash
node run-skill.js --add-account "工作账号"
node run-skill.js --list-accounts
```
