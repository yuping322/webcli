# RiceQuant API 重新测试结果对比报告

> 测试日期: 2026-05-02  
> 对比基准: 2026-05-01 测试结果  
> 目的: 验证之前通过的API是否仍然可用

---

## 总体结论

**❌ 所有16个之前通过的API当前均无法执行**

主要问题：**RiceQuant JupyterHub 服务器已停止运行，Session 已过期**

---

## 对比总结

| API名称 | 2026-05-01结果 | 2026-05-02结果 | 是否一致 |
|---------|---------------|---------------|---------|
| get_stock_daily | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_stock_minute | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_index_daily | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_index_components | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_stock_industry | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_market_spot | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_trading_calendar | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_trade_days | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_limit_up_pool | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_limit_down_pool | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_limit_list | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_st_stocks | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_etf_hist | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_fund_nav | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_convert_bond_list | ✅ 通过 | ❌ 服务器错误 | 否 |
| get_futures_daily | ✅ 通过 | ❌ 服务器错误 | 否 |

---

## 详细错误信息

### 主要错误类型

1. **JupyterHub 服务器停止运行 (503)**
   ```
   JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb
   Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381
   ```

2. **Session 验证失败**
   ```
   Session 验证失败: 缺少必要的认证 cookies
   需要重新登录...
   ```

3. **创建 Notebook 失败 (405)**
   ```
   Failed to create new notebook: 请求失败 405
   ```

4. **自动登录失败**
   ```
   浏览器登录失败: 未发现米筐账号凭证
   需要手动登录...
   ```

---

## 根本原因分析

1. **服务器状态**: RiceQuant JupyterHub 服务器在用户会话空闲后自动停止运行
2. **Session 过期**: 存储的 cookies 已过期或失效
3. **自动登录受限**: CLI 尝试自动重新登录，但环境变量中缺少米筐账号凭证，无法完成自动化登录流程

---

## 建议

1. **重新登录**: 需要手动启动浏览器完成米筐平台的登录流程
2. **配置账号**: 在环境变量或 `.env` 文件中配置 `RICEQUANT_USERNAME` 和 `RICEQUANT_PASSWORD` 以支持自动登录
3. **保持会话活跃**: 如果频繁使用，建议定期执行命令以保持服务器运行状态

---

## 相关文件

- 原始结果: `/data_source/docs/RICEQUANT_API.md_RESULT.md`
- 重新测试结果: `/data_source/docs/RICEQUANT_API_RERUN_20260502.md`
- 对比报告: `/data_source/docs/RICEQUANT_API_COMPARISON_20260502.md` (本文件)

---

*报告生成时间: 2026-05-02*
