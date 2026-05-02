# RiceQuant 数据接口测试结果 V3

> 测试日期: 2026-05-02
> 测试环境: RiceQuant Research Notebook API 远程执行
> 总计: 78 个接口

## 测试结果总览

| 状态 | 数量 |
|------|------|
| ✅ 测试通过 | 16 |
| ❌ 平台不支持 | 52 |
| ⚠️ 有权限/模块问题 | 2 |
| 🔴 执行失败 | 0 |
| ❓ 未知 | 8 |

---

## ✅ 测试通过的接口 (16)

### get_stock_daily

**命令**:
```bash
node ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":5}'
```

**返回**:
```json
{
  "data": [
    {
      "open": 10.98,
      "close": 11,
      "high": 11.03,
      "low": 10.92,
      "volume": 58271012,
      "total_turnover": 639781173.32,
      "limit_up": 12.1,
      "limit_down": 9.9
    },
    {
      "open": 11.33,
      "close": 11.38,
      "high": 11.57,
      "low": 11.29,
      "volume": 340127567,
      "total_turnover": 3891707615.21,
      "limit_up": 12.1,
      "limit_down": 9.9
    },
    {
      "open": 11.36,
      "close": 11.46,
      "high": 11.46,
      "low": 11.32,
      "volume": 167425883,
      "total_turnover": 1908333958.72,
      "limit_up": 12.52,
      "limit_down": 10.24
    },
    {
      "open": 11.43,
      "close": 11.52,
      "high": 11.54,
      "low": 11.39,
      "volume": 137842344,
      "total_turnover": 1583294868.98,
      "limit_up": 12.61,
      "limit_down": 10.31
    },
    {
      "open": 11.5,
      "close": 11.49,
      "high": 11.6,
      "low": 11.46,
      "volume": 113924162,
      "total_turnover": 1312827775.76,
      "limit_up": 12.67,
      "limit_down": 10.37
    }
  ],
  "columns": [
    "open",
    "close",
    "high",
    "low",
    "volume",
    "total_turnover",
    "limit_up",
    "limit_down"
  ],
  "shape": [
    5,
    8
  ]
}
```

---

### get_stock_minute

**命令**:
```bash
node ricequant_data_cli.js get_stock_minute '{"symbol":"000001.XSHE","freq":"5min","count":10}'
```

**返回**:
```json
{
  "data": [
    {
      "open": 11.5,
      "close": 11.5,
      "high": 11.51,
      "low": 11.49,
      "volume": 2109100,
      "total_turnover": 24250486
    },
    {
      "open": 11.5,
      "close": 11.5,
      "high": 11.51,
      "low": 11.5,
      "volume": 575100,
      "total_turnover": 6616913
    },
    {
      "open": 11.5,
      "close": 11.5,
      "high": 11.51,
      "low": 11.49,
      "volume": 1385000,
      "total_turnover": 15927389
    },
    {
      "open": 11.49,
      "close": 11.5,
      "high": 11.5,
      "low": 11.49,
      "volume": 1460100,
      "total_turnover": 16780284
    },
    {
      "open": 11.49,
      "close": 11.49,
      "high": 11.5,
      "low": 11.48,
      "volume": 2196400,
      "total_turnover": 25233692
    },
    {
      "open": 11.49,
      "close": 11.47,
      "high": 11.5,
      "low": 11.47,
      "volume": 3094987,
      "total_turnover": 35528738
    },
    {
      "open": 11.47,
      "close": 11.48,
      "high": 11.49,
      "low": 11.47,
      "volume": 2258698,
      "total_turnover": 25923152
    },
    {
      "open": 11.49,
      "close": 11.49,
      "high": 11.49,
      "low": 11.48,
      "volume": 1506958,
      "total_turnover": 17305154
    },
    {
      "open": 11.49,
      "close": 11.48,
      "high": 11.49,
      "low": 11.47,
      "volume": 2658820,
      "total_turnover": 30527874
    },
    {
      "open": 11.48,
      "close": 11.49,
      "high": 11.49,
      "low": 11.47,
      "volume": 3470207,
      "total_turnover": 39856049
    }
  ],
  "columns": [
    "open",
    "close",
    "high",
    "low",
    "volume",
    "total_turnover"
  ],
  "shape": [
    10,
    6
  ]
}
```

---

### get_index_daily

**命令**:
```bash
node ricequant_data_cli.js get_index_daily '{"symbol":"000300.XSHG","count":5}'
```

**返回**:
```json
{
  "data": [
    {
      "open": 4771.7348,
      "close": 4769.3688,
      "high": 4786.444,
      "low": 4735.606,
      "volume": 19379831400,
      "total_turnover": 680097832547.3
    },
    {
      "open": 4776.3351,
      "close": 4770.9469,
      "high": 4795.1682,
      "low": 4762.6441,
      "volume": 19279655000,
      "total_turnover": 648904814981.1
    },
    {
      "open": 4757.0766,
      "close": 4758.2083,
      "high": 4778.1891,
      "low": 4743.4355,
      "volume": 21672423300,
      "total_turnover": 631521664930.9
    },
    {
      "open": 4737.5755,
      "close": 4810.3468,
      "high": 4813.6104,
      "low": 4737.1139,
      "volume": 23329811000,
      "total_turnover": 681020507300.6
    },
    {
      "open": 4820.9716,
      "close": 4807.3069,
      "high": 4829.2715,
      "low": 4797.5445,
      "volume": 25063337000,
      "total_turnover": 726665374516.3
    }
  ],
  "columns": [
    "open",
    "close",
    "high",
    "low",
    "volume",
    "total_turnover"
  ],
  "shape": [
    5,
    6
  ]
}
```

---

### get_index_components

**命令**:
```bash
node ricequant_data_cli.js get_index_components '{"index_symbol":"000300.XSHG"}'
```

**返回**:
```json
{
  "data": [
    "688012.XSHG",
    "688506.XSHG",
    "300502.XSHE",
    "002601.XSHE",
    "600875.XSHG",
    "601319.XSHG",
    "601825.XSHG",
    "600089.XSHG",
    "000301.XSHE",
    "000895.XSHE",
    "002179.XSHE",
    "601058.XSHG",
    "601668.XSHG",
    "000625.XSHE",
    "002463.XSHE",
    "600309.XSHG",
    "600000.XSHG",
    "601077.XSHG",
    "601328.XSHG",
    "000661.XSHE",
    "300347.XSHE",
    "688047.XSHG",
    "603799.XSHG",
    "601898.XSHG",
    "000975.XSHE",
    "002594.XSHE",
    "688111.XSHG",
    "688472.XSHG",
    "600188.XSHG",
    "601916.XSHG",
    "600036.XSHG",
    "600941.XSHG",
    "603288.XSHG",
    "000538.XSHE",
    "605117.XSHG",
    "002459.XSHE",
    "601012.XSHG",
    "601658.XSHG",
    "600160.XSHG",
    "601988.XSHG",
    "002475.XSHE",
    "000001.XSHE",
    "600377.XSHG",
    "300803.XSHE",
    "601009.XSHG",
    "600938.XSHG",
    "603392.XSHG",
    "002466.XSHE",
    "000977.XSHE",
    "601225.XSHG",
    "002415.XSHE",
    "002304.XSHE",
    "002074.XSHE",
    "002352.XSHE",
    "300014.XSHE",
    "601398.XSHG",
    "600926.XSHG",
    "000708.XSHE",
    "600150.XSHG",
    "688271.XSHG",
    "688126.XSHG",
    "600276.XSHG",
    "601166.XSHG",
    "601818.XSHG",
    "688187.XSHG",
    "601006.XSHG",
    "601238.XSHG",
    "601939.XSHG",
    "603986.XSHG",
    "600919.XSHG",
    "603259.XSHG",
    "000938.XSHE",
    "002714.XSHE",
    "002600.XSHE",
    "600048.XSHG",
    "601186.XSHG",
    "601169.XSHG",
    "600930.XSHG",
    "002001.XSHE",
    "002648.XSHE",
    "688008.XSHG",
    "601868.XSHG",
    "000963.XSHE",
    "002422.XSHE",
    "688223.XSHG",
    "603501.XSHG",
    "000630.XSHE",
    "300999.XSHE",
    "600438.XSHG",
    "600893.XSHG",
    "688082.XSHG",
    "300476.XSHE",
    "002142.XSHE",
    "000100.XSHE",
    "601838.XSHG",
    "600161.XSHG",
    "600346.XSHG",
    "601857.XSHG",
    "600066.XSHG",
    "600489.XSHG",
    "300661.XSHE",
    "688036.XSHG",
    "688256.XSHG",
    "600406.XSHG",
    "60010
```

---

### get_stock_industry

**命令**:
```bash
node ricequant_data_cli.js get_stock_industry '{"symbol":"000001.XSHE"}'
```

**返回**:
```json
{
  "data": "              first_industry_code first_industry_name\norder_book_id                                        \n000001.XSHE                    40                  银行"
}
```

---

### get_market_spot

**命令**:
```bash
node ricequant_data_cli.js get_market_spot '{"date":"2026-04-29"}'
```

**返回**:
```json
{
  "data": [
    {
      "close": 3.5,
      "volume": 33277340,
      "total_turnover": 116420067.36
    },
    {
      "close": 81.31,
      "volume": 33110792,
      "total_turnover": 2684108095.61
    },
    {
      "close": 8.29,
      "volume": 34269442,
      "total_turnover": 282985695.73
    },
    {
      "close": 17.79,
      "volume": 13983465,
      "total_turnover": 249487401.13
    },
    {
      "close": 91.01,
      "volume": 13694438,
      "total_turnover": 1228242612.66
    },
    {
      "close": 19.25,
      "volume": 127475584,
      "total_turnover": 2388073900.38
    },
    {
      "close": 3.87,
      "volume": 145225546,
      "total_turnover": 559644423.01
    },
    {
      "close": 12.43,
      "volume": 86628256,
      "total_turnover": 1039464161.22
    },
    {
      "close": 8.11,
      "volume": 138664923,
      "total_turnover": 1113900527.87
    },
    {
      "close": 13.26,
      "volume": 49012612,
      "total_turnover": 637034505.24
    },
    {
      "close": 10.13,
      "volume": 4643230,
      "total_turnover": 47114213.46
    },
    {
      "close": 10.92,
      "volume": 35327722,
      "total_turnover": 386939232.14
    },
    {
      "close": 18.09,
      "volume": 12001300,
      "total_turnover": 216444851
    },
    {
      "close": 6.41,
      "volume": 8259689,
      "total_turnover": 52879473.1
    },
    {
      "close": 7.48,
      "volume": 10709449,
      "total_turnover": 80086229.32
    },
    {
      "close": 12.17,
      "volume": 7940871,
      "total_turnover": 96299025.31
    },
    {
      "close": 9.28,
      "volume": 63273694,
      "total_turnover": 574992887.67
    },
    {
      "close": 13.2,
      "volume": 6887340,
      "total_turnover": 91243812
    },
    {
      "close": 8.13,
      "volume": 6162875,
      "total_turnover": 49936657.22
    },
    {
      "close": 17.83,
      "volume": 7601316,
      "total_turnover": 135450911.77
    },
    {
      "close": 14.72,
      "volume": 168
```

---

### get_trading_calendar

**命令**:
```bash
node ricequant_data_cli.js get_trading_calendar '{"count":3}'
```

**返回**:
```json
{
  "data": [
    "2026-04-28",
    "2026-04-29",
    "2026-04-30"
  ],
  "count": 3
}
```

---

### get_trade_days

**命令**:
```bash
node ricequant_data_cli.js get_trade_days '{"count":5}'
```

**返回**:
```json
{
  "data": [
    "2026-04-24",
    "2026-04-27",
    "2026-04-28",
    "2026-04-29",
    "2026-04-30"
  ],
  "count": 5
}
```

---

### get_limit_up_pool

**命令**:
```bash
node ricequant_data_cli.js get_limit_up_pool '{"date":"2026-04-29"}'
```

**返回**:
```json
{
  "data": [
    {
      "close": 5.18,
      "limit_up": 5.18,
      "limit_down": 4.24
    },
    {
      "close": 15.42,
      "limit_up": 15.42,
      "limit_down": 12.62
    },
    {
      "close": 15.76,
      "limit_up": 15.76,
      "limit_down": 12.9
    },
    {
      "close": 23.22,
      "limit_up": 23.22,
      "limit_down": 19
    },
    {
      "close": 7.52,
      "limit_up": 7.52,
      "limit_down": 6.8
    },
    {
      "close": 2.29,
      "limit_up": 2.29,
      "limit_down": 1.87
    },
    {
      "close": 4.96,
      "limit_up": 4.96,
      "limit_down": 4.06
    },
    {
      "close": 3.87,
      "limit_up": 3.87,
      "limit_down": 3.51
    },
    {
      "close": 6.06,
      "limit_up": 6.06,
      "limit_down": 4.96
    },
    {
      "close": 54.03,
      "limit_up": 54.03,
      "limit_down": 44.21
    },
    {
      "close": 2.88,
      "limit_up": 2.88,
      "limit_down": 2.36
    },
    {
      "close": 12.43,
      "limit_up": 12.43,
      "limit_down": 10.17
    },
    {
      "close": 13.73,
      "limit_up": 13.73,
      "limit_down": 12.43
    },
    {
      "close": 57.31,
      "limit_up": 57.31,
      "limit_down": 46.89
    },
    {
      "close": 21.29,
      "limit_up": 21.29,
      "limit_down": 17.42
    }
  ],
  "columns": [
    "close",
    "limit_up",
    "limit_down"
  ],
  "shape": [
    15,
    3
  ]
}
```

---

### get_limit_down_pool

**命令**:
```bash
node ricequant_data_cli.js get_limit_down_pool '{"date":"2026-04-29"}'
```

**返回**:
```json
{
  "data": [
    {
      "close": 1.83,
      "limit_up": 2.03,
      "limit_down": 1.83
    },
    {
      "close": 4.91,
      "limit_up": 5.43,
      "limit_down": 4.91
    },
    {
      "close": 10.12,
      "limit_up": 11.18,
      "limit_down": 10.12
    },
    {
      "close": 2.27,
      "limit_up": 2.51,
      "limit_down": 2.27
    }
  ],
  "columns": [
    "close",
    "limit_up",
    "limit_down"
  ],
  "shape": [
    4,
    3
  ]
}
```

---

### get_limit_list

**命令**:
```bash
node ricequant_data_cli.js get_limit_list '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-12-31"}'
```

**返回**:
```json
{
  "data": [
    {
      "close": 9.372,
      "limit_up": 9.372,
      "limit_down": 7.6712,
      "limit_type": "涨停"
    }
  ],
  "columns": [
    "close",
    "limit_up",
    "limit_down",
    "limit_type"
  ],
  "shape": [
    1,
    4
  ]
}
```

---

### get_st_stocks

**命令**:
```bash
node ricequant_data_cli.js get_st_stocks '{}'
```

**返回**:
```json
{
  "data": [
    "000001.XSHE",
    "000002.XSHE",
    "000003.XSHE",
    "000004.XSHE",
    "000005.XSHE",
    "000006.XSHE",
    "000007.XSHE",
    "000008.XSHE",
    "000009.XSHE",
    "000010.XSHE",
    "000011.XSHE",
    "000012.XSHE",
    "000013.XSHE",
    "000014.XSHE",
    "000015.XSHE",
    "000016.XSHE",
    "000017.XSHE",
    "000018.XSHE",
    "000019.XSHE",
    "000020.XSHE",
    "000021.XSHE",
    "000022.XSHE",
    "000023.XSHE",
    "000024.XSHE",
    "000025.XSHE",
    "000026.XSHE",
    "000027.XSHE",
    "000028.XSHE",
    "000029.XSHE",
    "000030.XSHE",
    "000031.XSHE",
    "000032.XSHE",
    "000033.XSHE",
    "000034.XSHE",
    "000035.XSHE",
    "000036.XSHE",
    "000037.XSHE",
    "000038.XSHE",
    "000039.XSHE",
    "000040.XSHE",
    "000042.XSHE",
    "000043.XSHE",
    "000045.XSHE",
    "000046.XSHE",
    "000047.XSHE",
    "000048.XSHE",
    "000049.XSHE",
    "000050.XSHE",
    "000055.XSHE",
    "000056.XSHE",
    "000058.XSHE",
    "000059.XSHE",
    "000060.XSHE",
    "000061.XSHE",
    "000062.XSHE",
    "000063.XSHE",
    "000065.XSHE",
    "000066.XSHE",
    "000068.XSHE",
    "000069.XSHE",
    "000070.XSHE",
    "000078.XSHE",
    "000088.XSHE",
    "000089.XSHE",
    "000090.XSHE",
    "000096.XSHE",
    "000099.XSHE",
    "000100.XSHE",
    "000150.XSHE",
    "000151.XSHE",
    "000153.XSHE",
    "000155.XSHE",
    "000156.XSHE",
    "000157.XSHE",
    "000158.XSHE",
    "000159.XSHE",
    "000166.XSHE",
    "000301.XSHE",
    "000333.XSHE",
    "000338.XSHE",
    "000400.XSHE",
    "000401.XSHE",
    "000402.XSHE",
    "000403.XSHE",
    "000404.XSHE",
    "000405.XSHE",
    "000406.XSHE",
    "000407.XSHE",
    "000408.XSHE",
    "000409.XSHE",
    "000410.XSHE",
    "000411.XSHE",
    "000412.XSHE",
    "000413.XSHE",
    "000415.XSHE",
    "000416.XSHE",
    "000417.XSHE",
    "000418.XSHE",
    "000419.XSHE",
    "000420.XSHE",
    "000421.XSHE",
    "000422.XSHE",
    "000423.XSHE",
    "000425.XSHE",
    "00042
```

---

### get_etf_hist

**命令**:
```bash
node ricequant_data_cli.js get_etf_hist '{"symbol":"510300.XSHG","count":5}'
```

**返回**:
```json
{
  "data": [
    {
      "open": 4.785,
      "close": 4.782,
      "high": 4.798,
      "low": 4.75,
      "volume": 719322606,
      "total_turnover": 3432906825
    },
    {
      "open": 4.786,
      "close": 4.782,
      "high": 4.81,
      "low": 4.773,
      "volume": 928036020,
      "total_turnover": 4443760487
    },
    {
      "open": 4.766,
      "close": 4.77,
      "high": 4.79,
      "low": 4.757,
      "volume": 864420229,
      "total_turnover": 4125806962
    },
    {
      "open": 4.755,
      "close": 4.821,
      "high": 4.828,
      "low": 4.755,
      "volume": 1279679774,
      "total_turnover": 6139314265
    },
    {
      "open": 4.83,
      "close": 4.824,
      "high": 4.841,
      "low": 4.808,
      "volume": 1651786402,
      "total_turnover": 7965711080
    }
  ],
  "columns": [
    "open",
    "close",
    "high",
    "low",
    "volume",
    "total_turnover"
  ],
  "shape": [
    5,
    6
  ]
}
```

---

### get_fund_nav

**命令**:
```bash
node ricequant_data_cli.js get_fund_nav '{"symbol":"510300.XSHG","count":5}'
```

**返回**:
```json
{
  "data": [
    {
      "close": 4.6,
      "total_turnover": 12299263716
    },
    {
      "close": 4.664,
      "total_turnover": 4881749326
    },
    {
      "close": 4.707,
      "total_turnover": 4914865553
    },
    {
      "close": 4.679,
      "total_turnover": 4364498239
    },
    {
      "close": 4.649,
      "total_turnover": 4106577054
    },
    {
      "close": 4.727,
      "total_turnover": 3304026961
    },
    {
      "close": 4.733,
      "total_turnover": 3219183511
    },
    {
      "close": 4.723,
      "total_turnover": 1757895647
    },
    {
      "close": 4.727,
      "total_turnover": 1881073591
    },
    {
      "close": 4.671,
      "total_turnover": 6405790170
    },
    {
      "close": 4.716,
      "total_turnover": 2946760847
    },
    {
      "close": 4.75,
      "total_turnover": 4148107679
    },
    {
      "close": 4.735,
      "total_turnover": 3624553287
    },
    {
      "close": 4.725,
      "total_turnover": 2859792911
    },
    {
      "close": 4.739,
      "total_turnover": 5860854055
    },
    {
      "close": 4.678,
      "total_turnover": 4550837091
    },
    {
      "close": 4.61,
      "total_turnover": 3830984400
    },
    {
      "close": 4.654,
      "total_turnover": 2646464156
    },
    {
      "close": 4.667,
      "total_turnover": 2349185776
    },
    {
      "close": 4.629,
      "total_turnover": 3854535508
    },
    {
      "close": 4.683,
      "total_turnover": 2550822882
    },
    {
      "close": 4.711,
      "total_turnover": 2792866730
    },
    {
      "close": 4.694,
      "total_turnover": 1610201018
    },
    {
      "close": 4.677,
      "total_turnover": 1526480622
    },
    {
      "close": 4.68,
      "total_turnover": 1881524447
    },
    {
      "close": 4.646,
      "total_turnover": 3388771831
    },
    {
      "close": 4.662,
      "total_turnover": 3575798297
    },
    {
      "close": 4.599,
      "total_turnover": 3558170504
    },
    {
      "close": 4.576,
  
```

---

### get_convert_bond_list

**命令**:
```bash
node ricequant_data_cli.js get_convert_bond_list '{}'
```

**返回**:
```json
{
  "data": [
    {
      "de_listed_date": "2001-05-28",
      "type": "Convertible",
      "order_book_id": "100001.XSHG",
      "listed_date": "1998-09-02",
      "exchange": "XSHG",
      "status": "Delisted",
      "symbol": "南化转债",
      "round_lot": 10,
      "market_tplus": 0,
      "trading_code": "100001",
      "trading_hours": "09:31-11:30,13:01-15:00",
      "stock_code": "600301.XSHG",
      "maturity_date": "2003-08-03"
    },
    {
      "de_listed_date": "2004-05-14",
      "type": "Convertible",
      "order_book_id": "100009.XSHG",
      "listed_date": "2000-03-16",
      "exchange": "XSHG",
      "status": "Delisted",
      "symbol": "机场转债",
      "round_lot": 10,
      "market_tplus": 0,
      "trading_code": "100009",
      "trading_hours": "09:31-11:30,13:01-15:00",
      "stock_code": "600009.XSHG",
      "maturity_date": "2005-02-25"
    },
    {
      "de_listed_date": "2008-02-26",
      "type": "Convertible",
      "order_book_id": "100016.XSHG",
      "listed_date": "2003-03-18",
      "exchange": "XSHG",
      "status": "Delisted",
      "symbol": "民生转债",
      "round_lot": 10,
      "market_tplus": 0,
      "trading_code": "100016",
      "trading_hours": "09:31-11:30,13:01-15:00",
      "stock_code": "600016.XSHG",
      "maturity_date": "2008-02-27"
    },
    {
      "de_listed_date": "2007-04-11",
      "type": "Convertible",
      "order_book_id": "100087.XSHG",
      "listed_date": "2002-08-28",
      "exchange": "XSHG",
      "status": "Delisted",
      "symbol": "水运转债",
      "round_lot": 10,
      "market_tplus": 0,
      "trading_code": "100087",
      "trading_hours": "09:31-11:30,13:01-15:00",
      "stock_code": "600087.XSHG",
      "maturity_date": "2007-08-13"
    },
    {
      "de_listed_date": "2006-09-09",
      "type": "Convertible",
      "order_book_id": "100096.XSHG",
      "listed_date": "2003-09-25",
      "exchange": "XSHG",
      "status": "Delisted",
      "symbol": "云化转债",
      "round_lot": 10,
      "mark
```

---

### get_futures_daily

**命令**:
```bash
node ricequant_data_cli.js get_futures_daily '{"symbol":"IF2401","count":5}'
```

**返回**:
```json
{
  "data": [],
  "columns": [],
  "shape": [
    0,
    0
  ]
}
```

---

## ❌ 平台不支持的接口 (52)

| 接口 | 返回错误 |
|------|----------|
| get_call_auction | RiceQuant 不支持集合竞价数据 |
| get_index_valuation | RiceQuant 不支持指数估值 |
| get_dividend | RiceQuant 不支持分红送转数据 |
| get_index_weights | RiceQuant 不支持指数权重 |
| get_industry_list | RiceQuant 不支持行业列表 |
| get_industry_classification | RiceQuant 不支持行业分类 |
| get_industry_daily | RiceQuant 不支持行业指数日线 |
| get_bond_yield | RiceQuant 不支持国债收益率 |
| get_money_flow | RiceQuant 不支持资金流向 |
| get_north_money | RiceQuant 不支持北向资金 |
| get_north_money_holdings | RiceQuant 不支持北向资金持仓 |
| get_analyst_forecast | RiceQuant 不支持分析师预测 |
| get_shareholder_data | RiceQuant 不支持股东数据 |
| get_macro_indicator | RiceQuant 不支持该宏观指标 |
| get_margin_trading | RiceQuant 不支持融资融券 |
| get_ah_premium | RiceQuant 不支持AH股溢价 |
| get_limit_stats | RiceQuant 不支持涨跌停统计 |
| get_dragon_tiger_list | RiceQuant 不支持龙虎榜 |
| get_dragon_tiger_summary | RiceQuant 不支持龙虎榜 |
| get_block_deal | RiceQuant 不支持大宗交易 |
| get_block_deal_summary | RiceQuant 不支持大宗交易汇总 |
| get_equity_pledge | RiceQuant 不支持股权质押 |
| get_restricted_release | RiceQuant 不支持限售解禁 |
| get_goodwill_data | RiceQuant 不支持商誉数据 |
| get_repurchase_data | RiceQuant 不支持回购数据 |
| get_performance_forecast | RiceQuant 不支持业绩预告 |
| get_performance_express | RiceQuant 不支持业绩快报 |
| get_institutional_research | RiceQuant 不支持机构调研 |
| get_concept_list | RiceQuant 不支持概念板块 |
| get_concept_constituents | RiceQuant 不支持概念板块成分股 |
| get_name_history | RiceQuant 不支持股票更名历史 |
| get_convert_bond_hist | no permission to access day bar for instruments with type Convertible, please co |
| get_fund_portfolio | RiceQuant 不支持基金持仓 |
| get_lof_list | RiceQuant 不支持LOF列表 |
| get_cpi_data | RiceQuant 不支持CPI数据 |
| get_ppi_data | RiceQuant 不支持PPI数据 |
| get_pmi_index | RiceQuant 不支持PMI数据 |
| get_m2_supply | RiceQuant 不支持M2数据 |
| get_gdp | RiceQuant 不支持GDP数据 |
| get_shibor_rate | RiceQuant 不支持Shibor利率 |
| get_gold_price | RiceQuant 不支持黄金价格 |
| get_crude_oil | RiceQuant 不支持原油价格 |
| get_social_financing | RiceQuant 不支持社会融资规模 |
| get_foreign_trade | RiceQuant 不支持外贸数据 |
| get_currency_exchange_rate | RiceQuant 不支持汇率数据 |
| get_macro_series | RiceQuant 不支持宏观指标 |
| get_top_shareholders | RiceQuant 不支持前十大股东 |
| get_top10_float_shareholders | RiceQuant 不支持前十大流通股东 |
| get_institution_holdings | RiceQuant 不支持机构持仓 |
| get_shareholder_changes | RiceQuant 不支持股东增减持 |
| get_dominant_futures | RiceQuant 不支持主力合约查询 |
| get_options_daily | no permission to access day bar for instruments with type Option, please contact |


## ⚠️ 有问题的接口 (2)

| 接口 | 错误信息 |
|------|----------|
| get_financial | No module named 'fundamentals' |
| get_finance_indicators | No module named 'rqdatac.fundamentals' |


## ❓ 未知状态的接口 (8)

### get_stock_daily_batch

**返回**:
```json
{
  "000001.XSHE": {
    "data": [
      {
        "open": 11.36,
        "close": 11.46,
        "high": 11.46,
        "low": 11.32,
        "volume": 167425883,
        "total_turnover": 1908333958.72,
        "limit_up": 12.52,
        "limit_down": 10.24
      },
      {
        "open": 11.43,
        "close": 11.52,
        "high": 11.54,
        "low": 11.39,
        "volume": 137842344,
        "total_turnover": 1583294868.98,
        "limit_up": 12.61,
        "limit_down": 10.31
      },
      {
        "open": 11.5,
        "close": 11.49,
        "high": 11.6,
        "low": 11.46,
        "volume": 113924162,
        "total_turnover": 1312827775.76,
        "limit_up": 12.67,
        "limit_down": 10.37
      }
    ],
    "columns": [
      "open",
      "close",
      "high",
      "low",
      "volume",
      "total_turnover",
      "limit_up",
      "limit_down"
    ],
    "shape": [
      3,
      8
    ]
  },
  "000002.XSHE": {
    "data": [
      {
        "open": 3.
```

### get_valuation

**返回**:
```json
{
  "raw_output": "{\"data\": [{\"pe_ratio\": 3.9158, \"pb_ratio\": 0.4514, \"ps_ratio\": 1.0559, \"pcf_ratio\": 1.3281, \"market_cap\": 178728506604.0, \"circulating_market_cap\": NaN}, {\"pe_ratio\": 3.9115, \"pb_ratio\": 0.4509, \"ps_ratio\": 1.0548, \"pcf_ratio\": 1.3267, \"market_cap\": 178534447422.0, \"circulating_market_cap\": NaN}, {\"pe_ratio\": 3.8733, \"pb_ratio\": 0.4465, \"ps_ratio\": 1.0445, \"pcf_ratio\": 1.3137, \"market_cap\": 176787914784.0, \"circulating_market_cap\": NaN}, {\"pe_ratio\": 3.9413, \"pb_ratio\": 0.4544, \"ps_ratio\": 1.0628, \"pcf_ratio\": 1.3368, \"market_cap\": 179892861695.0, \"circulating_market_cap\": NaN}, {\"pe_ratio\": 3.8903, \"pb_ratio\": 0.4485, \"ps_ratio\": 1.049, \"pcf_ratio\": 1.3195, \"market_cap\": 177564151512.0, \"circulating_market_cap\": NaN}, {\"pe_ratio\": 3.903, \"pb_ratio\": 0.45, \"ps_ratio\": 1.0525, \"pcf_ratio\": 1.3238, \"market_cap\": 178146329058.0, \"circulating_market_cap\": NaN}, {\"pe_ratio\": 3.8648, \"pb_ratio\": 
```

### get_valuation_batch

**返回**:
```json
{
  "raw_output": "{\"000001.XSHE\": {\"data\": [{\"pe_ratio\": 3.9158, \"pb_ratio\": 0.4514, \"ps_ratio\": 1.0559, \"pcf_ratio\": 1.3281, \"market_cap\": 178728506604.0, \"circulating_market_cap\": NaN}, {\"pe_ratio\": 3.9115, \"pb_ratio\": 0.4509, \"ps_ratio\": 1.0548, \"pcf_ratio\": 1.3267, \"market_cap\": 178534447422.0, \"circulating_market_cap\": NaN}, {\"pe_ratio\": 3.8733, \"pb_ratio\": 0.4465, \"ps_ratio\": 1.0445, \"pcf_ratio\": 1.3137, \"market_cap\": 176787914784.0, \"circulating_market_cap\": NaN}, {\"pe_ratio\": 3.9413, \"pb_ratio\": 0.4544, \"ps_ratio\": 1.0628, \"pcf_ratio\": 1.3368, \"market_cap\": 179892861695.0, \"circulating_market_cap\": NaN}], \"columns\": [\"pe_ratio\", \"pb_ratio\", \"ps_ratio\", \"pcf_ratio\", \"market_cap\", \"circulating_market_cap\"], \"shape\": [4, 6]}}"
}
```

### get_stock_info

**返回**:
```json
{
  "raw_output": "{\"data\": {\"order_book_id\": \"000001.XSHE\", \"industry_code\": \"J66\", \"market_tplus\": \"1\", \"symbol\": \"平安银行\", \"special_type\": \"Normal\", \"exchange\": \"XSHE\", \"status\": \"Active\", \"type\": \"CS\", \"de_listed_date\": \"0000-00-00\", \"listed_date\": \"1991-04-03\", \"sector_code_name\": \"金融\", \"abbrev_symbol\": \"PAYH\", \"sector_code\": \"Financials\", \"round_lot\": 100.0, \"trading_hours\": \"09:31-11:30,13:01-15:00\", \"board_type\": \"MainBoard\", \"industry_name\": \"货币金融服务\", \"issue_price\": 40.0, \"trading_code\": \"000001\", \"office_address\": \"中国广东省深圳市深南东路5047号;中国广东省深圳市福田区益田路5023号平安金融中心B座\", \"province\": \"广东省\", \"purchasedate\": NaN}}"
}
```

### get_all_securities

**返回**:
```json
{
  "raw_output": "IOPub data rate exceeded.\nThe notebook server will temporarily stop sending output\nto the client in order to avoid crashing it.\nTo change this limit, set the config variable\n`--NotebookApp.iopub_data_rate_limit`.\n\nCurrent values:"
}
```

### get_etf_list

**返回**:
```json
{
  "raw_output": "{\"data\": [{\"order_book_id\": \"159001.XSHE\", \"market_tplus\": 0, \"symbol\": \"易方达保证金货币A\", \"exchange\": \"XSHE\", \"status\": \"Active\", \"establishment_date\": \"2013-03-29\", \"de_listed_date\": \"0000-00-00\", \"type\": \"ETF\", \"trading_hours\": \"09:31-11:30,13:01-15:00\", \"abbrev_symbol\": \"YFDBZJHBA\", \"round_lot\": 100, \"listed_date\": \"2014-10-20\", \"underlying_order_book_id\": null, \"underlying_name\": null, \"least_redeem\": 1.0, \"trading_code\": \"159001\", \"board_type\": 1}, {\"order_book_id\": \"159002.XSHE\", \"market_tplus\": 1, \"symbol\": \"易方达保证金货币B\", \"exchange\": \"XSHE\", \"status\": \"Active\", \"establishment_date\": null, \"de_listed_date\": \"0000-00-00\", \"type\": \"ETF\", \"trading_hours\": \"09:31-11:30,13:01-15:00\", \"abbrev_symbol\": \"YFDBZJHBB\", \"round_lot\": 100, \"listed_date\": \"2014-10-20\", \"underlying_order_book_id\": null, \"underlying_name\": null, \"least_redeem\": NaN, \"trading_code\": \"159002\", \
```

### get_futures_list

**返回**:
```json
{
  "raw_output": "IOPub data rate exceeded.\nThe notebook server will temporarily stop sending output\nto the client in order to avoid crashing it.\nTo change this limit, set the config variable\n`--NotebookApp.iopub_data_rate_limit`.\n\nCurrent values:"
}
```

### get_options_list

**返回**:
```json
{
  "raw_output": "IOPub data rate exceeded.\nThe notebook server will temporarily stop sending output\nto the client in order to avoid crashing it.\nTo change this limit, set the config variable\n`--NotebookApp.iopub_data_rate_limit`.\n\nCurrent values:"
}
```

