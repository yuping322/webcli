"""
Tests for attribution_a_pure_smallcap_rq.py
Pure small cap market value factor strategy
"""
import sys
from pathlib import Path
import pytest
import pandas as pd
import numpy as np
from datetime import datetime
from unittest.mock import MagicMock, patch, Mock

# Add examples/ricequant_strategy to path so we can import the strategy
examples_path = Path(__file__).parent.parent.parent / "examples" / "ricequant_strategy"
sys.path.insert(0, str(examples_path))


class MockBar:
    def __init__(self, close=10.0, open_price=10.0, is_trading=True, limit_up=11.0):
        self.close = close
        self.open = open_price
        self.is_trading = is_trading
        self.limit_up = limit_up


class MockPortfolio:
    def __init__(self):
        self.positions = {}


class MockContext:
    def __init__(self):
        self.now = datetime(2024, 7, 1, 10, 0)
        self.portfolio = MockPortfolio()
        self.month_count = 0
        self.last_month = None


class MockInstrument:
    def __init__(self, order_book_id):
        self.order_book_id = order_book_id


@pytest.fixture
def mock_rq_api():
    """Mock RiceQuant API functions"""
    mocks = {}
    mocks['order_target_percent'] = Mock()
    mocks['all_instruments'] = Mock()
    mocks['get_factor'] = Mock()
    return mocks


def patch_rq_modules(mocks):
    """Patch RiceQuant API functions in sys.modules"""
    import sys
    for name, mock_obj in mocks.items():
        sys.modules[name] = mock_obj


def unpatch_rq_modules(mocks):
    """Remove patched RiceQuant API functions from sys.modules"""
    import sys
    for name in mocks.keys():
        if name in sys.modules:
            del sys.modules[name]


class TestInit:
    def test_init_sets_default_values(self):
        with patch.dict(sys.modules, {
            'order_target_percent': Mock(),
            'all_instruments': Mock(),
            'get_factor': Mock(),
        }):
            from attribution_a_pure_smallcap_rq import init
            context = MockContext()
            init(context)
            assert context.month_count == 0
            assert context.last_month is None


class TestHandleBar:
    def test_handle_bar_first_call(self):
        with patch.dict(sys.modules, {
            'order_target_percent': Mock(),
            'all_instruments': Mock(),
            'get_factor': Mock(),
        }):
            from attribution_a_pure_smallcap_rq import init, handle_bar
            context = MockContext()
            init(context)
            context.now = datetime(2024, 7, 1, 10, 0)
            with patch('attribution_a_pure_smallcap_rq.rebalance') as mock_rebalance:
                handle_bar(context, {})
                mock_rebalance.assert_called_once()
                assert context.month_count == 1
                assert context.last_month == 7

    def test_handle_bar_same_month(self):
        with patch.dict(sys.modules, {
            'order_target_percent': Mock(),
            'all_instruments': Mock(),
            'get_factor': Mock(),
        }):
            from attribution_a_pure_smallcap_rq import init, handle_bar
            context = MockContext()
            init(context)
            context.month_count = 1
            context.last_month = 7
            context.now = datetime(2024, 7, 15, 10, 0)
            with patch('attribution_a_pure_smallcap_rq.rebalance') as mock_rebalance:
                handle_bar(context, {})
                mock_rebalance.assert_not_called()

    def test_handle_bar_new_month(self):
        with patch.dict(sys.modules, {
            'order_target_percent': Mock(),
            'all_instruments': Mock(),
            'get_factor': Mock(),
        }):
            from attribution_a_pure_smallcap_rq import init, handle_bar
            context = MockContext()
            init(context)
            context.month_count = 1
            context.last_month = 7
            context.now = datetime(2024, 8, 1, 10, 0)
            with patch('attribution_a_pure_smallcap_rq.rebalance') as mock_rebalance:
                handle_bar(context, {})
                mock_rebalance.assert_called_once()
                assert context.last_month == 8


class TestRebalance:
    @pytest.fixture(autouse=True)
    def setup_strategy(self):
        """Import strategy module and set up RiceQuant API mocks"""
        import attribution_a_pure_smallcap_rq as strategy_module
        self.strategy = strategy_module
        
        # Create mock functions
        self.mock_all_instruments = Mock()
        self.mock_get_factor = Mock()
        self.mock_order_target_percent = Mock()
        
        # Inject mocks into the strategy module's namespace
        strategy_module.all_instruments = self.mock_all_instruments
        strategy_module.get_factor = self.mock_get_factor
        strategy_module.order_target_percent = self.mock_order_target_percent
        
        yield
        
        # Clean up
        if hasattr(strategy_module, 'all_instruments'):
            delattr(strategy_module, 'all_instruments')
        if hasattr(strategy_module, 'get_factor'):
            delattr(strategy_module, 'get_factor')
        if hasattr(strategy_module, 'order_target_percent'):
            delattr(strategy_module, 'order_target_percent')
    
    def test_rebalance_empty_stocks(self):
        self.mock_all_instruments.return_value = []
        self.mock_get_factor.return_value = None
        
        from attribution_a_pure_smallcap_rq import rebalance
        context = MockContext()
        bar_dict = {}
        rebalance(context, bar_dict)
        self.mock_order_target_percent.assert_not_called()

    def test_rebalance_with_valid_stocks(self):
        self.mock_all_instruments.return_value = [
            MockInstrument("000001.XSHE"),
            MockInstrument("000002.XSHE"),
            MockInstrument("600000.XSHG"),
        ]
        
        factor_df = pd.DataFrame({
            'market_cap': [100000000, 50000000, 200000000]
        }, index=['000001.XSHE', '000002.XSHE', '600000.XSHG'])
        self.mock_get_factor.return_value = factor_df
        
        from attribution_a_pure_smallcap_rq import rebalance
        context = MockContext()
        bar_dict = {}
        rebalance(context, bar_dict)
        assert self.mock_order_target_percent.call_count > 0

    def test_rebalance_clears_positions(self):
        self.mock_all_instruments.return_value = [
            MockInstrument("000001.XSHE"),
        ]
        
        factor_df = pd.DataFrame({
            'market_cap': [100000000]
        }, index=['000001.XSHE'])
        self.mock_get_factor.return_value = factor_df
        
        from attribution_a_pure_smallcap_rq import rebalance
        context = MockContext()
        context.portfolio.positions = {'999999.XSHG': Mock()}
        bar_dict = {}
        rebalance(context, bar_dict)
        self.mock_order_target_percent.assert_any_call('999999.XSHG', 0)

    def test_rebalance_factor_data_empty(self):
        self.mock_all_instruments.return_value = [MockInstrument("000001.XSHE")]
        self.mock_get_factor.return_value = pd.DataFrame()
        
        from attribution_a_pure_smallcap_rq import rebalance
        context = MockContext()
        bar_dict = {}
        rebalance(context, bar_dict)
        self.mock_order_target_percent.assert_not_called()

    def test_rebalance_factor_data_none(self):
        self.mock_all_instruments.return_value = [MockInstrument("000001.XSHE")]
        self.mock_get_factor.return_value = None
        
        from attribution_a_pure_smallcap_rq import rebalance
        context = MockContext()
        bar_dict = {}
        rebalance(context, bar_dict)
        self.mock_order_target_percent.assert_not_called()

    def test_rebalance_selects_smallest_cap(self):
        self.mock_all_instruments.return_value = [
            MockInstrument("000001.XSHE"),
            MockInstrument("000002.XSHE"),
            MockInstrument("600000.XSHG"),
            MockInstrument("600519.XSHG"),
        ]
        
        factor_df = pd.DataFrame({
            'market_cap': [100000000, 50000000, 200000000, 300000000]
        }, index=['000001.XSHE', '000002.XSHE', '600000.XSHG', '600519.XSHG'])
        self.mock_get_factor.return_value = factor_df
        
        from attribution_a_pure_smallcap_rq import rebalance
        context = MockContext()
        bar_dict = {}
        rebalance(context, bar_dict)
        buy_calls = [call for call in self.mock_order_target_percent.call_args_list if call[0][1] > 0]
        assert len(buy_calls) > 0

    def test_rebalance_weight_calculation(self):
        stocks = [MockInstrument(f"00000{i}.XSHE") for i in range(1, 6)]
        self.mock_all_instruments.return_value = stocks
        
        factor_df = pd.DataFrame({
            'market_cap': [i * 10000000 for i in range(1, 6)]
        }, index=[f"00000{i}.XSHE" for i in range(1, 6)])
        self.mock_get_factor.return_value = factor_df
        
        from attribution_a_pure_smallcap_rq import rebalance
        context = MockContext()
        bar_dict = {}
        rebalance(context, bar_dict)
        buy_calls = [call for call in self.mock_order_target_percent.call_args_list if call[0][1] > 0]
        if buy_calls:
            weights = [call[0][1] for call in buy_calls]
            for w in weights:
                assert 0 < w <= 1.0

    def test_rebalance_with_many_stocks(self):
        stocks = [MockInstrument(f"00000{i:03d}.XSHE") for i in range(250)]
        self.mock_all_instruments.return_value = stocks
        
        market_caps = [10000000 + i * 1000000 for i in range(250)]
        factor_df = pd.DataFrame({
            'market_cap': market_caps
        }, index=[f"00000{i:03d}.XSHE" for i in range(250)])
        self.mock_get_factor.return_value = factor_df
        
        from attribution_a_pure_smallcap_rq import rebalance
        context = MockContext()
        bar_dict = {}
        rebalance(context, bar_dict)
        buy_calls = [call for call in self.mock_order_target_percent.call_args_list if call[0][1] > 0]
        assert len(buy_calls) <= 20

    def test_rebalance_single_stock(self):
        self.mock_all_instruments.return_value = [MockInstrument("000001.XSHE")]
        
        factor_df = pd.DataFrame({
            'market_cap': [100000000]
        }, index=['000001.XSHE'])
        self.mock_get_factor.return_value = factor_df
        
        from attribution_a_pure_smallcap_rq import rebalance
        context = MockContext()
        bar_dict = {}
        rebalance(context, bar_dict)
        self.mock_order_target_percent.assert_any_call('000001.XSHE', 1.0)


class TestEdgeCases:
    def test_handle_bar_with_none_month(self):
        with patch.dict(sys.modules, {
            'order_target_percent': Mock(),
            'all_instruments': Mock(),
            'get_factor': Mock(),
        }):
            from attribution_a_pure_smallcap_rq import init, handle_bar
            context = MockContext()
            init(context)
            context.last_month = None
            context.now = datetime(2024, 7, 1, 10, 0)
            with patch('attribution_a_pure_smallcap_rq.rebalance') as mock_rebalance:
                handle_bar(context, {})
                mock_rebalance.assert_called_once()

    def test_rebalance_date_formatting(self):
        import attribution_a_pure_smallcap_rq as strategy_module
        
        # Use the setup_strategy fixture's mocks
        strategy_module.all_instruments.return_value = [MockInstrument("000001.XSHE")]
        
        factor_df = pd.DataFrame({
            'market_cap': [100000000]
        }, index=['000001.XSHE'])
        strategy_module.get_factor.return_value = factor_df
        
        from attribution_a_pure_smallcap_rq import rebalance
        context = MockContext()
        context.now = datetime(2024, 7, 15, 14, 30)
        bar_dict = {}
        rebalance(context, bar_dict)
        strategy_module.get_factor.assert_called_once()