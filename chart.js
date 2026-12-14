document.addEventListener('DOMContentLoaded', () => {
  const chartContainer = document.getElementById('chartContainer');
  const overlay = document.getElementById('overlayCanvas');
  const octx = overlay.getContext('2d');
  const stage = document.getElementById('chartStage');
  const flyoutEl = document.getElementById('toolFlyout');

  const SYMBOLS = [
    { symbol: 'XAUUSD', name: 'Gold Spot / U.S. Dollar', broker: 'Demo Sim', price: 3731.37, chg: 48.24, pct: 1.31, decimals: 2, spread: 0.25, vol: 9.5 },
    { symbol: 'EURUSD', name: 'Euro / U.S. Dollar', broker: 'Demo Sim', price: 1.0842, chg: -0.002, pct: -0.18, decimals: 4, spread: 0.0001, vol: 0.0018 },
    { symbol: 'BTCUSD', name: 'Bitcoin / U.S. Dollar', broker: 'Demo Sim', price: 98420.5, chg: 2354.2, pct: 2.45, decimals: 1, spread: 12.5, vol: 520 },
    { symbol: 'US500', name: 'S&P 500 Index CFD', broker: 'Demo Sim', price: 6042.1, chg: 38.4, pct: 0.64, decimals: 2, spread: 0.4, vol: 14 },
    { symbol: 'NVDA', name: 'NVIDIA Corporation', broker: 'Demo Sim', price: 142.85, chg: 4.32, pct: 3.12, decimals: 2, spread: 0.04, vol: 1.8 },
    { symbol: 'GBPUSD', name: 'British Pound / U.S. Dollar', broker: 'Demo Sim', price: 1.269, chg: 0.0028, pct: 0.22, decimals: 4, spread: 0.0002, vol: 0.002 }
  ];
  const DEMO_SYMBOLS = SYMBOLS.map((symbol) => ({ ...symbol }));

  // Crisp inline SVG icon helper for flyout items
  const svgIco = (path) =>
    `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;

  const TOOL_MENUS = {
    cursors: {
      footerToggle: 'Values tooltip on long press',
      sections: [
        {
          items: [
            { id: 'cross', label: 'Cross', icon: svgIco('<path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>') },
            { id: 'hcursor', label: 'Horizontal cursor', icon: svgIco('<path d="M3 12h6M15 12h6"/>') },
            { id: 'vcursor', label: 'Vertical cursor', icon: svgIco('<path d="M12 3v6M12 15v6"/>') },
            { id: 'dot', label: 'Dot', icon: svgIco('<circle cx="12" cy="12" r="3" fill="currentColor"/>') },
            { id: 'arrow_cursor', label: 'Arrow', icon: svgIco('<path d="M5 3l14 9-7 1.5L9.5 20z"/>') },
            { id: 'demo', label: 'Demonstration', icon: svgIco('<circle cx="12" cy="12" r="8"/><path d="M10 9l6 3-6 3z"/>') },
            { id: 'magic', label: 'Magic', icon: svgIco('<path d="M15 4l5 5L8 21l-5-5z"/>') },
            { id: 'eraser', label: 'Eraser', icon: svgIco('<path d="M20 20H7l-4-4 11-11 7 7-5 8z"/>'), dividerBefore: true }
          ]
        }
      ]
    },
    lines: {
      sections: [
        {
          title: 'LINES',
          items: [
            { id: 'trendline', label: 'Trend line', icon: svgIco('<circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/><path d="M6.5 17.5L17.5 6.5"/>'), shortcut: 'Alt + T' },
            { id: 'ray', label: 'Ray', icon: svgIco('<circle cx="5" cy="19" r="2"/><path d="M6.5 17.5L20 4"/>') },
            { id: 'hline', label: 'Horizontal line', icon: svgIco('<path d="M3 12h18"/><circle cx="12" cy="12" r="2"/>'), shortcut: 'Alt + H' },
            { id: 'hray', label: 'Horizontal ray', icon: svgIco('<circle cx="5" cy="12" r="2"/><path d="M7 12h14"/>') },
            { id: 'vline', label: 'Vertical line', icon: svgIco('<path d="M12 3v18"/><circle cx="12" cy="12" r="2"/>'), shortcut: 'Alt + V' },
            { id: 'crossline', label: 'Cross line', icon: svgIco('<path d="M12 3v18M3 12h18"/>') },
            { id: 'channel', label: 'Parallel channel', icon: svgIco('<path d="M4 16L18 4M6 20L20 8"/>') }
          ]
        }
      ]
    },
    fib: {
      sections: [
        {
          items: [
            { id: 'fib', label: 'Fib retracement', icon: svgIco('<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>'), shortcut: 'Alt + F', help: true },
            { id: 'fib_ext', label: 'Trend-based fib extension', icon: svgIco('<path d="M4 18l5-8 5 4 6-8"/>'), help: true },
            { id: 'fib_channel', label: 'Fib channel', icon: svgIco('<path d="M4 17L18 5M6 20L20 8"/>'), help: true },
            { id: 'fib_time', label: 'Fib time zone', icon: svgIco('<path d="M5 4v16M9 4v16M14 4v16M20 4v16"/>'), help: true },
            { id: 'fib_fan', label: 'Fib speed resistance fan', icon: svgIco('<path d="M4 20L20 6M4 20L20 13M4 20L14 4"/>'), help: true },
            { id: 'fib_circles', label: 'Fib circles', icon: svgIco('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>'), help: true }
          ]
        },
        {
          title: 'GANN',
          items: [
            { id: 'gann_box', label: 'Gann box', icon: svgIco('<rect x="4" y="4" width="16" height="16"/><path d="M4 12h16M12 4v16"/>'), help: true },
            { id: 'gann_fan', label: 'Gann fan', icon: svgIco('<path d="M4 20L20 4M4 20L20 11M4 20L11 4"/>'), help: true }
          ]
        }
      ]
    },
    patterns: {
      sections: [
        {
          title: 'PATTERNS',
          items: [
            { id: 'xabcd', label: 'XABCD pattern', icon: svgIco('<path d="M4 17l4-9 4 5 4-8 4 10"/>'), help: true },
            { id: 'cypher', label: 'Cypher pattern', icon: svgIco('<path d="M4 15l4-7 4 6 4-9 4 11"/>'), help: true },
            { id: 'head_shoulders', label: 'Head and shoulders', icon: svgIco('<path d="M3 16l4-5 3 3 2-8 2 8 3-3 4 5"/>'), help: true },
            { id: 'abcd', label: 'ABCD pattern', icon: svgIco('<path d="M5 17l5-9 4 6 5-9"/>'), help: true }
          ]
        },
        {
          title: 'ELLIOTT WAVES',
          items: [
            { id: 'elliott_impulse', label: 'Elliott impulse wave (1·2·3·4·5)', icon: svgIco('<path d="M4 18l4-7 3 3 5-9 2 4 3-5"/>'), help: true },
            { id: 'elliott_corr', label: 'Elliott correction wave (A·B·C)', icon: svgIco('<path d="M4 8l6 9 5-5 5 7"/>'), help: true }
          ]
        },
        {
          title: 'CYCLES',
          items: [
            { id: 'cyclic_lines', label: 'Cyclic lines', icon: svgIco('<path d="M6 4v16M12 4v16M18 4v16"/>'), help: true },
            { id: 'sine_line', label: 'Sine line', icon: svgIco('<path d="M3 12c3-7 6-7 9 0s6 7 9 0"/>'), help: true }
          ]
        }
      ]
    },
    forecasting: {
      sections: [
        {
          title: 'FORECASTING',
          items: [
            { id: 'long', label: 'Long position', icon: svgIco('<path d="M4 6h16M4 12h16M4 18h16M12 12V6"/>'), help: true },
            { id: 'short', label: 'Short position', icon: svgIco('<path d="M4 6h16M4 12h16M4 18h16M12 12v6"/>'), help: true },
            { id: 'pos_forecast', label: 'Position forecast', icon: svgIco('<path d="M6 16V8M12 18V6M18 14v-4"/>'), help: true },
            { id: 'bars_pattern', label: 'Bars pattern', icon: svgIco('<path d="M5 17v-6M10 17V7M15 17v-9M20 17v-4"/>'), help: true }
          ]
        },
        {
          title: 'VOLUME-BASED',
          items: [
            { id: 'anchored_vwap', label: 'Anchored VWAP', icon: svgIco('<path d="M4 16c4-6 10-8 16-10"/>'), help: true },
            { id: 'fixed_vp', label: 'Fixed range volume profile', icon: svgIco('<path d="M4 6h8M4 10h12M4 14h6M4 18h10"/>'), help: true }
          ]
        },
        {
          title: 'MEASURERS',
          items: [
            { id: 'price_range', label: 'Price range', icon: svgIco('<path d="M4 6h16M4 18h16M12 6v12"/>'), help: true },
            { id: 'date_range', label: 'Date range', icon: svgIco('<path d="M6 4v16M18 4v16M6 12h12"/>'), help: true },
            { id: 'date_price_range', label: 'Date and price range', icon: svgIco('<rect x="4" y="4" width="16" height="16"/><path d="M12 7v10M7 12h10"/>'), help: true }
          ]
        }
      ]
    },
    shapes: {
      sections: [
        {
          title: 'BRUSHES',
          items: [
            { id: 'brush', label: 'Brush', icon: svgIco('<path d="M12 19l7-7 3 3-7 7-3-3z"/>'), help: true },
            { id: 'highlighter', label: 'Highlighter', icon: svgIco('<path d="M9 11l-6 6v3h3l6-6"/>'), help: true }
          ]
        },
        {
          title: 'ARROWS',
          items: [
            { id: 'arrow_marker', label: 'Arrow marker', icon: svgIco('<path d="M5 19L19 5M19 5h-7M19 5v7"/>'), help: true },
            { id: 'arrow_up', label: 'Arrow mark up', icon: svgIco('<path d="M12 19V5M6 11l6-6 6 6"/>'), help: true },
            { id: 'arrow_down', label: 'Arrow mark down', icon: svgIco('<path d="M12 5v14M6 13l6 6 6-6"/>'), help: true }
          ]
        },
        {
          title: 'SHAPES',
          items: [
            { id: 'rect', label: 'Rectangle', icon: svgIco('<rect x="4" y="6" width="16" height="12"/>'), shortcut: 'Alt + Shift + R', help: true },
            { id: 'circle', label: 'Circle', icon: svgIco('<circle cx="12" cy="12" r="8"/>'), help: true },
            { id: 'ellipse', label: 'Ellipse', icon: svgIco('<ellipse cx="12" cy="12" rx="9" ry="5"/>'), help: true },
            { id: 'triangle', label: 'Triangle', icon: svgIco('<path d="M12 4l9 16H3z"/>'), help: true }
          ]
        }
      ]
    },
    text: {
      sections: [
        {
          title: 'TEXT AND NOTES',
          items: [
            { id: 'text', label: 'Text', icon: svgIco('<path d="M5 6h14M12 6v13M9 19h6"/>'), help: true },
            { id: 'note', label: 'Note', icon: svgIco('<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M8 9h8M8 13h5"/>'), help: true },
            { id: 'callout', label: 'Callout', icon: svgIco('<path d="M4 5h16v11H9l-5 4z"/>'), help: true },
            { id: 'price_label', label: 'Price label', icon: svgIco('<path d="M4 7h12l4 5-4 5H4z"/>'), help: true }
          ]
        },
        {
          title: 'CONTENT',
          items: [
            { id: 'image_tool', label: 'Image', icon: svgIco('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/>'), help: true },
            { id: 'idea_tool', label: 'Idea', icon: svgIco('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11.2V16h6v-1.8A6 6 0 0 0 12 3z"/>'), help: true }
          ]
        }
      ]
    }
  };

  const CURSOR_MODES = new Set(['cross', 'hcursor', 'vcursor', 'dot', 'arrow_cursor', 'demo']);

  let currentSymbol = SYMBOLS[0];
  let currentTf = '15m';
  let candles = [];
  let isMt5Mode = false;
  let mt5AccountMode = 'UNKNOWN';
  let mt5AccountKey = '';
  let mt5ConnectionState = 'disconnected';
  let mt5TickTime = null;
  let mt5SymbolSpecs = null;
  const replayState = {
    active: false,
    source: [],
    cursor: 0,
    timer: null,
    speed: 1,
    wasSimRunning: false,
    symbolSnapshot: null,
    mt5ConnectDisabled: false,
    mt5ConnectText: '',
    mt5ConnectTitle: '',
    simSpeedDisabled: false,
    simSpeedHidden: false,
    feedLabel: '',
    visibleRange: null,
    alertButtonDisabled: false,
    rightPanelWasVisible: false
  };
  const MT5_STALE_AFTER_SECONDS = 120;
  let activeTool = 'cross';
  let drawings = [];
  let pendingPoint = null;
  let hoverPoint = null;
  let starredTools = new Set(['trendline', 'fib', 'long', 'rect']);
  let tooltipOnLongPress = true;
  let openFlyoutKey = null;

  const indicators = {
    sessions: false,
    vpvr: false,
    ema20: true,
    vol: true
  };

  // ================= CREATE LIGHTWEIGHT CHARTS INSTANCE =================
  function getChartThemeOptions() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      layout: {
        background: { type: 'solid', color: dark ? '#131722' : '#ffffff' },
        textColor: dark ? '#d1d4dc' : '#131722',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Trebuchet MS', sans-serif",
        fontSize: 11
      },
      grid: {
        vertLines: { color: dark ? '#1e222d' : '#f0f3fa', style: 1 },
        horzLines: { color: dark ? '#1e222d' : '#f0f3fa', style: 1 }
      },
      rightPriceScale: {
        borderColor: dark ? '#2a2e39' : '#e0e3eb',
        scaleMargins: { top: 0.1, bottom: 0.18 }
      },
      timeScale: {
        borderColor: dark ? '#2a2e39' : '#e0e3eb',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 24
      },
      crosshair: {
        mode: LightweightCharts.CrosshairMode.Normal,
        vertLine: { width: 1, style: 2, labelBackgroundColor: '#363a45' },
        horzLine: { width: 1, style: 2, labelBackgroundColor: '#363a45' }
      }
    };
  }

  const themeOpts = getChartThemeOptions();
  const chart = LightweightCharts.createChart(chartContainer, {
    ...themeOpts,
    layout: { ...themeOpts.layout, attributionLogo: false },
    width: stage.clientWidth,
    height: stage.clientHeight,
    handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
    handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true }
  });

  const candlestickSeries = chart.addCandlestickSeries({
    upColor: '#089981',
    downColor: '#f23645',
    borderVisible: false,
    wickUpColor: '#089981',
    wickDownColor: '#f23645'
  });

  const volumeSeries = chart.addHistogramSeries({
    priceFormat: { type: 'volume' },
    priceScaleId: ''
  });
  chart.priceScale('').applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });

  const emaSeries = chart.addLineSeries({
    color: '#089981',
    lineWidth: 1.5,
    priceLineVisible: false,
    lastValueVisible: true
  });

  // Seeded realistic data generator
  function createRng(seedStr) {
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return () => {
      h += 0x6d2b79f5;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateCandles(symObj, tf) {
    const total = 220;
    const rng = createRng(`${symObj.symbol}_${tf}`);
    const tfScale = { '1m': 0.25, '5m': 0.45, '15m': 0.7, '1h': 1, '4h': 1.7, D: 2.8, W: 4.5 }[tf] || 1;
    const stepVol = symObj.vol * tfScale;
    const stepSec = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, D: 86400, W: 604800 }[tf] || 900;
    const nowSec = Math.floor(Date.now() / 1000 / stepSec) * stepSec;

    const raw = [];
    let close = symObj.price;
    for (let i = 0; i < total; i++) {
      const drift = (rng() - 0.475) * stepVol;
      const open = close - drift;
      const high = Math.max(open, close) + rng() * stepVol * 0.7;
      const low = Math.min(open, close) - rng() * stepVol * 0.7;
      const volume = Math.round(450 + rng() * 2400);
      raw.unshift({
        time: nowSec - i * stepSec,
        open: Number(open.toFixed(symObj.decimals)),
        high: Number(high.toFixed(symObj.decimals)),
        low: Number(low.toFixed(symObj.decimals)),
        close: Number(close.toFixed(symObj.decimals)),
        volume
      });
      close = open;
    }

    const last = raw[raw.length - 1];
    last.close = symObj.price;
    last.high = Math.max(last.high, last.open, last.close);
    last.low = Math.min(last.low, last.open, last.close);
    return raw;
  }

  function calcEMA(data, period = 20) {
    const k = 2 / (period + 1);
    let ema = data[0].close;
    return data.map((d) => {
      ema = d.close * k + ema * (1 - k);
      return { time: d.time, value: Number(ema.toFixed(currentSymbol.decimals)) };
    });
  }

  function fmtPrice(val, decimals = currentSymbol.decimals) {
    return val.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function updateHUD(bar, emaVal) {
    if (!bar) return;
    const isUp = bar.close >= bar.open;
    const cls = isUp ? 'up' : 'down';
    const sign = currentSymbol.chg >= 0 ? '+' : '';
    const chgCls = currentSymbol.chg >= 0 ? 'up' : 'down';

    document.getElementById('hudOhlc').innerHTML = `
      <span>O<strong class="${cls}">${fmtPrice(bar.open)}</strong></span>
      <span>H<strong class="${cls}">${fmtPrice(bar.high)}</strong></span>
      <span>L<strong class="${cls}">${fmtPrice(bar.low)}</strong></span>
      <span>C<strong class="${cls}">${fmtPrice(bar.close)}</strong></span>
      <span class="${chgCls}">${sign}${fmtPrice(currentSymbol.chg)} (${sign}${currentSymbol.pct.toFixed(2)}%)</span>
    `;
    document.getElementById('volVal').textContent = `${(bar.volume / 1000).toFixed(2)}K`;
    if (emaVal !== undefined) {
      document.getElementById('ema20Val').textContent = fmtPrice(emaVal);
    }
  }

  function updateSymbolUI() {
    document.getElementById('topSymbolName').textContent = currentSymbol.symbol;
    document.getElementById('hudSymbolTitle').textContent = currentSymbol.name;
    document.getElementById('hudTf').textContent = currentTf.replace('m', '');
    document.getElementById('hudBroker').textContent = currentSymbol.broker;
    const marketLiveDot = document.getElementById('marketLiveDot');
    if (marketLiveDot) {
      const isRealAccount = isMt5Mode && mt5AccountMode === 'REAL';
      const stateClass = replayState.active
        ? 'replay'
        : !isMt5Mode
        ? 'demo'
        : mt5ConnectionState === 'error'
          ? 'mt5-error'
          : mt5ConnectionState === 'stale'
            ? 'mt5-stale'
            : mt5ConnectionState === 'connecting'
              ? 'mt5-connecting'
              : isRealAccount ? 'mt5-real' : 'mt5-demo';
      marketLiveDot.className = `market-live-dot ${stateClass}`;
      marketLiveDot.title = replayState.active
        ? 'Historical candle replay; no live orders are available'
        : !isMt5Mode
        ? 'Demo-generated data; not a live broker feed'
        : mt5ConnectionState === 'error'
          ? 'MT5 connection lost; cached data is shown'
          : mt5ConnectionState === 'stale'
            ? 'MT5 is connected, but the latest quote is stale'
            : `Read-only ${currentSymbol.broker} market data; no orders are sent`;
      marketLiveDot.setAttribute(
        'aria-label',
        replayState.active
          ? 'Historical replay data'
          : isMt5Mode ? `MT5 ${mt5AccountMode} ${mt5ConnectionState} data` : 'Demo data'
      );
    }

    const sell = Number.isFinite(currentSymbol.bid) ? currentSymbol.bid : currentSymbol.price - currentSymbol.spread;
    const buy = Number.isFinite(currentSymbol.ask) ? currentSymbol.ask : currentSymbol.price;
    document.getElementById('sellPrice').textContent = fmtPrice(sell);
    document.getElementById('buyPrice').textContent = fmtPrice(buy);
    document.getElementById('spreadPill').textContent = currentSymbol.spread.toFixed(
      currentSymbol.decimals > 2 ? 4 : 2
    );

    const sign = currentSymbol.chg >= 0 ? '+' : '';
    const arrow = currentSymbol.chg >= 0 ? '▲' : '▼';
    document.title = `${currentSymbol.symbol} ${fmtPrice(currentSymbol.price)} ${arrow} ${sign}${currentSymbol.pct.toFixed(2)}% — BoiChart`;

    document.getElementById('detailSym').textContent = currentSymbol.symbol;
    document.getElementById('detailDesc').textContent = `${currentSymbol.name} · ${currentSymbol.broker}`;
    document.getElementById('detailPrice').textContent = fmtPrice(currentSymbol.price);
    const chgEl = document.getElementById('detailChg');
    chgEl.textContent = `${sign}${fmtPrice(currentSymbol.chg)} (${sign}${currentSymbol.pct.toFixed(2)}%)`;
    chgEl.className = `details-chg ${currentSymbol.chg >= 0 ? 'up' : 'down'}`;

    const dayLow = currentSymbol.price - Math.abs(currentSymbol.chg) * 1.1;
    const dayHigh = currentSymbol.price + Math.abs(currentSymbol.chg) * 0.15;
    document.getElementById('dayLow').textContent = fmtPrice(dayLow);
    document.getElementById('dayHigh').textContent = fmtPrice(dayHigh);
  }

  async function loadSeriesData(forceReset = false) {
    if (isMt5Mode) {
      await refreshMt5Series(forceReset);
      return;
    }

    candles = generateCandles(currentSymbol, currentTf);
    if (window.TradingAI) window.TradingAI.reset(currentSymbol.symbol, currentTf);
    candlestickSeries.applyOptions({
      priceFormat: { type: 'price', precision: currentSymbol.decimals, minMove: Math.pow(10, -currentSymbol.decimals) }
    });
    candlestickSeries.setData(candles);

    volumeSeries.setData(
      candles.map((c) => ({
        time: c.time,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(8, 153, 129, 0.25)' : 'rgba(242, 54, 69, 0.25)'
      }))
    );

    const emaData = calcEMA(candles, 20);
    emaSeries.setData(emaData);
    updateHUD(candles[candles.length - 1], emaData[emaData.length - 1].value);

    // Show last 110 bars comfortably
    chart.timeScale().setVisibleLogicalRange({ from: candles.length - 110, to: candles.length + 18 });
    if (typeof runAiStudy === 'function') runAiStudy(false);
    requestOverlayRender();
  }

  // ================= OVERLAY CANVAS (SESSIONS, VPVR, DRAWINGS) =================
  let overlayRaf = null;
  function requestOverlayRender() {
    if (overlayRaf) return;
    overlayRaf = requestAnimationFrame(() => {
      overlayRaf = null;
      renderOverlay();
    });
  }

  function renderOverlay() {
    const rect = stage.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (overlay.width !== Math.floor(rect.width * dpr) || overlay.height !== Math.floor(rect.height * dpr)) {
      overlay.width = Math.floor(rect.width * dpr);
      overlay.height = Math.floor(rect.height * dpr);
    }
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.clearRect(0, 0, rect.width, rect.height);

    if (candles.length === 0) return;

    const ts = chart.timeScale();
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const priceAxisW = chart.priceScale('right').width();
    const plotW = rect.width - priceAxisW;
    const plotH = rect.height - ts.height();

    octx.save();
    octx.beginPath();
    octx.rect(0, 0, plotW, plotH);
    octx.clip();
    const placedPlotLabels = [];
    const drawPlotLabel = (text, x, y, color, font, preferLeft = false, background = true) => {
      octx.font = font;
      const width = Math.ceil(octx.measureText(text).width);
      if (width + 8 > plotW) return;
      const rightX = x + 6;
      const leftX = x - width - 6;
      const xCandidates = preferLeft || rightX + width + 4 > plotW
        ? [leftX, rightX]
        : [rightX, leftX];
      const yOffsets = [0, -12, 12, -24, 24, -36, 36, -48, 48];
      let placement = null;

      for (const yOffset of yOffsets) {
        const labelY = Math.max(12, Math.min(plotH - 2, y + yOffset));
        for (const candidateX of xCandidates) {
          const labelX = Math.max(4, Math.min(plotW - width - 4, candidateX));
          const bounds = {
            left: labelX - 3,
            right: labelX + width + 3,
            top: labelY - 10,
            bottom: labelY + 3
          };
          const overlaps = placedPlotLabels.some((placed) =>
            bounds.left < placed.right + 3 &&
            bounds.right > placed.left - 3 &&
            bounds.top < placed.bottom + 3 &&
            bounds.bottom > placed.top - 3
          );
          if (!overlaps) {
            placement = { x: labelX, y: labelY, bounds };
            break;
          }
        }
        if (placement) break;
      }

      if (!placement) return;
      placedPlotLabels.push(placement.bounds);
      if (background) {
        octx.fillStyle = dark ? 'rgba(19, 23, 34, 0.88)' : 'rgba(255, 255, 255, 0.9)';
        octx.fillRect(placement.x - 3, placement.y - 10, width + 6, 13);
      }
      octx.fillStyle = color;
      octx.fillText(text, placement.x, placement.y);
    };

    // 1. Session Boxes (Asia, London, New York)
    if (indicators.sessions) {
      const names = ['Asia', 'London', 'New York'];
      for (let i = 10; i + 14 < candles.length; i += 24) {
        const sEnd = Math.min(candles.length - 1, i + 14);
        let hi = -Infinity;
        let lo = Infinity;
        for (let k = i; k <= sEnd; k++) {
          if (candles[k].high > hi) hi = candles[k].high;
          if (candles[k].low < lo) lo = candles[k].low;
        }
        const x1 = ts.logicalToCoordinate(i);
        const x2 = ts.logicalToCoordinate(sEnd);
        const y1 = candlestickSeries.priceToCoordinate(hi);
        const y2 = candlestickSeries.priceToCoordinate(lo);
        if (x1 === null || x2 === null || y1 === null || y2 === null) continue;

        octx.fillStyle = dark ? 'rgba(41, 98, 255, 0.04)' : 'rgba(41, 98, 255, 0.03)';
        octx.fillRect(x1, y1, x2 - x1, y2 - y1);

        octx.save();
        octx.setLineDash([3, 3]);
        octx.strokeStyle = dark ? 'rgba(120,123,134,0.35)' : 'rgba(120,123,134,0.45)';
        octx.lineWidth = 1;
        octx.strokeRect(x1, y1, x2 - x1, y2 - y1);
        octx.restore();

        drawPlotLabel(
          names[((i - 10) / 24) % 3],
          x1 + 2,
          Math.max(12, y1 - 4),
          '#787b86',
          '10px Inter, sans-serif',
          false,
          false
        );
      }
    }

    // 2. Volume Profile (VPVR) on right side
    if (indicators.vpvr) {
      const vr = ts.getVisibleLogicalRange();
      if (vr) {
        const sIdx = Math.max(0, Math.floor(vr.from));
        const eIdx = Math.min(candles.length - 1, Math.ceil(vr.to));
        let minP = Infinity;
        let maxP = -Infinity;
        for (let i = sIdx; i <= eIdx; i++) {
          if (candles[i].low < minP) minP = candles[i].low;
          if (candles[i].high > maxP) maxP = candles[i].high;
        }
        if (maxP > minP) {
          const bins = 20;
          const binSize = (maxP - minP) / bins;
          const upV = new Array(bins).fill(0);
          const dnV = new Array(bins).fill(0);
          for (let i = sIdx; i <= eIdx; i++) {
            const b = candles[i];
            const idx = Math.min(bins - 1, Math.max(0, Math.floor((b.close - minP) / binSize)));
            if (b.close >= b.open) upV[idx] += b.volume;
            else dnV[idx] += b.volume;
          }
          let maxBin = 1;
          for (let i = 0; i < bins; i++) maxBin = Math.max(maxBin, upV[i] + dnV[i]);

          const maxBarW = Math.min(120, plotW * 0.16);
          for (let i = 0; i < bins; i++) {
            const yTop = candlestickSeries.priceToCoordinate(minP + (i + 1) * binSize);
            const yBot = candlestickSeries.priceToCoordinate(minP + i * binSize);
            if (yTop === null || yBot === null) continue;
            const totalW = ((upV[i] + dnV[i]) / maxBin) * maxBarW;
            const uW = (upV[i] / (upV[i] + dnV[i] || 1)) * totalW;
            const dW = totalW - uW;
            const h = Math.max(2, Math.abs(yBot - yTop) - 2);

            octx.fillStyle = 'rgba(38, 198, 218, 0.7)';
            octx.fillRect(plotW - uW, yTop + 1, uW, h);
            octx.fillStyle = 'rgba(240, 98, 146, 0.7)';
            octx.fillRect(plotW - uW - dW, yTop + 1, dW, h);
          }
        }
      }
    }

    // 2.5 AI Learned Annotations (FVGs, Order Blocks, Patterns, BOS/ChoCH, Trendlines, Active Setup)
    if (showAiDraw && currentAiAnalysis && currentAiAnalysis.annotations) {
      const ann = currentAiAnalysis.annotations;

      // FVG Boxes (Normal FVG, Breakaway Gap, Inverted FVG)
      if (ann.fvgs) {
        ann.fvgs.forEach((f, index) => {
          const drawStartIdx = f.invertedAt >= 0 ? f.invertedAt : f.idx;
          const drawEndIdx = f.active && !replayState.active
            ? candles.length + 10
            : f.endIdx;
          const x1 = ts.logicalToCoordinate(drawStartIdx);
          const x2 = ts.logicalToCoordinate(drawEndIdx);
          const y1 = candlestickSeries.priceToCoordinate(f.top);
          const y2 = candlestickSeries.priceToCoordinate(f.bottom);
          if (x1 === null || x2 === null || y1 === null || y2 === null) return;
          const isBull = f.side === 'bull';
          octx.fillStyle = isBull ? 'rgba(6, 182, 212, 0.14)' : 'rgba(168, 85, 247, 0.14)';
          octx.strokeStyle = isBull ? 'rgba(6, 182, 212, 0.5)' : 'rgba(168, 85, 247, 0.5)';
          octx.lineWidth = 1;
          octx.fillRect(x1, y1, x2 - x1, y2 - y1);
          octx.strokeRect(x1, y1, x2 - x1, y2 - y1);
          drawPlotLabel(
            f.fvgType,
            x1,
            Math.min(y1, y2) + 11 + index * 11,
            isBull ? '#0891b2' : '#9333ea',
            'bold 9.5px Inter, sans-serif',
            true
          );
        });
      }

      // Supply / Demand Order Blocks (anchored to exact swing candle -> current candle)
      ann.zones.forEach((z, index) => {
        const x1 = ts.logicalToCoordinate(z.l1);
        const x2 = ts.logicalToCoordinate(z.l2);
        const y1 = candlestickSeries.priceToCoordinate(z.top);
        const y2 = candlestickSeries.priceToCoordinate(z.bottom);
        if (x1 === null || x2 === null || y1 === null || y2 === null) return;
        const isDemand = z.kind === 'demand';
        octx.fillStyle = isDemand ? 'rgba(8, 153, 129, 0.14)' : 'rgba(242, 54, 69, 0.14)';
        octx.strokeStyle = isDemand ? 'rgba(8, 153, 129, 0.55)' : 'rgba(242, 54, 69, 0.55)';
        octx.lineWidth = 1;
        octx.fillRect(x1, y1, x2 - x1, y2 - y1);
        octx.strokeRect(x1, y1, x2 - x1, y2 - y1);
        drawPlotLabel(
          z.label,
          x1,
          Math.min(y1, y2) - 4 - index * 11,
          isDemand ? '#089981' : '#f23645',
          'bold 10px Inter, sans-serif',
          true
        );
      });

      // BOS / ChoCH Structure Lines (label on left side of line to avoid overlap)
      ann.structureLines.forEach((sl) => {
        const x1 = ts.logicalToCoordinate(sl.l1);
        const x2 = ts.logicalToCoordinate(sl.l2);
        const y = candlestickSeries.priceToCoordinate(sl.price);
        if (x1 === null || x2 === null || y === null) return;
        octx.save();
        octx.setLineDash([4, 3]);
        octx.strokeStyle = sl.color;
        octx.lineWidth = 1.2;
        octx.beginPath();
        octx.moveTo(x1, y);
        octx.lineTo(x2, y);
        octx.stroke();
        octx.restore();
        drawPlotLabel(sl.label, x1, y - 30, sl.color, 'bold 10px Inter, sans-serif', true);
      });

      // Candlestick Patterns (Hammer, Shooting Star, Hanging Man, Inverted Hammer)
      if (ann.patterns) {
        ann.patterns.forEach((p) => {
          const bar = candles[p.idx];
          if (!bar) return;
          const x = ts.logicalToCoordinate(p.idx);
          const y = candlestickSeries.priceToCoordinate(p.side === 'bull' ? bar.low : bar.high);
          if (x === null || y === null) return;
          drawPlotLabel(
            p.name,
            x,
            y + (p.side === 'bull' ? 30 : -30),
            p.side === 'bull' ? '#089981' : '#f23645',
            'bold 9.5px Inter, sans-serif',
            true
          );
        });
      }

      // Liquidity sweeps are labeled at the swept swing, not at the latest candle.
      if (ann.sweeps) {
        ann.sweeps.forEach((s) => {
          const x = ts.logicalToCoordinate(s.idx);
          const y = candlestickSeries.priceToCoordinate(s.price);
          if (x === null || y === null) return;
          const color = s.side === 'bull' ? '#089981' : '#f23645';
          if (s.showLabel) {
            drawPlotLabel(s.label, x, y + (s.side === 'bull' ? 38 : -38), color, 'bold 9px Inter, sans-serif', true);
          } else {
            octx.fillStyle = color;
            octx.beginPath();
            octx.arc(x, y, 3, 0, Math.PI * 2);
            octx.fill();
          }
        });
      }

      // AI Auto-Trendlines
      ann.trendlines.forEach((tl) => {
        const x1 = ts.logicalToCoordinate(tl.l1);
        const y1 = candlestickSeries.priceToCoordinate(tl.p1);
        const x2 = ts.logicalToCoordinate(tl.l2);
        const y2 = candlestickSeries.priceToCoordinate(tl.p2);
        if (x1 === null || y1 === null || x2 === null || y2 === null) return;
        octx.strokeStyle = tl.color;
        octx.lineWidth = 1.8;
        octx.beginPath();
        octx.moveTo(x1, y1);
        octx.lineTo(x2, y2);
        octx.stroke();
      });

      // Draw a setup only after the full entry sequence has confirmed.
      if (currentAiAnalysis.action !== 'WAIT') {
        const lStart = currentAiAnalysis.entryIdx;
        const lEnd = Math.min(candles.length - 1, lStart + 10);
        const ax1 = ts.logicalToCoordinate(lStart);
        const ax2 = ts.logicalToCoordinate(lEnd);
        const yEntry = candlestickSeries.priceToCoordinate(currentAiAnalysis.entry);
        const ySl = candlestickSeries.priceToCoordinate(currentAiAnalysis.sl);
        const yTp = candlestickSeries.priceToCoordinate(currentAiAnalysis.tp2);
        if (ax1 !== null && ax2 !== null && yEntry !== null && ySl !== null && yTp !== null) {
          octx.fillStyle = 'rgba(8, 153, 129, 0.14)';
          octx.fillRect(ax1, Math.min(yEntry, yTp), ax2 - ax1, Math.abs(yTp - yEntry));
          octx.fillStyle = 'rgba(242, 54, 69, 0.14)';
          octx.fillRect(ax1, Math.min(yEntry, ySl), ax2 - ax1, Math.abs(ySl - yEntry));

          octx.font = 'bold 10px Inter, sans-serif';
          octx.fillStyle = '#089981';
          octx.fillText(`TP2 ${fmtPrice(currentAiAnalysis.tp2)}`, ax1 + 4, yTp + (yTp < yEntry ? -4 : 11));
          octx.fillStyle = '#f23645';
          octx.fillText(`SL ${fmtPrice(currentAiAnalysis.sl)}`, ax1 + 4, ySl + (ySl > yEntry ? 11 : -4));
        }
      }
    }

    // 3. Committed Drawings + Live Rubber-Band Preview
    const allToRender = [...drawings];
    if (pendingPoint && hoverPoint) {
      allToRender.push({
        type: mapToolType(activeTool),
        l1: pendingPoint.logical,
        p1: pendingPoint.price,
        l2: hoverPoint.logical,
        p2: hoverPoint.price,
        preview: true
      });
    }

    allToRender.forEach((d) => {
      const x1 = ts.logicalToCoordinate(d.l1);
      const y1 = candlestickSeries.priceToCoordinate(d.p1);
      const x2 = d.l2 !== undefined ? ts.logicalToCoordinate(d.l2) : x1;
      const y2 = d.p2 !== undefined ? candlestickSeries.priceToCoordinate(d.p2) : y1;
      if (x1 === null || y1 === null || x2 === null || y2 === null) return;

      octx.save();
      if (d.preview) octx.setLineDash([4, 4]);

      if (d.type === 'hline') {
        octx.strokeStyle = dark ? '#d1d4dc' : '#131722';
        octx.lineWidth = 1.5;
        octx.beginPath();
        octx.moveTo(0, y1);
        octx.lineTo(plotW, y1);
        octx.stroke();
      } else if (d.type === 'vline') {
        octx.strokeStyle = '#2962ff';
        octx.lineWidth = 1.5;
        octx.beginPath();
        octx.moveTo(x1, 0);
        octx.lineTo(x1, plotH);
        octx.stroke();
      } else if (d.type === 'trendline' || d.type === 'ray') {
        octx.strokeStyle = '#2962ff';
        octx.lineWidth = 1.8;
        octx.beginPath();
        octx.moveTo(x1, y1);
        octx.lineTo(x2, y2);
        octx.stroke();
      } else if (d.type === 'rect') {
        octx.fillStyle = 'rgba(41, 98, 255, 0.14)';
        octx.strokeStyle = '#2962ff';
        octx.lineWidth = 1.5;
        octx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        octx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      } else if (d.type === 'circle') {
        const r = Math.hypot(x2 - x1, y2 - y1);
        octx.fillStyle = 'rgba(41, 98, 255, 0.12)';
        octx.strokeStyle = '#2962ff';
        octx.lineWidth = 1.5;
        octx.beginPath();
        octx.arc(x1, y1, r, 0, Math.PI * 2);
        octx.fill();
        octx.stroke();
      } else if (d.type === 'fib') {
        [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1].forEach((lvl) => {
          const fp = d.p1 + (d.p2 - d.p1) * lvl;
          const fy = candlestickSeries.priceToCoordinate(fp);
          if (fy === null) return;
          octx.strokeStyle = lvl === 0.5 || lvl === 0.618 ? '#2962ff' : '#787b86';
          octx.lineWidth = 1;
          octx.beginPath();
          octx.moveTo(Math.min(x1, x2), fy);
          octx.lineTo(Math.max(x1, x2), fy);
          octx.stroke();
          octx.fillStyle = '#787b86';
          octx.font = '10px Inter, sans-serif';
          octx.fillText(`${lvl} (${fmtPrice(fp)})`, Math.min(x1, x2) + 4, fy - 3);
        });
      } else if (d.type === 'long' || d.type === 'short') {
        const left = Math.min(x1, x2);
        const w = Math.max(60, Math.abs(x2 - x1));
        const tpY = y2;
        const slY = y1 + (y1 - tpY) * 0.5;
        octx.fillStyle = 'rgba(8, 153, 129, 0.22)';
        octx.fillRect(left, Math.min(y1, tpY), w, Math.abs(tpY - y1));
        octx.fillStyle = 'rgba(242, 54, 69, 0.22)';
        octx.fillRect(left, Math.min(y1, slY), w, Math.abs(slY - y1));
      } else if (d.type === 'price_range') {
        const pct = (((d.p2 - d.p1) / d.p1) * 100).toFixed(2);
        octx.fillStyle = 'rgba(41, 98, 255, 0.14)';
        octx.strokeStyle = '#2962ff';
        octx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        octx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        octx.fillStyle = '#2962ff';
        octx.font = 'bold 11px Inter, sans-serif';
        octx.fillText(`${fmtPrice(d.p2 - d.p1)} (${pct}%)`, Math.min(x1, x2) + 6, Math.min(y1, y2) - 6);
      } else if (d.type === 'text') {
        octx.fillStyle = dark ? '#ffffff' : '#131722';
        octx.font = 'bold 12px Inter, sans-serif';
        octx.fillText(d.label || 'Note', x1, y1);
      }
      octx.restore();
    });

    octx.restore();
  }

  function mapToolType(tool) {
    const map = {
      trendline: 'trendline',
      ray: 'ray',
      hline: 'hline',
      hray: 'hline',
      vline: 'vline',
      rect: 'rect',
      circle: 'circle',
      ellipse: 'circle',
      fib: 'fib',
      fib_ext: 'fib',
      long: 'long',
      short: 'short',
      price_range: 'price_range',
      date_price_range: 'price_range',
      text: 'text',
      note: 'text',
      callout: 'text'
    };
    return map[tool] || 'trendline';
  }

  chart.timeScale().subscribeVisibleLogicalRangeChange(requestOverlayRender);
  chart.subscribeCrosshairMove((param) => {
    if (!param.time) {
      updateHUD(candles[candles.length - 1]);
      return;
    }
    const bar = param.seriesData.get(candlestickSeries);
    const ema = param.seriesData.get(emaSeries);
    const vol = param.seriesData.get(volumeSeries);
    if (bar) {
      updateHUD({ ...bar, volume: vol ? vol.value : 0 }, ema ? ema.value : undefined);
    }
  });

  // Drawing canvas interactions
  overlay.addEventListener('mousemove', (e) => {
    if (!pendingPoint) return;
    const rect = overlay.getBoundingClientRect();
    const logical = chart.timeScale().coordinateToLogical(e.clientX - rect.left);
    const price = candlestickSeries.coordinateToPrice(e.clientY - rect.top);
    if (logical !== null && price !== null) {
      hoverPoint = { logical, price };
      requestOverlayRender();
    }
  });

  overlay.addEventListener('mousedown', (e) => {
    const rect = overlay.getBoundingClientRect();
    const logical = chart.timeScale().coordinateToLogical(e.clientX - rect.left);
    const price = candlestickSeries.coordinateToPrice(e.clientY - rect.top);
    if (logical === null || price === null) return;

    if (activeTool === 'eraser') {
      if (drawings.length > 0) {
        drawings.pop();
        requestOverlayRender();
      }
      return;
    }

    if (activeTool === 'hline' || activeTool === 'hray' || activeTool === 'vline') {
      drawings.push({ type: mapToolType(activeTool), l1: logical, p1: price });
      requestOverlayRender();
      return;
    }

    if (activeTool === 'text' || activeTool === 'note' || activeTool === 'callout') {
      const label = window.prompt('Enter chart annotation text:', 'ChoCH / Liquidity') || 'Note';
      drawings.push({ type: 'text', l1: logical, p1: price, label });
      requestOverlayRender();
      return;
    }

    if (!pendingPoint) {
      pendingPoint = { logical, price };
      hoverPoint = { logical, price };
    } else {
      drawings.push({
        type: mapToolType(activeTool),
        l1: pendingPoint.logical,
        p1: pendingPoint.price,
        l2: logical,
        p2: price
      });
      pendingPoint = null;
      hoverPoint = null;
      requestOverlayRender();
    }
  });

  // Toast
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('chartToast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
  }

  // Flyout Menu Renderer
  function openFlyout(menuKey, triggerBtn) {
    const menu = TOOL_MENUS[menuKey];
    if (!menu) return;
    if (openFlyoutKey === menuKey && !flyoutEl.classList.contains('hidden')) {
      closeFlyout();
      return;
    }
    openFlyoutKey = menuKey;
    document.querySelectorAll('.flyout-trigger').forEach((t) => t.classList.toggle('open', t === triggerBtn));

    const rect = triggerBtn.getBoundingClientRect();
    const wsRect = document.querySelector('.workspace').getBoundingClientRect();
    flyoutEl.style.top = `${Math.max(4, Math.min(wsRect.height - 340, rect.top - wsRect.top))}px`;

    let html = '';
    menu.sections.forEach((sec) => {
      if (sec.title) html += `<div class="flyout-section-title">${sec.title}</div>`;
      sec.items.forEach((item) => {
        if (item.dividerBefore) html += `<div class="flyout-divider"></div>`;
        const isActive = activeTool === item.id;
        const isStarred = starredTools.has(item.id);
        html += `
          <div class="flyout-item ${isActive ? 'active' : ''}" data-select-tool="${item.id}" data-menu-key="${menuKey}">
            <div class="flyout-left">
              <span class="flyout-icon">${item.icon}</span>
              <span>${item.label}</span>
            </div>
            <div class="flyout-right">
              ${item.shortcut ? `<span class="flyout-shortcut">${item.shortcut}</span>` : ''}
              ${item.help ? `<span class="flyout-help">?</span>` : ''}
              <button type="button" class="flyout-star ${isStarred ? 'starred' : ''}" data-star-tool="${item.id}">${isStarred ? '★' : '☆'}</button>
            </div>
          </div>
        `;
      });
    });

    if (menu.footerToggle) {
      html += `
        <div class="flyout-divider"></div>
        <div class="flyout-toggle-row">
          <span>${menu.footerToggle}</span>
          <button type="button" class="tv-switch ${tooltipOnLongPress ? '' : 'off'}" id="longPressSwitch">
            <span class="tv-switch-thumb"></span>
          </button>
        </div>
      `;
    }

    flyoutEl.innerHTML = html;
    flyoutEl.classList.remove('hidden');

    flyoutEl.querySelectorAll('[data-select-tool]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-star-tool]')) return;
        const iconHtml = row.querySelector('.flyout-icon').innerHTML;
        selectTool(row.dataset.selectTool, row.dataset.menuKey, iconHtml);
        closeFlyout();
      });
    });

    flyoutEl.querySelectorAll('[data-star-tool]').forEach((star) => {
      star.addEventListener('click', (e) => {
        e.stopPropagation();
        const tid = star.dataset.starTool;
        if (starredTools.has(tid)) starredTools.delete(tid);
        else starredTools.add(tid);
        star.classList.toggle('starred', starredTools.has(tid));
        star.textContent = starredTools.has(tid) ? '★' : '☆';
      });
    });

    const sw = document.getElementById('longPressSwitch');
    if (sw) {
      sw.addEventListener('click', (e) => {
        e.stopPropagation();
        tooltipOnLongPress = !tooltipOnLongPress;
        sw.classList.toggle('off', !tooltipOnLongPress);
      });
    }
  }

  function closeFlyout() {
    flyoutEl.classList.add('hidden');
    openFlyoutKey = null;
    document.querySelectorAll('.flyout-trigger').forEach((t) => t.classList.remove('open'));
  }

  function selectTool(toolId, groupKey, iconHtml) {
    activeTool = toolId;
    pendingPoint = null;
    hoverPoint = null;

    document.querySelectorAll('.draw-btn').forEach((b) => b.classList.remove('active'));
    if (groupKey) {
      const slotBtn = document.querySelector(`.tool-slot[data-group="${groupKey}"] .draw-btn`);
      if (slotBtn) {
        slotBtn.classList.add('active');
        slotBtn.dataset.tool = toolId;
        if (iconHtml) slotBtn.innerHTML = iconHtml;
      }
    } else {
      const directBtn = document.querySelector(`.draw-btn[data-tool="${toolId}"]`);
      if (directBtn) directBtn.classList.add('active');
    }

    const isDrawing = !CURSOR_MODES.has(toolId);
    overlay.classList.toggle('drawing-active', isDrawing);
    requestOverlayRender();
  }

  document.querySelectorAll('.flyout-trigger').forEach((trig) => {
    trig.addEventListener('click', (e) => {
      e.stopPropagation();
      openFlyout(trig.dataset.menu, trig);
    });
  });

  document.querySelectorAll('.draw-btn[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slot = btn.closest('.tool-slot');
      selectTool(btn.dataset.tool, slot ? slot.dataset.group : null);
      closeFlyout();
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#toolFlyout') && !e.target.closest('.left-toolbar')) {
      closeFlyout();
    }
  });

  document.getElementById('undoBtn').addEventListener('click', () => {
    if (drawings.length > 0) {
      drawings.pop();
      requestOverlayRender();
    }
  });

  document.getElementById('clearDrawingsBtn').addEventListener('click', () => {
    drawings = [];
    pendingPoint = null;
    hoverPoint = null;
    showToast('All drawings removed');
    requestOverlayRender();
  });

  // Watchlist & Symbol Switching
  function renderWatchlist() {
    const container = document.getElementById('watchlistItems');
    container.innerHTML = '';
    SYMBOLS.forEach((s) => {
      const row = document.createElement('div');
      row.className = `wl-row ${s.symbol === currentSymbol.symbol ? 'active' : ''}`;
      const isUp = s.chg >= 0;
      row.innerHTML = `
        <div>
          <div class="wl-sym">${s.symbol}</div>
          <div class="wl-broker">${isMt5Mode ? (s.symbol === currentSymbol.symbol ? 'MT5 live' : 'Demo quote') : s.broker}</div>
        </div>
        <div class="wl-last">${fmtPrice(s.price, s.decimals)}</div>
        <div class="wl-chg ${isUp ? 'up' : 'down'}">${isUp ? '+' : ''}${s.pct.toFixed(2)}%</div>
      `;
      row.addEventListener('click', () => selectSymbol(s.symbol));
      container.appendChild(row);
    });
  }

  async function selectSymbol(symbolCode) {
    if (replayState.active) {
      showToast('Exit Replay before changing symbols');
      return;
    }
    const found = SYMBOLS.find((s) => s.symbol === symbolCode);
    if (!found) return;
    const previousSymbol = currentSymbol;
    currentSymbol = found;
    drawings = [];
    updateSymbolUI();
    renderWatchlist();
    if (isMt5Mode) {
      try {
        if (isBinanceMode) {
          await refreshBinanceFeed(true);
          const pair = BINANCE_SYMBOL_MAP[currentSymbol.symbol];
          const interval = BINANCE_TF_MAP[currentTf] || '15m';
          if (pair) startBinanceWebSocket(pair, interval);
        } else if (isFinnhubMode) {
          const tdSymbolMap = { XAUUSD: 'XAU/USD', EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', BTCUSD: 'BTC/USD' };
          const tdTfMap = { '1m': '1min', '5m': '5min', '15m': '15min', '1H': '1h', '4H': '4h', '1D': '1day', '1W': '1week' };
          const tdSym = tdSymbolMap[currentSymbol.symbol] || 'XAU/USD';
          const tdInterval = tdTfMap[currentTf] || '15min';
          const histRes = await fetch(`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(tdSym)}&interval=${tdInterval}&outputsize=300&apikey=4321c9bc52a94d52829b925ccb950ec5`);
          if (histRes.ok) {
            const hist = await histRes.json();
            if (hist && Array.isArray(hist.values) && hist.values.length > 0) {
              candles = hist.values.slice().reverse().map((v) => ({
                time: Math.floor(Date.parse(v.datetime.replace(' ', 'T') + 'Z') / 1000),
                open: parseFloat(v.open),
                high: parseFloat(v.high),
                low: parseFloat(v.low),
                close: parseFloat(v.close),
                volume: parseFloat(v.volume || 0)
              }));
              candlestickSeries.setData(candles);
              volumeSeries.setData(candles.map((c) => ({
                time: c.time,
                value: c.volume,
                color: c.close >= c.open ? 'rgba(8, 153, 129, 0.25)' : 'rgba(242, 54, 69, 0.25)'
              })));
              const emaData = calcEMA(candles, 20);
              emaSeries.setData(emaData);
              if (typeof runAiStudy === 'function') runAiStudy(false);
              chart.timeScale().fitContent();
            }
          }
        } else {
          await loadSeriesData(true);
        }
      } catch (error) {
        currentSymbol = previousSymbol;
        updateSymbolUI();
        renderWatchlist();
        handleMt5Error(error);
      }
    } else {
      loadSeriesData();
    }
  }

  // Timeframe buttons
  document.querySelectorAll('.tf-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (replayState.active) {
        showToast('Exit Replay before changing timeframes');
        return;
      }
      const previousTf = currentTf;
      document.querySelectorAll('.tf-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentTf = btn.dataset.tf;
      updateSymbolUI();
      try {
        if (isBinanceMode) {
          await refreshBinanceFeed(true);
          const pair = BINANCE_SYMBOL_MAP[currentSymbol.symbol];
          const interval = BINANCE_TF_MAP[currentTf] || '15m';
          if (pair) startBinanceWebSocket(pair, interval);
        } else if (isFinnhubMode) {
          const tdSymbolMap = { XAUUSD: 'XAU/USD', EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', BTCUSD: 'BTC/USD' };
          const tdTfMap = { '1m': '1min', '5m': '5min', '15m': '15min', '1H': '1h', '4H': '4h', '1D': '1day', '1W': '1week' };
          const tdSym = tdSymbolMap[currentSymbol.symbol] || 'XAU/USD';
          const tdInterval = tdTfMap[currentTf] || '15min';
          const histRes = await fetch(`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(tdSym)}&interval=${tdInterval}&outputsize=300&apikey=4321c9bc52a94d52829b925ccb950ec5`);
          if (histRes.ok) {
            const hist = await histRes.json();
            if (hist && Array.isArray(hist.values) && hist.values.length > 0) {
              candles = hist.values.slice().reverse().map((v) => ({
                time: Math.floor(Date.parse(v.datetime.replace(' ', 'T') + 'Z') / 1000),
                open: parseFloat(v.open),
                high: parseFloat(v.high),
                low: parseFloat(v.low),
                close: parseFloat(v.close),
                volume: parseFloat(v.volume || 0)
              }));
              candlestickSeries.setData(candles);
              volumeSeries.setData(candles.map((c) => ({
                time: c.time,
                value: c.volume,
                color: c.close >= c.open ? 'rgba(8, 153, 129, 0.25)' : 'rgba(242, 54, 69, 0.25)'
              })));
              const emaData = calcEMA(candles, 20);
              emaSeries.setData(emaData);
              if (typeof runAiStudy === 'function') runAiStudy(false);
              chart.timeScale().fitContent();
            }
          }
        } else {
          await loadSeriesData(true);
        }
      } catch (error) {
        currentTf = previousTf;
        document.querySelectorAll('.tf-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.tf === currentTf);
        });
        updateSymbolUI();
        handleMt5Error(error);
      }
    });
  });

  // Range buttons
  document.querySelectorAll('.range-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.range-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const count = Number(btn.dataset.bars) || 110;
      chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, candles.length - count), to: candles.length + 18 });
    });
  });

  // Indicators dropdown
  const indBtn = document.getElementById('indicatorsBtn');
  const indMenu = document.getElementById('indicatorsMenu');
  indBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    indMenu.classList.toggle('hidden');
  });
  document.addEventListener('click', () => indMenu.classList.add('hidden'));
  indMenu.addEventListener('click', (e) => e.stopPropagation());

  document.getElementById('indSessions').addEventListener('change', (e) => {
    indicators.sessions = e.target.checked;
    requestOverlayRender();
  });
  document.getElementById('indVpvr').addEventListener('change', (e) => {
    indicators.vpvr = e.target.checked;
    requestOverlayRender();
  });
  document.getElementById('indEma20').addEventListener('change', (e) => {
    indicators.ema20 = e.target.checked;
    emaSeries.applyOptions({ visible: indicators.ema20 });
  });
  document.getElementById('indVol').addEventListener('change', (e) => {
    indicators.vol = e.target.checked;
    volumeSeries.applyOptions({ visible: indicators.vol });
  });

  // Theme Toggle (persisted in localStorage)
  const savedTheme = localStorage.getItem('boichart_theme');
  if (savedTheme === 'dark' || savedTheme === 'light') {
    document.documentElement.setAttribute('data-theme', savedTheme);
    const tOpts = getChartThemeOptions();
    chart.applyOptions({ ...tOpts, layout: { ...tOpts.layout, attributionLogo: false } });
  }
  document.getElementById('themeToggleBtn').addEventListener('click', () => {
    const html = document.documentElement;
    const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    html.setAttribute('data-theme', next);
    localStorage.setItem('boichart_theme', next);
    const tOpts = getChartThemeOptions();
    chart.applyOptions({ ...tOpts, layout: { ...tOpts.layout, attributionLogo: false } });
    requestOverlayRender();
  });

  // One-click Buy/Sell & Controls
  document.getElementById('buyBtn').addEventListener('click', () => {
    showToast(`BUY 1.00 lot ${currentSymbol.symbol} @ ${fmtPrice(currentSymbol.price)}`);
  });
  document.getElementById('sellBtn').addEventListener('click', () => {
    showToast(`SELL 1.00 lot ${currentSymbol.symbol} @ ${fmtPrice(currentSymbol.price - currentSymbol.spread)}`);
  });
  document.getElementById('alertBtn').addEventListener('click', () => {
    showToast(`Alert set for ${currentSymbol.symbol} @ ${fmtPrice(currentSymbol.price)}`);
  });
  document.getElementById('resetViewBtn').addEventListener('click', () => {
    chart.timeScale().setVisibleLogicalRange({ from: candles.length - 110, to: candles.length + 18 });
  });
  document.getElementById('fullscreenBtn').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  });
  const rightPanel = document.getElementById('rightPanel');
  const mobilePanelQuery = window.matchMedia('(max-width: 900px)');
  if (mobilePanelQuery.matches) rightPanel.classList.add('hidden');
  mobilePanelQuery.addEventListener('change', (event) => {
    rightPanel.classList.toggle('hidden', event.matches);
  });
  document.getElementById('toggleWatchlistBtn').addEventListener('click', () => {
    rightPanel.classList.toggle('hidden');
  });

  // Symbol Search Modal
  const symModal = document.getElementById('symbolModal');
  const symInput = document.getElementById('symbolSearchInput');
  const symList = document.getElementById('symbolModalList');

  function renderSymbolSearch(query = '') {
    const q = query.trim().toLowerCase();
    symList.innerHTML = '';
    SYMBOLS.filter(
      (s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
    ).forEach((s) => {
      const item = document.createElement('div');
      item.className = 'sym-search-item';
      item.innerHTML = `
        <div><strong>${s.symbol}</strong> <span style="color:#787b86;margin-left:8px;">${s.name}</span></div>
        <span style="color:#787b86;">${s.broker}</span>
      `;
      item.addEventListener('click', () => {
        selectSymbol(s.symbol);
        symModal.classList.add('hidden');
      });
      symList.appendChild(item);
    });
  }

  document.getElementById('symbolSearchBtn').addEventListener('click', () => {
    symModal.classList.remove('hidden');
    symInput.value = '';
    renderSymbolSearch();
    symInput.focus();
  });
  document.getElementById('closeSymbolModal').addEventListener('click', () => {
    symModal.classList.add('hidden');
  });
  symInput.addEventListener('input', (e) => renderSymbolSearch(e.target.value));

  // Clock
  function updateClock() {
    const now = new Date();
    document.getElementById('utcClock').textContent = `${now.toLocaleTimeString('en-GB')} (UTC+7)`;
  }
  setInterval(updateClock, 1000);
  updateClock();

  // ================= 24/7 WEEKEND LIVE MARKET SIMULATION =================
  let isLiveSim = true;
  let simSpeed = 1;
  let simTimer = null;
  let barTickCount = 0;
  let mt5PollTimer = null;
  let mt5PollInFlight = false;
  let mt5RequestId = 0;
  let mt5NeedsReset = false;
  let lastAnalyzedClosedBarTime = null;
  let lastMt5ErrorMessage = '';

  const liveSimBtn = document.getElementById('liveSimBtn');
  const liveSimLabel = document.getElementById('liveSimLabel');
  const simSpeedSelect = document.getElementById('simSpeedSelect');
  const marketStatusText = document.getElementById('marketStatusText');
  const mt5ConnectBtn = document.getElementById('mt5ConnectBtn');

  function setMarketStatus(message, state) {
    marketStatusText.textContent = message;
    marketStatusText.className = `details-status${state ? ` ${state}` : ''}`;
  }

  function formatMt5TickAge(ageSeconds) {
    if (!Number.isFinite(ageSeconds)) return 'unknown';
    const age = Math.max(0, Math.floor(ageSeconds));
    if (age < 60) return `${age}s`;
    const minutes = Math.floor(age / 60);
    const seconds = age % 60;
    return `${minutes}m ${seconds}s`;
  }

  function positiveFiniteNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : null;
  }

  async function fetchMt5Candles(symbol, timeframe) {
    const mt5Timeframe = {
      '1m': 'M1',
      '5m': 'M5',
      '15m': 'M15',
      '1h': 'H1',
      '4h': 'H4',
      D: 'D1',
      W: 'W1'
    }[timeframe];
    if (!mt5Timeframe) throw new Error(`Unsupported MT5 timeframe: ${timeframe}.`);
    const params = new URLSearchParams({ symbol, timeframe: mt5Timeframe, limit: '1000' });
    let response;
    try {
      response = await fetch(`http://127.0.0.1:8765/api/mt5/candles?${params.toString()}`, {
        cache: 'no-store'
      });
    } catch (error) {
      throw new Error('Cannot reach the local MT5 bridge. Start start_mt5_feed.bat and keep it open.');
    }

    let payload;
    try {
      payload = await response.json();
    } catch (error) {
      throw new Error('The local MT5 bridge returned an invalid response.');
    }
    if (!response.ok) {
      throw new Error(payload.error || `MT5 feed request failed (${response.status}).`);
    }
    if (!Array.isArray(payload.candles) || payload.candles.length < 55) {
      throw new Error('MT5 did not provide enough candles for analysis.');
    }
    return payload;
  }

  function applyMt5Candles(data, forceReset = false) {
    const bid = Number(data.bid);
    const ask = Number(data.ask);
    const spread = Number(data.spread);
    const digits = Number(data.digits);
    const dayOpen = Number(data.dayOpen);
    const tickTime = Number(data.tickTime);
    if (
      ![bid, ask, spread, digits, dayOpen, tickTime].every(Number.isFinite) ||
      bid <= 0 ||
      ask < bid ||
      spread < 0 ||
      !Number.isInteger(digits) ||
      digits < 0 ||
      digits > 10 ||
      dayOpen <= 0 ||
      tickTime <= 0
    ) {
      throw new Error('MT5 returned an invalid quote or symbol precision.');
    }

    const nextCandles = data.candles.map((candle) => ({
      time: Number(candle.time),
      open: Number(candle.open),
      high: Number(candle.high),
      low: Number(candle.low),
      close: Number(candle.close),
      volume: Number(candle.volume)
    }));
    for (let i = 0; i < nextCandles.length; i += 1) {
      const candle = nextCandles[i];
      if (
        !Number.isFinite(candle.time) ||
        ![candle.open, candle.high, candle.low, candle.close, candle.volume].every(Number.isFinite) ||
        candle.high < Math.max(candle.open, candle.close) ||
        candle.low > Math.min(candle.open, candle.close) ||
        (i > 0 && candle.time <= nextCandles[i - 1].time)
      ) {
        throw new Error('MT5 returned invalid or unordered candle data.');
      }
    }

    const previousRange = chart.timeScale().getVisibleLogicalRange();
    const wasAtRightEdge = !previousRange || previousRange.to >= candles.length - 3;
    const closedBarTime = nextCandles[nextCandles.length - 2].time;
    const previousConnectionState = mt5ConnectionState;
    mt5TickTime = tickTime;
    const tickAgeSeconds = Math.max(0, Date.now() / 1000 - tickTime);
    mt5ConnectionState = tickAgeSeconds > MT5_STALE_AFTER_SECONDS ? 'stale' : 'connected';
    mt5SymbolSpecs = {
      currency: String(data.accountCurrency || ''),
      tickSize: positiveFiniteNumber(data.tickSize),
      tickValueLoss: positiveFiniteNumber(data.tickValueLoss),
      volumeMin: positiveFiniteNumber(data.volumeMin),
      volumeMax: positiveFiniteNumber(data.volumeMax),
      volumeStep: positiveFiniteNumber(data.volumeStep)
    };
    const shouldAnalyze = forceReset ||
      closedBarTime !== lastAnalyzedClosedBarTime ||
      previousConnectionState !== mt5ConnectionState;

    candles = nextCandles;
    mt5AccountMode = String(data.accountMode || 'UNKNOWN').toUpperCase();
    const nextAccountKey = String(data.accountKey || '');
    if (mt5AccountKey && mt5AccountKey !== nextAccountKey) {
      journalSyncSnapshot = null;
      journalSyncMessage = 'MT5 account changed. Sync history again before linking trades.';
    }
    mt5AccountKey = nextAccountKey;
    currentSymbol.mt5Symbol = data.symbol;
    currentSymbol.name = data.symbol === currentSymbol.symbol
      ? DEMO_SYMBOLS.find((symbol) => symbol.symbol === currentSymbol.symbol).name
      : `${DEMO_SYMBOLS.find((symbol) => symbol.symbol === currentSymbol.symbol).name} (${data.symbol})`;
    currentSymbol.broker = `MT5 ${mt5AccountMode} · ${data.server || 'MetaTrader 5'}`;
    if (!journalSyncSnapshot || journalSyncSnapshot.accountKey !== mt5AccountKey) {
      journalSyncMessage = mt5AccountKey
        ? `Connected to ${currentSymbol.broker}. Sync closed positions to review possible signal matches.`
        : 'MT5 did not provide an account identity. Restart the bridge to enable safe trade linking.';
    }
    currentSymbol.bid = bid;
    currentSymbol.ask = ask;
    currentSymbol.price = (currentSymbol.bid + currentSymbol.ask) / 2;
    currentSymbol.spread = spread;
    currentSymbol.decimals = digits;
    currentSymbol.chg = currentSymbol.price - dayOpen;
    currentSymbol.pct = currentSymbol.chg / dayOpen * 100;
    renderRiskCalculator();

    candlestickSeries.applyOptions({
      priceFormat: {
        type: 'price',
        precision: currentSymbol.decimals,
        minMove: Math.pow(10, -currentSymbol.decimals)
      }
    });
    candlestickSeries.setData(candles);
    volumeSeries.setData(candles.map((candle) => ({
      time: candle.time,
      value: candle.volume,
      color: candle.close >= candle.open ? 'rgba(8, 153, 129, 0.25)' : 'rgba(242, 54, 69, 0.25)'
    })));

    const emaData = calcEMA(candles, 20);
    emaSeries.setData(emaData);
    updateHUD(candles[candles.length - 1], emaData[emaData.length - 1].value);
    updateSymbolUI();
    renderWatchlist();
    if (forceReset) {
      if (window.TradingAI) window.TradingAI.reset(currentSymbol.symbol, currentTf);
      lastSetupAlertEventId = null;
      alertedSetupStages.clear();
    }
    if (mt5ConnectionState === 'stale') {
      showStaleDataWait();
    } else if (shouldAnalyze && typeof runAiStudy === 'function') {
      lastAnalyzedClosedBarTime = closedBarTime;
      runAiStudy(false);
    }

    if (forceReset || wasAtRightEdge) {
      chart.timeScale().setVisibleLogicalRange({
        from: Math.max(0, candles.length - 110),
        to: candles.length + 18
      });
    } else {
      chart.timeScale().setVisibleLogicalRange(previousRange);
    }
    if (mt5ConnectionState === 'stale') {
      const age = formatMt5TickAge(tickAgeSeconds);
      setMarketStatus(`Stale quote · last tick ${age} ago`, 'stale');
      mt5ConnectBtn.textContent = 'MT5 Stale';
      mt5ConnectBtn.title =
        `Latest MT5 quote is ${age} old. Check MT5 and market hours; signals resume automatically on a fresh tick.`;
    } else {
      setMarketStatus(`Connected · ${data.server || 'MetaTrader 5'} · ${mt5AccountMode}`, 'connected');
      mt5ConnectBtn.textContent = mt5AccountMode === 'REAL' ? 'MT5 Live' : `MT5 ${mt5AccountMode}`;
      mt5ConnectBtn.title = 'Connected to the read-only local MT5 feed';
    }
    mt5ConnectBtn.disabled = true;
    simSpeedSelect.hidden = true;
    requestOverlayRender();
  }

  async function refreshMt5Series(forceReset = false) {
    if (replayState.active) return;
    if (forceReset) mt5NeedsReset = true;
    const requestId = ++mt5RequestId;
    const symbol = currentSymbol.symbol;
    const timeframe = currentTf;
    const data = await fetchMt5Candles(symbol, timeframe);
    if (requestId !== mt5RequestId || !isMt5Mode || replayState.active ||
        symbol !== currentSymbol.symbol || timeframe !== currentTf) return;
    applyMt5Candles(data, mt5NeedsReset);
    mt5NeedsReset = false;
    lastMt5ErrorMessage = '';
  }

  function handleMt5Error(error) {
    if (replayState.active) return;
    const message = error instanceof Error ? error.message : String(error);
    if (isMt5Mode) {
      clearInterval(mt5PollTimer);
      mt5PollTimer = null;
      mt5ConnectionState = 'error';
      mt5ConnectBtn.disabled = false;
      mt5ConnectBtn.textContent = 'Reconnect MT5';
      mt5ConnectBtn.title = 'Retry the read-only local MT5 feed connection';
      setMarketStatus(
        `Connection lost · last tick ${formatMt5TickAge(Date.now() / 1000 - mt5TickTime)} ago`,
        'down'
      );
      updateSymbolUI();
      showStaleDataWait();
    } else {
      setMarketStatus(`MT5 feed error · ${message}`, 'down');
    }
    if (lastMt5ErrorMessage !== message) {
      showToast(`MT5 feed error: ${message}`);
      lastMt5ErrorMessage = message;
    }
  }

  function startMt5Polling() {
    clearInterval(mt5PollTimer);
    mt5PollTimer = setInterval(() => {
      if (mt5PollInFlight) return;
      mt5PollInFlight = true;
      refreshMt5Series(false)
        .catch(handleMt5Error)
        .finally(() => { mt5PollInFlight = false; });
    }, 2000);
  }

  async function connectMt5() {
    if (replayState.active) return;
    if (mt5ConnectBtn.disabled || (isMt5Mode && mt5ConnectionState === 'connected')) return;
    const hasCachedMt5Data = isMt5Mode;
    mt5ConnectBtn.disabled = true;
    mt5ConnectBtn.textContent = 'Connecting…';
    mt5ConnectionState = 'connecting';
    if (!hasCachedMt5Data) {
      isLiveSim = false;
      liveSimBtn.classList.remove('active');
      liveSimLabel.textContent = 'Paused';
    }
    updateSymbolUI();
    simSpeedSelect.disabled = true;
    simSpeedSelect.hidden = true;
    restartSimTimer();
    setMarketStatus(
      hasCachedMt5Data ? 'Reconnecting to MT5; cached data remains visible…' : 'Connecting to local MetaTrader 5…',
      'paused'
    );

    try {
      let symbol;
      let timeframe;
      let data;
      do {
        symbol = currentSymbol.symbol;
        timeframe = currentTf;
        data = await fetchMt5Candles(symbol, timeframe);
      } while (symbol !== currentSymbol.symbol || timeframe !== currentTf);
      isMt5Mode = true;
      mt5NeedsReset = false;
      liveSimBtn.classList.add('active');
      liveSimBtn.title = 'Disconnect MT5 and pause the demo feed';
      liveSimLabel.textContent = 'Disconnect MT5';
      applyMt5Candles(data, true);
      startMt5Polling();
      renderJournal();
    } catch (error) {
      clearInterval(mt5PollTimer);
      mt5PollTimer = null;
      mt5NeedsReset = false;
      if (!hasCachedMt5Data) {
        isMt5Mode = false;
        mt5AccountMode = 'UNKNOWN';
        mt5AccountKey = '';
        mt5ConnectionState = 'disconnected';
        liveSimBtn.classList.remove('active');
        liveSimBtn.title = 'Toggle demo market simulation';
        liveSimLabel.textContent = 'Paused';
        simSpeedSelect.disabled = false;
        simSpeedSelect.hidden = false;
      } else {
        mt5ConnectionState = 'error';
      }
      mt5ConnectBtn.disabled = false;
      mt5ConnectBtn.textContent = hasCachedMt5Data ? 'Reconnect MT5' : 'Connect MT5';
      mt5ConnectBtn.title = hasCachedMt5Data
        ? 'Retry the read-only local MT5 feed connection'
        : 'Connect to the read-only local MetaTrader 5 feed';
      setMarketStatus(
        hasCachedMt5Data ? 'Reconnect failed · showing cached MT5 data only' : 'MT5 unavailable · Demo paused',
        'down'
      );
      handleMt5Error(error);
      renderJournal();
    }
  }

  function disconnectMt5() {
    if (replayState.active) return;
    clearInterval(mt5PollTimer);
    mt5PollTimer = null;
    mt5RequestId += 1;
    isMt5Mode = false;
    mt5AccountMode = 'UNKNOWN';
    mt5AccountKey = '';
    mt5ConnectionState = 'disconnected';
    mt5TickTime = null;
    mt5SymbolSpecs = null;
    mt5NeedsReset = false;
    isLiveSim = false;
    restartSimTimer();
    SYMBOLS.forEach((symbol, index) => {
      Object.keys(symbol).forEach((key) => {
        if (!(key in DEMO_SYMBOLS[index])) delete symbol[key];
      });
      Object.assign(symbol, DEMO_SYMBOLS[index]);
    });
    currentSymbol = SYMBOLS.find((symbol) => symbol.symbol === currentSymbol.symbol) || SYMBOLS[0];
    updateSymbolUI();
    liveSimBtn.classList.remove('active');
    liveSimBtn.title = 'Toggle demo market simulation';
    liveSimLabel.textContent = 'Paused';
    simSpeedSelect.disabled = false;
    simSpeedSelect.hidden = false;
    mt5ConnectBtn.disabled = false;
    mt5ConnectBtn.textContent = 'Connect MT5';
    mt5ConnectBtn.title = 'Connect to the read-only local MetaTrader 5 feed';
    renderRiskCalculator();
    renderJournal();
    loadSeriesData();
    setMarketStatus('MT5 disconnected · Demo paused', 'paused');
    renderWatchlist();
  }

  function stepMarketTick() {
    if (!isLiveSim || replayState.active || candles.length === 0) return;

    SYMBOLS.forEach((s) => {
      const tickDelta = (Math.random() - 0.495) * (s.vol * 0.06);
      s.price = Math.max(0.0001, Number((s.price + tickDelta).toFixed(s.decimals)));
      s.chg += tickDelta;
      const basePrice = s.price - s.chg;
      s.pct = basePrice > 0 ? (s.chg / basePrice) * 100 : s.pct;
    });

    const last = candles[candles.length - 1];
    last.close = currentSymbol.price;
    if (last.close > last.high) last.high = last.close;
    if (last.close < last.low) last.low = last.close;
    last.volume += Math.round(8 + Math.random() * 24);

    barTickCount += 1;
    if (barTickCount >= 16) {
      barTickCount = 0;
      const stepSec = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, D: 86400, W: 604800 }[currentTf] || 900;
      const newBar = {
        time: last.time + stepSec,
        open: last.close,
        high: last.close,
        low: last.close,
        close: last.close,
        volume: 60
      };
      candles.push(newBar);
      candlestickSeries.update(newBar);
    } else {
      candlestickSeries.update(last);
    }

    volumeSeries.update({
      time: last.time,
      value: last.volume,
      color: last.close >= last.open ? 'rgba(8, 153, 129, 0.25)' : 'rgba(242, 54, 69, 0.25)'
    });

    updateSymbolUI();
    renderWatchlist();
    if (barTickCount === 0 && typeof runAiStudy === 'function') runAiStudy(false);
    requestOverlayRender();
  }

  function restartSimTimer() {
    clearInterval(simTimer);
    if (isLiveSim) {
      simTimer = setInterval(stepMarketTick, Math.max(120, Math.round(750 / simSpeed)));
    }
  }

  liveSimBtn.addEventListener('click', () => {
    if (replayState.active) return;
    if (isMt5Mode) {
      disconnectMt5();
      return;
    }
    isLiveSim = !isLiveSim;
    liveSimBtn.classList.toggle('active', isLiveSim);
    liveSimLabel.textContent = isLiveSim ? 'Demo Sim' : 'Paused';
    liveSimBtn.title = 'Toggle demo market simulation';
    setMarketStatus(isLiveSim ? 'Simulated data' : 'Paused', isLiveSim ? '' : 'paused');
    restartSimTimer();
  });

  mt5ConnectBtn.addEventListener('click', connectMt5);

  const binanceConnectBtn = document.getElementById('binanceConnectBtn');
  let isBinanceMode = false;
  let binanceTimer = null;
  let binanceWs = null;
  const BINANCE_SYMBOL_MAP = {
    XAUUSD: 'PAXGUSDT',
    BTCUSD: 'BTCUSDT',
    EURUSD: 'EURUSDT',
    GBPUSD: 'GBPUSDT'
  };
  const BINANCE_TF_MAP = {
    '1m': '1m',
    '5m': '5m',
    '15m': '15m',
    '1H': '1h',
    '4H': '4h',
    '1D': '1d',
    '1W': '1w'
  };

  async function fetchBinanceCandles(symbolCode, tfCode) {
    const pair = BINANCE_SYMBOL_MAP[symbolCode];
    if (!pair) {
      throw new Error(`${symbolCode} is not available on Binance public API (try XAUUSD, BTCUSD, EURUSD, GBPUSD).`);
    }
    const interval = BINANCE_TF_MAP[tfCode] || '15m';
    const endpoints = [
      `https://data-api.binance.vision/api/v3/klines?symbol=${pair}&interval=${interval}&limit=300`,
      `https://api.binance.com/api/v3/klines?symbol=${pair}&interval=${interval}&limit=300`
    ];
    let raw = null;
    let lastErr = null;
    for (const url of endpoints) {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Binance API error (${res.status})`);
        raw = await res.json();
        break;
      } catch (err) {
        lastErr = err;
      }
    }
    if (!raw) throw lastErr || new Error('Could not reach Binance API');
    if (!Array.isArray(raw) || raw.length === 0) throw new Error('No candle data returned from Binance');
    return {
      pair,
      candles: raw.map((k) => ({
        time: Math.floor(k[0] / 1000),
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
        volume: parseFloat(k[5])
      }))
    };
  }

  async function refreshBinanceFeed(forceReset = false) {
    if (!isBinanceMode || replayState.active) return;
    try {
      const { pair, candles: bCandles } = await fetchBinanceCandles(currentSymbol.symbol, currentTf);
      if (!isBinanceMode || replayState.active) return;
      candles = bCandles;
      const last = candles[candles.length - 1];
      const dayOpen = candles[0].open;
      currentSymbol.broker = `Binance Live · ${pair}`;
      currentSymbol.price = last.close;
      currentSymbol.bid = last.close;
      currentSymbol.ask = last.close;
      currentSymbol.chg = last.close - dayOpen;
      currentSymbol.pct = dayOpen ? (currentSymbol.chg / dayOpen) * 100 : 0;

      candlestickSeries.applyOptions({
        priceFormat: {
          type: 'price',
          precision: currentSymbol.decimals,
          minMove: Math.pow(10, -currentSymbol.decimals)
        }
      });
      candlestickSeries.setData(candles);
      volumeSeries.setData(candles.map((c) => ({
        time: c.time,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(8, 153, 129, 0.25)' : 'rgba(242, 54, 69, 0.25)'
      })));
      const emaData = calcEMA(candles, 20);
      emaSeries.setData(emaData);
      updateHUD(last, emaData[emaData.length - 1].value);
      updateSymbolUI();
      renderWatchlist();
      if (forceReset) {
        if (window.TradingAI) window.TradingAI.reset(currentSymbol.symbol, currentTf);
        lastSetupAlertEventId = null;
        alertedSetupStages.clear();
        chart.timeScale().fitContent();
      }
      if (typeof runAiStudy === 'function') {
        runAiStudy(false);
      }
      setMarketStatus(`Binance Live (${pair})`, 'live');
    } catch (err) {
      showToast(err.message || 'Binance feed error');
      stopBinanceFeed();
    }
  }

  function startBinanceWebSocket(pair, interval) {
    if (binanceWs) {
      binanceWs.close();
      binanceWs = null;
    }
    try {
      const ws = new WebSocket(`wss://data-stream.binance.vision/ws/${pair.toLowerCase()}@kline_${interval}`);
      binanceWs = ws;
      let lastUiUpdate = 0;
      ws.onmessage = (event) => {
        if (!isBinanceMode || replayState.active || !candles || candles.length === 0) return;
        const payload = JSON.parse(event.data);
        const k = payload && payload.k;
        if (!k) return;
        const bar = {
          time: Math.floor(k.t / 1000),
          open: parseFloat(k.o),
          high: parseFloat(k.h),
          low: parseFloat(k.l),
          close: parseFloat(k.c),
          volume: parseFloat(k.v)
        };
        const last = candles[candles.length - 1];
        if (last && bar.time === last.time) {
          candles[candles.length - 1] = bar;
        } else if (!last || bar.time > last.time) {
          candles.push(bar);
          if (candles.length > 350) candles.shift();
        }
        candlestickSeries.update(bar);
        volumeSeries.update({
          time: bar.time,
          value: bar.volume,
          color: bar.close >= bar.open ? 'rgba(8, 153, 129, 0.25)' : 'rgba(242, 54, 69, 0.25)'
        });
        const emaData = calcEMA(candles, 20);
        const lastEma = emaData[emaData.length - 1];
        if (lastEma) {
          emaSeries.update(lastEma);
        }
        const now = performance.now();
        if (now - lastUiUpdate > 300 || k.x) {
          lastUiUpdate = now;
          const dayOpen = candles[0].open;
          currentSymbol.price = bar.close;
          currentSymbol.bid = bar.close;
          currentSymbol.ask = bar.close;
          currentSymbol.chg = bar.close - dayOpen;
          currentSymbol.pct = dayOpen ? (currentSymbol.chg / dayOpen) * 100 : 0;
          updateHUD(bar, lastEma ? lastEma.value : bar.close);
          updateSymbolUI();
        }
        if (k.x && typeof runAiStudy === 'function') {
          runAiStudy(false);
        }
      };
      ws.onerror = () => {
        if (binanceWs === ws) binanceWs = null;
      };
    } catch (_) {
      // Fallback to REST polling if WebSocket is unavailable
    }
  }

  function stopBinanceFeed() {
    isBinanceMode = false;
    clearInterval(binanceTimer);
    binanceTimer = null;
    if (binanceWs) {
      binanceWs.close();
      binanceWs = null;
    }
    if (binanceConnectBtn) {
      binanceConnectBtn.textContent = 'Binance Live';
      binanceConnectBtn.classList.remove('active');
    }
  }

  if (binanceConnectBtn) {
    binanceConnectBtn.addEventListener('click', async () => {
      if (replayState.active) return;
      if (isBinanceMode) {
        stopBinanceFeed();
        isLiveSim = true;
        liveSimBtn.classList.add('active');
        liveSimLabel.textContent = 'Demo Sim';
        setMarketStatus('Simulated data', '');
        restartSimTimer();
        return;
      }
      if (isMt5Mode) disconnectMt5();
      isLiveSim = false;
      clearInterval(simTimer);
      liveSimBtn.classList.remove('active');
      liveSimLabel.textContent = 'Paused';
      isBinanceMode = true;
      binanceConnectBtn.textContent = 'Binance On';
      binanceConnectBtn.classList.add('active');
      await refreshBinanceFeed(true);
      if (isBinanceMode) {
        const pair = BINANCE_SYMBOL_MAP[currentSymbol.symbol];
        const interval = BINANCE_TF_MAP[currentTf] || '15m';
        if (pair) startBinanceWebSocket(pair, interval);
        clearInterval(binanceTimer);
        binanceTimer = setInterval(() => {
          if (!binanceWs || binanceWs.readyState !== WebSocket.OPEN) {
            refreshBinanceFeed(false);
          }
        }, 3000);
      }
    });
  }

  const finnhubConnectBtn = document.getElementById('finnhubConnectBtn');
  const FINNHUB_API_KEY = 'dcfm7nhr01qne4958890dcfm7nhr01qne495889g';
  const FINNHUB_SYMBOL_MAP = {
    XAUUSD: 'OANDA:XAU_USD',
    EURUSD: 'OANDA:EUR_USD',
    GBPUSD: 'OANDA:GBP_USD',
    BTCUSD: 'BINANCE:BTCUSDT'
  };
  let isFinnhubMode = false;
  let finnhubWs = null;

  function stopFinnhubFeed() {
    isFinnhubMode = false;
    if (finnhubWs) {
      finnhubWs.close();
      finnhubWs = null;
    }
    if (finnhubConnectBtn) {
      finnhubConnectBtn.textContent = 'Finnhub Live';
      finnhubConnectBtn.classList.remove('active');
    }
  }

  if (finnhubConnectBtn) {
    finnhubConnectBtn.addEventListener('click', async () => {
      if (replayState.active) return;
      if (isFinnhubMode) {
        stopFinnhubFeed();
        isLiveSim = true;
        liveSimBtn.classList.add('active');
        liveSimLabel.textContent = 'Demo Sim';
        setMarketStatus('Simulated data', '');
        restartSimTimer();
        return;
      }
      if (isMt5Mode) disconnectMt5();
      if (isBinanceMode) stopBinanceFeed();
      isLiveSim = false;
      clearInterval(simTimer);
      liveSimBtn.classList.remove('active');
      liveSimLabel.textContent = 'Paused';

      const fhSymbol = FINNHUB_SYMBOL_MAP[currentSymbol.symbol];
      if (!fhSymbol) {
        showToast(`${currentSymbol.symbol} is not mapped for Finnhub`);
        return;
      }

      isFinnhubMode = true;
      finnhubConnectBtn.textContent = 'Finnhub On';
      finnhubConnectBtn.classList.add('active');
      setMarketStatus(`Finnhub Live (${fhSymbol})`, 'live');

      try {
        const tdSymbolMap = { XAUUSD: 'XAU/USD', EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', BTCUSD: 'BTC/USD' };
        const tdTfMap = { '1m': '1min', '5m': '5min', '15m': '15min', '1H': '1h', '4H': '4h', '1D': '1day', '1W': '1week' };
        const tdSym = tdSymbolMap[currentSymbol.symbol] || 'XAU/USD';
        const tdInterval = tdTfMap[currentTf] || '15min';
        const tdKey = '4321c9bc52a94d52829b925ccb950ec5';
        const histRes = await fetch(`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(tdSym)}&interval=${tdInterval}&outputsize=300&apikey=${tdKey}`);
        if (histRes.ok) {
          const hist = await histRes.json();
          if (hist && Array.isArray(hist.values) && hist.values.length > 0) {
            candles = hist.values.slice().reverse().map((v) => ({
              time: Math.floor(Date.parse(v.datetime.replace(' ', 'T') + 'Z') / 1000),
              open: parseFloat(v.open),
              high: parseFloat(v.high),
              low: parseFloat(v.low),
              close: parseFloat(v.close),
              volume: parseFloat(v.volume || 0)
            }));
            candlestickSeries.setData(candles);
            volumeSeries.setData(candles.map((c) => ({
              time: c.time,
              value: c.volume,
              color: c.close >= c.open ? 'rgba(8, 153, 129, 0.25)' : 'rgba(242, 54, 69, 0.25)'
            })));
            const emaData = calcEMA(candles, 20);
            emaSeries.setData(emaData);
            if (typeof runAiStudy === 'function') runAiStudy(false);
            chart.timeScale().fitContent();
          }
        }
      } catch (_) {
        // If historical fetch fails, live ticks still stream
      }

      let lastUiUpdate = 0;
      const ws = new WebSocket(`wss://ws.finnhub.io?token=${FINNHUB_API_KEY}`);
      finnhubWs = ws;
      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'subscribe', symbol: fhSymbol }));
      };
      ws.onmessage = (event) => {
        if (!isFinnhubMode || replayState.active || !candles || candles.length === 0) return;
        const msg = JSON.parse(event.data);
        if (msg.type !== 'trade' || !Array.isArray(msg.data) || msg.data.length === 0) return;
        const trade = msg.data[msg.data.length - 1];
        const price = Number(trade.p);
        if (!Number.isFinite(price)) return;

        const last = candles[candles.length - 1];
        const bar = {
          ...last,
          high: Math.max(last.high, price),
          low: Math.min(last.low, price),
          close: price
        };
        candles[candles.length - 1] = bar;
        candlestickSeries.update(bar);

        const now = performance.now();
        if (now - lastUiUpdate > 250) {
          lastUiUpdate = now;
          const dayOpen = candles[0].open;
          currentSymbol.broker = `Finnhub Live · ${fhSymbol}`;
          currentSymbol.price = price;
          currentSymbol.bid = price;
          currentSymbol.ask = price;
          currentSymbol.chg = price - dayOpen;
          currentSymbol.pct = dayOpen ? (currentSymbol.chg / dayOpen) * 100 : 0;
          updateHUD(bar, price);
          updateSymbolUI();
        }
      };
      ws.onerror = () => {
        showToast('Finnhub WebSocket error');
        stopFinnhubFeed();
      };
    });
  }

  simSpeedSelect.addEventListener('change', (e) => {
    simSpeed = Number(e.target.value) || 1;
    restartSimTimer();
  });

  // ================= AI COPILOT & SIGNAL INTEGRATION =================
  let currentAiAnalysis = null;
  let showAiMarkers = true;
  let showAiDraw = true;
  let lastSetupAlertEventId = null;
  let alertedSetupStages = new Set();
  const JOURNAL_STORAGE_KEY = 'boicharting.signalJournal.v1';
  const JOURNAL_LIMIT = 300;
  const journalEntries = [];
  let journalStorageReady = true;
  let journalStorageError = '';
  let journalSyncBusy = false;
  let journalSyncSnapshot = null;
  let journalSyncMessage = 'Connect MT5 to load closed trades. Sync is manual and read-only.';

  function isValidVerifiedTrade(trade) {
    return Boolean(
      trade &&
      typeof trade.positionId === 'string' &&
      typeof trade.accountKey === 'string' &&
      trade.accountKey.length > 0 &&
      typeof trade.accountMode === 'string' &&
      typeof trade.server === 'string' &&
      typeof trade.currency === 'string' &&
      typeof trade.symbol === 'string' &&
      (trade.side === 'BUY' || trade.side === 'SELL') &&
      Number.isFinite(trade.entryTime) &&
      Number.isFinite(trade.exitTime) &&
      trade.exitTime >= trade.entryTime &&
      Number.isFinite(trade.volume) &&
      trade.volume > 0 &&
      Number.isFinite(trade.entryPrice) &&
      trade.entryPrice > 0 &&
      Number.isFinite(trade.exitPrice) &&
      trade.exitPrice > 0 &&
      Number.isFinite(trade.netProfit) &&
      Number.isFinite(trade.linkedAt)
    );
  }

  function isValidJournalEntry(entry) {
    return Boolean(
      entry &&
      typeof entry.id === 'string' &&
      typeof entry.symbol === 'string' &&
      typeof entry.timeframe === 'string' &&
      (entry.side === 'BUY' || entry.side === 'SELL') &&
      typeof entry.source === 'string' &&
      Number.isFinite(entry.signalTime) &&
      Number.isFinite(entry.capturedAt) &&
      Number.isFinite(entry.entry) &&
      Number.isFinite(entry.sl) &&
      Number.isFinite(entry.tp1) &&
      Number.isFinite(entry.tp2) &&
      Number.isInteger(entry.decimals) &&
      Array.isArray(entry.reasons) &&
      entry.reasons.every((reason) => typeof reason === 'string') &&
      ['open', 'win', 'loss', 'breakeven', 'skipped'].includes(entry.outcome) &&
      (entry.accountMode === undefined || typeof entry.accountMode === 'string') &&
      (entry.accountKey === undefined || typeof entry.accountKey === 'string') &&
      (entry.brokerSymbol === undefined || typeof entry.brokerSymbol === 'string') &&
      (entry.verifiedTrade === undefined || isValidVerifiedTrade(entry.verifiedTrade))
    );
  }

  function loadJournal() {
    try {
      const saved = localStorage.getItem(JOURNAL_STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed) || !parsed.every(isValidJournalEntry)) {
        throw new Error('Saved journal entries have an unsupported format.');
      }
      journalEntries.push(...parsed.slice(0, JOURNAL_LIMIT));
    } catch (error) {
      journalStorageReady = false;
      journalStorageError = error instanceof Error ? error.message : String(error);
      showToast(`Journal could not be loaded: ${journalStorageError}`);
    }
  }

  function saveJournal() {
    if (!journalStorageReady) return false;
    try {
      localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(journalEntries));
      journalStorageError = '';
      return true;
    } catch (error) {
      journalStorageError = error instanceof Error ? error.message : String(error);
      showToast(`Journal could not be saved: ${journalStorageError}`);
      return false;
    }
  }

  function formatJournalPrice(value, decimals) {
    return Number(value).toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function formatJournalMoney(value, currency) {
    const amount = Number(value);
    const formatted = amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return `${amount > 0 ? '+' : ''}${formatted} ${currency || 'account currency'}`;
  }

  function getJournalMatchCandidates(entry) {
    if (!journalSyncSnapshot || !journalSyncSnapshot.accountKey || entry.verifiedTrade) return [];
    if (entry.source !== `MT5 ${journalSyncSnapshot.accountMode} · ${journalSyncSnapshot.server}`) return [];
    if (entry.accountKey && entry.accountKey !== journalSyncSnapshot.accountKey) return [];
    if (entry.accountMode && entry.accountMode !== journalSyncSnapshot.accountMode) return [];
    if (entry.brokerSymbol && entry.brokerSymbol !== journalSyncSnapshot.symbol) return [];

    const timeframeSeconds = {
      '1m': 60,
      '5m': 300,
      '15m': 900,
      '1h': 3600,
      '4h': 14400,
      D: 86400,
      W: 604800
    }[entry.timeframe];
    if (!timeframeSeconds) return [];

    const usedPositionIds = new Set(journalEntries
      .filter((journalEntry) =>
        journalEntry.verifiedTrade &&
        journalEntry.verifiedTrade.accountKey === journalSyncSnapshot.accountKey
      )
      .map((journalEntry) => journalEntry.verifiedTrade.positionId));
    const matchUntil = entry.signalTime + timeframeSeconds * 3;
    return journalSyncSnapshot.positions.filter((position) =>
      !usedPositionIds.has(position.positionId) &&
      position.symbol === journalSyncSnapshot.symbol &&
      position.side === entry.side &&
      position.entryTime >= entry.signalTime &&
      position.entryTime <= matchUntil
    );
  }

  function renderJournalBrokerStats() {
    const container = document.getElementById('journalBrokerStats');
    const snapshot = journalSyncSnapshot;
    if (!snapshot || !snapshot.accountKey) {
      container.classList.add('hidden');
      return;
    }

    const trades = journalEntries
      .map((entry) => entry.verifiedTrade)
      .filter((trade) => trade && trade.accountKey === snapshot.accountKey)
      .sort((a, b) => a.exitTime - b.exitTime);
    const wins = trades.filter((trade) => trade.netProfit > 0);
    const losses = trades.filter((trade) => trade.netProfit < 0);
    const grossWins = wins.reduce((sum, trade) => sum + trade.netProfit, 0);
    const grossLosses = Math.abs(losses.reduce((sum, trade) => sum + trade.netProfit, 0));
    let runningNet = 0;
    let peakNet = 0;
    let maxDrawdown = 0;
    trades.forEach((trade) => {
      runningNet += trade.netProfit;
      peakNet = Math.max(peakNet, runningNet);
      maxDrawdown = Math.max(maxDrawdown, peakNet - runningNet);
    });

    container.classList.remove('hidden');
    document.getElementById('journalVerifiedCount').textContent = String(trades.length);
    document.getElementById('journalVerifiedWinRate').textContent = trades.length
      ? `${(wins.length / trades.length * 100).toFixed(1)}%`
      : '—';
    document.getElementById('journalVerifiedNet').textContent = formatJournalMoney(
      trades.reduce((sum, trade) => sum + trade.netProfit, 0),
      snapshot.accountCurrency
    );
    document.getElementById('journalVerifiedProfitFactor').textContent =
      grossLosses > 0
        ? (grossWins / grossLosses).toFixed(2)
        : grossWins > 0 ? '∞' : '—';
    document.getElementById('journalVerifiedDrawdown').textContent = formatJournalMoney(
      -maxDrawdown,
      snapshot.accountCurrency
    );
  }

  function renderJournal() {
    const items = document.getElementById('journalItems');
    const empty = document.getElementById('journalEmpty');
    const syncButton = document.getElementById('journalSyncBtn');
    const closedEntries = journalEntries.filter((entry) =>
      ['win', 'loss', 'breakeven'].includes(entry.outcome)
    );
    const wins = closedEntries.filter((entry) => entry.outcome === 'win').length;
    document.getElementById('journalTotal').textContent = String(journalEntries.length);
    document.getElementById('journalClosed').textContent = String(closedEntries.length);
    document.getElementById('journalWinRate').textContent = closedEntries.length
      ? `${(wins / closedEntries.length * 100).toFixed(1)}%`
      : '—';
    document.getElementById('journalNote').textContent = journalStorageError
      ? `Journal storage issue: ${journalStorageError}`
      : 'Saved only in this browser. Manual outcomes are separate from MT5-linked trades and do not predict future performance.';
    syncButton.disabled =
      !journalStorageReady || !isMt5Mode || !mt5AccountKey || replayState.active || journalSyncBusy;
    syncButton.textContent = journalSyncBusy ? 'Syncing…' : 'Sync MT5';
    syncButton.title = !isMt5Mode
      ? 'Connect MT5 to read closed positions'
      : !mt5AccountKey
        ? 'Restart the updated local bridge to enable safe account matching'
        : replayState.active
          ? 'Exit replay before syncing MT5 history'
          : 'Read closed positions from the selected MT5 account';
    document.getElementById('journalBrokerStatus').textContent = journalSyncMessage;
    items.replaceChildren();
    empty.hidden = journalEntries.length > 0;
    if (!journalEntries.length && journalStorageReady) {
      empty.textContent = 'Confirmed live/demo setups will appear here. Replay signals are not logged automatically.';
    } else if (!journalStorageReady) {
      empty.hidden = false;
      empty.textContent = 'Journal data is unavailable. Check the browser storage error above before continuing.';
    }

    journalEntries.forEach((entry) => {
      const card = document.createElement('article');
      card.className = 'journal-entry';

      const header = document.createElement('div');
      header.className = 'journal-entry-head';
      const title = document.createElement('strong');
      title.textContent = `${entry.symbol} · ${entry.side}`;
      const source = document.createElement('span');
      source.textContent = entry.source;
      header.append(title, source);
      card.appendChild(header);

      const meta = document.createElement('div');
      meta.className = 'journal-entry-meta';
      meta.textContent = `${entry.timeframe} · ${new Date(entry.signalTime * 1000).toLocaleString()}`;
      card.appendChild(meta);

      const levels = document.createElement('div');
      levels.className = 'journal-entry-levels';
      [
        ['Entry', entry.entry],
        ['SL', entry.sl],
        ['TP1', entry.tp1],
        ['TP2', entry.tp2]
      ].forEach(([label, price]) => {
        const level = document.createElement('span');
        level.textContent = `${label} ${formatJournalPrice(price, entry.decimals)}`;
        levels.appendChild(level);
      });
      card.appendChild(levels);

      if (entry.reasons.length) {
        const evidence = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = 'Signal evidence';
        const reasons = document.createElement('div');
        reasons.textContent = entry.reasons.join(' · ');
        evidence.append(summary, reasons);
        card.appendChild(evidence);
      }

      if (entry.verifiedTrade) {
        const verified = document.createElement('div');
        verified.className = 'journal-entry-verified';
        const result = entry.verifiedTrade.netProfit > 0
          ? 'WIN'
          : entry.verifiedTrade.netProfit < 0 ? 'LOSS' : 'BREAKEVEN';
        const verifiedText = document.createElement('strong');
        verifiedText.textContent =
          `MT5 linked · ${result} · ${formatJournalMoney(entry.verifiedTrade.netProfit, entry.verifiedTrade.currency)}`;
        const verifiedMeta = document.createElement('div');
        verifiedMeta.textContent =
          `${entry.verifiedTrade.accountMode} · ${entry.verifiedTrade.server} · ` +
          `position ${entry.verifiedTrade.positionId} · user-confirmed association`;
        verified.append(verifiedText, verifiedMeta);
        card.appendChild(verified);
      } else {
        const candidates = getJournalMatchCandidates(entry);
        if (candidates.length) {
          const linkBox = document.createElement('div');
          linkBox.className = 'journal-entry-link';
          const linkLabel = document.createElement('strong');
          linkLabel.textContent = `Possible MT5 match${candidates.length === 1 ? '' : 'es'} · confirm before linking`;
          const controls = document.createElement('div');
          controls.className = 'journal-entry-link-controls';
          const tradeSelect = document.createElement('select');
          tradeSelect.setAttribute('aria-label', `MT5 position for ${entry.symbol} ${entry.timeframe}`);
          candidates.forEach((position) => {
            const option = document.createElement('option');
            option.value = position.positionId;
            option.textContent =
              `${new Date(position.entryTime * 1000).toLocaleString()} · ` +
              `${formatJournalMoney(position.netProfit, journalSyncSnapshot.accountCurrency)}`;
            tradeSelect.appendChild(option);
          });
          const linkButton = document.createElement('button');
          linkButton.type = 'button';
          linkButton.textContent = 'Confirm link';
          linkButton.disabled = !journalStorageReady || journalSyncBusy;
          linkButton.addEventListener('click', () => {
            const snapshot = journalSyncSnapshot;
            const position = snapshot &&
              snapshot.positions.find((item) => item.positionId === tradeSelect.value);
            if (!snapshot || !position) {
              showToast('MT5 history changed. Sync again before linking this trade.');
              return;
            }
            const alreadyLinked = journalEntries.some((journalEntry) =>
              journalEntry !== entry &&
              journalEntry.verifiedTrade &&
              journalEntry.verifiedTrade.accountKey === snapshot.accountKey &&
              journalEntry.verifiedTrade.positionId === position.positionId
            );
            if (alreadyLinked) {
              showToast('This MT5 position is already linked to another signal.');
              renderJournal();
              return;
            }

            entry.verifiedTrade = {
              ...position,
              accountKey: snapshot.accountKey,
              accountMode: snapshot.accountMode,
              server: snapshot.server,
              currency: snapshot.accountCurrency,
              linkedAt: Date.now()
            };
            if (!saveJournal()) {
              delete entry.verifiedTrade;
              renderJournal();
              return;
            }
            journalSyncMessage =
              `Linked MT5 position ${position.positionId}. Broker P/L includes reported profit, commission, swap, and fee; manual outcome was not changed.`;
            renderJournal();
          });
          controls.append(tradeSelect, linkButton);
          linkBox.append(linkLabel, controls);
          card.appendChild(linkBox);
        }
      }

      const outcomeRow = document.createElement('div');
      outcomeRow.className = 'journal-entry-outcome';
      const outcomeLabel = document.createElement('label');
      outcomeLabel.textContent = 'Manual outcome';
      const outcome = document.createElement('select');
      outcome.setAttribute('aria-label', `Outcome for ${entry.symbol} ${entry.timeframe} ${entry.side}`);
      [
        ['open', 'Open'],
        ['win', 'Win'],
        ['loss', 'Loss'],
        ['breakeven', 'Breakeven'],
        ['skipped', 'Skipped']
      ].forEach(([value, label]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        outcome.appendChild(option);
      });
      outcome.value = entry.outcome;
      outcome.disabled = !journalStorageReady;
      outcome.addEventListener('change', () => {
        entry.outcome = outcome.value;
        saveJournal();
        renderJournal();
      });
      outcomeRow.append(outcomeLabel, outcome);
      card.appendChild(outcomeRow);
      items.appendChild(card);
    });

    document.getElementById('journalExportBtn').disabled =
      !journalStorageReady || journalEntries.length === 0;
    renderJournalBrokerStats();
  }

  function recordConfirmedSetup(analysis) {
    if (replayState.active || !analysis || analysis.action === 'WAIT' ||
        !analysis.setupEvent || !Number.isFinite(analysis.entry)) return;
    const signalTime = Number(analysis.setupEvent.time);
    const source = isMt5Mode
      ? currentSymbol.broker
      : 'Demo-generated data';
    const accountIdentity = isMt5Mode ? mt5AccountKey : '';
    const id = `${currentSymbol.symbol}:${currentTf}:${source}:${accountIdentity}:` +
      `${analysis.side}:${signalTime}`;
    if (!journalStorageReady || journalEntries.some((entry) => entry.id === id)) return;

    const entry = {
      id,
      symbol: currentSymbol.symbol,
      timeframe: currentTf,
      side: analysis.side,
      source,
      signalTime,
      capturedAt: Date.now(),
      entry: analysis.entry,
      sl: analysis.sl,
      tp1: analysis.tp1,
      tp2: analysis.tp2,
      decimals: currentSymbol.decimals,
      reasons: analysis.reasons.slice(),
      accountMode: isMt5Mode ? mt5AccountMode : '',
      accountKey: accountIdentity,
      brokerSymbol: isMt5Mode ? (currentSymbol.mt5Symbol || currentSymbol.symbol) : '',
      outcome: 'open'
    };
    journalEntries.unshift(entry);
    if (journalEntries.length > JOURNAL_LIMIT) journalEntries.length = JOURNAL_LIMIT;
    saveJournal();
    renderJournal();
  }

  function isValidBrokerPosition(position) {
    return Boolean(
      position &&
      typeof position.positionId === 'string' &&
      position.positionId.length > 0 &&
      typeof position.symbol === 'string' &&
      (position.side === 'BUY' || position.side === 'SELL') &&
      Number.isFinite(position.entryTime) &&
      Number.isFinite(position.exitTime) &&
      position.exitTime >= position.entryTime &&
      Number.isFinite(position.volume) &&
      position.volume > 0 &&
      Number.isFinite(position.entryPrice) &&
      position.entryPrice > 0 &&
      Number.isFinite(position.exitPrice) &&
      position.exitPrice > 0 &&
      Number.isFinite(position.netProfit)
    );
  }

  async function syncJournalWithMt5() {
    if (journalSyncBusy || replayState.active) return;
    if (!isMt5Mode) {
      showToast('Connect MT5 before syncing closed positions.');
      return;
    }

    const historyDays = Number(document.getElementById('journalHistoryDays').value);
    if (![30, 90].includes(historyDays)) {
      showToast('Choose a supported MT5 history range.');
      return;
    }
    if (!mt5AccountKey) {
      journalSyncMessage = 'MT5 did not provide an account identity; trade linking is unavailable.';
      renderJournal();
      showToast(journalSyncMessage);
      return;
    }

    if (journalSyncSnapshot && journalSyncSnapshot.accountKey !== mt5AccountKey) {
      journalSyncSnapshot = null;
    }
    const endTime = Math.floor(Date.now() / 1000);
    const startTime = endTime - historyDays * 24 * 60 * 60;
    const params = new URLSearchParams({
      symbol: currentSymbol.symbol,
      from: String(startTime),
      to: String(endTime)
    });
    journalSyncSnapshot = null;
    journalSyncBusy = true;
    journalSyncMessage =
      `Reading ${historyDays} days of closed ${currentSymbol.mt5Symbol || currentSymbol.symbol} positions from MT5…`;
    renderJournal();

    try {
      let response;
      try {
        response = await fetch(
          `http://127.0.0.1:8765/api/mt5/closed-positions?${params.toString()}`,
          { cache: 'no-store' }
        );
      } catch (error) {
        throw new Error('Cannot reach the local MT5 bridge. Restart start_mt5_feed.bat after updating it.');
      }

      let payload;
      try {
        payload = await response.json();
      } catch (error) {
        throw new Error('The local MT5 bridge returned an invalid history response.');
      }
      if (!response.ok) {
        throw new Error(payload.error || `MT5 history request failed (${response.status}).`);
      }
      if (
        !payload ||
        typeof payload.accountKey !== 'string' ||
        payload.accountKey !== mt5AccountKey ||
        payload.accountMode !== mt5AccountMode ||
        payload.requestedSymbol !== currentSymbol.symbol ||
        payload.symbol !== currentSymbol.mt5Symbol ||
        typeof payload.server !== 'string' ||
        typeof payload.accountCurrency !== 'string' ||
        !Array.isArray(payload.positions) ||
        !payload.positions.every((position) =>
          isValidBrokerPosition(position) && position.symbol === payload.symbol
        )
      ) {
        throw new Error('MT5 history did not match the connected account or contained invalid position data.');
      }

      journalSyncSnapshot = {
        accountKey: payload.accountKey,
        accountMode: payload.accountMode,
        server: payload.server,
        accountCurrency: payload.accountCurrency,
        symbol: payload.symbol,
        historyDays,
        positions: payload.positions
      };
      const possibleLinks = journalEntries.reduce(
        (count, entry) => count + getJournalMatchCandidates(entry).length,
        0
      );
      journalSyncMessage = payload.positions.length
        ? `Loaded ${payload.positions.length} closed ${payload.symbol} positions from MT5 ${payload.accountMode} (${historyDays} days). ${possibleLinks} possible signal links; confirm each link manually.`
        : `No closed ${payload.symbol} positions found in the last ${historyDays} days for MT5 ${payload.accountMode}.`;
    } catch (error) {
      journalSyncMessage =
        `MT5 history sync failed: ${error instanceof Error ? error.message : String(error)}`;
      showToast(journalSyncMessage);
    } finally {
      journalSyncBusy = false;
      renderJournal();
    }
  }

  function exportJournalCsv() {
    if (!journalStorageReady || !journalEntries.length) return;
    const fields = [
      'signal_time', 'captured_at', 'symbol', 'timeframe', 'side', 'source',
      'entry', 'stop_loss', 'take_profit_1', 'take_profit_2', 'manual_outcome', 'evidence',
      'mt5_account_mode', 'mt5_server', 'mt5_symbol', 'mt5_position_id', 'mt5_entry_time',
      'mt5_exit_time', 'mt5_volume', 'mt5_entry_price', 'mt5_exit_price',
      'mt5_net_profit', 'mt5_currency'
    ];
    const quoteCsv = (value) => `"${String(value).replace(/"/g, '""')}"`;
    const rows = journalEntries.map((entry) => {
      const trade = entry.verifiedTrade;
      return [
        new Date(entry.signalTime * 1000).toISOString(),
        new Date(entry.capturedAt).toISOString(),
        entry.symbol,
        entry.timeframe,
        entry.side,
        entry.source,
        entry.entry,
        entry.sl,
        entry.tp1,
        entry.tp2,
        entry.outcome,
        entry.reasons.join(' · '),
        trade ? trade.accountMode : '',
        trade ? trade.server : '',
        trade ? trade.symbol : '',
        trade ? trade.positionId : '',
        trade ? new Date(trade.entryTime * 1000).toISOString() : '',
        trade ? new Date(trade.exitTime * 1000).toISOString() : '',
        trade ? trade.volume : '',
        trade ? trade.entryPrice : '',
        trade ? trade.exitPrice : '',
        trade ? trade.netProfit : '',
        trade ? trade.currency : ''
      ].map(quoteCsv).join(',');
    });
    const csv = [fields.map(quoteCsv).join(','), ...rows].join('\r\n');
    try {
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'trading-signal-journal.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      showToast(`Journal export failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  function formatRiskNumber(value, digits = 2) {
    return Number(value).toLocaleString(undefined, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function decimalPlaces(value) {
    const [coefficient, exponentText] = String(value).toLowerCase().split('e');
    const decimals = (coefficient.split('.')[1] || '').length;
    return Math.min(8, Math.max(0, decimals - Number(exponentText || 0)));
  }

  function renderRiskCalculator() {
    const specs = mt5SymbolSpecs;
    const hasSpecs = Boolean(
      isMt5Mode &&
      specs &&
      specs.tickSize &&
      specs.tickValueLoss &&
      specs.volumeMin &&
      specs.volumeMax &&
      specs.volumeStep
    );
    const availability = document.getElementById('riskCalcAvailability');
    availability.textContent = hasSpecs
      ? `MT5 · ${specs.currency || 'account currency'}`
      : isMt5Mode
      ? 'MT5 contract specs incomplete'
      : 'Connect MT5 for broker specs';
    document.getElementById('riskTickSize').textContent =
      specs && specs.tickSize ? String(specs.tickSize) : '—';
    document.getElementById('riskTickValue').textContent =
      specs && specs.tickValueLoss
        ? `${formatRiskNumber(specs.tickValueLoss, 6)} ${specs.currency || ''}`.trim()
        : '—';
    document.getElementById('riskLotRules').textContent =
      specs && specs.volumeMin && specs.volumeStep
        ? `${specs.volumeMin} / ${specs.volumeStep}`
        : '—';
    document.getElementById('riskLotMax').textContent =
      specs && specs.volumeMax ? String(specs.volumeMax) : '—';
    document.getElementById('riskCalcNote').textContent =
      `${replayState.active
        ? 'Replay prices are historical; they are not current trade levels. '
        : mt5ConnectionState === 'stale' || mt5ConnectionState === 'error'
        ? 'Quote is stale/offline; verify current market prices. '
        : ''}` +
      'Estimate only; commission and slippage are excluded. This calculator never places orders.';
    const useSignalButton = document.getElementById('useSignalLevelsBtn');
    useSignalButton.disabled = replayState.active || !currentAiAnalysis ||
      currentAiAnalysis.action === 'WAIT' ||
      !Number.isFinite(currentAiAnalysis.entry) ||
      !Number.isFinite(currentAiAnalysis.sl);
    updateRiskCalculation();
  }

  function updateRiskCalculation() {
    const result = document.getElementById('riskResult');
    const specs = mt5SymbolSpecs;
    const metadataReady = Boolean(
      isMt5Mode &&
      specs &&
      specs.tickSize &&
      specs.tickValueLoss &&
      specs.volumeMin &&
      specs.volumeMax &&
      specs.volumeStep
    );
    const showMessage = (message, warning = false) => {
      result.textContent = message;
      result.classList.toggle('warning', warning);
    };
    if (!metadataReady) {
      showMessage(isMt5Mode
        ? 'MT5 did not provide complete valid tick and volume specifications; lot size is unavailable.'
        : 'Connect MT5 to load verified broker tick values and lot limits.');
      return;
    }

    const balance = Number(document.getElementById('riskAccountBalance').value);
    const riskPercent = Number(document.getElementById('riskPercent').value);
    const entry = Number(document.getElementById('riskEntry').value);
    const stop = Number(document.getElementById('riskStop').value);
    if (![balance, riskPercent, entry, stop].every(Number.isFinite) ||
        balance <= 0 || riskPercent <= 0 || riskPercent > 100 || entry <= 0 || stop <= 0) {
      showMessage('Enter a positive balance, risk percentage, entry, and stop.');
      return;
    }

    const stopDistance = Math.abs(entry - stop);
    if (stopDistance <= 0) {
      showMessage('Entry and stop must be different prices.', true);
      return;
    }

    const riskBudget = balance * riskPercent / 100;
    const lossPerPriceUnit = specs.tickValueLoss / specs.tickSize;
    const rawLots = riskBudget / (stopDistance * lossPerPriceUnit);
    if (!Number.isFinite(rawLots) || rawLots <= 0) {
      showMessage('Could not calculate a valid size from the broker specifications.', true);
      return;
    }
    if (rawLots > specs.volumeMax) {
      showMessage(
        `Required size is ${formatRiskNumber(rawLots, decimalPlaces(specs.volumeStep))} lots, ` +
        `above the broker maximum of ${specs.volumeMax}.`,
        true
      );
      return;
    }

    const volumeSteps = Math.floor(rawLots / specs.volumeStep + 1e-10);
    const lots = Number((volumeSteps * specs.volumeStep).toFixed(decimalPlaces(specs.volumeStep)));
    if (lots < specs.volumeMin) {
      const minimumRisk = specs.volumeMin * stopDistance * lossPerPriceUnit;
      showMessage(
        `Minimum lot ${specs.volumeMin} would risk about ${formatRiskNumber(minimumRisk)} ` +
        `${specs.currency || 'account currency'}, above your ${formatRiskNumber(riskBudget)} budget.`,
        true
      );
      return;
    }

    const estimatedRisk = lots * stopDistance * lossPerPriceUnit;
    showMessage(
      `Estimated size: ${formatRiskNumber(lots, decimalPlaces(specs.volumeStep))} lots · ` +
      `estimated stop risk: ${formatRiskNumber(estimatedRisk)} ${specs.currency || 'account currency'} ` +
      `(budget ${formatRiskNumber(riskBudget)}).`.trim()
    );
  }

  function showStaleDataWait() {
    const age = formatMt5TickAge(Date.now() / 1000 - mt5TickTime);
    const offline = mt5ConnectionState === 'error';
    const message = offline
      ? 'MT5 connection is offline. Reconnect before using a new signal.'
      : `The latest MT5 quote is ${age} old. Check that MT5 is connected and the market is trading; signals resume automatically when a fresh tick arrives.`;
    currentAiAnalysis = null;
    renderRiskCalculator();
    document.getElementById('aiActionText').textContent = 'WAIT';
    document.getElementById('aiActionText').className = 'ai-action-text wait';
    document.getElementById('aiConfPill').textContent = offline ? 'FEED OFFLINE' : 'STALE MARKET DATA';
    document.getElementById('aiRrText').textContent = 'RR —';
    document.getElementById('aiEntryVal').textContent = '—';
    document.getElementById('aiSlVal').textContent = '—';
    document.getElementById('aiTp1Val').textContent = '—';
    document.getElementById('aiTp2Val').textContent = '—';
    document.getElementById('aiWatchZoneKind').textContent = 'Unavailable';
    document.getElementById('aiWatchZoneRange').textContent = '—';
    document.getElementById('aiWatchZoneStatus').textContent = message;
    document.getElementById('aiPlotBtn').disabled = true;
    [
      'aiWinRate',
      'aiOosWinRate',
      'aiProfitFactor',
      'aiExpectancy',
      'aiMaxDrawdown'
    ].forEach((id) => {
      document.getElementById(id).textContent = '—';
    });
    document.getElementById('aiOosTrades').textContent = '0';
    document.getElementById('aiBacktestNote').textContent =
      `Backtest paused: MT5 quote is ${offline ? 'offline' : `${age} old`}. No demo or stale-data statistics are shown.`;
    document.getElementById('aiReasonsList').textContent = message;
    document.getElementById('aiProgressList').innerHTML =
      `<div class="ai-progress-item"><span class="ai-progress-mark" aria-hidden="true">!</span>` +
      `<span class="ai-progress-label">Market data</span><span class="ai-progress-detail">${message}</span></div>`;
    const genEl = document.getElementById('aiGenBadge');
    if (genEl) genEl.textContent = `MT5 ${mt5AccountMode} · ${offline ? 'OFFLINE' : 'STALE'}`;
    const feedNote = document.getElementById('aiFeedNote');
    if (feedNote) {
      feedNote.textContent =
        `Read-only MT5 ${mt5AccountMode} · last tick ${age} ago. ` +
        'Check that MT5 is connected and the market is trading. Signals resume automatically on fresh data; no simulated fallback is used.';
    }
    candlestickSeries.setMarkers([]);
    requestOverlayRender();
  }

  function showSetupStageAlert(analysis) {
    if (replayState.active || (isMt5Mode && mt5ConnectionState !== 'connected')) return;
    if (!analysis || !analysis.setupEvent) return;
    const progress = new Map(analysis.progress.map((step) => [step.id, step]));
    const zone = analysis.watchZone;
    const zoneName = zone
      ? `${zone.side === 'bull' ? 'Bullish' : 'Bearish'} ${zone.kind} ` +
        `${fmtPrice(zone.bottom)} to ${fmtPrice(zone.top)}`
      : 'FVG / OB zone';
    let stage = null;
    if (analysis.action !== 'WAIT') {
      stage = { id: 'confirmed', message: `Confirmed ${analysis.action} setup` };
    } else if (analysis.structure === 'Setup expired') {
      stage = { id: 'expired', message: 'Setup expired' };
    } else if (analysis.structure === 'Setup closed') {
      stage = { id: 'closed', message: `Setup closed: ${analysis.reasons[0]}` };
    } else if (progress.get('confirmation') && progress.get('confirmation').complete &&
        progress.get('risk') && !progress.get('risk').complete) {
      stage = {
        id: 'risk-blocked',
        message: `Candle confirmed in ${zoneName}, but the stop-distance risk check failed; no signal`
      };
    } else if (progress.get('retest') && progress.get('retest').complete) {
      stage = {
        id: 'retest',
        message: `${zoneName} reached on a closed candle; waiting for confirmation. No signal yet`
      };
    } else if (progress.get('structure') && progress.get('structure').complete) {
      stage = { id: 'displacement', message: 'Displacement broke structure; waiting for a zone retest' };
    } else if (progress.get('sweep') && progress.get('sweep').complete) {
      const blockers = ['higher', 'trend']
        .map((id) => progress.get(id))
        .filter((step) => step && !step.complete)
        .map((step) => step.detail);
      stage = {
        id: 'sweep',
        message: `Liquidity sweep detected (${analysis.setupEvent.side} watch); ` +
          (blockers.length ? blockers.join(' ') : 'waiting for displacement and structure confirmation')
      };
    }
    if (!stage) return;

    const eventId = `${currentSymbol.symbol}:${currentTf}:` +
      `${analysis.setupEvent.side}:${analysis.setupEvent.time}`;
    if (eventId !== lastSetupAlertEventId) {
      lastSetupAlertEventId = eventId;
      alertedSetupStages.clear();
    }
    if (alertedSetupStages.has(stage.id)) return;
    alertedSetupStages.add(stage.id);
    const source = isMt5Mode ? `MT5 ${mt5AccountMode}` : 'demo';
    showToast(`${source} ${currentSymbol.symbol} (${currentTf}): ${stage.message}`);
  }

  function runAiStudy(retrain = false) {
    if (isMt5Mode && !replayState.active && mt5ConnectionState !== 'connected') {
      showStaleDataWait();
      return;
    }
    if (!window.TradingAI || candles.length < 55) return;
    const analysisSymbol = replayState.active
      ? `${currentSymbol.symbol}:REPLAY:${replayState.cursor}`
      : currentSymbol.symbol;
    currentAiAnalysis = window.TradingAI.analyze(
      candles,
      currentSymbol.decimals,
      retrain,
      analysisSymbol,
      currentTf,
      currentSymbol.spread,
      replayState.active
    );
    if (replayState.active) window.TradingAI.reset(analysisSymbol, currentTf);
    if (!currentAiAnalysis) return;

    const a = currentAiAnalysis;
    renderRiskCalculator();
    const actionEl = document.getElementById('aiActionText');
    actionEl.textContent = a.action;
    actionEl.className = `ai-action-text ${a.side === 'BUY' ? 'up' : a.side === 'SELL' ? 'down' : 'wait'}`;

    document.getElementById('aiConfPill').textContent = a.side ? 'SETUP ACTIVE' : 'WAIT FOR SETUP';
    document.getElementById('aiRrText').textContent = `RR ${a.rr}`;
    document.getElementById('aiEntryVal').textContent = a.entry === null ? '—' : fmtPrice(a.entry);
    document.getElementById('aiSlVal').textContent = a.sl === null ? '—' : fmtPrice(a.sl);
    document.getElementById('aiTp1Val').textContent = a.tp1 === null ? '—' : fmtPrice(a.tp1);
    document.getElementById('aiTp2Val').textContent = a.tp2 === null ? '—' : fmtPrice(a.tp2);
    const watchZone = a.watchZone;
    document.getElementById('aiWatchZoneKind').textContent = watchZone
      ? `${watchZone.side === 'bull' ? 'BUY' : 'SELL'} · ${watchZone.kind}`
      : 'No qualified zone';
    document.getElementById('aiWatchZoneRange').textContent = watchZone
      ? `${fmtPrice(watchZone.bottom)} to ${fmtPrice(watchZone.top)}`
      : '—';
    document.getElementById('aiWatchZoneStatus').textContent = !watchZone
      ? a.reasons && a.reasons[0]
        ? `No qualified zone yet. ${a.reasons[0]}`
        : 'No qualified zone yet. Waiting for a confirmed setup.'
      : a.action !== 'WAIT'
      ? `${a.action} confirmed after candle close.`
      : watchZone.retested
      ? 'Zone reached on the latest closed candle; waiting for confirmation. No signal yet.'
      : 'Waiting for price to enter the zone.';

    document.getElementById('aiWinRate').textContent =
      a.stats.inSample.winRate === null ? '—' : `${a.stats.inSample.winRate}%`;
    document.getElementById('aiOosWinRate').textContent =
      a.stats.outOfSample.winRate === null ? '—' : `${a.stats.outOfSample.winRate}%`;
    document.getElementById('aiProfitFactor').textContent =
      a.stats.outOfSample.profitFactor === null ? '—' : a.stats.outOfSample.profitFactor;
    document.getElementById('aiExpectancy').textContent =
      a.stats.outOfSample.expectancyR === null ? '—' : `${a.stats.outOfSample.expectancyR}R`;
    document.getElementById('aiMaxDrawdown').textContent =
      a.stats.outOfSample.maxDrawdownR === null ? '—' : `${a.stats.outOfSample.maxDrawdownR}R`;
    document.getElementById('aiOosTrades').textContent = a.stats.outOfSample.totalTrades;
    document.getElementById('aiBacktestNote').textContent =
      `Chronological 70/30 split · 50% TP1 / 50% TP2 · 20-bar max hold · ${a.stats.totalTrades} trades · ` +
      `${a.stats.studiedBars} closed bars · spread ${fmtPrice(a.stats.spread)} modeled. ` +
      'OOS metrics require at least 10 trades.';
    const genEl = document.getElementById('aiGenBadge');
    if (genEl) {
      genEl.textContent = replayState.active
        ? `REPLAY · ${replayState.feedLabel}`
        : isMt5Mode
        ? `MT5 ${mt5AccountMode}${mt5ConnectionState === 'connected' ? '' : ' · STALE'}`
        : 'DEMO DATA';
    }
    const feedNote = document.getElementById('aiFeedNote');
    if (feedNote) {
      feedNote.textContent = replayState.active
        ? `Historical replay from ${replayState.feedLabel} · analysis uses candles visible at each step. ` +
          'No live alerts or journal entries are created during replay.'
        : isMt5Mode
        ? `Read-only ${currentSymbol.broker} feed · ${currentSymbol.mt5Symbol || currentSymbol.symbol} · ` +
          `last tick ${formatMt5TickAge(Date.now() / 1000 - mt5TickTime)} ago · no orders are sent. ` +
          'Spread is modeled; slippage and commission are not.'
        : 'Demo-generated prices only. Not connected to a live broker. Spread is modeled; slippage and commission are not.';
    }

    const reasonsEl = document.getElementById('aiReasonsList');
    reasonsEl.innerHTML = a.reasons.map((r) => `<div>• ${r}</div>`).join('');
    const progressEl = document.getElementById('aiProgressList');
    progressEl.innerHTML = a.progress.map((step) => `
      <div class="ai-progress-item${step.complete ? ' complete' : ''}">
        <span class="ai-progress-mark" aria-hidden="true">${step.complete ? '✓' : '○'}</span>
        <span class="ai-progress-label">${step.label}</span>
        <span class="ai-progress-detail">${step.detail}</span>
      </div>
    `).join('');
    document.getElementById('aiPlotBtn').disabled = a.action === 'WAIT';

    if (document.getElementById('aiSignalAlertsToggle').checked) {
      showSetupStageAlert(a);
    }
    if (!replayState.active) recordConfirmedSetup(a);
    candlestickSeries.setMarkers(showAiMarkers ? a.markers : []);
    requestOverlayRender();
  }

  function pauseReplayPlayback() {
    clearInterval(replayState.timer);
    replayState.timer = null;
    document.getElementById('replayToggleBtn').textContent = 'Play';
  }

  function setReplayCursor(cursor) {
    if (!replayState.active) return;
    const lastIndex = replayState.source.length - 1;
    replayState.cursor = Math.max(61, Math.min(lastIndex, Math.floor(cursor)));
    candles = replayState.source.slice(0, replayState.cursor + 1);
    const lastCandle = candles[candles.length - 1];
    const firstCandle = replayState.source[0];
    currentSymbol.price = lastCandle.close;
    currentSymbol.bid = undefined;
    currentSymbol.ask = undefined;
    currentSymbol.chg = lastCandle.close - firstCandle.close;
    currentSymbol.pct = firstCandle.close
      ? currentSymbol.chg / firstCandle.close * 100
      : 0;
    currentSymbol.broker = `REPLAY · ${replayState.feedLabel}`;

    candlestickSeries.setData(candles);
    volumeSeries.setData(candles.map((candle) => ({
      time: candle.time,
      value: candle.volume,
      color: candle.close >= candle.open ? 'rgba(8, 153, 129, 0.25)' : 'rgba(242, 54, 69, 0.25)'
    })));
    const emaData = calcEMA(candles, 20);
    emaSeries.setData(emaData);
    updateHUD(lastCandle, emaData[emaData.length - 1].value);
    updateSymbolUI();
    chart.timeScale().setVisibleLogicalRange({
      from: Math.max(0, candles.length - 110),
      to: candles.length + 18
    });

    const timeLabel = new Date(lastCandle.time * 1000).toLocaleString();
    document.getElementById('replaySlider').value = String(replayState.cursor);
    document.getElementById('replayTimeLabel').textContent =
      `${timeLabel} · ${replayState.cursor + 1}/${replayState.source.length}`;
    setMarketStatus(`Historical replay · ${replayState.feedLabel}`, 'paused');
    runAiStudy(false);
    requestOverlayRender();
    if (replayState.cursor >= lastIndex) pauseReplayPlayback();
  }

  function advanceReplay() {
    if (!replayState.active) return;
    if (replayState.cursor >= replayState.source.length - 1) {
      pauseReplayPlayback();
      return;
    }
    setReplayCursor(replayState.cursor + 1);
  }

  function toggleReplayPlayback() {
    if (!replayState.active) return;
    if (replayState.timer) {
      pauseReplayPlayback();
      return;
    }
    document.getElementById('replayToggleBtn').textContent = 'Pause';
    replayState.timer = setInterval(advanceReplay, Math.max(120, Math.round(1000 / replayState.speed)));
  }

  function startReplay() {
    if (replayState.active) return;
    if (candles.length < 62) {
      showToast('Replay needs at least 62 candles in the current chart');
      return;
    }

    replayState.source = candles.map((candle) => ({ ...candle }));
    replayState.cursor = Math.max(61, replayState.source.length - 40);
    replayState.rightPanelWasVisible = !rightPanel.classList.contains('hidden');
    if (mobilePanelQuery.matches) rightPanel.classList.add('hidden');
    replayState.wasSimRunning = isLiveSim;
    replayState.symbolSnapshot = { ...currentSymbol };
    replayState.mt5ConnectDisabled = mt5ConnectBtn.disabled;
    replayState.mt5ConnectText = mt5ConnectBtn.textContent;
    replayState.mt5ConnectTitle = mt5ConnectBtn.title;
    replayState.simSpeedDisabled = simSpeedSelect.disabled;
    replayState.simSpeedHidden = simSpeedSelect.hidden;
    replayState.visibleRange = chart.timeScale().getVisibleLogicalRange();
    replayState.alertButtonDisabled = document.getElementById('alertBtn').disabled;
    replayState.feedLabel = isMt5Mode ? currentSymbol.broker : 'DEMO DATA';
    replayState.active = true;

    clearInterval(simTimer);
    simTimer = null;
    clearInterval(mt5PollTimer);
    mt5PollTimer = null;
    mt5RequestId += 1;
    document.body.classList.add('replay-active');
    document.getElementById('replayControls').classList.remove('hidden');
    document.getElementById('replaySlider').min = '61';
    document.getElementById('replaySlider').max = String(replayState.source.length - 1);
    document.getElementById('replaySpeedSelect').value = '1';
    replayState.speed = 1;

    document.getElementById('symbolSearchBtn').disabled = true;
    document.querySelectorAll('.tf-btn').forEach((button) => { button.disabled = true; });
    liveSimBtn.disabled = true;
    mt5ConnectBtn.disabled = true;
    simSpeedSelect.disabled = true;
    document.getElementById('alertBtn').disabled = true;
    const replayLabel = document.querySelector('#replayBtn span');
    replayLabel.textContent = 'Exit Replay';
    document.getElementById('replayBtn').classList.add('active');
    document.getElementById('replayBtn').title = 'Exit historical replay';
    renderJournal();
    setReplayCursor(replayState.cursor);
  }

  function exitReplay() {
    if (!replayState.active) return;
    pauseReplayPlayback();
    const source = replayState.source;
    const visibleRange = replayState.visibleRange;
    const snapshot = replayState.symbolSnapshot;
    const wasSimRunning = replayState.wasSimRunning;
    const restoreRightPanel = replayState.rightPanelWasVisible;
    replayState.active = false;
    replayState.source = [];
    replayState.symbolSnapshot = null;
    replayState.visibleRange = null;
    document.body.classList.remove('replay-active');
    document.getElementById('replayControls').classList.add('hidden');
    document.getElementById('replayBtn').classList.remove('active');
    document.querySelector('#replayBtn span').textContent = 'Replay';
    document.getElementById('replayBtn').title = 'Bar Replay';
    document.getElementById('symbolSearchBtn').disabled = false;
    document.querySelectorAll('.tf-btn').forEach((button) => { button.disabled = false; });
    liveSimBtn.disabled = false;
    mt5ConnectBtn.disabled = replayState.mt5ConnectDisabled;
    mt5ConnectBtn.textContent = replayState.mt5ConnectText;
    mt5ConnectBtn.title = replayState.mt5ConnectTitle;
    simSpeedSelect.disabled = replayState.simSpeedDisabled;
    simSpeedSelect.hidden = replayState.simSpeedHidden;
    document.getElementById('alertBtn').disabled = replayState.alertButtonDisabled;
    if (mobilePanelQuery.matches) {
      rightPanel.classList.toggle('hidden', !restoreRightPanel);
    }
    replayState.rightPanelWasVisible = false;

    candles = source;
    Object.assign(currentSymbol, snapshot);
    candlestickSeries.setData(candles);
    volumeSeries.setData(candles.map((candle) => ({
      time: candle.time,
      value: candle.volume,
      color: candle.close >= candle.open ? 'rgba(8, 153, 129, 0.25)' : 'rgba(242, 54, 69, 0.25)'
    })));
    const emaData = calcEMA(candles, 20);
    emaSeries.setData(emaData);
    updateHUD(candles[candles.length - 1], emaData[emaData.length - 1].value);
    updateSymbolUI();
    renderWatchlist();
    if (visibleRange) chart.timeScale().setVisibleLogicalRange(visibleRange);
    else chart.timeScale().setVisibleLogicalRange({
      from: Math.max(0, candles.length - 110),
      to: candles.length + 18
    });

    if (isMt5Mode) {
      const age = Date.now() / 1000 - mt5TickTime;
      if (mt5ConnectionState !== 'error') {
        mt5ConnectionState = age > MT5_STALE_AFTER_SECONDS ? 'stale' : 'connected';
        startMt5Polling();
      }
      if (mt5ConnectionState === 'connected') {
        runAiStudy(false);
        setMarketStatus(`Connected · ${currentSymbol.broker}`, 'connected');
      } else {
        showStaleDataWait();
        setMarketStatus(
          mt5ConnectionState === 'error'
            ? 'Connection lost · reconnect to refresh market data'
            : `Stale quote · last tick ${formatMt5TickAge(age)} ago`,
          mt5ConnectionState === 'error' ? 'down' : 'stale'
        );
      }
    } else {
      isLiveSim = wasSimRunning;
      liveSimBtn.classList.toggle('active', isLiveSim);
      liveSimLabel.textContent = isLiveSim ? 'Demo Sim' : 'Paused';
      setMarketStatus(isLiveSim ? 'Simulated data' : 'Paused', isLiveSim ? '' : 'paused');
      runAiStudy(false);
      restartSimTimer();
    }
    renderJournal();
    requestOverlayRender();
  }

  // Right panel tabs (Watchlist vs AI Signal)
  const tabWatchlistBtn = document.getElementById('tabWatchlistBtn');
  const tabAiBtn = document.getElementById('tabAiBtn');
  const tabJournalBtn = document.getElementById('tabJournalBtn');
  const watchlistTabBody = document.getElementById('watchlistTabBody');
  const aiTabBody = document.getElementById('aiTabBody');
  const journalTabBody = document.getElementById('journalTabBody');
  const aiToggleBtn = document.getElementById('aiToggleBtn');

  function switchRightTab(tab) {
    const isAi = tab === 'ai';
    const isJournal = tab === 'journal';
    tabAiBtn.classList.toggle('active', isAi);
    tabWatchlistBtn.classList.toggle('active', tab === 'watchlist');
    tabJournalBtn.classList.toggle('active', isJournal);
    aiTabBody.classList.toggle('hidden', !isAi);
    watchlistTabBody.classList.toggle('hidden', tab !== 'watchlist');
    journalTabBody.classList.toggle('hidden', !isJournal);
    aiToggleBtn.classList.toggle('active', isAi);
  }

  tabWatchlistBtn.addEventListener('click', () => switchRightTab('watchlist'));
  tabAiBtn.addEventListener('click', () => switchRightTab('ai'));
  tabJournalBtn.addEventListener('click', () => switchRightTab('journal'));
  aiToggleBtn.addEventListener('click', () => {
    const panel = document.getElementById('rightPanel');
    if (panel.classList.contains('hidden')) {
      panel.classList.remove('hidden');
      switchRightTab('ai');
    } else if (aiTabBody.classList.contains('hidden')) {
      switchRightTab('ai');
    } else {
      switchRightTab('watchlist');
    }
  });

  document.getElementById('aiMarkersToggle').addEventListener('change', (e) => {
    showAiMarkers = e.target.checked;
    if (currentAiAnalysis) {
      candlestickSeries.setMarkers(showAiMarkers ? currentAiAnalysis.markers : []);
    }
  });

  document.getElementById('aiSignalAlertsToggle').addEventListener('change', (e) => {
    if (e.target.checked && currentAiAnalysis) {
      showSetupStageAlert(currentAiAnalysis);
    }
  });

  ['riskAccountBalance', 'riskPercent', 'riskEntry', 'riskStop'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateRiskCalculation);
  });
  document.getElementById('useSignalLevelsBtn').addEventListener('click', () => {
    if (!currentAiAnalysis || currentAiAnalysis.action === 'WAIT') return;
    document.getElementById('riskEntry').value = currentAiAnalysis.entry;
    document.getElementById('riskStop').value = currentAiAnalysis.sl;
    updateRiskCalculation();
  });
  document.getElementById('journalExportBtn').addEventListener('click', exportJournalCsv);
  document.getElementById('journalSyncBtn').addEventListener('click', syncJournalWithMt5);
  document.getElementById('replayBtn').addEventListener('click', () => {
    if (replayState.active) exitReplay();
    else startReplay();
  });
  document.getElementById('exitReplayBtn').addEventListener('click', exitReplay);
  document.getElementById('replayToggleBtn').addEventListener('click', toggleReplayPlayback);
  document.getElementById('replayPrevBtn').addEventListener('click', () => {
    if (!replayState.active) return;
    pauseReplayPlayback();
    setReplayCursor(replayState.cursor - 1);
  });
  document.getElementById('replayNextBtn').addEventListener('click', () => {
    if (!replayState.active) return;
    pauseReplayPlayback();
    advanceReplay();
  });
  document.getElementById('replaySlider').addEventListener('input', (event) => {
    if (!replayState.active) return;
    pauseReplayPlayback();
    setReplayCursor(Number(event.target.value));
  });
  document.getElementById('replaySpeedSelect').addEventListener('change', (event) => {
    if (!replayState.active) return;
    const wasPlaying = Boolean(replayState.timer);
    replayState.speed = Number(event.target.value) || 1;
    if (wasPlaying) {
      pauseReplayPlayback();
      toggleReplayPlayback();
    }
  });
  renderRiskCalculator();

  const aiAutoDrawToggle = document.getElementById('aiAutoDrawToggle');
  if (aiAutoDrawToggle) {
    aiAutoDrawToggle.addEventListener('change', (e) => {
      showAiDraw = e.target.checked;
      requestOverlayRender();
    });
  }

  document.getElementById('aiPlotBtn').addEventListener('click', () => {
    if (!currentAiAnalysis || currentAiAnalysis.action === 'WAIT') return;
    const l1 = currentAiAnalysis.entryIdx;
    const l2 = Math.min(candles.length - 1, l1 + 14);
    drawings.push({
      type: currentAiAnalysis.side === 'BUY' ? 'long' : 'short',
      l1,
      p1: currentAiAnalysis.entry,
      l2,
      p2: currentAiAnalysis.tp2
    });
    drawings.push({ type: 'hline', l1, p1: currentAiAnalysis.sl });
    requestOverlayRender();
    showToast(`AI ${currentAiAnalysis.action} setup plotted on ${currentSymbol.symbol}`);
  });

  document.getElementById('aiRetrainBtn').addEventListener('click', () => {
    runAiStudy(true);
    const stats = currentAiAnalysis && currentAiAnalysis.stats.outOfSample;
    const rate = stats && stats.winRate !== null
      ? ` OOS win rate: ${stats.winRate}%.`
      : ' Need at least 10 closed OOS trades for a win rate.';
    showToast(replayState.active
      ? `Replay analysis refreshed at ${candles.length} visible bars.${rate}`
      : `Study refreshed on ${candles.length} bars.${rate}`);
  });

  function appendChatMsg(text, sender) {
    const box = document.getElementById('aiChatMessages');
    const div = document.createElement('div');
    div.className = `ai-msg ${sender}`;
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  let chatPriceLines = [];
  function clearChatPriceLines() {
    chatPriceLines.forEach((line) => {
      try { candlestickSeries.removePriceLine(line); } catch (_) {}
    });
    chatPriceLines = [];
  }

  function runSelfLearningBacktest(data) {
    if (!Array.isArray(data) || data.length < 80) return { wins: 0, losses: 0, winrate: 0 };
    const e20 = calcEMA(data, 20);
    const e50 = calcEMA(data, 50);
    let wins = 0;
    let losses = 0;
    for (let i = 55; i < data.length - 15; i += 5) {
      const bull = e20[i].value > e50[i].value && data[i].close > e20[i].value;
      const bear = e20[i].value < e50[i].value && data[i].close < e20[i].value;
      if (!bull && !bear) continue;
      const recent = data.slice(i - 15, i);
      const avgR = recent.reduce((s, c) => s + (c.high - c.low), 0) / recent.length;
      const slDist = Math.max(avgR * 1.5, 0.0001);
      const entry = data[i].close;
      const sl = bull ? entry - slDist : entry + slDist;
      const tp = bull ? entry + slDist * 1.5 : entry - slDist * 1.5;
      for (let j = i + 1; j < Math.min(i + 20, data.length); j++) {
        const bar = data[j];
        if (bull) {
          if (bar.low <= sl) { losses++; break; }
          if (bar.high >= tp) { wins++; break; }
        } else {
          if (bar.high >= sl) { losses++; break; }
          if (bar.low <= tp) { wins++; break; }
        }
      }
    }
    const total = wins + losses;
    return { wins, losses, winrate: total > 0 ? Math.round((wins / total) * 100) : 0 };
  }

  function calcRSI(data, period = 14) {
    if (!Array.isArray(data) || data.length < period + 2) return 50;
    let gains = 0;
    let losses = 0;
    for (let i = data.length - period; i < data.length; i++) {
      const diff = data[i].close - data[i - 1].close;
      if (diff >= 0) gains += diff;
      else losses -= diff;
    }
    if (losses === 0) return 100;
    const rs = (gains / period) / (losses / period);
    return 100 - 100 / (1 + rs);
  }

  function runMultiBrainAnalysis(data) {
    const ema20 = calcEMA(data, 20);
    const ema50 = calcEMA(data, 50);
    const last = data[data.length - 1];
    const prev = data[data.length - 2];
    const e20 = ema20[ema20.length - 1].value;
    const e50 = ema50[ema50.length - 1].value;
    const rsi = calcRSI(data, 14);
    const recent = data.slice(-20);
    const swingHigh = Math.max(...recent.map((c) => c.high));
    const swingLow = Math.min(...recent.map((c) => c.low));

    // Brain 1: SMC / Structure (Sweep & Range position)
    const mid = (swingHigh + swingLow) / 2;
    const smcVote = last.close < mid ? 'BUY' : 'SELL';
    const smcNote = last.close < mid ? 'Discount zone (below 50%)' : 'Premium zone (above 50%)';

    // Brain 2: Trend & Momentum (EMA 20/50 + RSI)
    const trendVote = e20 >= e50 ? (rsi < 72 ? 'BUY' : 'NEUTRAL') : (rsi > 28 ? 'SELL' : 'NEUTRAL');
    const trendNote = `EMA20 ${e20 >= e50 ? '>' : '<'} EMA50 · RSI ${rsi.toFixed(0)}`;

    // Brain 3: Price Action (Candle body & close)
    const paBull = last.close > last.open && last.close > prev.close;
    const paVote = paBull ? 'BUY' : 'SELL';
    const paNote = paBull ? 'Bullish momentum close' : 'Bearish momentum close';

    const votes = [smcVote, trendVote, paVote];
    const buyScore = votes.filter((v) => v === 'BUY').length;
    const sellScore = votes.filter((v) => v === 'SELL').length;
    const finalDir = buyScore >= sellScore ? 'BUY' : 'SELL';
    const consensus = `${Math.max(buyScore, sellScore)}/3 Brains`;

    return { finalDir, consensus, smcVote, smcNote, trendVote, trendNote, paVote, paNote, swingHigh, swingLow, recent };
  }

  const AI_BRAIN_STORAGE_KEY = 'boichart_ai_brain_v1';
  function loadAiBrainMemory() {
    try {
      const raw = localStorage.getItem(AI_BRAIN_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { cycles: 0, totalWins: 0, totalLosses: 0, lastWinrate: 0 };
  }

  function saveAiBrainMemory(mem) {
    try {
      localStorage.setItem(AI_BRAIN_STORAGE_KEY, JSON.stringify(mem));
    } catch (_) {}
  }

  function runContinuousTrainingStep() {
    if (!Array.isArray(candles) || candles.length < 80) return;
    const stats = runSelfLearningBacktest(candles);
    const mem = loadAiBrainMemory();
    mem.cycles += 1;
    mem.totalWins += stats.wins;
    mem.totalLosses += stats.losses;
    mem.lastWinrate = stats.winrate;
    saveAiBrainMemory(mem);
  }

  setInterval(runContinuousTrainingStep, 15000);

  function handleAiChatQuery(q) {
    appendChatMsg('🧠 កំពុងបញ្ជូនទិន្នន័យទៅខួរក្បាលទាំង ៣ (SMC, Trend/RSI, Price Action)...', 'bot');
    setTimeout(() => {
      if (typeof runAiStudy === 'function') runAiStudy(false);
      let reply = window.TradingAI.answerQuestion(q, currentSymbol.symbol, currentTf, currentAiAnalysis, currentSymbol.decimals);
      if (currentAiAnalysis && currentAiAnalysis.direction && currentAiAnalysis.direction !== 'WAIT') {
        const plotBtn = document.getElementById('aiPlotBtn');
        if (plotBtn && !plotBtn.disabled) plotBtn.click();
      } else if (Array.isArray(candles) && candles.length >= 60) {
        const stats = runSelfLearningBacktest(candles);
        const brains = runMultiBrainAnalysis(candles);
        const last = candles[candles.length - 1];
        const avgRange = brains.recent.reduce((sum, c) => sum + (c.high - c.low), 0) / brains.recent.length;
        const isBull = brains.finalDir === 'BUY';
        const dir = brains.finalDir;
        const ema20Arr = calcEMA(candles, 20);
        const ema20Val = ema20Arr[ema20Arr.length - 1].value;
        const midZone = (brains.swingHigh + brains.swingLow) / 2;
        const entry = isBull
          ? Math.min(last.close, (ema20Val + midZone) / 2)
          : Math.max(last.close, (ema20Val + midZone) / 2);
        const slDist = Math.max(avgRange * 1.5, Math.abs(entry - (isBull ? brains.swingLow : brains.swingHigh)) * 0.65);
        const sl = isBull ? entry - slDist : entry + slDist;
        const tp1 = isBull ? entry + slDist * 1.5 : entry - slDist * 1.5;
        const tp2 = isBull ? entry + slDist * 2.5 : entry - slDist * 2.5;
        const d = currentSymbol.decimals || 2;

        const entryEl = document.getElementById('aiEntryVal');
        const slEl = document.getElementById('aiSlVal');
        const tp1El = document.getElementById('aiTp1Val');
        const tp2El = document.getElementById('aiTp2Val');
        if (entryEl) entryEl.textContent = entry.toFixed(d);
        if (slEl) slEl.textContent = sl.toFixed(d);
        if (tp1El) tp1El.textContent = tp1.toFixed(d);
        if (tp2El) tp2El.textContent = tp2.toFixed(d);

        clearChatPriceLines();
        chatPriceLines.push(
          candlestickSeries.createPriceLine({ price: entry, color: '#2962ff', lineWidth: 2, lineStyle: 1, axisLabelVisible: true, title: `Best ${dir} Zone` }),
          candlestickSeries.createPriceLine({ price: sl, color: '#f23645', lineWidth: 2, lineStyle: 2, axisLabelVisible: true, title: 'AI SL' }),
          candlestickSeries.createPriceLine({ price: tp1, color: '#089981', lineWidth: 2, lineStyle: 2, axisLabelVisible: true, title: 'AI TP1 (1.5R)' }),
          candlestickSeries.createPriceLine({ price: tp2, color: '#089981', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'AI TP2 (2.5R)' })
        );

        const mem = loadAiBrainMemory();
        const totalTrades = mem.totalWins + mem.totalLosses;
        const avgWr = totalTrades > 0 ? Math.round((mem.totalWins / totalTrades) * 100) : stats.winrate;

        reply = `🧠 **វិភាគកន្លែងចូលល្អបំផុត · ${dir} ${currentSymbol.symbol} (${currentTf})** [${brains.consensus}]\n⏳ **រង់ចាំតម្លៃមកប៉ះតំបន់ចំណេញ** (មិនទាន់ចូលភ្លាមៗទេ)\n• Brain 1 (SMC): **${brains.smcVote}** (${brains.smcNote})\n• Brain 2 (Trend/RSI): **${brains.trendVote}** (${brains.trendNote})\n• Brain 3 (Price Action): **${brains.paVote}** (${brains.paNote})\n• Backtest Winrate: **${stats.winrate}%** (${stats.wins}W / ${stats.losses}L) · 📚 រៀនសរុប **${mem.cycles} ជុំ** (${avgWr}%)\n• **តំបន់ត្រូវចូល (Limit Zone)**: **${entry.toFixed(d)}**\n• **SL**: **${sl.toFixed(d)}** | **TP1**: **${tp1.toFixed(d)}** | **TP2**: **${tp2.toFixed(d)}**`;
      }
      appendChatMsg(reply, 'bot');
    }, 900);
  }

  document.getElementById('aiChatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('aiChatInput');
    const q = input.value.trim();
    if (!q) return;
    appendChatMsg(q, 'user');
    input.value = '';
    handleAiChatQuery(q);
  });

  document.querySelectorAll('.ai-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const q = chip.dataset.q;
      appendChatMsg(q, 'user');
      handleAiChatQuery(q);
    });
  });

  // Responsive ResizeObserver for smooth resizing
  const ro = new ResizeObserver(() => {
    chart.applyOptions({ width: stage.clientWidth, height: stage.clientHeight });
    requestOverlayRender();
  });
  ro.observe(stage);

  // Initialize
  updateSymbolUI();
  renderWatchlist();
  loadJournal();
  renderJournal();
  loadSeriesData();
  restartSimTimer();
});
