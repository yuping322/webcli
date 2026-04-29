"""
THSQuant 数据源包装器

将 THSQuant 回测结果包装成类似 AbstractDataSource 的接口格式。
注意：这是受限的数据源，仅能获取回测期间的数据。

使用方式：
    from thsquant_data_source import THSQuantDataSource

    ds = THSQuantDataSource(backtest_report)  # 传入回测报告 JSON
    df = ds.get_stock_daily("000001.XSHE", start_date="2023-01-01", end_date="2023-12-31")
"""

from typing import Optional, List, Dict, Literal
import pandas as pd

AdjustType = Literal["qfq", "hfq", "none"]
MinuteFreq = Literal["1min", "5min", "15min", "30min", "60min"]
IndustryLevel = Literal["sw_l1", "sw_l2", "sw_l3"]


class THSQuantDataSource:
    """THSQuant 回测数据包装器

    将回测报告中的数据暴露为类似 AbstractDataSource 的接口。
    仅适用于获取回测期间的数据。
    """

    def __init__(self, report: Dict):
        """初始化数据源

        Args:
            report: 回测报告字典，应包含以下键：
                - dailyGains: 每日收益和持仓
                - tradeLog: 交易记录
                - performance: 绩效指标
                - summary: 回测摘要
        """
        self.report = report
        self._daily_df = self._build_daily_dataframe()
        self._trade_df = self._build_trade_dataframe()

    def _build_daily_dataframe(self) -> pd.DataFrame:
        """构建每日行情 DataFrame"""
        records = []
        for day in self.report.get("dailyGains", []):
            date = day["position_date"].split("T")[0]
            for pos in day.get("daily_position", []):
                records.append({
                    "date": date,
                    "symbol": pos["asset_code"],
                    "close": pos["close_price"],
                    "volume": 0,  # THSQuant 不提供成交量
                    "amount": pos["pos_value"],
                    "position_amount": pos["pos_amount"],
                    "position_value": pos["pos_value"],
                    "pnl": pos["profit_and_loss"],
                    "pnl_rate": pos.get("profit_and_loss_rate", 0),
                    "total_asset": day["total_asset_value"],
                    "cash": day["ending_cash"]
                })

        if not records:
            return pd.DataFrame()

        df = pd.DataFrame(records)
        df["date"] = pd.to_datetime(df["date"])
        df = df.sort_values(["symbol", "date"])
        return df

    def _build_trade_dataframe(self) -> pd.DataFrame:
        """构建交易记录 DataFrame"""
        records = []
        for trade in self.report.get("tradeLog", []):
            date = trade["trade_date"].split(" ")[0]
            records.append({
                "date": date,
                "symbol": trade["asset_code"],
                "name": trade.get("stock_name", ""),
                "operation": trade["operation_type"],
                "price": trade["trade_price"],
                "amount": trade["trade_amount"],
                "value": trade["trade_value"],
                "commission": trade.get("commissions", 0)
            })

        if not records:
            return pd.DataFrame()

        df = pd.DataFrame(records)
        df["date"] = pd.to_datetime(df["date"])
        df = df.sort_values("date")
        return df

    # =========================================================================
    # 第一类：行情数据（受限实现）
    # =========================================================================

    def get_stock_daily(
        self,
        symbol: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        count: Optional[int] = None,
        adjust: AdjustType = "qfq",
    ) -> pd.DataFrame:
        """获取单只股票的日线行情数据（仅限回测期间）

        Returns:
            DataFrame，列包括:
                - date: 日期
                - symbol: 股票代码
                - close: 收盘价
                - position_amount: 持仓数量
                - position_value: 持仓市值
                - pnl: 当日盈亏
        """
        df = self._daily_df[self._daily_df["symbol"] == symbol].copy()

        if start_date:
            df = df[df["date"] >= pd.to_datetime(start_date)]
        if end_date:
            df = df[df["date"] <= pd.to_datetime(end_date)]

        if count:
            df = df.tail(count)

        df = df.set_index("date").sort_index()
        return df[["symbol", "close", "position_amount", "position_value", "pnl"]]

    def get_stock_daily_batch(
        self,
        symbols: List[str],
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        count: Optional[int] = None,
        adjust: AdjustType = "qfq",
    ) -> Dict[str, pd.DataFrame]:
        """批量获取多只股票的日线行情数据"""
        result = {}
        for symbol in symbols:
            df = self.get_stock_daily(symbol, start_date, end_date, count, adjust)
            if not df.empty:
                result[symbol] = df
        return result

    # =========================================================================
    # 第二类：因子数据（来自 performance）
    # =========================================================================

    def get_factors(self) -> Dict:
        """获取回测期间的完整因子数据

        Returns:
            Dict 包含所有风险收益指标：
                - annual_yield: 年化收益
                - sharpe_ratio: 夏普比率
                - sortino: 索提诺比率
                - max_drawdown: 最大回撤
                - alpha: Alpha
                - beta: Beta
                - volatility: 波动率
                - information_ratio: 信息比率
                - tracking_error: 跟踪误差
                - win_rate: 胜率
                - trade_count: 交易次数
        """
        perf = self.report.get("performance", {})
        summary = self.report.get("summary", {})

        return {
            "annual_yield": perf.get("annual_yield", summary.get("annualReturn")),
            "sharpe_ratio": perf.get("sharpe_ratio", summary.get("sharpe")),
            "sortino": perf.get("sortino"),
            "max_drawdown": perf.get("max_drawdown", summary.get("maxDrawdown")),
            "alpha": perf.get("alpha", summary.get("alpha")),
            "beta": perf.get("beta", summary.get("beta")),
            "volatility": perf.get("volatility", summary.get("volatility")),
            "information_ratio": perf.get("information_ratio", summary.get("informationRatio")),
            "tracking_error": perf.get("tracking_error", summary.get("trackingError")),
            "win_rate": perf.get("win_rate", summary.get("winRate")),
            "trade_count": summary.get("tradeCount", len(self._trade_df)),
            "benchmark_annual_yield": perf.get("benchmark_annual_yield"),
            "benchmark_yield": perf.get("benchmark_yield"),
        }

    def get_factor(self, factor_name: str) -> Optional[float]:
        """获取单个因子值

        Args:
            factor_name: 因子名称，如 'sharpe_ratio', 'annual_yield', 'max_drawdown'

        Returns:
            因子值，如果不存在返回 None
        """
        factors = self.get_factors()
        return factors.get(factor_name)

    # =========================================================================
    # 第三类：交易记录
    # =========================================================================

    def get_trade_log(self) -> pd.DataFrame:
        """获取完整交易记录

        Returns:
            DataFrame，列包括:
                - date: 交易日期
                - symbol: 股票代码
                - name: 股票名称
                - operation: BUY/SELL
                - price: 成交价
                - amount: 成交数量
                - value: 成交金额
                - commission: 手续费
        """
        return self._trade_df.copy()

    def get_trades_by_symbol(self, symbol: str) -> pd.DataFrame:
        """获取指定股票的交易记录"""
        return self._trade_df[self._trade_df["symbol"] == symbol].copy()

    def get_trades_by_date(self, start_date: str, end_date: str) -> pd.DataFrame:
        """获取指定日期范围的交易记录"""
        df = self._trade_df.copy()
        df = df[(df["date"] >= pd.to_datetime(start_date)) & (df["date"] <= pd.to_datetime(end_date))]
        return df

    # =========================================================================
    # 第四类：持仓数据
    # =========================================================================

    def get_positions(self, date: str) -> pd.DataFrame:
        """获取指定日期的持仓数据

        Args:
            date: 日期，格式 "YYYY-MM-DD"

        Returns:
            DataFrame，列包括:
                - symbol: 股票代码
                - name: 股票名称
                - amount: 持仓数量
                - value: 持仓市值
                - close: 收盘价
                - pnl: 当日盈亏
        """
        target_date = pd.to_datetime(date)
        day_data = self._daily_df[self._daily_df["date"] == target_date].copy()

        if day_data.empty:
            return pd.DataFrame()

        return day_data[["symbol", "position_amount", "position_value", "close", "pnl"]].copy()

    def get_daily_portfolio_value(self) -> pd.DataFrame:
        """获取每日组合净值数据

        Returns:
            DataFrame，列包括:
                - date: 日期
                - total_asset: 总资产
                - cash: 现金
                - pnl: 当日盈亏
        """
        records = []
        for day in self.report.get("dailyGains", []):
            date = day["position_date"].split("T")[0]
            records.append({
                "date": date,
                "total_asset": day["total_asset_value"],
                "cash": day["ending_cash"],
                "pnl": day["profit_and_loss"]
            })

        df = pd.DataFrame(records)
        if not df.empty:
            df["date"] = pd.to_datetime(df["date"])
            df = df.sort_values("date").set_index("date")
        return df

    # =========================================================================
    # 第五类：统计信息
    # =========================================================================

    def get_summary(self) -> Dict:
        """获取回测摘要信息

        Returns:
            Dict 包含:
                - backtest_id: 回测ID
                - period: 回测期间
                - capital_base: 初始资金
                - frequency: 频率
                - benchmark: 基准指数
                - total_return: 累计收益
                - annual_return: 年化收益
                - benchmark_return: 基准收益
        """
        summary = self.report.get("summary", {})
        return {
            "backtest_id": summary.get("backtestId"),
            "strategy_name": summary.get("strategyName"),
            "period": summary.get("period"),
            "capital_base": summary.get("capitalBase"),
            "frequency": summary.get("frequency"),
            "benchmark": summary.get("benchmark"),
            "total_return": summary.get("totalReturn"),
            "annual_return": summary.get("annualReturn"),
            "benchmark_return": summary.get("benchmarkReturn"),
            "excess_return": summary.get("excessReturn"),
            "run_at": summary.get("runAt"),
        }

    def get_period_info(self) -> Dict:
        """获取回测期间信息"""
        summary = self.report.get("summary", {})
        period = summary.get("period", "")
        if "~" in period:
            start, end = period.split("~")
            return {"start_date": start.strip(), "end_date": end.strip()}
        return {"start_date": None, "end_date": None}

    # =========================================================================
    # 以下方法 THSQuant 不支持，返回空 DataFrame 或 None
    # =========================================================================

    def get_stock_minute(self, symbol: str, date: str, freq: MinuteFreq = "5min") -> pd.DataFrame:
        """THSQuant 不支持分钟线数据"""
        return pd.DataFrame()

    def get_call_auction(self, symbol: str, date: str) -> pd.DataFrame:
        """THSQuant 不支持集合竞价数据"""
        return pd.DataFrame()

    def get_valuation(self, symbol: str, start_date: Optional[str] = None, end_date: Optional[str] = None) -> pd.DataFrame:
        """THSQuant 不支持估值数据"""
        return pd.DataFrame()

    def get_valuation_batch(self, symbols: List[str], start_date: Optional[str] = None, end_date: Optional[str] = None) -> Dict[str, pd.DataFrame]:
        """THSQuant 不支持批量估值"""
        return {}

    def get_index_valuation(self, index_symbol: str, start_date: Optional[str] = None, end_date: Optional[str] = None) -> pd.DataFrame:
        """THSQuant 不支持指数估值"""
        return pd.DataFrame()

    def get_financial(self, symbol: str, table: str, period: str = "quarterly") -> pd.DataFrame:
        """THSQuant 不支持财务报表"""
        return pd.DataFrame()

    def get_finance_indicators(self, symbol: str, start_date: Optional[str] = None, end_date: Optional[str] = None) -> pd.DataFrame:
        """THSQuant 不支持财务指标"""
        return pd.DataFrame()

    def get_dividend(self, symbol: str) -> pd.DataFrame:
        """THSQuant 不支持分红数据"""
        return pd.DataFrame()

    def get_index_daily(self, symbol: str, start_date: Optional[str] = None, end_date: Optional[str] = None, count: Optional[int] = None) -> pd.DataFrame:
        """THSQuant 不支持指数日线（可通过 get_daily_portfolio_value 获取基准对比）"""
        return pd.DataFrame()

    def get_index_components(self, index_symbol: str, date: str) -> List[str]:
        """THSQuant 不支持指数成分股"""
        return []

    def get_trading_calendar(self, start_date: Optional[str] = None, end_date: Optional[str] = None) -> pd.DatetimeIndex:
        """THSQuant 不支持完整日历，仅返回回测期间的交易日"""
        df = self.get_daily_portfolio_value()
        if df.empty:
            return pd.DatetimeIndex([])
        return df.index

    def get_stock_info(self, symbol: str) -> Dict:
        """THSQuant 不支持股票基本信息"""
        return {}

    def get_money_flow(self, symbol: str, start_date: Optional[str] = None, end_date: Optional[str] = None) -> pd.DataFrame:
        """THSQuant 不支持资金流向"""
        return pd.DataFrame()

    def get_north_money(self, start_date: Optional[str] = None, end_date: Optional[str] = None) -> pd.DataFrame:
        """THSQuant 不支持北向资金"""
        return pd.DataFrame()


if __name__ == "__main__":
    import json
    import sys

    if len(sys.argv) > 1:
        with open(sys.argv[1], 'r') as f:
            report = json.load(f)
    else:
        report = {
            "summary": {
                "backtestId": "test123",
                "period": "2023-06-01 ~ 2023-06-05",
                "totalReturn": 0.0023
            },
            "dailyGains": [],
            "tradeLog": [],
            "performance": {}
        }

    ds = THSQuantDataSource(report)

    print("=== 回测摘要 ===")
    print(ds.get_summary())

    print("\n=== 因子数据 ===")
    print(ds.get_factors())

    print("\n=== 每日组合净值 ===")
    print(ds.get_daily_portfolio_value())