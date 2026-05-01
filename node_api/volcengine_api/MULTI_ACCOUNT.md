# 多账号管理

## 概述

多账号功能允许您管理多个火山引擎账号，并通过负载均衡策略分发请求。

## 启用多账号

设置环境变量：

```bash
export USE_MULTI_ACCOUNT=true
```

## 账号管理

### 添加账号

```bash
node run-skill.js --add-account
```

### 列出账号

```bash
node run-skill.js --list-accounts
```

## 负载均衡

当 `USE_MULTI_ACCOUNT=true` 时，服务器会轮询（round-robin）使用已配置的账号处理请求，避免单个账号被限流。

## 配置存储

多账号配置存储在 `data/accounts-config.json`，每个账号的 session 存储在独立的文件中。

## 使用场景

- **高并发场景**：多个账号轮流处理请求，分散负载
- **避免限流**：单个账号有请求频率限制，多账号可突破此限制
- **团队共享**：多个成员共享一组 API 凭证

## 注意事项

- 每个账号需要单独登录一次以获取 session
- 账号 session 过期后需重新登录
- 建议为不同账号设置不同的权重（如有需要）
