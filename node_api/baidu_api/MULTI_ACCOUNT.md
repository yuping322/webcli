# 多账号管理和负载均衡

## 概述

支持管理多个百度文心一言账号，自动在账号之间分配请求。

## 快速开始

### 添加账号

```bash
node run-skill.js --add-account "账号1"
node run-skill.js --add-account "账号2"
```

### 查看账号

```bash
node run-skill.js --list-accounts
```

### 启动多账号服务器

```bash
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js
```

## 负载均衡策略

| 策略 | 说明 |
|---|---|
| round-robin | 轮询（默认）|
| weighted | 加权轮询 |
| least-used | 最少使用 |
| least-recent | 最近最少使用 |

### 切换策略

```bash
node run-skill.js --set-strategy weighted
```

## 账号管理

```bash
node run-skill.js --account-stats
node run-skill.js --enable-account account-123
node run-skill.js --disable-account account-123
node run-skill.js --set-weight account-123 3
node run-skill.js --validate-accounts
node run-skill.js --remove-account account-123
```
