# 多账号管理和负载均衡

## 概述

支持管理多个智谱AI账号，自动在账号之间分配请求，实现负载均衡和流量分散。

## 功能特性

- ✅ 支持多个智谱AI账号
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

# 添加第三个账号
node run-skill.js --add-account "账号3"
```

每次添加账号时，会弹出浏览器让你登录。登录成功后，session 会自动保存。

### 2. 查看账号列表

```bash
node run-skill.js --list-accounts
```

输出示例:
```
📋 账号列表 (3 个):

1. ✅ 账号1 (account-1234567890)
   状态: active
   启用: 是
   权重: 1
   请求数: 10
   最后使用: 2026-05-01 10:30:00

2. ✅ 账号2 (account-1234567891)
   状态: active
   启用: 是
   权重: 2
   请求数: 20
   最后使用: 2026-05-01 10:31:00

3. ⏸️ 账号3 (account-1234567892)
   状态: active
   启用: 否
   权重: 1
   请求数: 0
   最后使用: 从未

负载均衡策略: round-robin
```

### 3. 启动多账号服务器

```bash
USE_MULTI_ACCOUNT=true npm run server
```

或者:

```bash
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js
```

## 负载均衡策略

### 1. Round Robin（轮询）

按顺序依次使用每个账号，循环往复。

```bash
node run-skill.js --set-strategy round-robin
```

特点:
- 最简单的策略
- 每个账号使用次数相同
- 适合账号性能相同的场景

### 2. Weighted（加权轮询）

根据账号权重随机选择，权重越高被选中概率越大。

```bash
node run-skill.js --set-strategy weighted
```

特点:
- 支持不同账号不同权重
- 适合账号性能不同的场景
- 可以给高级账号分配更多流量

设置权重:
```bash
node run-skill.js --set-weight account-1234567891 2
```

### 3. Least Used（最少使用）

选择使用次数最少的账号。

```bash
node run-skill.js --set-strategy least-used
```

### 4. Least Recent（最久未使用）

选择最久没有使用的账号。

```bash
node run-skill.js --set-strategy least-recent
```

## 账号管理

### 启用/禁用账号

```bash
# 禁用账号
node run-skill.js --disable-account account-1234567890

# 启用账号
node run-skill.js --enable-account account-1234567890
```

### 删除账号

```bash
node run-skill.js --remove-account account-1234567890
```

### 验证所有账号

```bash
node run-skill.js --validate-accounts
```

### 查看统计信息

```bash
node run-skill.js --account-stats
```

## 配置文件

账号配置保存在 `data/accounts-config.json`:

```json
{
  "strategy": "weighted",
  "accounts": [
    {
      "id": "account-1234567890",
      "name": "账号1",
      "enabled": true,
      "weight": 1
    },
    {
      "id": "account-1234567891",
      "name": "账号2",
      "enabled": true,
      "weight": 2
    }
  ]
}
```

Session 数据保存在 `data/accounts/` 目录:

```
data/accounts/
├── session-account-1234567890.json
├── session-account-1234567891.json
└── session-account-1234567892.json
```

## 编程使用

```javascript
import { MultiAccountManager } from './browser/multi-account-manager.js';

// 初始化管理器
const manager = new MultiAccountManager();

// 获取下一个可用账号
const account = manager.getNextAccount();
console.log(`使用账号: ${account.name}`);

// 更新统计
manager.useAccount(account);

// 查看统计
const stats = manager.getStats();
console.log(`总账号数: ${stats.total}`);
console.log(`有效账号: ${stats.active}`);
```

## 最佳实践

1. **账号数量**: 小型应用 2-3 个，中型 3-5 个，大型 5-10 个
2. **策略选择**: 同等性能用 `round-robin`，不同性能用 `weighted`
3. **权重设置**: 高级账号权重 2-3，免费账号权重 1
4. **定期维护**: 每天验证一次账号，及时处理失效账号

## 故障排查

### 没有可用账号

```bash
# 添加账号
node run-skill.js --add-account

# 或启用已有账号
node run-skill.js --enable-account <id>
```

### 所有账号失效

```bash
# 验证账号
node run-skill.js --validate-accounts

# 重新添加
node run-skill.js --remove-account <id>
node run-skill.js --add-account
```

## 安全建议

1. **不要分享账号配置文件**
2. **定期更换密码**
3. **监控账号使用情况**
4. **及时禁用异常账号**