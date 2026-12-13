# MetaTrader 5 market data

This project reads market data from the currently logged-in MT5 terminal through a local,
read-only Python bridge. It does not place or manage orders.

## Setup

1. Install MetaTrader 5 from the broker you intend to use, sign in, and keep
   the terminal open.
2. Run `setup_mt5_feed.bat` once.
3. Run `start_mt5_feed.bat` and leave its window open.
4. Open the chart at `http://127.0.0.1:8080/chart.html` and select **Connect MT5**.

The bridge binds to `127.0.0.1` only and accepts browser requests from the local
chart origin and `https://boichart.com` / `https://www.boichart.com`. Pages at
those origins can read the quotes and closed-position history exposed by the
local bridge. Keep the bridge running only when you want to use MT5 data.
Login details stay in MetaTrader 5 and are never requested by this project.

The chart's `XAUUSD` is mapped to `XAUUSDm` by default. Check the displayed MT5
server and account mode to confirm the terminal is connected to the intended broker.
The chart identifies DEMO and REAL accounts separately.
If you want a different broker symbol, set its exact name before starting the
bridge, for example:

```bat
set MT5_SYMBOL_XAUUSD=XAUUSD247m
start_mt5_feed.bat
```

The chart displays the active symbol's MT5 candles and bid/ask quote. Other
watchlist symbols are not live unless selected and successfully loaded from MT5.
Quotes older than two minutes are marked stale and new signals are paused until
a fresh tick arrives. If the bridge connection is lost, the chart keeps the last
MT5 data visible, offers a reconnect action, and does not fall back to simulated
prices.
The indicator and backtest results are analytical only; no trade execution is
available.
The MT5 study loads up to 1,000 candles. Backtests use a chronological 70/30
split, model half the position closing at TP1 and half at TP2, apply a 20-bar
maximum hold, and conservatively assume the stop is hit first if a candle could
hit both stop and target. Spread is modeled, but commission and slippage are not.
Win-rate and performance metrics are withheld for a split with fewer than 10
closed trades; small samples are not reliable evidence of future performance.
The position-size calculator uses the selected MT5 symbol's tick size, loss tick
value, and volume limits. If MT5 does not provide complete valid specifications,
the calculator will not estimate a lot size. Enter account balance, risk
percentage, entry, and stop manually; the estimate excludes commission and
slippage and does not place orders.
Restart the local feed process after updating its Python code so it serves the
new broker metadata and read-only deal-history endpoint.

## Journal and replay

The **Journal** tab stores confirmed live/demo signals in this browser's local
storage. Outcomes are entered manually and are not verified against broker
trades. Replay signals are intentionally excluded from automatic journaling.
Export a CSV if you want a separate backup.

After connecting MT5, **Sync MT5** reads closed positions for the selected symbol
from the last 30 or 90 days. The local bridge only reads history; it does not
place or change orders. A possible signal match requires the same account,
broker symbol, direction, and entry within three chart bars. Review and confirm
each link yourself; manual Journal outcomes are never overwritten. Linked P/L
uses the profit, commission, swap, and fee reported for the position's deals.
The summary only includes trades you confirmed linking and keeps MT5 accounts
separate. Old journal entries without account identity can only be linked after
you review them in the currently connected account.

**Replay** uses only the candle history currently loaded for the selected chart.
It pauses live/demo updates, analyzes the visible historical candles without
future bars, hides the live quote buttons, and suppresses alerts. Exiting replay
restores the chart and its previous feed state.
