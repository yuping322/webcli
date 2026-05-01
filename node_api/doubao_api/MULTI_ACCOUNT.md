# 多账号管理和负载均衡

## 概述

支持管理多个 Doubao 账号，自动在账号之间分配请求，实现负载均衡和流量分散。

## 功能特性

- ✅ 支持多个 Doubao 账号
- ✅ 4 种负载均衡策略
- ✅ 账号权重配置
- ✅ 账号启用/禁用
- ✅ 自动验证账号状态
- ✅ 请求统计和监控

## 快速开始

### 1. 添加账号

```bash
# 添加第一个账号
node run-skill.js --add-account "账号1"

# 添加第二个账号
node run-skill.js --add-account "账号2"
```

每次添加账号时，会弹出浏览器让你登录。登录成功后，session 会自动保存。

### 2. 查看账号列表

```bash
node run-skill.js --list-accounts
```

### 3. 启动多账号服务器

```bash
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js
```

## 负载均衡策略

| 策略 | 说明 |
|---|---|
| round-robin | 轮询，依次分配请求（默认）|
| weighted | 加权轮询，根据权重分配 |
| least-used | 最少使用，优先分配请求最少的账号 |
| least-recent | 最近最少使用，优先分配最久未使用的账号 |

### 切换策略

```bash
node run-skill.js --set-strategy weighted
node run-skill.js --set-strategy least-used
```

## 账号管理命令

```bash
# 查看账号统计
node run-skill.js --account-stats

# 启用/禁用账号
node run-skill.js --enable-account account-123
node run-skill.js --disable-account account-123

# 设置权重（加权轮询时有效）
node run-skill.js --set-weight account-123 3

# 验证所有账号
node run-skill.js --validate-accounts

# 删除账号
node run-skill.js --remove-account account-123
```
