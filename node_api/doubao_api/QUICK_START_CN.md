# Doubao（豆包）API 快速开始指南

## 5 分钟快速上手

### 第 1 步：安装依赖

```bash
cd doubao_api
npm install
```

### 第 2 步：首次登录

```bash
node run-skill.js --login
```

浏览器会自动打开豆包登录页面：
1. 使用你的账号登录
2. 完成所有验证步骤
3. 等待脚本自动捕获 session
4. 看到 "✅ 登录完成" 即成功

### 第 3 步：发送第一条消息

```bash
node run-skill.js --message "你好，豆包！请介绍一下你自己"
```

### 第 4 步：启动 OpenAI 兼容服务器

```bash
node server/openai-compatible-server.js
```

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

### 场景 3：验证登录状态

```bash
node run-skill.js --validate
```

### 场景 4：管理对话

```bash
# 列出最近对话
node run-skill.js --list

# 删除对话
node run-skill.js --delete <对话ID>
```

### 场景 5：多账号管理

```bash
# 添加账号
node run-skill.js --add-account "工作账号"

# 查看账号列表
node run-skill.js --list-accounts
```
