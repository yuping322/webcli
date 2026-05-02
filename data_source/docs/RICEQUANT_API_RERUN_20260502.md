# RiceQuant 数据接口重新测试结果

> 测试日期: 2026-05-02
> 测试环境: RiceQuant Research Notebook API 远程执行
> 目的: 重新验证之前通过的API是否仍然可用

---

## get_stock_daily

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":5}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ⌘ suppress logs { quiet: true }
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_138402_20260501_074538.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_138402_20260501_074538.ipynb?_=1777679138404: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679138593: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_stock_minute

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_stock_minute '{"symbol":"000001.XSHE","freq":"5min","count":10}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_141080_20260501_074541.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_141080_20260501_074541.ipynb?_=1777679141080: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679141296: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_index_daily

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_index_daily '{"symbol":"000300.XSHG","count":5}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_143801_20260501_074543.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_143801_20260501_074543.ipynb?_=1777679143802: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679144002: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_index_components

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_index_components '{"index_symbol":"000300.XSHG"}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_146649_20260501_074546.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_146649_20260501_074546.ipynb?_=1777679146650: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679146907: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_stock_industry

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_stock_industry '{"symbol":"000001.XSHE"}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_150684_20260501_074550.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_150684_20260501_074550.ipynb?_=1777679150685: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679151119: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_market_spot

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_market_spot '{"date":"2026-04-29"}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_153655_20260501_074553.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_153655_20260501_074553.ipynb?_=1777679153657: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679154597: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_trading_calendar

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_trading_calendar '{"count":3}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ⌘ enable debugging { debug: true }
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_157494_20260501_074557.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_157494_20260501_074557.ipynb?_=1777679157495: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679157652: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_trade_days

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_trade_days '{"count":5}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ⌘ override existing { override: true }
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_160182_20260501_074600.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_160182_20260501_074600.ipynb?_=1777679160183: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679160380: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_limit_up_pool

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_up_pool '{"date":"2026-04-29"}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ⌘ enable debugging { debug: true }
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_162943_20260501_074602.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_162943_20260501_074602.ipynb?_=1777679162944: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679163118: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_limit_down_pool

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_down_pool '{"date":"2026-04-29"}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ⌘ override existing { override: true }
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_165927_20260501_074605.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_165927_20260501_074605.ipynb?_=1777679165929: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679166269: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_limit_list

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_limit_list '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-12-31"}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_169174_20260501_074609.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_169174_20260501_074609.ipynb?_=1777679169175: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679170366: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_st_stocks

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_st_stocks '{}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_173023_20260501_074613.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_173023_20260501_074613.ipynb?_=1777679173024: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679173174: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_etf_hist

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_etf_hist '{"symbol":"510300.XSHG","count":5}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ⌘ enable debugging { debug: true }
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_175582_20260501_074615.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_175582_20260501_074615.ipynb?_=1777679175583: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 请求失败 503 https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679175755: {"message": "JupyterHub server no longer running at /user/user_497381/api/contents/default.ipynb. Restart the server at http://www.ricequant.com/research/hub/spawn/user_497381"}
```

---

## get_fund_nav

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_fund_nav '{"symbol":"510300.XSHG","count":5}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T13:03:11.190Z
✓ Session 验证成功（cookies有效）
Creating new notebook: 策略测试_178230_20260501_074618.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_178230_20260501_074618.ipynb?_=1777679178231: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
Session error detected, retrying with fresh session (attempt 2/2)
开始获取新 session...
🔍 [ricequant] 尝试从本地浏览器提取...
🛡️ [ricequant] 正在执行最终验证...
❌ [ricequant] 验证失败: 未登陆
🤖 [ricequant] 尝试执行浏览器自动化登录...
⚠️ [ricequant] 浏览器登录失败: 未发现米筐账号凭证
👋 [ricequant] 需要手动登录。正在启动浏览器...

=========================================
请在打开的浏览器中完成 [米筐] 的登录。
脚本将等待您登录成功并完成验证...
=========================================

🔍 [ricequant] 提取 notebook 页面状态...
   ✓ 提取到 pageState
💾 [ricequant] 手动登录成功，Cookie 已存档。
🔍 访问 notebook 页面获取 jupyter cookies 和 pageState...
   访问 notebook URL: https://www.ricequant.com/research/user/user_497381
   页面 URL: https://www.ricequant.com/welcome/
   页面 title: 米筐量化平台
Creating new notebook: 策略测试_194594_20260501_074634.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_194594_20260501_074634.ipynb?_=1777679194594: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 接口未返回 JSON https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679194707: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-w
```

---

## get_convert_bond_list

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_convert_bond_list '{}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ⌘ suppress logs { quiet: true }
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T23:46:29.674Z
✗ Session 验证失败: 缺少必要的认证 cookies
  需要重新登录...
开始获取新 session...
🔍 [ricequant] 尝试从本地浏览器提取...
🛡️ [ricequant] 正在执行最终验证...
❌ [ricequant] 验证失败: 未登陆
🤖 [ricequant] 尝试执行浏览器自动化登录...
⚠️ [ricequant] 浏览器登录失败: 未发现米筐账号凭证
👋 [ricequant] 需要手动登录。正在启动浏览器...

=========================================
请在打开的浏览器中完成 [米筐] 的登录。
脚本将等待您登录成功并完成验证...
=========================================

🔍 [ricequant] 提取 notebook 页面状态...
   ✓ 提取到 pageState
💾 [ricequant] 手动登录成功，Cookie 已存档。
🔍 访问 notebook 页面获取 jupyter cookies 和 pageState...
   访问 notebook URL: https://www.ricequant.com/research/user/user_497381
   页面 URL: https://www.ricequant.com/welcome/
   页面 title: 米筐量化平台
Creating new notebook: 策略测试_211989_20260501_074651.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_211989_20260501_074651.ipynb?_=1777679211989: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 接口未返回 JSON https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679212100: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-w
```

---

## get_futures_daily

**命令**:
```bash
node data_source/ricequant/ricequant_data_cli.js get_futures_daily '{"symbol":"IF2401","count":5}'
```

**返回**:
```json
◇ injected env (0) from node_api/common_auth/.env // tip: ⌘ enable debugging { debug: true }
✓ 使用现有 session（未过期）
  Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json
  Session 时间: 2026-05-01T23:46:47.034Z
✗ Session 验证失败: 缺少必要的认证 cookies
  需要重新登录...
开始获取新 session...
🔍 [ricequant] 尝试从本地浏览器提取...
🛡️ [ricequant] 正在执行最终验证...
❌ [ricequant] 验证失败: 未登陆
🤖 [ricequant] 尝试执行浏览器自动化登录...
⚠️ [ricequant] 浏览器登录失败: 未发现米筐账号凭证
👋 [ricequant] 需要手动登录。正在启动浏览器...

=========================================
请在打开的浏览器中完成 [米筐] 的登录。
脚本将等待您登录成功并完成验证...
=========================================

🔍 [ricequant] 提取 notebook 页面状态...
   ✓ 提取到 pageState
💾 [ricequant] 手动登录成功，Cookie 已存档。
🔍 访问 notebook 页面获取 jupyter cookies 和 pageState...
   访问 notebook URL: https://www.ricequant.com/research/user/user_497381
   页面 URL: https://www.ricequant.com/welcome/
   页面 title: 米筐量化平台
Creating new notebook: 策略测试_229153_20260501_074709.ipynb
Failed to create new notebook: 请求失败 405 https://www.ricequant.com/research/user/user_497381/api/contents/%E7%AD%96%E7%95%A5%E6%B5%8B%E8%AF%95_229153_20260501_074709.ipynb?_=1777679229153: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    
    <link rel="stylesheet" href="/research/hub/static/css/style.min.css?v=ab35cbd1a6857ec00620a56c43760477" type="text/css"/>
    
    
    <script src="/research/hub/static/components/requirejs/require.js?v=f0cc8bbb2fcef87fc194fecbb632fcfa" type="text/javascript" cha
Falling back to existing notebook...
请求错误: 接口未返回 JSON https://www.ricequant.com/research/user/user_497381/api/contents/default.ipynb?type=notebook&_=1777679229275: 


<!DOCTYPE HTML>
<html>

<head>
    <meta charset="utf-8">

    <title>JupyterHub</title>
    <meta http-equiv="X-UA-Compatible" content="chrome=1">
    <meta name="viewport" content="width=device-w
```

---

