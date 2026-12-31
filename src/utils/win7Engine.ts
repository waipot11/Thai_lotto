import {
  AutoTuneResult,
  CircuitBreakerState,
  DayOfWeekFactorMode,
  Lottery4DType,
  LotteryDraw4D,
  Win7BacktestAuditRow,
  Win7BacktestSummary,
  Win7DigitScoreDetail,
  Win7EngineAnalysis,
  Win7EngineOptions,
  Win7EngineWeights,
  Win7ZoneBreakdownRow
} from '../types/lottery';

export const STOCK_WIN8_DIGITS_COUNT = 8;
export const STOCK_WIN8_ELIM_COUNT = 2;
export const STOCK_WIN8_TOAD_SETS_COUNT = 56; // C(8,3) = 56
export const STOCK_WIN8_STAKE_PER_ROUND = 56;
export const STOCK_WIN8_PAYOUT_RATE = 150;
export const STOCK_WIN8_NET_PROFIT_ON_HIT = STOCK_WIN8_PAYOUT_RATE - STOCK_WIN8_STAKE_PER_ROUND; // 94
export const STOCK_WIN8_BREAK_EVEN_PERCENT = 37.33; // 56 / 150 * 100
export const STOCK_WIN8_MIN_RECENT10_HITS = 4; // 4/10 = 40.0% > 37.33%
export const STOCK_WIN8_MAX_DOUBLE_LAST10 = 2; // strict low double/ham trend (<= 2/10)

export const DEFAULT_WIN7_WEIGHTS: Win7EngineWeights = {
  w1Momentum: 0.4,
  w2GapReversion: 0.3,
  w3MarkovCoOccur: 0.2,
  w4DayOfWeek: 0.1,
  overheatedPenalty: 12,
  yellowAvgScoreThreshold: 46,
  yellowMaxAvgScoreThreshold: 64,
  yellowMinSpread: 11,
  yellowMinSeparation: 18,
  yellowMaxSeparation: 36
};

// Traditional Thai planetary lucky digits by day of week (เลขกำลังวันตามตำรา)
const TRADITIONAL_DAY_DIGITS: Record<string, number[]> = {
  วันอาทิตย์: [1, 6, 8],
  วันจันทร์: [2, 7, 9],
  วันอังคาร: [3, 8, 0],
  วันพุธ: [4, 9, 1],
  วันพฤหัสบดี: [5, 0, 2],
  วันศุกร์: [6, 1, 3],
  วันเสาร์: [7, 2, 4]
};

export function normalizeDayOfWeekLabel(rawDay: string): string {
  const s = (rawDay || '').trim();
  if (s.includes('อาทิตย์')) return 'วันอาทิตย์';
  if (s.includes('จันทร์')) return 'วันจันทร์';
  if (s.includes('อังคาร')) return 'วันอังคาร';
  if (s.includes('พุธ')) return 'วันพุธ';
  if (s.includes('พฤหัส')) return 'วันพฤหัสบดี';
  if (s.includes('ศุกร์')) return 'วันศุกร์';
  if (s.includes('เสาร์')) return 'วันเสาร์';
  return 'วันพุธ';
}

export function formatThreeDigitToadZeroLast(d1: string, d2: string, d3: string): string {
  return [d1, d2, d3]
    .sort((x, y) => {
      if (x === '0' && y !== '0') return 1;
      if (y === '0' && x !== '0') return -1;
      return Number(x) - Number(y);
    })
    .join('');
}

export function format3DToZeroLast(num3: string): string {
  if (!num3 || num3.length < 3) return num3;
  const s = num3.slice(-3);
  return formatThreeDigitToadZeroLast(s[0], s[1], s[2]);
}

export function isDoubleHamOrTriple3D(num3: string): boolean {
  const s = num3.slice(-3);
  if (s.length < 3) return false;
  return s[0] === s[1] || s[1] === s[2] || s[0] === s[2];
}

export function resolveEffectiveWeights(
  partial?: Partial<Win7EngineWeights>,
  dayOfWeekEnabled = true
): Win7EngineWeights {
  const rawW1 = Math.max(0, Number(partial?.w1Momentum ?? DEFAULT_WIN7_WEIGHTS.w1Momentum));
  const rawW2 = Math.max(0, Number(partial?.w2GapReversion ?? DEFAULT_WIN7_WEIGHTS.w2GapReversion));
  const rawW3 = Math.max(0, Number(partial?.w3MarkovCoOccur ?? DEFAULT_WIN7_WEIGHTS.w3MarkovCoOccur));
  const rawW4 = dayOfWeekEnabled
    ? Math.max(0, Number(partial?.w4DayOfWeek ?? DEFAULT_WIN7_WEIGHTS.w4DayOfWeek))
    : 0;

  const total = rawW1 + rawW2 + rawW3 + rawW4;
  const safeTotal = total > 0 ? total : 1;

  return {
    w1Momentum: Math.round((rawW1 / safeTotal) * 1000) / 1000,
    w2GapReversion: Math.round((rawW2 / safeTotal) * 1000) / 1000,
    w3MarkovCoOccur: Math.round((rawW3 / safeTotal) * 1000) / 1000,
    w4DayOfWeek: dayOfWeekEnabled ? Math.round((rawW4 / safeTotal) * 1000) / 1000 : 0,
    overheatedPenalty: Math.max(0, Math.min(35, Number(partial?.overheatedPenalty ?? DEFAULT_WIN7_WEIGHTS.overheatedPenalty))),
    yellowAvgScoreThreshold: Math.max(
      20,
      Math.min(75, Number(partial?.yellowAvgScoreThreshold ?? DEFAULT_WIN7_WEIGHTS.yellowAvgScoreThreshold))
    ),
    yellowMaxAvgScoreThreshold: Math.max(
      50,
      Math.min(95, Number(partial?.yellowMaxAvgScoreThreshold ?? DEFAULT_WIN7_WEIGHTS.yellowMaxAvgScoreThreshold))
    ),
    yellowMinSpread: Math.max(2, Math.min(40, Number(partial?.yellowMinSpread ?? DEFAULT_WIN7_WEIGHTS.yellowMinSpread))),
    yellowMinSeparation: Math.max(
      5,
      Math.min(35, Number(partial?.yellowMinSeparation ?? DEFAULT_WIN7_WEIGHTS.yellowMinSeparation))
    ),
    yellowMaxSeparation: Math.max(
      22,
      Math.min(60, Number(partial?.yellowMaxSeparation ?? DEFAULT_WIN7_WEIGHTS.yellowMaxSeparation))
    )
  };
}

function normalizeMinMaxTo100(values: number[]): number[] {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < values.length; i++) {
    if (values[i] < min) min = values[i];
    if (values[i] > max) max = values[i];
  }
  const span = max - min;
  if (span <= 1e-9) return values.map(() => 50);
  return values.map((v) => Math.round(((v - min) / span) * 1000) / 10);
}

/**
 * Pure-Math 2-Digit Elimination Engine for Stock Win-8 (C(8,3) = 56 zero-last 3-digit toad sets).
 * Input `priorDrawsNewestFirst` MUST strictly contain draws BEFORE the target draw (no lookahead).
 * Analyzes up to the most recent 500 draws of that specific market independently.
 */
export function computeWin7EliminationAnalysis(
  priorDrawsNewestFirst: LotteryDraw4D[],
  marketId: Lottery4DType,
  targetDayOfWeekRaw: string,
  options?: Win7EngineOptions
): Win7EngineAnalysis {
  const dayOfWeekEnabled = options?.dayOfWeekEnabled !== false;
  const dayOfWeekMode: DayOfWeekFactorMode = options?.dayOfWeekMode === 'traditional' ? 'traditional' : 'empirical';
  const weights = resolveEffectiveWeights(options?.weights, dayOfWeekEnabled);
  const targetDay = normalizeDayOfWeekLabel(targetDayOfWeekRaw);

  const pool = priorDrawsNewestFirst.filter((d) => /^\d{4}$/.test(d.number4D)).slice(0, 500);
  const n = pool.length;

  // Pre-extract 3-digit tops (hundreds, tens, units)
  const tops3: string[] = new Array(n);
  const dArr: number[][] = new Array(n);
  for (let i = 0; i < n; i++) {
    const t3 = pool[i].number4D.slice(-3);
    tops3[i] = t3;
    dArr[i] = [t3.charCodeAt(0) - 48, t3.charCodeAt(1) - 48, t3.charCodeAt(2) - 48];
  }

  // Factor 1: 3-Digit Short-Term Momentum & Time-Decay (last 30 draws = 2.5x, older = 1.0x)
  const rawMomentum = new Array<number>(10).fill(0);
  for (let i = 0; i < n; i++) {
    const w = i < 30 ? 2.5 : 1.0;
    const trio = dArr[i];
    rawMomentum[trio[0]] += w;
    rawMomentum[trio[1]] += w;
    rawMomentum[trio[2]] += w;
  }
  const momentumScores = normalizeMinMaxTo100(rawMomentum);

  // Factor 2: Gap & Mean Reversion (peak score inside 0.85 - 1.35 * avgGap)
  const currentGap = new Array<number>(10).fill(n);
  const appearanceIndices: number[][] = Array.from({ length: 10 }, () => []);
  for (let i = 0; i < n; i++) {
    const trio = dArr[i];
    const seenMask = (1 << trio[0]) | (1 << trio[1]) | (1 << trio[2]);
    for (let dg = 0; dg < 10; dg++) {
      if ((seenMask & (1 << dg)) !== 0) {
        if (appearanceIndices[dg].length === 0) {
          currentGap[dg] = i;
        }
        appearanceIndices[dg].push(i);
      }
    }
  }

  const avgGap = new Array<number>(10).fill(3.5);
  const gapRatio = new Array<number>(10).fill(1.0);
  const gapScores = new Array<number>(10).fill(50);

  for (let dg = 0; dg < 10; dg++) {
    const idxs = appearanceIndices[dg];
    if (idxs.length >= 2) {
      let sumSpacing = 0;
      for (let k = 1; k < idxs.length; k++) {
        sumSpacing += idxs[k] - idxs[k - 1];
      }
      avgGap[dg] = Math.max(1.0, sumSpacing / (idxs.length - 1));
    } else if (n > 0) {
      avgGap[dg] = Math.max(1.0, n / 3.0);
    }
    const ratio = currentGap[dg] / avgGap[dg];
    gapRatio[dg] = Math.round(ratio * 100) / 100;

    // Smooth reversion bell curve peaking at 1.10 (center of 0.85 - 1.35 due zone)
    let score: number;
    if (ratio >= 0.85 && ratio <= 1.35) {
      const dist = Math.abs(ratio - 1.1) / 0.25; // 0..1
      score = 100 - dist * 16; // 84..100
    } else if (ratio < 0.85) {
      const dist = (0.85 - ratio) / 0.85; // 0..1
      score = Math.max(12, 82 - dist * 68);
    } else {
      // Overdue > 1.35: gradually taper from 82 down toward 28 so extreme cold digits don't dominate
      const excess = ratio - 1.35;
      score = Math.max(25, 82 - excess * 22);
    }
    gapScores[dg] = Math.round(score * 10) / 10;
  }

  // Factor 3: 3-Digit Co-Occurrence & Markov Transition Matrix (prev 3D -> next 3D)
  const transMatrix: number[][] = Array.from({ length: 10 }, () => new Array<number>(10).fill(0.1));
  const coOccurMatrix: number[][] = Array.from({ length: 10 }, () => new Array<number>(10).fill(0.1));

  for (let i = 0; i < n; i++) {
    const curr = dArr[i];
    // Within-draw co-occurrence
    for (let a = 0; a < 3; a++) {
      for (let b = 0; b < 3; b++) {
        if (a !== b) coOccurMatrix[curr[a]][curr[b]] += 1;
      }
    }
    // Transition from older draw (i + 1) -> newer draw (i)
    if (i + 1 < n) {
      const prev = dArr[i + 1];
      const decay = i < 30 ? 2.0 : 1.0;
      for (let p = 0; p < 3; p++) {
        for (let c = 0; c < 3; c++) {
          transMatrix[prev[p]][curr[c]] += decay;
        }
      }
    }
  }

  // Row-normalize transition & co-occurrence matrices
  for (let r = 0; r < 10; r++) {
    let tSum = 0;
    let cSum = 0;
    for (let c = 0; c < 10; c++) {
      tSum += transMatrix[r][c];
      cSum += coOccurMatrix[r][c];
    }
    for (let c = 0; c < 10; c++) {
      transMatrix[r][c] /= tSum || 1;
      coOccurMatrix[r][c] /= cSum || 1;
    }
  }

  const rawMarkov = new Array<number>(10).fill(0);
  if (n > 0) {
    const latest = dArr[0];
    const prevLatest = n > 1 ? dArr[1] : null;
    for (let dg = 0; dg < 10; dg++) {
      const transFromLatest =
        (transMatrix[latest[0]][dg] + transMatrix[latest[1]][dg] + transMatrix[latest[2]][dg]) / 3;
      const coWithLatest =
        (coOccurMatrix[latest[0]][dg] + coOccurMatrix[latest[1]][dg] + coOccurMatrix[latest[2]][dg]) / 3;
      const transFromPrev = prevLatest
        ? (transMatrix[prevLatest[0]][dg] + transMatrix[prevLatest[1]][dg] + transMatrix[prevLatest[2]][dg]) / 3
        : transFromLatest;
      rawMarkov[dg] = transFromLatest * 0.65 + coWithLatest * 0.2 + transFromPrev * 0.15;
    }
  }
  const markovScores = normalizeMinMaxTo100(rawMarkov);

  // Factor 4: Day-of-Week Factor (Empirical 3D vs Traditional Thai planetary digits)
  const dayScores = new Array<number>(10).fill(50);
  if (dayOfWeekEnabled) {
    if (dayOfWeekMode === 'traditional') {
      const luckyDigits = new Set(TRADITIONAL_DAY_DIGITS[targetDay] || [4, 9, 1]);
      for (let dg = 0; dg < 10; dg++) {
        // Primary lucky digits get 95, harmonic complement (+5 mod 10) gets 68, others 35
        if (luckyDigits.has(dg)) dayScores[dg] = 95;
        else if (luckyDigits.has((dg + 5) % 10)) dayScores[dg] = 68;
        else dayScores[dg] = 35;
      }
    } else {
      const dayFreq = new Array<number>(10).fill(0.5); // Laplace smoothing
      let dayDrawCount = 0;
      for (let i = 0; i < n; i++) {
        if (normalizeDayOfWeekLabel(pool[i].dayOfWeek) === targetDay) {
          dayDrawCount += 1;
          const trio = dArr[i];
          const recency = i < 90 ? 1.5 : 1.0;
          dayFreq[trio[0]] += recency;
          dayFreq[trio[1]] += recency;
          dayFreq[trio[2]] += recency;
        }
      }
      if (dayDrawCount >= 3) {
        const normalizedDay = normalizeMinMaxTo100(dayFreq);
        for (let dg = 0; dg < 10; dg++) dayScores[dg] = normalizedDay[dg];
      }
    }
  }

  // Overheated streak detection: appeared in 3 consecutive most recent draws
  const consecutiveStreak = new Array<number>(10).fill(0);
  for (let dg = 0; dg < 10; dg++) {
    let streak = 0;
    for (let i = 0; i < Math.min(n, 10); i++) {
      const trio = dArr[i];
      if (trio[0] === dg || trio[1] === dg || trio[2] === dg) {
        streak += 1;
      } else {
        break;
      }
    }
    consecutiveStreak[dg] = streak;
  }

  // Combine scores & apply Overheated Penalty
  const details: Win7DigitScoreDetail[] = [];
  for (let dg = 0; dg < 10; dg++) {
    const rawScore =
      momentumScores[dg] * weights.w1Momentum +
      gapScores[dg] * weights.w2GapReversion +
      markovScores[dg] * weights.w3MarkovCoOccur +
      (dayOfWeekEnabled ? dayScores[dg] * weights.w4DayOfWeek : 0);
    const isOverheated = consecutiveStreak[dg] >= 3;
    const penalty = isOverheated ? weights.overheatedPenalty : 0;
    const finalScore = Math.max(0, Math.round((rawScore - penalty) * 10) / 10);

    details.push({
      digit: String(dg),
      momentumScore: Math.round(momentumScores[dg] * 10) / 10,
      gapScore: Math.round(gapScores[dg] * 10) / 10,
      markovScore: Math.round(markovScores[dg] * 10) / 10,
      dayOfWeekScore: Math.round(dayScores[dg] * 10) / 10,
      currentGap: currentGap[dg],
      avgGap: Math.round(avgGap[dg] * 10) / 10,
      gapRatio: gapRatio[dg],
      consecutiveStreak: consecutiveStreak[dg],
      isOverheated,
      overheatedPenaltyApplied: penalty,
      rawScore: Math.round(rawScore * 10) / 10,
      finalScore,
      rank: 1,
      isEliminated: false
    });
  }

  details.sort((a, b) => b.finalScore - a.finalScore || b.momentumScore - a.momentumScore || Number(a.digit) - Number(b.digit));
  details.forEach((d, idx) => {
    d.rank = idx + 1;
    d.isEliminated = idx >= STOCK_WIN8_DIGITS_COUNT;
  });

  const win7Ranked = details.slice(0, STOCK_WIN8_DIGITS_COUNT).map((d) => d.digit);
  // Strictly ranked highest statistical score -> lowest (never ascending default 1-8 order)
  const win7Digits = [...win7Ranked];
  const eliminated3Digits = details.slice(STOCK_WIN8_DIGITS_COUNT).map((d) => d.digit);
  const overheatedDigits = details.filter((d) => d.isOverheated).map((d) => d.digit);

  // Compute C(8,3) = 56 non-repeating zero-last toad sets, ranked by sum of final scores
  const scoreMap = new Map<string, number>();
  details.forEach((d) => scoreMap.set(d.digit, d.finalScore));

  const toadScored: { toad3: string; score: number }[] = [];
  for (let i = 0; i < win7Ranked.length; i++) {
    for (let j = i + 1; j < win7Ranked.length; j++) {
      for (let k = j + 1; k < win7Ranked.length; k++) {
        const a = win7Ranked[i];
        const b = win7Ranked[j];
        const c = win7Ranked[k];
        const toad3 = formatThreeDigitToadZeroLast(a, b, c);
        const s = (scoreMap.get(a) || 0) + (scoreMap.get(b) || 0) + (scoreMap.get(c) || 0);
        toadScored.push({ toad3, score: s });
      }
    }
  }
  toadScored.sort((x, y) => y.score - x.score || x.toad3.localeCompare(y.toad3));
  const toad35Sets = toadScored.map((x) => x.toad3);

  // Compute C(6,3) = 20 focused toad sets from the TOP 6 highest-scoring digits
  const top6Ranked = win7Ranked.slice(0, 6);
  const focus20Scored: { toad3: string; score: number }[] = [];
  for (let i = 0; i < top6Ranked.length; i++) {
    for (let j = i + 1; j < top6Ranked.length; j++) {
      for (let k = j + 1; k < top6Ranked.length; k++) {
        const a = top6Ranked[i];
        const b = top6Ranked[j];
        const c = top6Ranked[k];
        const toad3 = formatThreeDigitToadZeroLast(a, b, c);
        const s = (scoreMap.get(a) || 0) + (scoreMap.get(b) || 0) + (scoreMap.get(c) || 0);
        focus20Scored.push({ toad3, score: s });
      }
    }
  }
  focus20Scored.sort((x, y) => y.score - x.score || x.toad3.localeCompare(y.toad3));
  const focus20Sets = focus20Scored.map((x) => x.toad3);

  // Strength & flatness metrics (top 8 vs bottom 2 cut digits)
  const top8Sum = details.slice(0, STOCK_WIN8_DIGITS_COUNT).reduce((acc, d) => acc + d.finalScore, 0);
  const avgTop7Score = Math.round((top8Sum / STOCK_WIN8_DIGITS_COUNT) * 10) / 10;
  const maxScore = details[0]?.finalScore ?? 50;
  const minScore = details[9]?.finalScore ?? 50;
  const scoreSpread = Math.round((maxScore - minScore) * 10) / 10;
  const elimAvg = details.slice(STOCK_WIN8_DIGITS_COUNT).reduce((acc, d) => acc + d.finalScore, 0) / STOCK_WIN8_ELIM_COUNT;
  const separationMargin = Math.round(Math.max(0, avgTop7Score - elimAvg) * 10) / 10;

  // How many of the 2 eliminated digits appeared in the immediately previous 3D draw
  const latest3DStr = tops3[0] || '';
  const eliminatedInPrev3D = latest3DStr
    ? eliminated3Digits.filter((d) => latest3DStr.includes(d)).length
    : 0;

  // Strict Double/Triple Anomaly Guard: check last 10 draws (>= 3/10 triggers Yellow guard)
  const last10Window = Math.min(10, n);
  let doubleCountLast10 = 0;
  for (let i = 0; i < last10Window; i++) {
    if (isDoubleHamOrTriple3D(tops3[i])) {
      doubleCountLast10 += 1;
    }
  }
  const isDoubleGuardActive = doubleCountLast10 > STOCK_WIN8_MAX_DOUBLE_LAST10;

  // Recalibrated deterministic confidence (30% - 92%) peaking inside the Win-8 sweet spot
  // Penalizes weak OR over-concentrated avgTop8, flat OR over-extended sepMargin,
  // elevated double/ham/triple counts (>= 3/10), and both cut digits hot in previous draw (2/2).
  const minAvg = weights.yellowAvgScoreThreshold;
  const maxAvg = weights.yellowMaxAvgScoreThreshold ?? 64;
  const minSep = weights.yellowMinSeparation ?? 18;
  const maxSep = weights.yellowMaxSeparation ?? 36;

  let avgTerm: number;
  if (avgTop7Score >= minAvg && avgTop7Score < maxAvg) {
    const center = (minAvg + maxAvg) / 2;
    const half = Math.max(1, (maxAvg - minAvg) / 2);
    avgTerm = 10 - (Math.abs(avgTop7Score - center) / half) * 5;
  } else if (avgTop7Score < minAvg) {
    avgTerm = -Math.min(24, 10 + (minAvg - avgTop7Score) * 1.4);
  } else {
    avgTerm = -Math.min(24, 12 + (avgTop7Score - maxAvg) * 1.8);
  }

  let sepTerm: number;
  if (separationMargin >= minSep && separationMargin < maxSep) {
    const center = (minSep + maxSep) / 2;
    const half = Math.max(1, (maxSep - minSep) / 2);
    sepTerm = 10 - (Math.abs(separationMargin - center) / half) * 5;
  } else if (separationMargin < minSep) {
    sepTerm = -Math.min(22, 10 + (minSep - separationMargin) * 1.5);
  } else {
    sepTerm = -Math.min(22, 12 + (separationMargin - maxSep) * 1.6);
  }

  const doubleTerm =
    doubleCountLast10 <= 1
      ? 6
      : doubleCountLast10 === 2
        ? 2
        : -Math.min(22, 10 + (doubleCountLast10 - 2) * 4.5);

  const elimTerm =
    eliminatedInPrev3D === 0
      ? 8
      : eliminatedInPrev3D === 1
        ? 1
        : -20;

  const rawConf = 58 + avgTerm + sepTerm + doubleTerm + elimTerm;
  const confidencePercent = Math.round(Math.max(30, Math.min(92, rawConf)));

  return {
    marketId,
    drawsAnalyzed: n,
    targetDayOfWeek: targetDay,
    dayOfWeekEnabled,
    dayOfWeekMode,
    effectiveWeights: weights,
    digitScores: details,
    win7Digits,
    win7Ranked,
    eliminated3Digits,
    toad35Sets,
    focus20Sets,
    avgTop7Score,
    scoreSpread,
    separationMargin,
    eliminatedInPrev3D,
    overheatedDigits,
    doubleCountLast10,
    doubleDrawsLast10Total: last10Window,
    isDoubleGuardActive,
    confidencePercent,
    latest3D: latest3DStr || '---'
  };
}

export interface ZoneEvaluationResult {
  zone: CircuitBreakerState;
  reason: string;
  hideNumbers: boolean;
  greenMissStreakDisplay: string; // e.g. "2/2" or "3/2"
}

/**
 * Evaluates the strict 3-zone priority (Real Green Gate):
 * 1) RED (CIRCUIT BREAKER ACTIVE): greenConsecutiveMisses >= 2 (only cleared after shadow hit >= 1)
 * 2) YELLOW (WATCHLIST / HIDE NUMBERS):
 *    - stale data safety lock
 *    - double/ham/triple guard (>= 4/10)
 *    - score sweet spot violated (avgTop7 < 46 OR avgTop7 >= 64)
 *    - flat spread (scoreSpread < 11)
 *    - separation sweet spot violated (sepMargin < 18 OR sepMargin >= 36)
 *    - eliminated digits too hot in previous draw (eliminatedInPrev3D >= 2/3)
 *    - cold rolling market momentum (recent10Hits < 2 when 10-draw history exists)
 * 3) GREEN (REAL GREEN / PLAY): all checks passed
 * STRICT: BOTH Yellow and Red force hideNumbers = true!
 */
export function evaluateStrictThreeZone(
  analysis: Win7EngineAnalysis,
  state: {
    greenConsecutiveMisses: number;
    isCircuitBreakerActive: boolean;
    isDataStale?: boolean;
    recent10Hits?: number;
    hasRecent10History?: boolean;
  }
): ZoneEvaluationResult {
  const w = analysis.effectiveWeights;
  const missCount = state.greenConsecutiveMisses;
  const maxAvg = w.yellowMaxAvgScoreThreshold ?? 64;
  const minSep = w.yellowMinSeparation ?? 18;
  const maxSep = w.yellowMaxSeparation ?? 36;
  const sep = analysis.separationMargin ?? 0;
  const elimPrev = analysis.eliminatedInPrev3D ?? 0;

  // Priority 1: RED — Circuit Breaker Active
  if (state.isCircuitBreakerActive || missCount >= 2) {
    const shownCount = Math.max(2, missCount);
    return {
      zone: 'red_pause',
      reason: `หลุดเฉพาะรอบเขียวครบ ${shownCount}/2 รอบติดต่อกัน ระบบจำลองเบื้องหลังรอเข้าเป้า 3 ตัวโต๊ดอย่างน้อย 1 รอบจึงปลดล็อก`,
      hideNumbers: true,
      greenMissStreakDisplay: `${shownCount}/2`
    };
  }

  // Priority 2: YELLOW — Safety Lock (stale data) + Strict Win-8 Real Green Guard
  const yellowReasons: string[] = [];
  if (state.isDataStale) {
    yellowReasons.push('ข้อมูลผลรางวัลล่าสุดค้าง (กรุณาซิงค์ผลล่าสุดก่อน)');
  }
  if (analysis.isDoubleGuardActive) {
    yellowReasons.push(
      `พบแนวโน้มเลขเบิ้ล/หาม/ตองสูง (${analysis.doubleCountLast10}/${analysis.doubleDrawsLast10Total} งวดล่าสุด ≥${STOCK_WIN8_MAX_DOUBLE_LAST10 + 1}/10)`
    );
  }
  if (analysis.avgTop7Score < w.yellowAvgScoreThreshold) {
    yellowReasons.push(
      `คะแนนเฉลี่ย 8 ตัวเด่นต่ำกว่าเกณฑ์ (${analysis.avgTop7Score} < ${w.yellowAvgScoreThreshold})`
    );
  } else if (analysis.avgTop7Score >= maxAvg) {
    yellowReasons.push(
      `คะแนนกระจุกตัวสูงเกินโซนเขียวแท้ เสี่ยงเด้งกลับ (${analysis.avgTop7Score} ≥ ${maxAvg})`
    );
  }
  if (analysis.scoreSpread < w.yellowMinSpread) {
    yellowReasons.push(
      `คะแนน 10 ตัวแบนราบเกินไป (ช่วงห่าง ${analysis.scoreSpread} < ${w.yellowMinSpread})`
    );
  }
  if (sep < minSep) {
    yellowReasons.push(
      `ระยะแยกตัวเด่น-ตัวดับแคบเกินไป (Sep ${sep} < ${minSep})`
    );
  } else if (sep >= maxSep) {
    yellowReasons.push(
      `ระยะแยกตัวเด่น-ตัวดับฉีกเกินโซนเขียวแท้ เสี่ยงหลอก (${sep} ≥ ${maxSep})`
    );
  }
  if (elimPrev >= 2) {
    yellowReasons.push(
      `เลขดับ 2 ตัวชนผล 3 ตัวบนงวดล่าสุดครบ (${elimPrev}/2 ตัว)`
    );
  }
  if (state.hasRecent10History) {
    const r10Hits = state.recent10Hits ?? 0;
    const r10Pct = r10Hits * 10;
    if (r10Hits < STOCK_WIN8_MIN_RECENT10_HITS) {
      yellowReasons.push(
        `สถิติย้อนหลัง 10 งวดต่ำกว่าจุดคุ้มทุน ${STOCK_WIN8_BREAK_EVEN_PERCENT}% (เข้า ${r10Hits}/10 = ${r10Pct}%)`
      );
    }
  }

  if (yellowReasons.length > 0) {
    return {
      zone: 'yellow_nearmiss',
      reason: yellowReasons.join(' · '),
      hideNumbers: true,
      greenMissStreakDisplay: `${missCount}/2`
    };
  }

  // Priority 3: GREEN — REAL GREEN (PLAY)
  const hits10Note = state.hasRecent10History
    ? ` · 10งวดเข้า ${state.recent10Hits ?? 0}/10 (${(state.recent10Hits ?? 0) * 10}% > ${STOCK_WIN8_BREAK_EVEN_PERCENT}%)`
    : '';
  return {
    zone: 'normal',
    reason: `ผ่านเกณฑ์เขียวแท้ครบทุกข้อ (เฉลี่ย 8 ตัว ${analysis.avgTop7Score} · Sep ${sep} · เบิ้ล/หาม ${analysis.doubleCountLast10}/10 · ดับชนงวดก่อน ${elimPrev}/2${hits10Note} · มั่นใจ ${analysis.confidencePercent}%)`,
    hideNumbers: false,
    greenMissStreakDisplay: `${missCount}/2`
  };
}

/**
 * Strict No-Lookahead 200-Draw Walk-Forward Backtest for Stock Win-8 3-Digit Toad (56 sets).
 * At every draw `t`, scoring uses ONLY draws `0..t-1`.
 * Break-even = 56 / 150 = 37.33% (net profit +94 Baht per hit).
 * Circuit Breaker stays at 2 consecutive Green misses (unchanged).
 */
export function runWin7WalkForwardBacktest(
  drawsNewestFirst: LotteryDraw4D[],
  marketId: Lottery4DType,
  requestedWindow = 200,
  options?: Win7EngineOptions
): Win7BacktestSummary {
  const validDraws = drawsNewestFirst.filter((d) => /^\d{4}$/.test(d.number4D));
  const toadPayoutRate = Math.max(1, Number(options?.toadPayoutRate ?? STOCK_WIN8_PAYOUT_RATE));
  const stakePerRound = STOCK_WIN8_STAKE_PER_ROUND;
  const dayOfWeekEnabled = options?.dayOfWeekEnabled !== false;
  const dayOfWeekMode: DayOfWeekFactorMode = options?.dayOfWeekMode === 'traditional' ? 'traditional' : 'empirical';
  const weights = resolveEffectiveWeights(options?.weights, dayOfWeekEnabled);

  const evalCount = Math.min(requestedWindow, Math.max(0, validDraws.length - 12));
  const chronological = validDraws.slice(0, evalCount).reverse(); // oldest -> newest

  let greenConsecutiveMisses = 0;
  let isCircuitBreakerActive = false;
  let maxGreenConsecutiveMisses = 0;
  let circuitBreakerTriggers = 0;
  let shadowUnlocks = 0;

  let greenRounds = 0;
  let greenHits = 0;
  let yellowRounds = 0;
  let yellowHits = 0;
  let redRounds = 0;
  let redHits = 0;
  let allHits = 0;

  let cumulativeGreenProfit = 0;
  let allCumulativeProfit = 0;

  const auditChrono: Win7BacktestAuditRow[] = [];
  const equityCurve: Win7BacktestSummary['equityCurve'] = [];
  // Strict causal rolling buffer of theoretical Win-7 hits across the prior 10 draws (zero lookahead)
  const recent10HitBuf: boolean[] = [];

  for (let i = 0; i < chronological.length; i++) {
    const targetDraw = chronological[i];
    // STRICT NO-LOOKAHEAD: validDraws is newest-first.
    // Index of targetDraw in validDraws is (evalCount - 1 - i), so prior draws are strictly slice(evalCount - i).
    const priorSliceStart = evalCount - i;
    const priorDraws = validDraws.slice(priorSliceStart);

    const analysis = computeWin7EliminationAnalysis(priorDraws, marketId, targetDraw.dayOfWeek, {
      weights,
      dayOfWeekEnabled,
      dayOfWeekMode
    });

    const recent10Hits = recent10HitBuf.filter(Boolean).length;
    const hasRecent10History = recent10HitBuf.length >= 10;
    analysis.recent10HitCount = recent10Hits;

    const evalRes = evaluateStrictThreeZone(analysis, {
      greenConsecutiveMisses,
      isCircuitBreakerActive,
      isDataStale: false,
      recent10Hits,
      hasRecent10History
    });

    const actual3D = targetDraw.number4D.slice(-3);
    const actual3DZeroLast = format3DToZeroLast(actual3D);
    const isActualDouble = isDoubleHamOrTriple3D(actual3D);
    const isTheoreticalHit = analysis.toad35Sets.includes(actual3DZeroLast);

    recent10HitBuf.push(isTheoreticalHit);
    if (recent10HitBuf.length > 10) recent10HitBuf.shift();

    if (isTheoreticalHit) allHits += 1;

    const isPlayed = evalRes.zone === 'normal';
    const stakeBaht = isPlayed ? stakePerRound : 0;
    const payoutBaht = isPlayed && isTheoreticalHit ? toadPayoutRate : 0;
    const netProfitBaht = payoutBaht - stakeBaht;
    cumulativeGreenProfit += netProfitBaht;
    allCumulativeProfit += (isTheoreticalHit ? toadPayoutRate : 0) - stakePerRound;

    const greenMissStreakAtDraw = greenConsecutiveMisses;
    let isShadowUnlockDraw = false;

    if (evalRes.zone === 'normal') {
      greenRounds += 1;
      if (isTheoreticalHit) {
        greenHits += 1;
        greenConsecutiveMisses = 0;
      } else {
        greenConsecutiveMisses += 1;
        if (greenConsecutiveMisses > maxGreenConsecutiveMisses) {
          maxGreenConsecutiveMisses = greenConsecutiveMisses;
        }
        if (greenConsecutiveMisses >= 2 && !isCircuitBreakerActive) {
          isCircuitBreakerActive = true;
          circuitBreakerTriggers += 1;
        }
      }
    } else if (evalRes.zone === 'yellow_nearmiss') {
      yellowRounds += 1;
      if (isTheoreticalHit) yellowHits += 1;
      // Yellow does not increment greenConsecutiveMisses
    } else {
      // RED — Shadow Simulation runs silently behind the scenes
      redRounds += 1;
      if (isTheoreticalHit) {
        redHits += 1;
        // Shadow hit >= 1 -> unlock immediately!
        isCircuitBreakerActive = false;
        greenConsecutiveMisses = 0;
        isShadowUnlockDraw = true;
        shadowUnlocks += 1;
      } else {
        // Keep tracking miss count strictly for transparency while locked
        greenConsecutiveMisses += 1;
        if (greenConsecutiveMisses > maxGreenConsecutiveMisses) {
          maxGreenConsecutiveMisses = greenConsecutiveMisses;
        }
      }
    }

    auditChrono.push({
      drawId: targetDraw.id,
      drawDate: targetDraw.drawDate,
      dateIso: targetDraw.dateIso,
      dayOfWeek: targetDraw.dayOfWeek,
      actual3D,
      actual3DZeroLast,
      isActualDoubleOrTriple: isActualDouble,
      win7Digits: analysis.win7Digits,
      eliminated3Digits: analysis.eliminated3Digits,
      toad35Sets: analysis.toad35Sets,
      zone: evalRes.zone,
      zoneReason: isShadowUnlockDraw ? `${evalRes.reason} · ปลดล็อก! (รอบจำลองเข้าเป้า)` : evalRes.reason,
      confidencePercent: analysis.confidencePercent,
      doubleCountLast10: analysis.doubleCountLast10,
      greenMissStreakAtDraw,
      isShadowUnlockDraw,
      isTheoreticalHit,
      isPlayed,
      stakeBaht,
      payoutBaht,
      netProfitBaht,
      cumulativeGreenProfit
    });

    equityCurve.push({
      index: i + 1,
      label: targetDraw.drawDate,
      cumulativeProfit: cumulativeGreenProfit,
      allCumulativeProfit
    });
  }

  const totalEval = auditChrono.length;
  const greenStakeBaht = greenRounds * stakePerRound;
  const greenPayoutBaht = greenHits * toadPayoutRate;
  const greenNetProfitBaht = greenPayoutBaht - greenStakeBaht;
  const greenRoiPercent = greenStakeBaht > 0 ? Math.round((greenNetProfitBaht / greenStakeBaht) * 1000) / 10 : 0;
  const greenHitRatePercent = greenRounds > 0 ? Math.round((greenHits / greenRounds) * 1000) / 10 : 0;

  const allStakeBaht = totalEval * stakePerRound;
  const allPayoutBaht = allHits * toadPayoutRate;
  const allNetProfitBaht = allPayoutBaht - allStakeBaht;
  const allRoiPercent = allStakeBaht > 0 ? Math.round((allNetProfitBaht / allStakeBaht) * 1000) / 10 : 0;
  const allHitRatePercent = totalEval > 0 ? Math.round((allHits / totalEval) * 1000) / 10 : 0;

  const yellowHitRate = yellowRounds > 0 ? Math.round((yellowHits / yellowRounds) * 1000) / 10 : 0;
  const redHitRate = redRounds > 0 ? Math.round((redHits / redRounds) * 1000) / 10 : 0;

  const zoneBreakdown: Win7ZoneBreakdownRow[] = [
    {
      zone: 'green',
      label: '🟢 โซนเขียว (PLAY · ลงทุนจริง)',
      roundsCount: greenRounds,
      playedCount: greenRounds,
      hitCount: greenHits,
      hitRatePercent: greenHitRatePercent,
      stakeBaht: greenStakeBaht,
      payoutBaht: greenPayoutBaht,
      netProfitBaht: greenNetProfitBaht,
      roiPercent: greenRoiPercent
    },
    {
      zone: 'yellow',
      label: '🟡 โซนเหลือง (เฝ้าระวัง · ซ่อนเลข)',
      roundsCount: yellowRounds,
      playedCount: 0,
      hitCount: yellowHits,
      hitRatePercent: yellowHitRate,
      stakeBaht: 0,
      payoutBaht: 0,
      netProfitBaht: 0,
      roiPercent: 0
    },
    {
      zone: 'red',
      label: '🔴 โซนแดง (Circuit Breaker · จำลอง)',
      roundsCount: redRounds,
      playedCount: 0,
      hitCount: redHits,
      hitRatePercent: redHitRate,
      stakeBaht: 0,
      payoutBaht: 0,
      netProfitBaht: 0,
      roiPercent: 0
    },
    {
      zone: 'all',
      label: '📊 เปรียบเทียบเล่นทุกงวด (ไม่กรองโซน)',
      roundsCount: totalEval,
      playedCount: totalEval,
      hitCount: allHits,
      hitRatePercent: allHitRatePercent,
      stakeBaht: allStakeBaht,
      payoutBaht: allPayoutBaht,
      netProfitBaht: allNetProfitBaht,
      roiPercent: allRoiPercent
    }
  ];

  return {
    lotteryType: marketId,
    requestedWindow,
    totalEvaluated: totalEval,
    toadPayoutRate,
    stakePerRound,
    greenRounds,
    greenHits,
    greenHitRatePercent,
    greenStakeBaht,
    greenPayoutBaht,
    greenNetProfitBaht,
    greenRoiPercent,
    allRoundsHits: allHits,
    allRoundsHitRatePercent: allHitRatePercent,
    allRoundsNetProfitBaht: allNetProfitBaht,
    savedLossBaht: greenNetProfitBaht - allNetProfitBaht,
    yellowRounds,
    redRounds,
    circuitBreakerTriggers,
    shadowUnlocks,
    currentGreenConsecutiveMisses: greenConsecutiveMisses,
    currentIsCircuitBreakerActive: isCircuitBreakerActive,
    currentIsShadowSimulating: isCircuitBreakerActive,
    maxGreenConsecutiveMisses,
    zoneBreakdown,
    equityCurve,
    auditRows: [...auditChrono].reverse(),
    weightsUsed: weights,
    dayOfWeekEnabled,
    dayOfWeekMode
  };
}

/**
 * Deterministic Grid-Search Auto-Tune over 200 draws (zero lookahead)
 * Finds the market-specific weight combination maximizing Green-zone net profit.
 */
export function autoTuneMarketWeights(
  drawsNewestFirst: LotteryDraw4D[],
  marketId: Lottery4DType,
  requestedWindow = 200,
  currentOptions?: Win7EngineOptions
): AutoTuneResult {
  const dayOfWeekEnabled = currentOptions?.dayOfWeekEnabled !== false;
  const dayOfWeekMode: DayOfWeekFactorMode = currentOptions?.dayOfWeekMode === 'traditional' ? 'traditional' : 'empirical';
  const toadPayoutRate = Math.max(1, Number(currentOptions?.toadPayoutRate ?? 150));
  const baselineWeights = resolveEffectiveWeights(currentOptions?.weights, dayOfWeekEnabled);

  const baseline = runWin7WalkForwardBacktest(drawsNewestFirst, marketId, requestedWindow, {
    weights: baselineWeights,
    dayOfWeekEnabled,
    dayOfWeekMode,
    toadPayoutRate
  });

  // Curated, balanced grid of scoring weight hypotheses summing to 1.0
  const weightProfiles: Array<{ w1: number; w2: number; w3: number; w4: number }> = [
    { w1: 0.4, w2: 0.3, w3: 0.2, w4: 0.1 },
    { w1: 0.5, w2: 0.25, w3: 0.15, w4: 0.1 },
    { w1: 0.35, w2: 0.35, w3: 0.2, w4: 0.1 },
    { w1: 0.3, w2: 0.4, w3: 0.2, w4: 0.1 },
    { w1: 0.45, w2: 0.2, w3: 0.25, w4: 0.1 },
    { w1: 0.25, w2: 0.35, w3: 0.3, w4: 0.1 },
    { w1: 0.4, w2: 0.35, w3: 0.2, w4: 0.05 },
    { w1: 0.55, w2: 0.2, w3: 0.2, w4: 0.05 },
    { w1: 0.3, w2: 0.3, w3: 0.25, w4: 0.15 },
    { w1: 0.45, w2: 0.3, w3: 0.15, w4: 0.1 }
  ];
  const penaltyGrid = [8, 12, 18];
  const thresholdGrid = [44, 46, 48];

  let bestSummary = baseline;
  let bestWeights = baselineWeights;
  let candidatesTested = 0;

  // Enforce a minimum green sample size when possible so Auto-Tune doesn't overfit to 0-1 lucky rounds
  const minMeaningfulGreen = Math.max(5, Math.floor(baseline.totalEvaluated * 0.05));

  for (const prof of weightProfiles) {
    for (const pen of penaltyGrid) {
      for (const thr of thresholdGrid) {
        candidatesTested += 1;
        const candidateWeights = resolveEffectiveWeights(
          {
            w1Momentum: prof.w1,
            w2GapReversion: prof.w2,
            w3MarkovCoOccur: prof.w3,
            w4DayOfWeek: prof.w4,
            overheatedPenalty: pen,
            yellowAvgScoreThreshold: thr,
            yellowMinSpread: baselineWeights.yellowMinSpread
          },
          dayOfWeekEnabled
        );

        const res = runWin7WalkForwardBacktest(drawsNewestFirst, marketId, requestedWindow, {
          weights: candidateWeights,
          dayOfWeekEnabled,
          dayOfWeekMode,
          toadPayoutRate
        });

        const candValid = res.greenRounds >= minMeaningfulGreen;
        const bestValid = bestSummary.greenRounds >= minMeaningfulGreen;

        const isBetter =
          (candValid && !bestValid) ||
          (candValid === bestValid &&
            (res.greenNetProfitBaht > bestSummary.greenNetProfitBaht ||
              (res.greenNetProfitBaht === bestSummary.greenNetProfitBaht &&
                (res.greenRoiPercent > bestSummary.greenRoiPercent ||
                  (res.greenRoiPercent === bestSummary.greenRoiPercent &&
                    res.greenHitRatePercent > bestSummary.greenHitRatePercent)))));

        if (isBetter) {
          bestSummary = res;
          bestWeights = candidateWeights;
        }
      }
    }
  }

  return {
    lotteryType: marketId,
    baselineWeights,
    tunedWeights: bestWeights,
    baselineNetProfitBaht: baseline.greenNetProfitBaht,
    tunedNetProfitBaht: bestSummary.greenNetProfitBaht,
    profitDeltaBaht: bestSummary.greenNetProfitBaht - baseline.greenNetProfitBaht,
    baselineRoiPercent: baseline.greenRoiPercent,
    tunedRoiPercent: bestSummary.greenRoiPercent,
    baselineGreenHitRate: baseline.greenHitRatePercent,
    tunedGreenHitRate: bestSummary.greenHitRatePercent,
    baselineGreenRounds: baseline.greenRounds,
    tunedGreenRounds: bestSummary.greenRounds,
    candidatesTested
  };
}
