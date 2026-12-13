import hashlib
import json
import math
import os
import re
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock
from urllib.parse import parse_qs, urlparse


HOST = "127.0.0.1"
PORT = 8765
ALLOWED_ORIGINS = {
    "http://127.0.0.1:8080",
    "http://localhost:8080",
    "https://boichart.com",
    "https://www.boichart.com",
}
TIMEFRAME_NAMES = {"M1", "M5", "M15", "H1", "H4", "D1", "W1"}
SYMBOL_PATTERN = re.compile(r"^[A-Za-z0-9._-]{1,32}$")
MAX_HISTORY_DAYS = 90
_mt5 = None
_initialized = False
_mt5_lock = Lock()


class FeedError(Exception):
    pass


def get_mt5():
    global _mt5, _initialized
    if _mt5 is None:
        try:
            import MetaTrader5
        except ImportError as exc:
            raise FeedError(
                "MetaTrader5 package is missing. Run setup_mt5_feed.bat first."
            ) from exc
        _mt5 = MetaTrader5

    if not _initialized:
        if not _mt5.initialize():
            raise FeedError(
                f"Could not connect to MetaTrader 5: {_mt5.last_error()}. "
                "Open MetaTrader 5 and sign in to the intended broker account."
            )
        _initialized = True

    account = _mt5.account_info()
    if account is None:
        _mt5.shutdown()
        _initialized = False
        raise FeedError("No MT5 account is logged in. Sign in to the intended broker account first.")
    account_mode = {
        _mt5.ACCOUNT_TRADE_MODE_DEMO: "DEMO",
        _mt5.ACCOUNT_TRADE_MODE_CONTEST: "CONTEST",
        _mt5.ACCOUNT_TRADE_MODE_REAL: "REAL",
    }.get(account.trade_mode, "UNKNOWN")
    server_name = str(account.server or "MetaTrader 5")
    account_login = getattr(account, "login", None)
    account_key = ""
    if account_login is not None:
        account_identity = f"{server_name}\0{account.trade_mode}\0{account_login}"
        account_key = hashlib.sha256(account_identity.encode("utf-8")).hexdigest()[:16]
    return (
        _mt5,
        server_name,
        account_mode,
        str(account.currency or ""),
        account_key,
    )


def positive_finite_or_none(value):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) and number > 0 else None


def resolve_symbol(mt5, requested_symbol):
    env_name = f"MT5_SYMBOL_{requested_symbol.upper()}"
    configured_symbol = os.environ.get(env_name)
    if configured_symbol:
        info = mt5.symbol_info(configured_symbol)
        if info is None:
            raise FeedError(
                f"{env_name} points to unknown MT5 symbol {configured_symbol!r}."
            )
        return info

    info = mt5.symbol_info(requested_symbol)
    if info is not None:
        return info

    matches = mt5.symbols_get(f"{requested_symbol}*") or ()
    names = sorted({item.name for item in matches})
    if len(names) == 1:
        info = mt5.symbol_info(names[0])
        if info is not None:
            return info
    if names:
        raise FeedError(
            f"Multiple MT5 symbols match {requested_symbol}: {', '.join(names[:8])}. "
            f"Set {env_name} to the exact broker symbol."
        )
    raise FeedError(
        f"MT5 symbol {requested_symbol} was not found. Check the symbol name in the MT5 terminal."
    )


def get_candle_data(requested_symbol, timeframe_name, limit):
    mt5, server_name, account_mode, account_currency, account_key = get_mt5()
    timeframes = {
        "M1": mt5.TIMEFRAME_M1,
        "M5": mt5.TIMEFRAME_M5,
        "M15": mt5.TIMEFRAME_M15,
        "H1": mt5.TIMEFRAME_H1,
        "H4": mt5.TIMEFRAME_H4,
        "D1": mt5.TIMEFRAME_D1,
        "W1": mt5.TIMEFRAME_W1,
    }
    symbol_info = resolve_symbol(mt5, requested_symbol)
    if not mt5.symbol_select(symbol_info.name, True):
        raise FeedError(
            f"Could not select MT5 symbol {symbol_info.name}: {mt5.last_error()}."
        )

    tick = mt5.symbol_info_tick(symbol_info.name)
    if (
        tick is None
        or not math.isfinite(float(tick.bid))
        or not math.isfinite(float(tick.ask))
        or tick.bid <= 0
        or tick.ask <= 0
        or tick.ask < tick.bid
    ):
        raise FeedError(
            f"No valid bid/ask quote is available for {symbol_info.name}: {mt5.last_error()}."
        )
    tick_time_ms = int(getattr(tick, "time_msc", 0) or 0)
    tick_time = tick_time_ms // 1000 if tick_time_ms > 0 else int(tick.time)
    if tick_time <= 0:
        raise FeedError(f"MT5 returned an invalid tick timestamp for {symbol_info.name}.")

    rates = mt5.copy_rates_from_pos(
        symbol_info.name,
        timeframes[timeframe_name],
        0,
        limit,
    )
    if rates is None or len(rates) < 55:
        raise FeedError(
            f"MT5 returned fewer than 55 {timeframe_name} candles for {symbol_info.name}: "
            f"{mt5.last_error()}."
        )

    candles = []
    for rate in sorted(rates, key=lambda item: int(item["time"])):
        candle = {
            "time": int(rate["time"]),
            "open": float(rate["open"]),
            "high": float(rate["high"]),
            "low": float(rate["low"]),
            "close": float(rate["close"]),
            "volume": int(rate["tick_volume"]),
        }
        if not all(
            math.isfinite(value)
            for value in (candle["open"], candle["high"], candle["low"], candle["close"])
        ) or candle["high"] < candle["low"]:
            raise FeedError("MT5 returned a candle with an invalid price.")
        candles.append(candle)

    daily_rates = mt5.copy_rates_from_pos(
        symbol_info.name,
        mt5.TIMEFRAME_D1,
        0,
        1,
    )
    if daily_rates is None or not len(daily_rates):
        raise FeedError(f"MT5 did not return a daily open for {symbol_info.name}.")
    day_open = float(daily_rates[0]["open"])
    if not math.isfinite(day_open) or day_open <= 0:
        raise FeedError(f"MT5 returned an invalid daily open for {symbol_info.name}.")

    return {
        "source": "MetaTrader 5",
        "server": server_name,
        "accountMode": account_mode,
        "accountCurrency": account_currency,
        "accountKey": account_key,
        "requestedSymbol": requested_symbol,
        "symbol": symbol_info.name,
        "digits": int(symbol_info.digits),
        "tickSize": positive_finite_or_none(getattr(symbol_info, "trade_tick_size", None)),
        "tickValueLoss": positive_finite_or_none(
            getattr(symbol_info, "trade_tick_value_loss", None)
        ),
        "volumeMin": positive_finite_or_none(getattr(symbol_info, "volume_min", None)),
        "volumeMax": positive_finite_or_none(getattr(symbol_info, "volume_max", None)),
        "volumeStep": positive_finite_or_none(getattr(symbol_info, "volume_step", None)),
        "bid": float(tick.bid),
        "ask": float(tick.ask),
        "spread": float(tick.ask - tick.bid),
        "tickTime": tick_time,
        "dayOpen": day_open,
        "timeframe": timeframe_name,
        "candles": candles,
    }


def finite_deal_value(deal, field, default=None):
    value = getattr(deal, field, default)
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise FeedError(f"MT5 returned an invalid {field} value in deal history.")
    if not math.isfinite(number):
        raise FeedError(f"MT5 returned a non-finite {field} value in deal history.")
    return number


def get_closed_positions(requested_symbol, start_time, end_time):
    mt5, server_name, account_mode, account_currency, account_key = get_mt5()
    symbol_info = resolve_symbol(mt5, requested_symbol)
    deals = mt5.history_deals_get(
        start_time,
        end_time,
        group=f"*{symbol_info.name}*",
    )
    if deals is None:
        raise FeedError(
            f"MT5 could not read deal history for {symbol_info.name}: {mt5.last_error()}."
        )

    positions = {}
    supported_entries = {
        mt5.DEAL_ENTRY_IN,
        mt5.DEAL_ENTRY_OUT,
        mt5.DEAL_ENTRY_OUT_BY,
    }
    for deal in deals:
        if str(getattr(deal, "symbol", "")) != symbol_info.name:
            continue
        try:
            position_id = int(deal.position_id)
            entry_type = int(deal.entry)
        except (AttributeError, TypeError, ValueError):
            raise FeedError("MT5 returned an invalid deal identity in history.")
        if position_id <= 0:
            continue

        position = positions.setdefault(
            str(position_id),
            {"deals": [], "unsupported": False},
        )
        if entry_type == mt5.DEAL_ENTRY_INOUT:
            position["unsupported"] = True
        elif entry_type in supported_entries:
            position["deals"].append(deal)

    closed_positions = []
    for position_id, position in positions.items():
        if position["unsupported"]:
            continue
        entries = [
            deal for deal in position["deals"]
            if int(deal.entry) == mt5.DEAL_ENTRY_IN
        ]
        exits = [
            deal for deal in position["deals"]
            if int(deal.entry) in (mt5.DEAL_ENTRY_OUT, mt5.DEAL_ENTRY_OUT_BY)
        ]
        entry_trades = [
            deal for deal in entries if finite_deal_value(deal, "volume") > 0
        ]
        exit_trades = [
            deal for deal in exits if finite_deal_value(deal, "volume") > 0
        ]
        if not entry_trades or not exit_trades:
            continue

        entry_types = {int(deal.type) for deal in entry_trades}
        if len(entry_types) != 1:
            continue
        side_type = next(iter(entry_types))
        if side_type == mt5.DEAL_TYPE_BUY:
            side = "BUY"
            expected_exit_type = mt5.DEAL_TYPE_SELL
        elif side_type == mt5.DEAL_TYPE_SELL:
            side = "SELL"
            expected_exit_type = mt5.DEAL_TYPE_BUY
        else:
            continue
        if any(int(deal.type) != expected_exit_type for deal in exit_trades):
            continue

        entry_volume = sum(finite_deal_value(deal, "volume") for deal in entry_trades)
        exit_volume = sum(finite_deal_value(deal, "volume") for deal in exit_trades)
        if entry_volume <= 0 or not math.isclose(
            entry_volume,
            exit_volume,
            rel_tol=1e-7,
            abs_tol=1e-8,
        ):
            continue

        entry_price = sum(
            finite_deal_value(deal, "price") * finite_deal_value(deal, "volume")
            for deal in entry_trades
        ) / entry_volume
        exit_price = sum(
            finite_deal_value(deal, "price") * finite_deal_value(deal, "volume")
            for deal in exit_trades
        ) / exit_volume
        all_deals = position["deals"]
        entry_times = [
            int(getattr(deal, "time_msc", 0) or int(deal.time) * 1000)
            for deal in entry_trades
        ]
        exit_times = [
            int(getattr(deal, "time_msc", 0) or int(deal.time) * 1000)
            for deal in exit_trades
        ]
        entry_time = min(entry_times)
        exit_time = max(exit_times)
        if exit_time < entry_time:
            continue

        net_profit = sum(
            finite_deal_value(deal, "profit") +
            finite_deal_value(deal, "commission") +
            finite_deal_value(deal, "swap") +
            finite_deal_value(deal, "fee", 0)
            for deal in all_deals
        )
        closed_positions.append({
            "positionId": position_id,
            "symbol": symbol_info.name,
            "side": side,
            "entryTime": entry_time / 1000,
            "exitTime": exit_time / 1000,
            "volume": entry_volume,
            "entryPrice": entry_price,
            "exitPrice": exit_price,
            "netProfit": net_profit,
        })

    closed_positions.sort(key=lambda position: position["exitTime"], reverse=True)
    return {
        "source": "MetaTrader 5",
        "server": server_name,
        "accountMode": account_mode,
        "accountCurrency": account_currency,
        "accountKey": account_key,
        "requestedSymbol": requested_symbol,
        "symbol": symbol_info.name,
        "from": start_time,
        "to": end_time,
        "positions": closed_positions,
    }


class FeedHandler(BaseHTTPRequestHandler):
    server_version = "LocalMT5Feed/1.0"

    def send_json(self, status, payload):
        body = json.dumps(payload, separators=(",", ":"), allow_nan=False).encode("utf-8")
        self.send_response(status)
        origin = self.headers.get("Origin")
        if origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        host = self.headers.get("Host", "")
        if host not in {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}:
            self.send_json(403, {"error": "Host is not allowed."})
            return

        origin = self.headers.get("Origin")
        if origin and origin not in ALLOWED_ORIGINS:
            self.send_json(403, {"error": "Origin is not allowed."})
            return
        self.send_response(204)
        if origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def do_GET(self):
        host = self.headers.get("Host", "")
        if host not in {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}:
            self.send_json(403, {"error": "Host is not allowed."})
            return

        origin = self.headers.get("Origin")
        if origin and origin not in ALLOWED_ORIGINS:
            self.send_json(403, {"error": "Origin is not allowed."})
            return

        parsed = urlparse(self.path)
        if parsed.path == "/health":
            self.send_json(200, {"status": "ok", "service": "local-mt5-feed"})
            return
        if parsed.path != "/api/mt5/candles":
            if parsed.path != "/api/mt5/closed-positions":
                self.send_json(404, {"error": "Endpoint not found."})
                return

            query = parse_qs(parsed.query)
            symbol = query.get("symbol", [""])[0]
            try:
                start_time = int(query.get("from", [""])[0])
                end_time = int(query.get("to", [""])[0])
            except ValueError:
                self.send_json(400, {"error": "from and to must be Unix timestamps in seconds."})
                return

            now = int(time.time())
            if (
                not SYMBOL_PATTERN.fullmatch(symbol)
                or start_time <= 0
                or end_time <= start_time
                or end_time > now + 60
                or end_time - start_time > MAX_HISTORY_DAYS * 24 * 60 * 60
            ):
                self.send_json(400, {
                    "error": f"Provide a valid symbol and a time range no longer than {MAX_HISTORY_DAYS} days."
                })
                return

            try:
                with _mt5_lock:
                    payload = get_closed_positions(symbol, start_time, end_time)
            except FeedError as exc:
                self.send_json(503, {"error": str(exc)})
                return
            self.send_json(200, payload)
            return

        query = parse_qs(parsed.query)
        symbol = query.get("symbol", [""])[0]
        timeframe = query.get("timeframe", [""])[0]
        try:
            limit = int(query.get("limit", ["300"])[0])
        except ValueError:
            self.send_json(400, {"error": "limit must be an integer."})
            return

        if not SYMBOL_PATTERN.fullmatch(symbol):
            self.send_json(400, {"error": "A valid symbol is required."})
            return
        if timeframe not in TIMEFRAME_NAMES:
            self.send_json(400, {"error": "Unsupported timeframe."})
            return
        if limit < 55 or limit > 1000:
            self.send_json(400, {"error": "limit must be between 55 and 1000."})
            return

        try:
            with _mt5_lock:
                payload = get_candle_data(symbol, timeframe, limit)
        except FeedError as exc:
            self.send_json(503, {"error": str(exc)})
            return
        self.send_json(200, payload)

    def log_message(self, format_string, *args):
        print(f"[MT5 feed] {self.address_string()} - {format_string % args}")


def main():
    server = ThreadingHTTPServer((HOST, PORT), FeedHandler)
    print(f"Read-only MT5 feed listening at http://{HOST}:{PORT}")
    print("No orders are sent. Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping the local MT5 feed.")
    finally:
        server.server_close()
        if _mt5 is not None and _initialized:
            _mt5.shutdown()


if __name__ == "__main__":
    main()
