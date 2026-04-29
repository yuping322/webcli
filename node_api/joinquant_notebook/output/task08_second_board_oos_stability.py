from jqdata import *
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import json

def get_second_board_stocks(date):
    """获取昨日二板股票"""
    try:
        # 获取前一日和前两日的交易日
        trade_days = get_trade_days(end_date=date, count=10)
        if len(trade_days) < 3:
            return []
        
        prev_date = trade_days[-2]  # 昨日
        prev_prev_date = trade_days[-3]  # 前日
        
        # 获取所有股票
        all_stocks = get_all_securities('stock', date=prev_date).index.tolist()
        
        # 过滤ST
        is_st = get_extras('is_st', all_stocks, end_date=prev_date, count=1)
        st_stocks = is_st[is_st.iloc[-1] == True].index.tolist()
        all_stocks = [s for s in all_stocks if s not in st_stocks]
        
        # 过滤停牌
        suspended = get_extras('paused', all_stocks, end_date=prev_date, count=1)
        suspended_stocks = suspended[suspended.iloc[-1] == True].index.tolist()
        all_stocks = [s for s in all_stocks if s not in suspended_stocks]
        
        results = []
        
        for stock in all_stocks[:500]:  # 限制数量避免超时
            try:
                # 获取前日和昨日行情
                df_prev_prev = get_price(stock, end_date=prev_prev_date, count=1, fields=['close', 'high', 'low'], panel=False)
                df_prev = get_price(stock, end_date=prev_date, count=1, fields=['close', 'high', 'low', 'volume'], panel=False)
                df_today = get_price(stock, end_date=date, count=1, fields=['open', 'close', 'high', 'low'], panel=False)
                
                if df_prev_prev.empty or df_prev.empty or df_today.empty:
                    continue
                
                prev_prev_close = float(df_prev_prev['close'].iloc[-1])
                prev_close = float(df_prev['close'].iloc[-1])
                prev_high = float(df_prev['high'].iloc[-1])
                prev_low = float(df_prev['low'].iloc[-1])
                prev_volume = float(df_prev['volume'].iloc[-1])
                today_open = float(df_today['open'].iloc[-1])
                today_close = float(df_today['close'].iloc[-1])
                
                # 检查是否为昨日二板
                # 昨日涨停：昨日收盘价 >= 昨日最高价 且 昨日收盘价 >= 前日收盘价 * 1.095
                prev_limit_up = (prev_close >= prev_high * 0.995) and (prev_close >= prev_prev_close * 1.095)
                
                # 前日涨停：前日收盘价 >= 前日最高价 且 前日收盘价 >= 前前日收盘价 * 1.095
                # 获取前前日
                if len(trade_days) < 4:
                    continue
                prev_prev_prev_date = trade_days[-4]
                df_prev_prev_prev = get_price(stock, end_date=prev_prev_prev_date, count=1, fields=['close', 'high'], panel=False)
                if df_prev_prev_prev.empty:
                    continue
                prev_prev_prev_close = float(df_prev_prev_prev['close'].iloc[-1])
                prev_prev_high = float(df_prev_prev['high'].iloc[-1])
                prev_prev_limit_up = (prev_prev_close >= prev_prev_high * 0.995) and (prev_prev_close >= prev_prev_prev_close * 1.095)
                
                if not (prev_limit_up and prev_prev_limit_up):
                    continue
                
                # 排除一字板：昨日开盘价 != 昨日收盘价
                df_prev_open = get_price(stock, end_date=prev_date, count=1, fields=['open'], panel=False)
                if df_prev_open.empty:
                    continue
                prev_open = float(df_prev_open['open'].iloc[-1])
                if abs(prev_open - prev_close) < 0.01:
                    continue  # 一字板，跳过
                
                # 检查换手率 < 30%
                q = query(
                    valuation.turnover_ratio
                ).filter(valuation.code == stock)
                turnover_df = get_fundamentals(q, date=prev_date)
                if not turnover_df.empty:
                    turnover = float(turnover_df['turnover_ratio'].iloc[-1])
                    if turnover >= 30:
                        continue
                
                # 检查缩量条件：昨日量 <= 前日量 * 1.875
                df_prev_prev_volume = get_price(stock, end_date=prev_prev_date, count=1, fields=['volume'], panel=False)
                if not df_prev_prev_volume.empty:
                    prev_prev_volume = float(df_prev_prev_volume['volume'].iloc[-1])
                    if prev_volume > prev_prev_volume * 1.875:
                        continue
                
                # 排除今日涨停开盘
                if today_open >= today_close * 1.095:
                    continue
                
                # 获取市值
                market_cap_df = get_fundamentals(query(valuation.circulating_market_cap).filter(valuation.code == stock), date=prev_date)
                if market_cap_df.empty:
                    continue
                market_cap = float(market_cap_df['circulating_market_cap'].iloc[-1])
                
                results.append({
                    'stock': stock,
                    'market_cap': market_cap,
                    'today_open': today_open,
                    'today_close': today_close,
                    'date': date
                })
                
            except Exception as e:
                continue
        
        # 按市值从小到大排序，取最小
        if results:
            df = pd.DataFrame(results)
            df = df.sort_values('market_cap')
            return df.iloc[0].to_dict()
        
        return None
        
    except Exception as e:
        print(f"Error getting second board stocks for {date}: {e}")
        return None

def get_market_sentiment(date):
    """获取市场情绪：涨停家数"""
    try:
        all_stocks = get_all_securities('stock', date=date).index.tolist()
        limit_up_count = 0
        
        for stock in all_stocks[:1000]:  # 限制数量
            try:
                df = get_price(stock, end_date=date, count=2, fields=['close', 'high'], panel=False)
                if len(df) < 2:
                    continue
                
                today_close = float(df['close'].iloc[-1])
                today_high = float(df['high'].iloc[-1])
                prev_close = float(df['close'].iloc[-2])
                
                if (today_close >= today_high * 0.995) and (today_close >= prev_close * 1.095):
                    limit_up_count += 1
            except:
                continue
        
        return limit_up_count
    except Exception as e:
        print(f"Error getting market sentiment for {date}: {e}")
        return 0

def backtest_second_board(start_date, end_date):
    """回测二板策略"""
    print(f"\n开始回测: {start_date} 至 {end_date}")
    
    # 获取所有交易日
    trade_days = get_trade_days(start_date=start_date, end_date=end_date)
    print(f"交易日数: {len(trade_days)}")
    
    results = []
    monthly_returns = {}
    
    for i, date in enumerate(trade_days):
        if i % 50 == 0:
            print(f"处理进度: {i}/{len(trade_days)} - {date}")
        
        # 获取市场情绪
        limit_up_count = get_market_sentiment(date)
        if limit_up_count < 10:  # 情绪开关：涨停家数>=10
            continue
        
        # 获取二板股票
        stock_info = get_second_board_stocks(date)
        if not stock_info:
            continue
        
        # 计算收益
        buy_price = stock_info['today_open']
        sell_price = stock_info['today_close']
        ret = (sell_price - buy_price) / buy_price
        
        # 滑点
        ret -= 0.005
        
        results.append({
            'date': date,
            'stock': stock_info['stock'],
            'return': ret,
            'limit_up_count': limit_up_count,
            'market_cap': stock_info['market_cap']
        })
        
        # 记录月度收益
        month = date[:7]
        if month not in monthly_returns:
            monthly_returns[month] = []
        monthly_returns[month].append(ret)
    
    return results, monthly_returns

def calculate_metrics(results, monthly_returns):
    """计算策略指标"""
    if not results:
        return None
    
    df = pd.DataFrame(results)
    
    # 基本指标
    total_trades = len(df)
    win_rate = (df['return'] > 0).sum() / total_trades * 100
    
    # 盈亏比
    avg_win = df[df['return'] > 0]['return'].mean()
    avg_loss = abs(df[df['return'] <= 0]['return'].mean())
    profit_loss_ratio = avg_win / avg_loss if avg_loss > 0 else 0
    
    # 累计收益
    cumulative_return = (1 + df['return']).prod() - 1
    
    # 年化收益（假设每年250个交易日）
    days = len(df['date'].unique())
    years = days / 250 if days > 0 else 0
    annual_return = (1 + cumulative_return) ** (1 / years) - 1 if years > 0 else 0
    
    # 最大回撤
    df_sorted = df.sort_values('date')
    cumulative = (1 + df_sorted['return']).cumprod()
    running_max = cumulative.cummax()
    drawdown = (cumulative - running_max) / running_max
    max_drawdown = drawdown.min()
    
    # 月度收益
    monthly_summary = {}
    for month, returns in monthly_returns.items():
        monthly_summary[month] = {
            'trades': len(returns),
            'return': sum(returns),
            'win_rate': sum(1 for r in returns if r > 0) / len(returns) * 100 if returns else 0
        }
    
    # 坏月份（月收益 < -5%）
    bad_months = [m for m, data in monthly_summary.items() if data['return'] < -0.05]
    
    # 连续亏损
    df_sorted['is_loss'] = df_sorted['return'] <= 0
    consecutive_losses = []
    current_loss_streak = 0
    for idx, row in df_sorted.iterrows():
        if row['is_loss']:
            current_loss_streak += 1
        else:
            if current_loss_streak > 0:
                consecutive_losses.append(current_loss_streak)
            current_loss_streak = 0
    if current_loss_streak > 0:
        consecutive_losses.append(current_loss_streak)
    max_consecutive_loss = max(consecutive_losses) if consecutive_losses else 0
    
    return {
        'total_trades': total_trades,
        'win_rate': win_rate,
        'profit_loss_ratio': profit_loss_ratio,
        'cumulative_return': cumulative_return,
        'annual_return': annual_return,
        'max_drawdown': max_drawdown,
        'monthly_summary': monthly_summary,
        'bad_months': bad_months,
        'max_consecutive_loss': max_consecutive_loss,
        'results': df.to_dict('records')
    }

# 主程序
print("=" * 80)
print("二板策略样本外真实性复核")
print("=" * 80)

# 分阶段测试
phases = [
    ('2021-01-01', '2022-12-31', '2021-2022'),
    ('2023-01-01', '2023-12-31', '2023'),
    ('2024-01-01', '2026-03-31', '2024-至今')
]

all_results = {}

for start_date, end_date, phase_name in phases:
    print(f"\n{'=' * 80}")
    print(f"阶段: {phase_name} ({start_date} 至 {end_date})")
    print(f"{'=' * 80}")
    
    results, monthly_returns = backtest_second_board(start_date, end_date)
    metrics = calculate_metrics(results, monthly_returns)
    
    if metrics:
        all_results[phase_name] = metrics
        
        print(f"\n核心指标:")
        print(f"  交易次数: {metrics['total_trades']}")
        print(f"  胜率: {metrics['win_rate']:.2f}%")
        print(f"  盈亏比: {metrics['profit_loss_ratio']:.2f}")
        print(f"  累计收益: {metrics['cumulative_return']*100:.2f}%")
        print(f"  年化收益: {metrics['annual_return']*100:.2f}%")
        print(f"  最大回撤: {metrics['max_drawdown']*100:.2f}%")
        print(f"  最长连续亏损: {metrics['max_consecutive_loss']} 次")
        
        print(f"\n月度收益分布:")
        for month in sorted(metrics['monthly_summary'].keys()):
            data = metrics['monthly_summary'][month]
            print(f"  {month}: {data['trades']}笔, 收益{data['return']*100:+.2f}%, 胜率{data['win_rate']:.1f}%")
        
        if metrics['bad_months']:
            print(f"\n坏月份（收益<-5%）: {', '.join(metrics['bad_months'])}")
        else:
            print(f"\n无坏月份")

# 保存结果
result_file = "/Users/fengzhi/Downloads/git/testlixingren/output/task08_second_board_oos_stability_result.json"
with open(result_file, 'w', encoding='utf-8') as f:
    json.dump(all_results, f, ensure_ascii=False, indent=2, default=str)

print(f"\n结果已保存至: {result_file}")
print("=" * 80)
