"""
Autonomous Self-Learning AI Engine for Gold (XAUUSD) Algorithmic Trading.
Modular, plug-and-play Python module with:
- Multi-timeframe OHLCV ingestion (MetaTrader5 with yfinance GC=F fallback)
- Macro correlation ingestion (DXY, ^TNX) & RSS news sentiment
- SQLite memory (gold_ai_memory.db) + Autonomous Evaluator
- Online Learning (river if available, with built-in incremental SGD fallback)
- ATR volatility & session/news blackout filters
"""

import json
import math
import sqlite3
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple


class OnlineGoldModel:
    """Online learning binary classifier (uses `river` if installed, else incremental SGD)."""

    def __init__(self):
        self._river_model = None
        self._weights: Dict[str, float] = {}
        self._bias: float = 0.0
        self._lr: float = 0.05
        try:
            from river import linear_model, preprocessing  # type: ignore

            self._river_model = preprocessing.StandardScaler() | linear_model.LogisticRegression()
        except ImportError:
            self._river_model = None

    def predict_proba(self, features: Dict[str, float]) -> float:
        if self._river_model is not None:
            proba = self._river_model.predict_proba_one(features)
            return float(proba.get(1, 0.5))
        z = self._bias + sum(self._weights.get(k, 0.0) * v for k, v in features.items())
        z = max(-20.0, min(20.0, z))
        return 1.0 / (1.0 + math.exp(-z))

    def learn_one(self, features: Dict[str, float], target: int) -> None:
        if self._river_model is not None:
            self._river_model.learn_one(features, target)
            return
        pred = self.predict_proba(features)
        err = float(target) - pred
        self._bias += self._lr * err
        for k, v in features.items():
            self._weights[k] = self._weights.get(k, 0.0) + self._lr * err * v


class GoldAutonomousBrain:
    """Plug-and-play Autonomous Self-Learning AI Brain for XAUUSD."""

    HIGH_IMPACT_KEYWORDS = (
        "nfp", "cpi", "fomc", "fed", "powell", "inflation",
        "interest rate", "payroll", "geopolitical", "war", "tariff",
    )

    def __init__(self, db_path: str = "gold_ai_memory.db", symbol: str = "XAUUSD"):
        self.db_path = db_path
        self.symbol = symbol
        self.model = OnlineGoldModel()
        self._init_db()
        self._warmup_model_from_db()

    def _init_db(self) -> None:
        with sqlite3.connect(self.db_path) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS signals (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp TEXT NOT NULL,
                    action TEXT NOT NULL,
                    entry_price REAL NOT NULL,
                    sl REAL NOT NULL,
                    tp REAL NOT NULL,
                    confidence REAL NOT NULL,
                    market_regime TEXT NOT NULL,
                    sentiment_score REAL NOT NULL,
                    features_json TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'OPEN',
                    outcome_pnl REAL DEFAULT 0.0,
                    evaluated_at TEXT
                )
                """
            )
            conn.commit()

    def _warmup_model_from_db(self) -> None:
        with sqlite3.connect(self.db_path) as conn:
            rows = conn.execute(
                "SELECT features_json, status FROM signals WHERE status IN ('WIN', 'LOSS')"
            ).fetchall()
        for features_json, status in rows:
            try:
                features = json.loads(features_json)
                self.model.learn_one(features, 1 if status == "WIN" else 0)
            except Exception:
                continue

    # ------------------------------------------------------------------
    # 1. Data Ingestion (MT5 / yfinance + Macro DXY/^TNX + RSS Sentiment)
    # ------------------------------------------------------------------
    def _fetch_ohlcv(self, timeframe: str = "H1", bars: int = 120) -> List[Dict[str, float]]:
        try:
            import MetaTrader5 as mt5  # type: ignore

            tf_map = {
                "M15": mt5.TIMEFRAME_M15,
                "H1": mt5.TIMEFRAME_H1,
                "H4": mt5.TIMEFRAME_H4,
            }
            if mt5.initialize():
                rates = mt5.copy_rates_from_pos(self.symbol, tf_map.get(timeframe, mt5.TIMEFRAME_H1), 0, bars)
                if rates is not None and len(rates) > 0:
                    return [
                        {
                            "open": float(r["open"]),
                            "high": float(r["high"]),
                            "low": float(r["low"]),
                            "close": float(r["close"]),
                            "volume": float(r["tick_volume"]),
                        }
                        for r in rates
                    ]
        except Exception:
            pass

        try:
            import yfinance as yf  # type: ignore

            interval_map = {"M15": "15m", "H1": "1h", "H4": "1h"}
            df = yf.download("GC=F", period="1mo", interval=interval_map.get(timeframe, "1h"), progress=False)
            if df is not None and not df.empty:
                df = df.tail(bars)
                return [
                    {
                        "open": float(row["Open"]),
                        "high": float(row["High"]),
                        "low": float(row["Low"]),
                        "close": float(row["Close"]),
                        "volume": float(row.get("Volume", 0.0)),
                    }
                    for _, row in df.iterrows()
                ]
        except Exception:
            pass

        return []

    def _fetch_macro_changes(self) -> Tuple[float, float]:
        """Returns (dxy_pct_change, tnx_pct_change) over recent session."""
        dxy_chg, tnx_chg = 0.0, 0.0
        try:
            import yfinance as yf  # type: ignore

            for ticker, setter in (("DX-Y.NYB", "dxy"), ("^TNX", "tnx")):
                df = yf.download(ticker, period="5d", interval="1h", progress=False)
                if df is not None and len(df) >= 2:
                    prev_c = float(df["Close"].iloc[-2])
                    last_c = float(df["Close"].iloc[-1])
                    pct = ((last_c - prev_c) / prev_c) * 100.0 if prev_c else 0.0
                    if setter == "dxy":
                        dxy_chg = pct
                    else:
                        tnx_chg = pct
        except Exception:
            pass
        return dxy_chg, tnx_chg

    def _fetch_news_sentiment(self) -> Tuple[float, bool]:
        """Fetches RSS headlines and returns (sentiment_score [-1..1], high_impact_detected)."""
        rss_urls = [
            "https://www.investing.com/rss/news_25.rss",
            "https://feeds.finance.yahoo.com/rss/2.0/headline?s=GC=F&region=US&lang=en-US",
        ]
        bullish_words = ("surge", "rally", "safe haven", "cut", "dovish", "drop", "weak dollar")
        bearish_words = ("hawkish", "hike", "strong dollar", "selloff", "tumble", "yields rise")
        score = 0.0
        high_impact = False
        hits = 0

        for url in rss_urls:
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(req, timeout=4) as resp:
                    xml_data = resp.read()
                root = ET.fromstring(xml_data)
                for item in root.findall(".//item")[:15]:
                    title = (item.findtext("title") or "").lower()
                    if any(k in title for k in self.HIGH_IMPACT_KEYWORDS):
                        high_impact = True
                    if any(w in title for w in bullish_words):
                        score += 1.0
                        hits += 1
                    elif any(w in title for w in bearish_words):
                        score -= 1.0
                        hits += 1
            except Exception:
                continue

        normalized = max(-1.0, min(1.0, score / max(1, hits)))
        return normalized, high_impact

    # ------------------------------------------------------------------
    # 2. Technicals, ATR Volatility & Session Filters
    # ------------------------------------------------------------------
    @staticmethod
    def _ema(values: List[float], period: int) -> float:
        if not values:
            return 0.0
        k = 2.0 / (period + 1)
        ema = values[0]
        for v in values[1:]:
            ema = v * k + ema * (1.0 - k)
        return ema

    @staticmethod
    def _atr(candles: List[Dict[str, float]], period: int = 14) -> float:
        if len(candles) < period + 1:
            return 5.0
        trs = []
        for i in range(1, len(candles)):
            h, l, pc = candles[i]["high"], candles[i]["low"], candles[i - 1]["close"]
            trs.append(max(h - l, abs(h - pc), abs(l - pc)))
        return sum(trs[-period:]) / period

    def _is_london_ny_overlap(self) -> bool:
        hour_utc = datetime.now(timezone.utc).hour
        return 13 <= hour_utc <= 16

    # ------------------------------------------------------------------
    # 3. Autonomous Evaluator & Online Learning
    # ------------------------------------------------------------------
    def learn_and_update(self) -> Dict[str, int]:
        """Checks OPEN signals against recent XAUUSD highs/lows and updates model weights."""
        candles = self._fetch_ohlcv("M15", bars=96)
        if not candles:
            return {"evaluated": 0, "wins": 0, "losses": 0}

        recent_high = max(c["high"] for c in candles[-16:])
        recent_low = min(c["low"] for c in candles[-16:])
        evaluated, wins, losses = 0, 0, 0

        with sqlite3.connect(self.db_path) as conn:
            open_rows = conn.execute(
                "SELECT id, action, entry_price, sl, tp, features_json FROM signals WHERE status = 'OPEN'"
            ).fetchall()

            for sig_id, action, entry, sl, tp, features_json in open_rows:
                new_status = None
                pnl = 0.0
                if action == "BUY":
                    if recent_low <= sl:
                        new_status, pnl = "LOSS", sl - entry
                    elif recent_high >= tp:
                        new_status, pnl = "WIN", tp - entry
                elif action == "SELL":
                    if recent_high >= sl:
                        new_status, pnl = "LOSS", entry - sl
                    elif recent_low <= tp:
                        new_status, pnl = "WIN", entry - tp

                if new_status:
                    evaluated += 1
                    if new_status == "WIN":
                        wins += 1
                    else:
                        losses += 1
                    try:
                        self.model.learn_one(json.loads(features_json), 1 if new_status == "WIN" else 0)
                    except Exception:
                        pass
                    conn.execute(
                        "UPDATE signals SET status = ?, outcome_pnl = ?, evaluated_at = ? WHERE id = ?",
                        (new_status, pnl, datetime.now(timezone.utc).isoformat(), sig_id),
                    )
            conn.commit()

        return {"evaluated": evaluated, "wins": wins, "losses": losses}

    # ------------------------------------------------------------------
    # 4. Public Signal Interface
    # ------------------------------------------------------------------
    def get_signal(self) -> Dict[str, Any]:
        """Generates a structured XAUUSD trading signal and logs it to SQLite."""
        h1 = self._fetch_ohlcv("H1", bars=100)
        h4 = self._fetch_ohlcv("H4", bars=60)
        if len(h1) < 50:
            return {
                "action": "HOLD",
                "confidence": 0.0,
                "entry": 0.0,
                "sl": 0.0,
                "tp": 0.0,
                "reason": "Insufficient XAUUSD market data",
            }

        closes_h1 = [c["close"] for c in h1]
        closes_h4 = [c["close"] for c in h4] if len(h4) >= 50 else closes_h1
        price = closes_h1[-1]
        ema20_h1 = self._ema(closes_h1[-50:], 20)
        ema50_h1 = self._ema(closes_h1[-60:], 50)
        ema20_h4 = self._ema(closes_h4[-50:], 20)
        atr = self._atr(h1, 14)

        dxy_chg, tnx_chg = self._fetch_macro_changes()
        sentiment, high_impact_news = self._fetch_news_sentiment()

        features = {
            "ema_diff_h1": (ema20_h1 - ema50_h1) / max(1.0, atr),
            "price_vs_ema20_h4": (price - ema20_h4) / max(1.0, atr),
            "dxy_chg": -dxy_chg,
            "tnx_chg": -tnx_chg,
            "sentiment": sentiment,
        }

        bull_bias = ema20_h1 > ema50_h1 and price >= ema20_h1
        bear_bias = ema20_h1 < ema50_h1 and price <= ema20_h1

        model_prob = self.model.predict_proba(features)
        confidence = round(min(0.95, max(0.35, 0.5 * model_prob + 0.5 * (0.75 if (bull_bias or bear_bias) else 0.45))), 2)

        if high_impact_news:
            confidence = round(max(0.25, confidence - 0.15), 2)
        if self._is_london_ny_overlap():
            confidence = round(min(0.95, confidence + 0.05), 2)

        action = "HOLD"
        if confidence >= 0.62:
            if bull_bias and dxy_chg <= 0.15:
                action = "BUY"
            elif bear_bias and dxy_chg >= -0.15:
                action = "SELL"

        sl_dist = max(atr * 1.5, 4.0)
        tp_dist = sl_dist * 2.0
        sl = round(price - sl_dist if action == "BUY" else price + sl_dist, 2)
        tp = round(price + tp_dist if action == "BUY" else price - tp_dist, 2)
        regime = "HIGH_VOL_NEWS" if high_impact_news else ("TRENDING" if (bull_bias or bear_bias) else "RANGING")
        reason = f"H1 {'bullish' if bull_bias else 'bearish' if bear_bias else 'neutral'} | DXY {dxy_chg:+.2f}% | TNX {tnx_chg:+.2f}% | Sent {sentiment:+.2f}"

        if action in ("BUY", "SELL"):
            with sqlite3.connect(self.db_path) as conn:
                conn.execute(
                    """
                    INSERT INTO signals (timestamp, action, entry_price, sl, tp, confidence, market_regime, sentiment_score, features_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        datetime.now(timezone.utc).isoformat(),
                        action,
                        round(price, 2),
                        sl,
                        tp,
                        confidence,
                        regime,
                        sentiment,
                        json.dumps(features),
                    ),
                )
                conn.commit()

        return {
            "action": action,
            "confidence": confidence,
            "entry": round(price, 2),
            "sl": sl if action != "HOLD" else 0.0,
            "tp": tp if action != "HOLD" else 0.0,
            "reason": reason,
        }


if __name__ == "__main__":
    brain = GoldAutonomousBrain()
    while True:
        eval_stats = brain.learn_and_update()
        signal = brain.get_signal()
        print(f"[{datetime.now().strftime('%H:%M:%S')}] Eval={eval_stats} | Signal={signal}")
        time.sleep(60)
