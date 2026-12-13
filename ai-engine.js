/**
 * Rule-based ICT / SMC and price-action study
 * Studies:
 * - FVG Types: Normal FVG, Breakaway Gap, Inverted FVG (IFVG)
 * - Candlestick Patterns: Hammer, Inverted Hammer, Shooting Star, Hanging Man
 * - Smart Money: Order Blocks (OB), Liquidity Sweeps, Displacement, BOS / ChoCH
 */
window.TradingAI = (() => {
  const activeSetups = new Map();
  const BALANCED_SETUP = {
    displacementAtr: 0.9,
    displacementBodyRatio: 0.55,
    maxOrderBlockAge: 6,
    maxSweepAge: 36
  };

  function ema(values, period) {
    const k = 2 / (period + 1);
    const out = [];
    let prev = values[0];
    for (let i = 0; i < values.length; i++) {
      prev = values[i] * k + prev * (1 - k);
      out.push(prev);
    }
    return out;
  }

  function getHigherTimeframe(timeframe) {
    const definitions = {
      '1m': { label: '5m', seconds: 300, factor: 5 },
      '5m': { label: '15m', seconds: 900, factor: 3 },
      '15m': { label: '1h', seconds: 3600, factor: 4 },
      '1h': { label: '4h', seconds: 14400, factor: 4 },
      '4h': { label: 'D', seconds: 86400, factor: 6 },
      D: { label: 'W', seconds: 604800, factor: 7 }
    };
    return definitions[timeframe] || null;
  }

  function buildHigherTimeframeBiases(candles, timeframe) {
    const higherTimeframe = getHigherTimeframe(timeframe);
    const biases = new Array(candles.length).fill(null);
    if (!higherTimeframe) {
      return { timeframe: null, biases };
    }

    const completedCandles = [];
    let activeBucket = null;
    let currentBias = null;

    for (let i = 0; i < candles.length; i++) {
      const candle = candles[i];
      const bucket = Math.floor(candle.time / higherTimeframe.seconds);
      if (!activeBucket || activeBucket.key !== bucket) {
        activeBucket = {
          key: bucket,
          count: 0,
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
          volume: candle.volume || 0
        };
      } else {
        activeBucket.high = Math.max(activeBucket.high, candle.high);
        activeBucket.low = Math.min(activeBucket.low, candle.low);
        activeBucket.close = candle.close;
        activeBucket.volume += candle.volume || 0;
      }
      activeBucket.count += 1;

      if (activeBucket.count === higherTimeframe.factor) {
        completedCandles.push(activeBucket);
        if (completedCandles.length >= 24) {
          const closes = completedCandles.map((bar) => bar.close);
          const higherEma20 = ema(closes, 20);
          const last = completedCandles.length - 1;
          if (closes[last] > higherEma20[last] && higherEma20[last] > higherEma20[last - 3]) {
            currentBias = 'bull';
          } else if (closes[last] < higherEma20[last] && higherEma20[last] < higherEma20[last - 3]) {
            currentBias = 'bear';
          } else {
            currentBias = 'neutral';
          }
        }
      }
      biases[i] = currentBias;
    }

    return { timeframe: higherTimeframe.label, biases };
  }

  function rsi(closes, period = 14) {
    const out = new Array(closes.length).fill(50);
    let gains = 0;
    let losses = 0;
    for (let i = 1; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      const g = diff > 0 ? diff : 0;
      const l = diff < 0 ? -diff : 0;
      if (i <= period) {
        gains += g;
        losses += l;
        if (i === period) {
          const rs = losses === 0 ? 100 : gains / losses;
          out[i] = 100 - 100 / (1 + rs);
        }
      } else {
        gains = (gains * (period - 1) + g) / period;
        losses = (losses * (period - 1) + l) / period;
        const rs = losses === 0 ? 100 : gains / losses;
        out[i] = 100 - 100 / (1 + rs);
      }
    }
    return out;
  }

  function atr(candles, period = 14) {
    const out = [];
    let sum = 0;
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const prevClose = i > 0 ? candles[i - 1].close : c.open;
      const tr = Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose));
      if (i < period) {
        sum += tr;
        out.push(sum / (i + 1));
      } else {
        out.push((out[i - 1] * (period - 1) + tr) / period);
      }
    }
    return out;
  }

  function macd(closes) {
    const ema12 = ema(closes, 12);
    const ema26 = ema(closes, 26);
    const line = closes.map((_, i) => ema12[i] - ema26[i]);
    const signal = ema(line, 9);
    const hist = line.map((v, i) => v - signal[i]);
    return { line, signal, hist };
  }

  function detectSwings(candles, lookback = 4) {
    const swings = [];
    for (let i = lookback; i < candles.length - lookback; i++) {
      let isHigh = true;
      let isLow = true;
      for (let j = 1; j <= lookback; j++) {
        if (candles[i].high <= candles[i - j].high || candles[i].high <= candles[i + j].high) isHigh = false;
        if (candles[i].low >= candles[i - j].low || candles[i].low >= candles[i + j].low) isLow = false;
      }
      if (isHigh) swings.push({ idx: i, type: 'SH', price: candles[i].high, time: candles[i].time });
      if (isLow) swings.push({ idx: i, type: 'SL', price: candles[i].low, time: candles[i].time });
    }
    return swings;
  }

  function isFvgFullyFilled(candle, side, top, bottom) {
    return side === 'bull' ? candle.low <= bottom : candle.high >= top;
  }

  function isFvgInverted(candle, side, top, bottom) {
    return side === 'bull' ? candle.close < bottom : candle.close > top;
  }

  function detectFVGs(candles, atrArr) {
    const fvgs = [];
    const swings = detectSwings(candles, 4);
    for (let i = 1; i < candles.length - 1; i++) {
      const prev = candles[i - 1];
      const mid = candles[i];
      const next = candles[i + 1];
      const midBody = Math.abs(mid.close - mid.open);
      const midRange = mid.high - mid.low || 1e-6;
      const displacement = midBody >= atrArr[i] * 1.25 && midBody / midRange >= 0.6;
      const lastHigh = [...swings].reverse().find((s) => s.type === 'SH' && s.idx <= i - 4);
      const lastLow = [...swings].reverse().find((s) => s.type === 'SL' && s.idx <= i - 4);
      const gaps = [];

      if (next.low > prev.high) {
        gaps.push({
          side: 'bull',
          top: next.low,
          bottom: prev.high,
          aligned: mid.close > mid.open,
          brokenStructure: Boolean(lastHigh && mid.close > lastHigh.price)
        });
      }
      if (next.high < prev.low) {
        gaps.push({
          side: 'bear',
          top: prev.low,
          bottom: next.high,
          aligned: mid.close < mid.open,
          brokenStructure: Boolean(lastLow && mid.close < lastLow.price)
        });
      }

      gaps.forEach((gap) => {
        const minGapSize = atrArr[i] * 0.1;
        if (!Number.isFinite(minGapSize) || minGapSize <= 0 ||
            gap.top - gap.bottom < minGapSize) return;
        let invertedAt = -1;
        let endIdx = candles.length - 1;
        let active = true;
        let side = gap.side;
        let fvgType = displacement && gap.aligned && gap.brokenStructure
          ? 'Breakaway Gap'
          : 'Normal FVG';
        for (let k = i + 2; k < candles.length; k++) {
          if (isFvgInverted(candles[k], gap.side, gap.top, gap.bottom)) {
            invertedAt = k;
            side = gap.side === 'bull' ? 'bear' : 'bull';
            fvgType = 'Inverted FVG';
            for (let j = k + 1; j < candles.length; j++) {
              if (isFvgInverted(candles[j], side, gap.top, gap.bottom)) {
                active = false;
                endIdx = j;
                break;
              }
            }
            break;
          }
          if (isFvgFullyFilled(candles[k], gap.side, gap.top, gap.bottom)) {
            active = false;
            endIdx = k;
            break;
          }
        }
        fvgs.push({
          idx: i,
          side,
          originalSide: gap.side,
          fvgType,
          top: gap.top,
          bottom: gap.bottom,
          invertedAt,
          endIdx,
          active
        });
      });
    }
    return fvgs;
  }

  function detectCandlestickPatterns(candles, ema20) {
    const patterns = [];
    const ema50 = ema(candles.map((c) => c.close), 50);
    for (let i = 10; i < candles.length; i++) {
      const c = candles[i];
      const body = Math.abs(c.close - c.open);
      const range = c.high - c.low;
      if (range <= 0 || body === 0) continue;

      const upperWick = c.high - Math.max(c.open, c.close);
      const lowerWick = Math.min(c.open, c.close) - c.low;
      const inUptrend = ema20[i] > ema50[i] && ema20[i] > ema20[Math.max(0, i - 4)];
      const inDowntrend = ema20[i] < ema50[i] && ema20[i] < ema20[Math.max(0, i - 4)];

      if (lowerWick >= body * 2.0 && upperWick <= body * 0.45 && c.close >= c.low + range * 0.6) {
        if (!inUptrend && !inDowntrend) continue;
        patterns.push({
          idx: i,
          time: c.time,
          name: inUptrend ? 'Hanging Man' : 'Hammer',
          side: inUptrend ? 'bear' : 'bull'
        });
      } else if (upperWick >= body * 2.0 && lowerWick <= body * 0.45 && c.close <= c.low + range * 0.4) {
        if (!inUptrend && !inDowntrend) continue;
        patterns.push({
          idx: i,
          time: c.time,
          name: inUptrend ? 'Shooting Star' : 'Inverted Hammer',
          side: inUptrend ? 'bear' : 'bull'
        });
      }
    }
    return patterns;
  }

  function isDisplacement(candle, atrValue, side, minBodyAtr = 1.25, minBodyRatio = 0.6) {
    const body = Math.abs(candle.close - candle.open);
    const range = candle.high - candle.low || 1e-6;
    return (side === 'bull' ? candle.close > candle.open : candle.close < candle.open) &&
      body >= atrValue * minBodyAtr && body / range >= minBodyRatio;
  }

  function confirmedSwing(swings, type, beforeIdx, fromIdx = 0) {
    return [...swings].reverse().find((s) =>
      s.type === type && s.idx >= fromIdx && s.idx <= beforeIdx - 4
    );
  }

  function detectOrderBlocks(candles, atrArr, swings) {
    const found = { bull: null, bear: null };
    for (let i = 8; i < candles.length; i++) {
      const bullishBreak = confirmedSwing(swings, 'SH', i, Math.max(0, i - 40));
      const bearishBreak = confirmedSwing(swings, 'SL', i, Math.max(0, i - 40));
      const prev = candles[i - 1];
      const c = candles[i];
      const brokeUp = bullishBreak && prev.close <= bullishBreak.price && c.close > bullishBreak.price &&
        isDisplacement(c, atrArr[i], 'bull');
      const brokeDown = bearishBreak && prev.close >= bearishBreak.price && c.close < bearishBreak.price &&
        isDisplacement(c, atrArr[i], 'bear');

      if (brokeUp || brokeDown) {
        const side = brokeUp ? 'bull' : 'bear';
        for (let j = i - 1; j >= Math.max(0, i - 6); j--) {
          const bar = candles[j];
          const opposite = side === 'bull' ? bar.close < bar.open : bar.close > bar.open;
          if (!opposite) continue;
          const top = side === 'bull' ? Math.max(bar.open, bar.close) : bar.high;
          const bottom = side === 'bull' ? bar.low : Math.min(bar.open, bar.close);
          let invalidated = false;
          for (let k = i + 1; k < candles.length; k++) {
            if ((side === 'bull' && candles[k].close < bottom) ||
                (side === 'bear' && candles[k].close > top)) {
              invalidated = true;
              break;
            }
          }
          if (!invalidated) {
            found[side] = {
              kind: side === 'bull' ? 'demand' : 'supply',
              label: side === 'bull' ? 'Bullish OB' : 'Bearish OB',
              side,
              l1: j,
              l2: candles.length - 1,
              top,
              bottom,
              breakIdx: i
            };
          }
          break;
        }
      }
    }
    return [found.bull, found.bear].filter(Boolean);
  }

  function findFvgZone(candles, atrArr, fromIdx, beforeIdx, side) {
    for (let i = beforeIdx - 1; i >= Math.max(1, fromIdx); i--) {
      const prev = candles[i - 1];
      const next = candles[i + 1];
        let top;
        let bottom;
      if (side === 'bull' && next.low > prev.high) {
          top = next.low;
          bottom = prev.high;
        } else if (side === 'bear' && next.high < prev.low) {
          top = prev.low;
          bottom = next.high;
        } else continue;

        let invalidated = false;
        for (let k = i + 2; k <= beforeIdx; k++) {
          if (isFvgFullyFilled(candles[k], side, top, bottom) ||
              isFvgInverted(candles[k], side, top, bottom)) {
            invalidated = true;
            break;
          }
        }
        if (!invalidated && top - bottom >= atrArr[i] * 0.1) {
          return { idx: i, top, bottom, side, kind: 'FVG' };
        }
    }
    return null;
  }

  function findOrderBlockBefore(candles, displacementIdx, side) {
    for (let i = displacementIdx - 1; i >= Math.max(0, displacementIdx - 6); i--) {
      const c = candles[i];
      if (side === 'bull' && c.close < c.open) {
        return { idx: i, top: c.open, bottom: c.low, side, kind: 'Order Block' };
      }
      if (side === 'bear' && c.close > c.open) {
        return { idx: i, top: c.high, bottom: c.open, side, kind: 'Order Block' };
      }
    }
    return null;
  }

  function createSetupProgress(higherTimeframe) {
    return {
      candidateIdx: null,
      candidateSide: null,
      watchZone: null,
      steps: [
        {
          id: 'higher',
          label: higherTimeframe ? `Higher timeframe (${higherTimeframe})` : 'Higher timeframe',
          complete: !higherTimeframe,
          detail: higherTimeframe ? 'Waiting for higher-timeframe bias.' : 'No higher timeframe above weekly.'
        },
        { id: 'trend', label: 'Trend filter', complete: false, detail: 'Waiting for EMA 20/50 alignment.' },
        { id: 'sweep', label: 'Liquidity sweep', complete: false, detail: 'Waiting for a sweep of a confirmed swing.' },
        { id: 'structure', label: 'Displacement + structure', complete: false, detail: 'Waiting for displacement through structure.' },
        { id: 'retest', label: 'FVG / OB retest', complete: false, detail: 'Waiting for price to retest the zone.' },
        { id: 'confirmation', label: 'Candle confirmation', complete: false, detail: 'Waiting for a confirming candle close.' },
        { id: 'risk', label: 'Risk check', complete: false, detail: 'Waiting for a valid stop distance.' }
      ]
    };
  }

  function updateSetupProgress(progress, id, complete, detail) {
    if (!progress) return;
    const step = progress.steps.find((item) => item.id === id);
    if (step) {
      step.complete = complete;
      step.detail = detail;
    }
  }

  function completeSetupProgress(progress) {
    if (!progress) return;
    progress.steps.forEach((step) => {
      step.complete = true;
      step.detail = 'Confirmed.';
    });
  }

  function findConfirmedSetup(candles, ind, swings, idx, progress = null, higherBias = null, higherTimeframe = null) {
    if (idx < 60) return null;
    const c = candles[idx];
    const range = c.high - c.low;
    if (!range) return null;
    const isBullTrend = ind.ema20[idx] > ind.ema50[idx] &&
      ind.ema20[idx] > ind.ema20[idx - 4];
    const isBearTrend = ind.ema20[idx] < ind.ema50[idx] &&
      ind.ema20[idx] < ind.ema20[idx - 4];
    const bullishClose = c.close > c.open && (c.close - c.low) / range >= 0.65;
    const bearishClose = c.close < c.open && (c.close - c.low) / range <= 0.35;
    updateSetupProgress(
      progress,
      'trend',
      isBullTrend || isBearTrend,
      isBullTrend ? 'Bullish EMA 20/50 alignment.' :
        isBearTrend ? 'Bearish EMA 20/50 alignment.' :
          'Waiting for EMA 20/50 alignment.'
    );
    if (higherTimeframe) {
      updateSetupProgress(
        progress,
        'higher',
        higherBias === 'bull' || higherBias === 'bear',
        higherBias
          ? `${higherTimeframe} bias is ${higherBias === 'bull' ? 'bullish' : higherBias === 'bear' ? 'bearish' : 'neutral'}.`
          : `Not enough closed ${higherTimeframe} candles for a reliable bias.`
      );
    }

    for (let sweepIdx = idx - 2; sweepIdx >= Math.max(12, idx - BALANCED_SETUP.maxSweepAge); sweepIdx--) {
      const sweep = candles[sweepIdx];
      const support = confirmedSwing(swings, 'SL', sweepIdx, Math.max(0, sweepIdx - 40));
      const resistance = confirmedSwing(swings, 'SH', sweepIdx, Math.max(0, sweepIdx - 40));
      const sweepBull = support && sweep.low < support.price - ind.atr14[sweepIdx] * 0.03 &&
        sweep.close > support.price;
      const sweepBear = resistance && sweep.high > resistance.price + ind.atr14[sweepIdx] * 0.03 &&
        sweep.close < resistance.price;
      const sweepSide = sweepBull ? 'bull' : sweepBear ? 'bear' : null;
      if (sweepSide && progress && progress.candidateIdx === null) {
        progress.candidateIdx = sweepIdx;
        progress.candidateSide = sweepSide;
        updateSetupProgress(progress, 'sweep', true, `${sweepSide === 'bull' ? 'Sell-side' : 'Buy-side'} liquidity swept.`);
        const aligned = sweepSide === 'bull' ? isBullTrend : isBearTrend;
        updateSetupProgress(
          progress,
          'trend',
          aligned,
          aligned
            ? `${sweepSide === 'bull' ? 'Bullish' : 'Bearish'} EMA 20/50 alignment.`
            : 'Latest sweep is not aligned with the EMA 20/50 trend.'
        );
        const higherAligned = !higherTimeframe || higherBias === sweepSide;
        updateSetupProgress(
          progress,
          'higher',
          higherAligned,
          !higherTimeframe
            ? 'No higher-timeframe filter is configured.'
            : higherBias === sweepSide
            ? `${higherTimeframe} bias agrees with the sweep direction.`
            : higherBias === 'neutral'
            ? `${higherTimeframe} bias is neutral; waiting for directional alignment.`
            : higherBias
            ? `${higherTimeframe} bias conflicts with the sweep direction.`
            : `Not enough closed ${higherTimeframe} candles for a reliable bias.`
        );
      }

      for (const side of ['bull', 'bear']) {
        const sideSweep = side === 'bull' ? sweepBull : sweepBear;
        const trendAligned = side === 'bull' ? isBullTrend : isBearTrend;
        const higherAligned = !higherTimeframe || higherBias === side;
        const isProgressCandidate = progress &&
          progress.candidateIdx === sweepIdx &&
          progress.candidateSide === side;
        if (!sideSweep || !trendAligned || !higherAligned) continue;

        for (let displacementIdx = sweepIdx + 1; displacementIdx <= idx - 2; displacementIdx++) {
          const bar = candles[displacementIdx];
          const pivot = confirmedSwing(
            swings,
            side === 'bull' ? 'SH' : 'SL',
            displacementIdx,
            Math.max(0, sweepIdx - 40)
          );
          if (!pivot || !isDisplacement(
            bar,
            ind.atr14[displacementIdx],
            side,
            BALANCED_SETUP.displacementAtr,
            BALANCED_SETUP.displacementBodyRatio
          )) continue;
          const priorClose = candles[displacementIdx - 1].close;
          const brokeStructure = side === 'bull'
            ? priorClose <= pivot.price && bar.close > pivot.price
            : priorClose >= pivot.price && bar.close < pivot.price;
          if (!brokeStructure) continue;
          if (isProgressCandidate) {
            updateSetupProgress(
              progress,
              'structure',
              true,
              `${side === 'bull' ? 'Bullish' : 'Bearish'} displacement broke structure.`
            );
          }

          const zone = findFvgZone(candles, ind.atr14, displacementIdx - 1, idx - 1, side) ||
            findOrderBlockBefore(candles, displacementIdx, side);
          if (!zone || (
            zone.kind === 'Order Block' &&
            zone.idx < displacementIdx - BALANCED_SETUP.maxOrderBlockAge
          )) continue;
          let invalidated = false;
          for (let k = zone.idx + 1; k < idx; k++) {
            if ((side === 'bull' && candles[k].close < zone.bottom) ||
                (side === 'bear' && candles[k].close > zone.top)) {
              invalidated = true;
              break;
            }
          }
          if (invalidated) continue;
          const retested = c.low <= zone.top && c.high >= zone.bottom;
          if (isProgressCandidate) {
            progress.watchZone = { ...zone, retested };
          }
          if (isProgressCandidate && retested) {
            updateSetupProgress(progress, 'retest', true, `Price retested the ${zone.kind} zone.`);
          }
          const rejected = side === 'bull'
            ? c.close > (zone.top + zone.bottom) / 2
            : c.close < (zone.top + zone.bottom) / 2;
          const candleConfirmed = side === 'bull' ? bullishClose : bearishClose;
          if (isProgressCandidate && retested && rejected && candleConfirmed) {
            updateSetupProgress(progress, 'confirmation', true, `${side === 'bull' ? 'Bullish' : 'Bearish'} candle closed with confirmation.`);
          }
          if (!retested || !rejected || !candleConfirmed) continue;

          const sweepExtreme = side === 'bull' ? sweep.low : sweep.high;
          const buffer = ind.atr14[idx] * 0.15;
          const entry = c.close;
          const sl = side === 'bull' ? sweepExtreme - buffer : sweepExtreme + buffer;
          const risk = Math.abs(entry - sl);
          if (risk < ind.atr14[idx] * 0.35 || risk > ind.atr14[idx] * 3) {
            if (isProgressCandidate) {
              updateSetupProgress(progress, 'risk', false, 'Stop distance is outside the allowed 0.35–3 ATR range.');
            }
            continue;
          }
          if (isProgressCandidate) {
            updateSetupProgress(progress, 'risk', true, 'Stop distance is within the allowed range.');
          }
          const direction = side === 'bull' ? 1 : -1;
          return {
            side,
            entry,
            sl,
            tp1: entry + direction * risk * 1.5,
            tp2: entry + direction * risk * 2,
            risk,
            zone,
            sweepIdx,
            displacementIdx,
            structureIdx: displacementIdx,
            reasons: [
              `${side === 'bull' ? 'Bullish' : 'Bearish'} liquidity sweep at a confirmed swing`,
              `${side === 'bull' ? 'Bullish' : 'Bearish'} displacement closed through structure`,
              `Price retested ${zone.kind} and closed with rejection`,
              `EMA 20/50 trend and entry candle confirm ${side === 'bull' ? 'buy' : 'sell'} direction`
            ]
          };
        }
      }
    }
    return null;
  }

  function summarizeTrades(trades) {
    const wins = trades.filter((trade) => trade.netR > 0);
    const losses = trades.filter((trade) => trade.netR < 0);
    const breakevens = trades.filter((trade) => trade.netR === 0);
    const grossProfit = wins.reduce((sum, trade) => sum + trade.netR, 0);
    const grossLoss = Math.abs(losses.reduce((sum, trade) => sum + trade.netR, 0));
    let equity = 0;
    let peak = 0;
    let maxDrawdown = 0;
    trades.forEach((trade) => {
      equity += trade.netR;
      peak = Math.max(peak, equity);
      maxDrawdown = Math.max(maxDrawdown, peak - equity);
    });

    return {
      totalTrades: trades.length,
      wins: wins.length,
      losses: losses.length,
      breakevens: breakevens.length,
      winRate: trades.length >= 10 ? Math.round((wins.length / trades.length) * 100) : null,
      profitFactor: trades.length >= 10 && grossLoss > 0 ? (grossProfit / grossLoss).toFixed(2) : null,
      expectancyR: trades.length >= 10
        ? Number((trades.reduce((sum, trade) => sum + trade.netR, 0) / trades.length).toFixed(2))
        : null,
      maxDrawdownR: trades.length >= 10 ? Number(maxDrawdown.toFixed(2)) : null
    };
  }

  function simulateStrategy(candles, ind, swings, higherBiases, higherTimeframe, spread, lastClosedIdx) {
    const trades = [];
    const endIdx = Math.min(lastClosedIdx, candles.length - 1);
    const roundTripSpread = Number.isFinite(spread) ? Math.max(0, spread) : 0;
    for (let i = 60; i < endIdx - 20; i++) {
      const setup = findConfirmedSetup(candles, ind, swings, i, null, higherBiases[i], higherTimeframe);
      if (!setup) continue;
      const direction = setup.side === 'bull' ? 1 : -1;
      let tp1Hit = false;
      let netR = 0;
      let exitIdx = i + 20;
      for (let j = i + 1; j <= exitIdx; j++) {
        const bar = candles[j];
        const stopHit = setup.side === 'bull' ? bar.low <= setup.sl : bar.high >= setup.sl;
        if (stopHit) {
          const stopFill = direction > 0
            ? Math.min(setup.sl, bar.open)
            : Math.max(setup.sl, bar.open);
          const remainingR = direction * (stopFill - setup.entry) / setup.risk;
          netR = (tp1Hit ? 0.75 : 0) + (tp1Hit ? 0.5 : 1) * remainingR;
          exitIdx = j;
          break;
        }
        const target2Hit = setup.side === 'bull' ? bar.high >= setup.tp2 : bar.low <= setup.tp2;
        if (target2Hit) {
          netR = 1.75;
          exitIdx = j;
          break;
        }
        const target1Hit = setup.side === 'bull' ? bar.high >= setup.tp1 : bar.low <= setup.tp1;
        if (target1Hit) tp1Hit = true;
        if (j === exitIdx) {
          const closeR = direction * (bar.close - setup.entry) / setup.risk;
          netR = (tp1Hit ? 0.75 : 0) + (tp1Hit ? 0.5 : 1) * closeR;
        }
      }
      netR -= roundTripSpread / setup.risk;
      trades.push({
        idx: i,
        exitIdx,
        side: setup.side,
        outcome: netR > 0 ? 'win' : netR < 0 ? 'loss' : 'breakeven',
        netR,
        time: candles[i].time
      });
      i = Math.max(i, exitIdx);
    }

    const splitIdx = Math.floor((endIdx + 1) * 0.7);
    const inSampleTrades = trades.filter((trade) => trade.idx < splitIdx && trade.exitIdx < splitIdx);
    const outOfSampleTrades = trades.filter((trade) => trade.idx >= splitIdx);
    return {
      trades,
      total: trades.length,
      splitIdx,
      spread: roundTripSpread,
      inSample: summarizeTrades(inSampleTrades),
      outOfSample: summarizeTrades(outOfSampleTrades)
    };
  }

  function detectStructureEvents(candles, swings) {
    const events = [];
    let lastBreakSide = null;
    for (let i = 5; i < candles.length; i++) {
      const previous = candles[i - 1];
      const c = candles[i];
      const high = confirmedSwing(swings, 'SH', i, Math.max(0, i - 40));
      const low = confirmedSwing(swings, 'SL', i, Math.max(0, i - 40));
      if (high && previous.close <= high.price && c.close > high.price) {
        events.push({
          idx: i, price: high.price,
          label: lastBreakSide === 'bear' ? 'Bullish ChoCH' : 'Bullish BOS',
          color: '#089981'
        });
        lastBreakSide = 'bull';
      } else if (low && previous.close >= low.price && c.close < low.price) {
        events.push({
          idx: i, price: low.price,
          label: lastBreakSide === 'bull' ? 'Bearish ChoCH' : 'Bearish BOS',
          color: '#f23645'
        });
        lastBreakSide = 'bear';
      }
    }
    return events.slice(-1);
  }

  function detectLiquiditySweeps(candles, atrArr, swings) {
    const sweeps = [];
    for (let i = 5; i < candles.length; i++) {
      const c = candles[i];
      const low = confirmedSwing(swings, 'SL', i, Math.max(0, i - 40));
      const high = confirmedSwing(swings, 'SH', i, Math.max(0, i - 40));
      if (low && c.low < low.price - atrArr[i] * 0.03 && c.close > low.price) {
        sweeps.push({ idx: i, price: low.price, side: 'bull', label: 'Sell-side sweep' });
      } else if (high && c.high > high.price + atrArr[i] * 0.03 && c.close < high.price) {
        sweeps.push({ idx: i, price: high.price, side: 'bear', label: 'Buy-side sweep' });
      }
    }
    return sweeps.slice(-1);
  }

  function buildAnnotations(candles, fvgs, patterns, orderBlocks, structureEvents, sweeps) {
    const lastIdx = candles.length - 1;
    const recentFromIdx = Math.max(0, lastIdx - 72);
    const latestStructure = structureEvents[structureEvents.length - 1];
    const recentActiveFvgs = fvgs.filter((fvg) =>
      fvg.active &&
      (fvg.invertedAt >= 0 ? fvg.invertedAt : fvg.idx) >= recentFromIdx
    );
    const visibleFvgs = ['Normal FVG', 'Breakaway Gap', 'Inverted FVG']
      .map((type) => recentActiveFvgs.slice().reverse().find((fvg) => fvg.fvgType === type))
      .filter(Boolean)
      .sort((a, b) =>
        (a.invertedAt >= 0 ? a.invertedAt : a.idx) -
        (b.invertedAt >= 0 ? b.invertedAt : b.idx)
      );
    return {
      fvgs: visibleFvgs,
      zones: orderBlocks.filter((zone) => zone.l1 >= recentFromIdx),
      structureLines: structureEvents.map((event) => ({
        ...event,
        l1: event.idx,
        l2: lastIdx
      })),
      trendlines: [],
      sweeps: sweeps.map((sweep) => ({
        ...sweep,
        showLabel: !latestStructure || Math.abs(latestStructure.idx - sweep.idx) > 8
      })),
      patterns: patterns.filter((pattern) => pattern.idx >= lastIdx - 12).slice(-1)
    };
  }

  function resolveActiveSetup(key, candles, ind, swings, idx, progress, higherBias, higherTimeframe) {
    let active = activeSetups.get(key);
    if (active && candles[active.entryIdx] && candles[active.entryIdx].time !== active.time) {
      activeSetups.delete(key);
      active = null;
    }

    if (active) {
      for (let i = Math.max(active.lastCheckedIdx + 1, active.entryIdx + 1); i <= idx; i++) {
        const bar = candles[i];
        const stopHit = active.side === 'bull' ? bar.low <= active.sl : bar.high >= active.sl;
        const targetHit = active.side === 'bull' ? bar.high >= active.tp2 : bar.low <= active.tp2;
        const zoneInvalidated = active.zone &&
          (active.side === 'bull' ? bar.close < active.zone.bottom : bar.close > active.zone.top);
        const oppositePivot = confirmedSwing(
          swings,
          active.side === 'bull' ? 'SL' : 'SH',
          i,
          Math.max(0, i - 40)
        );
        const previousClose = i > 0 ? candles[i - 1].close : null;
        const structureInvalidated = oppositePivot && previousClose !== null &&
          (active.side === 'bull'
            ? previousClose >= oppositePivot.price && bar.close < oppositePivot.price
            : previousClose <= oppositePivot.price && bar.close > oppositePivot.price);
        const higherTrendInvalidated = higherTimeframe && higherBias &&
          higherBias !== 'neutral' && higherBias !== active.side;
        if (stopHit || targetHit || zoneInvalidated || structureInvalidated || higherTrendInvalidated) {
          activeSetups.delete(key);
          return {
            action: 'WAIT',
            side: null,
            reasons: [
              stopHit
                ? 'Previous setup reached its stop loss.'
                : targetHit
                ? 'Previous setup reached TP2.'
                : higherTrendInvalidated
                ? `Previous setup invalidated by a ${higherTimeframe} trend change.`
                : structureInvalidated
                ? 'Previous setup invalidated by an opposing structure break.'
                : 'Previous setup invalidated by a close through its entry zone.'
            ],
            structure: 'Setup closed',
            setupSide: active.side,
            setupTime: active.time
          };
        }
      }
      completeSetupProgress(progress);
      active.lastCheckedIdx = idx;
      if (idx - active.entryIdx >= 12) {
        activeSetups.delete(key);
        return {
          action: 'WAIT',
          side: null,
          reasons: ['Previous setup expired after 12 closed bars; waiting for a new confirmation.'],
          structure: 'Setup expired',
          setupSide: active.side,
          setupTime: active.time
        };
      }
      return active;
    }

    const setup = findConfirmedSetup(candles, ind, swings, idx, progress, higherBias, higherTimeframe);
    if (!setup) return null;
    active = {
      ...setup,
      action: setup.side === 'bull' ? 'BUY' : 'SELL',
      entryIdx: idx,
      lastCheckedIdx: idx,
      time: candles[idx].time,
      structure: setup.side === 'bull' ? 'Bullish structure shift confirmed' : 'Bearish structure shift confirmed'
    };
    activeSetups.set(key, active);
    return active;
  }

  function reset(symbol, timeframe) {
    activeSetups.delete(`${symbol}:${timeframe}`);
  }

  function analyze(
    candles,
    decimals = 2,
    _retrain = false,
    symbol = 'UNKNOWN',
    timeframe = '',
    spread = 0,
    includeLastCandleAsClosed = false
  ) {
    if (!candles || candles.length < 55) return null;

    const closedIdx = candles.length - (includeLastCandleAsClosed ? 1 : 2);
    const annotationCandles = candles.slice(0, closedIdx + 1);
    const closes = candles.map((c) => c.close);
    const ind = {
      ema20: ema(closes, 20),
      ema50: ema(closes, 50),
      rsi14: rsi(closes, 14),
      atr14: atr(candles, 14),
      macd: macd(closes)
    };
    const closedAtr = ind.atr14.slice(0, annotationCandles.length);
    const closedEma20 = ind.ema20.slice(0, annotationCandles.length);
    const swings = detectSwings(annotationCandles, 4);
    const fvgs = detectFVGs(annotationCandles, closedAtr);
    const patterns = detectCandlestickPatterns(annotationCandles, closedEma20);
    const orderBlocks = detectOrderBlocks(annotationCandles, closedAtr, swings);
    const structureEvents = detectStructureEvents(annotationCandles, swings);
    const sweeps = detectLiquiditySweeps(annotationCandles, closedAtr, swings);
    const higherContext = buildHigherTimeframeBiases(annotationCandles, timeframe);
    const sim = simulateStrategy(
      candles,
      ind,
      swings,
      higherContext.biases,
      higherContext.timeframe,
      spread,
      closedIdx
    );
    const key = `${symbol}:${timeframe}`;
    const higherBias = higherContext.biases[closedIdx];
    const progress = createSetupProgress(higherContext.timeframe);
    const setup = resolveActiveSetup(
      key,
      candles,
      ind,
      swings,
      closedIdx,
      progress,
      higherBias,
      higherContext.timeframe
    );
    const signalActive = Boolean(setup && setup.action !== 'WAIT');
    if (signalActive) completeSetupProgress(progress);
    const candidateTime = progress.candidateIdx === null
      ? null
      : candles[progress.candidateIdx].time;
    const setupEventSide = setup && (setup.side || setup.setupSide)
      ? (setup.side || setup.setupSide)
      : progress.candidateSide;
    const setupEventTime = setup && (setup.time || setup.setupTime)
      ? (setup.time || setup.setupTime)
      : candidateTime;
    const nextStep = progress.steps.find((step) => !step.complete);
    const markers = signalActive
      ? [{
          time: setup.time,
          position: setup.side === 'bull' ? 'belowBar' : 'aboveBar',
          color: setup.side === 'bull' ? '#089981' : '#f23645',
          shape: setup.side === 'bull' ? 'arrowUp' : 'arrowDown',
          text: `${setup.action} · confirmed`
        }]
      : [];
    const annotations = buildAnnotations(
      annotationCandles,
      fvgs,
      patterns,
      orderBlocks,
      structureEvents,
      sweeps
    );
    const round = (value) => Number(value.toFixed(decimals));

    return {
      action: signalActive ? setup.action : 'WAIT',
      side: signalActive ? (setup.side === 'bull' ? 'BUY' : 'SELL') : null,
      confidence: null,
      structure: signalActive ? setup.structure : (setup ? setup.structure : 'No confirmed entry'),
      reasons: signalActive
        ? setup.reasons
        : setup && setup.reasons
        ? setup.reasons
        : [nextStep ? nextStep.detail : 'Waiting for a new confirmed setup.'],
      progress: progress.steps,
      watchZone: setup && setup.zone
        ? { ...setup.zone, retested: true }
        : progress.watchZone,
      setupEvent: setupEventSide && setupEventTime !== null
        ? {
            side: setupEventSide === 'bull' ? 'BUY' : 'SELL',
            time: setupEventTime
          }
        : null,
      higherTimeframe: higherContext.timeframe,
      higherBias,
      entry: signalActive ? round(setup.entry) : null,
      sl: signalActive ? round(setup.sl) : null,
      tp1: signalActive ? round(setup.tp1) : null,
      tp2: signalActive ? round(setup.tp2) : null,
      rr: signalActive ? '1 : 2.0' : '—',
      entryIdx: signalActive ? setup.entryIdx : null,
      rsi: ind.rsi14[closedIdx],
      ema20: ind.ema20[closedIdx],
      ema50: ind.ema50[closedIdx],
      markers,
      annotations,
      stats: {
        generation: 1,
        winRate: sim.inSample.winRate,
        profitFactor: sim.inSample.profitFactor,
        totalTrades: sim.total,
        inSample: sim.inSample,
        outOfSample: sim.outOfSample,
        spread: sim.spread,
        splitIdx: sim.splitIdx,
        studiedBars: closedIdx + 1
      }
    };
  }

  function answerQuestion(question, symbol, tf, analysis, decimals = 2) {
    const q = question.toLowerCase();
    const fmt = (v) => Number.isFinite(v) ? v.toFixed(decimals) : '—';
    if (!analysis) return 'AI is still studying the chart...';

    if (q.includes('sl') || q.includes('tp') || q.includes('entry')) {
      if (analysis.action === 'WAIT') {
        return `${symbol} (${tf}): WAIT — no confirmed entry yet.\n• ${analysis.reasons.join('\n• ')}`;
      }
      return `${symbol} (${tf}) ${analysis.action} setup:\n• Entry: ${fmt(analysis.entry)}\n• SL: ${fmt(analysis.sl)}\n• TP1: ${fmt(analysis.tp1)} | TP2: ${fmt(analysis.tp2)}\n• RR: ${analysis.rr}\n• ${analysis.reasons.join('\n• ')}`;
    }
    if (q.includes('win') || q.includes('backtest') || q.includes('study')) {
      const inSampleRate = analysis.stats.inSample.winRate === null
        ? 'Not enough in-sample trades (minimum 10)'
        : `${analysis.stats.inSample.winRate}%`;
      const oosRate = analysis.stats.outOfSample.winRate === null
        ? 'Not enough out-of-sample trades (minimum 10)'
        : `${analysis.stats.outOfSample.winRate}%`;
      const oosFactor = analysis.stats.outOfSample.profitFactor === null
        ? '—'
        : analysis.stats.outOfSample.profitFactor;
      const expectancy = analysis.stats.outOfSample.expectancyR === null
        ? '—'
        : `${analysis.stats.outOfSample.expectancyR}R`;
      const maxDrawdown = analysis.stats.outOfSample.maxDrawdownR === null
        ? '—'
        : `${analysis.stats.outOfSample.maxDrawdownR}R`;
      return `Rule-based backtest on ${symbol} (${tf}):\n• In-sample win rate: ${inSampleRate}\n• Out-of-sample win rate: ${oosRate}\n• Out-of-sample profit factor: ${oosFactor}\n• Out-of-sample expectancy: ${expectancy}\n• Out-of-sample max drawdown: ${maxDrawdown}\n• Closed trades: ${analysis.stats.totalTrades}\n• Spread modeled: ${analysis.stats.spread}; slippage/commission not modeled\n• Historical results do not guarantee future performance.`;
    }
    return `${symbol} (${tf}): ${analysis.action}${analysis.side ? ` (${analysis.side})` : ''}.\n• Structure: ${analysis.structure}\n• ${analysis.reasons.join('\n• ')}\n• Backtest stats are shown only when at least 10 trades have closed.`;
  }

  return { analyze, answerQuestion, reset };
})();
