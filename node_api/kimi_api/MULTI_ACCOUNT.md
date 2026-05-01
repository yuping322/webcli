# 多账号管理和负载均衡

## 概述

支持管理多个 Kimi 账号，自动在账号之间分配请求，实现负载均衡和流量分散。

## 功能特性

- 支持多个 Kimi 账号
- 4 种负载均衡策略
- 账号权重配置
- 账号启用/禁用
- 自动验证账号状态
- 请求统计和监控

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

### 1. Round Robin（轮询）

按顺序依次使用每个账号：

```bash
node run-skill.js --set-strategy round-robin
```

### 2. Weighted（加权轮询）

根据账号权重分配请求：

```bash
node run-skill.js --set-strategy weighted
```

### 3. Least Used（最少使用）

选择使用次数最少的账号：

```bash
node run-skill.js --set-strategy least-used
```

### 4. Least Recent（最久未使用）

选择最久没有使用的账号：

```bash
node run-skill.js --set-strategy least-recent
```

## 账号管理

```bash
# 禁用账号
node run-skill.js --disable-account account-xxx

# 启用账号
node run-skill.js --enable-account account-xxx

# 删除账号
node run-skill.js --remove-account account-xxx

# 验证所有账号
node run-skill.js --validate-accounts

# 查看统计
node run-skill.js --account-stats
```

## 最佳实践

1. **账号数量**: 小型应用 2-3 个，中型 3-5 个
2. **策略选择**: 相同性能用 round-robin，不同用 weighted
3. **定期维护**: 每天验证一次账号状态
