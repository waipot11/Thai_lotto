import {
  CircuitBreakerState,
  DayOfWeekFactorMode,
  Lottery4DType,
  LotteryDraw4D,
  Main4SetAnalysis,
  Main4SetBacktestAuditRow,
  Main4SetBacktestSummary,
  Main4SetHitEvaluation,
  Main4SetHitTier,
  Main4SetItem,
  Main4SetZoneBreakdownRow,
  Win7DigitScoreDetail,
  Win7EngineOptions
} from '../types/lottery';
import {
  DEFAULT_WIN7_WEIGHTS,
  isDoubleHamOrTriple3D,
  normalizeDayOfWeekLabel,
  resolveEffectiveWeights
} from './win7Engine.ts';

export const MAIN_4SET_UNIT_COST_BAHT = 120;
export const MAIN_4SET_SETS_COUNT = 4;
export const MAIN_4SET_STAKE_PER_ROUND = MAIN_4SET_UNIT_COST_BAHT * MAIN_4SET_SETS_COUNT; // 480 Baht

// Standard Thai/Lao/Malay/Vietnam 4-digit set prize table (per 120 Baht ticket)
export const MAIN_4SET_PRIZE_TABLE: Record<Main4SetHitTier, number> = {
  '4straight': 120000,
  '3straight': 41000,
  '4toad': 5000,
  '3toad': 5000,
  '2front': 1700,
  '2back': 1700
};

export const MAIN_4SET_TIER_LABELS: Record<Main4SetHitTier, string> = {
  '4straight': '4 ตัวตรง',
  '4toad': '4 ตัวโต๊ด',
  '3straight': '3 ตัวตรง',
  '3toad': '3 ตัวโต๊ด',
  '2front': '2 ตัวหน้า',
  '2back': '2 ตัวหลัง'
};

export const MAIN_4SET_TIER_PRIORITY: Main4SetHitTier[] = [
  '4straight',
  '3straight',
  '4toad',
  '3toad',
  '2front',
  '2back'
];

export const MAIN_4SET_MIN_CONFIDENCE = 72;
export const MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD = 6;

const MAIN_4SET_IDS = new Set<string>(['lao', 'malay', 'vietnam', 'thai', 'baac', 'gsb']);

const MAIN_4SET_NAME_KEYWORDS = [
  'ลาวพัฒนา',
  'มาเลย์',
  'ฮานอย',
  'เวียดนาม',
  'หวยไทย',
  'ไทย 4d',
  'ไทย4d',
  'สลากออมสิน',
  'หวยออมสิน',
  'ออมสิน',
  'สลาก ธ.ก.ส',
  'หวย ธ.ก.ส',
  'ธ.ก.ส'
];

export function isMain4SetLottery(lotteryType: Lottery4DType): boolean {
  return !String(lotteryType).startsWith('stock_');
}

/**
 * Matches any Main 6 lottery by ID OR full/short Thai name (including "สลากออมสิน", "หวยออมสิน",
 * "สลาก ธ.ก.ส.", "หวย ธ.ก.ส.", "ลาวพัฒนา", "มาเลย์ 4D", "ฮานอย 4D", "หวยไทย 4D").
 */
export function isMain4SetLotteryNameOrId(id?: string | null, name?: string | null): boolean {
  const cleanId = String(id || '').trim().toLowerCase();
  const cleanName = String(name || '').trim().toLowerCase();

  if (cleanId.startsWith('stock_') || cleanName.includes('หวยหุ้น')) return false;
  if (MAIN_4SET_IDS.has(cleanId)) return true;
  if (cleanName && MAIN_4SET_NAME_KEYWORDS.some((kw) => cleanName.includes(kw.toLowerCase()))) {
    return true;
  }
  return Boolean(cleanId && !cleanId.startsWith('stock_'));
}

export function buildMain4Sets(top4Ranked: [string, string, string, string]): Main4SetItem[] {
  const [A, B, C, D] = top4Ranked;
  return [
    { rank: 1, pattern: 'ABCD', number4D: `${A}${B}${C}${D}` },
    { rank: 2, pattern: 'CDAB', number4D: `${C}${D}${A}${B}` },
    { rank: 3, pattern: 'ACBD', number4D: `${A}${C}${B}${D}` },
    { rank: 4, pattern: 'DBCA', number4D: `${D}${B}${C}${A}` }
  ];
}

function sortChars(str: string): string {
  return str.split('').sort().join('');
}

/**
 * Evaluates a 4D actual result against the 4 generated sets (ABCD, CDAB, ACBD, DBCA).
 * Counts as HIT if ANY set matches:
 * - 4 ตัวตรง (4straight)
 * - 4 ตัวโต๊ด (4toad)
 * - 3 ตัวตรง (3straight - last 3 digits)
 * - 3 ตัวโต๊ด (3toad - last 3 digits unordered)
 * - 2 ตัวหน้า (2front - first 2 digits)
 * - 2 ตัวหลัง (2back - last 2 digits)
 */
export function evaluateMain4SetHit(actual4D: string, sets4: string[]): Main4SetHitEvaluation {
  const cleanActual = String(actual4D || '').padStart(4, '0').slice(-4);
  const actual4Sorted = sortChars(cleanActual);
  const actual3 = cleanActual.slice(-3);
  const actual3Sorted = sortChars(actual3);
  const actual2Front = cleanActual.slice(0, 2);
  const actual2Back = cleanActual.slice(-2);

  const matchedTierSet = new Set<Main4SetHitTier>();
  const matchedSetsList: string[] = [];
  let totalPayout = 0;

  for (const s of sets4) {
    const cleanSet = String(s || '').padStart(4, '0').slice(-4);
    let bestForTicket: Main4SetHitTier | null = null;

    if (cleanSet === cleanActual) {
      matchedTierSet.add('4straight');
      bestForTicket = '4straight';
    } else if (sortChars(cleanSet) === actual4Sorted) {
      matchedTierSet.add('4toad');
      bestForTicket = '4toad';
    }

    if (cleanSet.slice(-3) === actual3) {
      matchedTierSet.add('3straight');
      if (!bestForTicket || MAIN_4SET_PRIZE_TABLE['3straight'] > MAIN_4SET_PRIZE_TABLE[bestForTicket]) {
        bestForTicket = '3straight';
      }
    } else if (sortChars(cleanSet.slice(-3)) === actual3Sorted) {
      matchedTierSet.add('3toad');
      if (!bestForTicket || MAIN_4SET_PRIZE_TABLE['3toad'] > MAIN_4SET_PRIZE_TABLE[bestForTicket]) {
        bestForTicket = '3toad';
      }
    }

    if (cleanSet.slice(0, 2) === actual2Front) {
      matchedTierSet.add('2front');
      if (!bestForTicket || MAIN_4SET_PRIZE_TABLE['2front'] > MAIN_4SET_PRIZE_TABLE[bestForTicket]) {
        bestForTicket = '2front';
      }
    }

    if (cleanSet.slice(-2) === actual2Back) {
      matchedTierSet.add('2back');
      if (!bestForTicket || MAIN_4SET_PRIZE_TABLE['2back'] > MAIN_4SET_PRIZE_TABLE[bestForTicket]) {
        bestForTicket = '2back';
      }
    }

    if (bestForTicket) {
      matchedSetsList.push(cleanSet);
      totalPayout += MAIN_4SET_PRIZE_TABLE[bestForTicket];
    }
  }

  if (matchedTierSet.size === 0) {
    return {
      isHit: false,
      bestTier: null,
      matchedTiers: [],
      matchedSets: [],
      label: 'หลุด',
      payoutBaht: 0
    };
  }

  const matchedTiers = MAIN_4SET_TIER_PRIORITY.filter((t) => matchedTierSet.has(t));
  const bestTier = matchedTiers[0];
  const label = matchedTiers.map((t) => MAIN_4SET_TIER_LABELS[t]).join(' + ');

  return {
    isHit: true,
    bestTier,
    matchedTiers,
    matchedSets: matchedSetsList,
    label,
    payoutBaht: totalPayout
  };
}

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
 * Pure-Math Top-4 Digit Selection Engine (A, B, C, D) -> 4 Sets (ABCD, CDAB, ACBD, DBCA).
 * Analyzes up to 500 prior 4D draws (STRICT NO-LOOKAHEAD: draws before target draw only).
 */
export function computeMain4SetAnalysis(
  priorDrawsNewestFirst: LotteryDraw4D[],
  marketId: Lottery4DType,
  targetDayOfWeekRaw: string,
  options?: Win7EngineOptions
): Main4SetAnalysis {
  const dayOfWeekEnabled = options?.dayOfWeekEnabled !== false;
  const dayOfWeekMode: DayOfWeekFactorMode = options?.dayOfWeekMode === 'traditional' ? 'traditional' : 'empirical';
  const weights = resolveEffectiveWeights(options?.weights, dayOfWeekEnabled);
  const targetDay = normalizeDayOfWeekLabel(targetDayOfWeekRaw);

  const pool = priorDrawsNewestFirst.filter((d) => /^\d{4}$/.test(d.number4D)).slice(0, 500);
  const n = pool.length;

  const nums4: string[] = new Array(n);
  const tops3: string[] = new Array(n);
  const dArr: number[][] = new Array(n);

  for (let i = 0; i < n; i++) {
    const s4 = pool[i].number4D;
    nums4[i] = s4;
    tops3[i] = s4.slice(-3);
    dArr[i] = [
      s4.charCodeAt(0) - 48,
      s4.charCodeAt(1) - 48,
      s4.charCodeAt(2) - 48,
      s4.charCodeAt(3) - 48
    ];
  }

  // Factor 1: 4D Short-Term Momentum & Time-Decay (last 30 draws = 2.5x, older = 1.0x)
  const rawMomentum = new Array<number>(10).fill(0);
  for (let i = 0; i < n; i++) {
    const w = i < 30 ? 2.5 : 1.0;
    const quad = dArr[i];
    rawMomentum[quad[0]] += w;
    rawMomentum[quad[1]] += w;
    rawMomentum[quad[2]] += w;
    rawMomentum[quad[3]] += w;
  }
  const momentumScores = normalizeMinMaxTo100(rawMomentum);

  // Factor 2: Gap & Mean Reversion (peak inside 0.85 - 1.35 * avgGap)
  const currentGap = new Array<number>(10).fill(n);
  const appearanceIndices: number[][] = Array.from({ length: 10 }, () => []);
  for (let i = 0; i < n; i++) {
    const quad = dArr[i];
    const seenMask = (1 << quad[0]) | (1 << quad[1]) | (1 << quad[2]) | (1 << quad[3]);
    for (let dg = 0; dg < 10; dg++) {
      if ((seenMask & (1 << dg)) !== 0) {
        if (appearanceIndices[dg].length === 0) currentGap[dg] = i;
        appearanceIndices[dg].push(i);
      }
    }
  }

  const avgGap = new Array<number>(10).fill(2.8);
  const gapRatio = new Array<number>(10).fill(1.0);
  const gapScores = new Array<number>(10).fill(50);

  for (let dg = 0; dg < 10; dg++) {
    const idxs = appearanceIndices[dg];
    if (idxs.length >= 2) {
      let sumSpacing = 0;
      for (let k = 1; k < idxs.length; k++) sumSpacing += idxs[k] - idxs[k - 1];
      avgGap[dg] = Math.max(1.0, sumSpacing / (idxs.length - 1));
    } else if (n > 0) {
      avgGap[dg] = Math.max(1.0, n / 4.0);
    }
    const ratio = currentGap[dg] / avgGap[dg];
    gapRatio[dg] = Math.round(ratio * 100) / 100;

    let score: number;
    if (ratio >= 0.85 && ratio <= 1.35) {
      const dist = Math.abs(ratio - 1.1) / 0.25;
      score = 100 - dist * 16;
    } else if (ratio < 0.85) {
      const dist = (0.85 - ratio) / 0.85;
      score = Math.max(12, 82 - dist * 68);
    } else {
      const excess = ratio - 1.35;
      score = Math.max(25, 82 - excess * 22);
    }
    gapScores[dg] = Math.round(score * 10) / 10;
  }

  // Factor 3: 4D Co-Occurrence & Markov Transition Matrix (prev 4D -> curr 4D)
  const transMatrix: number[][] = Array.from({ length: 10 }, () => new Array<number>(10).fill(0.1));
  const coOccurMatrix: number[][] = Array.from({ length: 10 }, () => new Array<number>(10).fill(0.1));

  for (let i = 0; i < n; i++) {
    const curr = dArr[i];
    for (let a = 0; a < 4; a++) {
      for (let b = 0; b < 4; b++) {
        if (a !== b) coOccurMatrix[curr[a]][curr[b]] += 1;
      }
    }
    if (i + 1 < n) {
      const prev = dArr[i + 1];
      const decay = i < 30 ? 2.0 : 1.0;
      for (let p = 0; p < 4; p++) {
        for (let c = 0; c < 4; c++) {
          transMatrix[prev[p]][curr[c]] += decay;
        }
      }
    }
  }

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
        (transMatrix[latest[0]][dg] + transMatrix[latest[1]][dg] + transMatrix[latest[2]][dg] + transMatrix[latest[3]][dg]) / 4;
      const coWithLatest =
        (coOccurMatrix[latest[0]][dg] + coOccurMatrix[latest[1]][dg] + coOccurMatrix[latest[2]][dg] + coOccurMatrix[latest[3]][dg]) / 4;
      const transFromPrev = prevLatest
        ? (transMatrix[prevLatest[0]][dg] + transMatrix[prevLatest[1]][dg] + transMatrix[prevLatest[2]][dg] + transMatrix[prevLatest[3]][dg]) / 4
        : transFromLatest;
      rawMarkov[dg] = transFromLatest * 0.65 + coWithLatest * 0.2 + transFromPrev * 0.15;
    }
  }
  const markovScores = normalizeMinMaxTo100(rawMarkov);

  // Factor 4: Day-of-Week Factor
  const dayScores = new Array<number>(10).fill(50);
  if (dayOfWeekEnabled) {
    if (dayOfWeekMode === 'traditional') {
      const luckyDigits = new Set(TRADITIONAL_DAY_DIGITS[targetDay] || [4, 9, 1]);
      for (let dg = 0; dg < 10; dg++) {
        if (luckyDigits.has(dg)) dayScores[dg] = 95;
        else if (luckyDigits.has((dg + 5) % 10)) dayScores[dg] = 68;
        else dayScores[dg] = 35;
      }
    } else {
      const dayFreq = new Array<number>(10).fill(0.5);
      let dayDrawCount = 0;
      for (let i = 0; i < n; i++) {
        if (normalizeDayOfWeekLabel(pool[i].dayOfWeek) === targetDay) {
          dayDrawCount += 1;
          const quad = dArr[i];
          const recency = i < 90 ? 1.5 : 1.0;
          dayFreq[quad[0]] += recency;
          dayFreq[quad[1]] += recency;
          dayFreq[quad[2]] += recency;
          dayFreq[quad[3]] += recency;
        }
      }
      if (dayDrawCount >= 3) {
        const normalizedDay = normalizeMinMaxTo100(dayFreq);
        for (let dg = 0; dg < 10; dg++) dayScores[dg] = normalizedDay[dg];
      }
    }
  }

  // Overheated streak: appeared in 3 consecutive most recent 4D draws
  const consecutiveStreak = new Array<number>(10).fill(0);
  for (let dg = 0; dg < 10; dg++) {
    let streak = 0;
    for (let i = 0; i < Math.min(n, 10); i++) {
      const q = dArr[i];
      if (q[0] === dg || q[1] === dg || q[2] === dg || q[3] === dg) streak += 1;
      else break;
    }
    consecutiveStreak[dg] = streak;
  }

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

  details.sort(
    (a, b) => b.finalScore - a.finalScore || b.momentumScore - a.momentumScore || Number(a.digit) - Number(b.digit)
  );
  details.forEach((d, idx) => {
    d.rank = idx + 1;
    d.isEliminated = idx >= 4;
  });

  const top4Ranked = [
    details[0]?.digit ?? '1',
    details[1]?.digit ?? '2',
    details[2]?.digit ?? '3',
    details[3]?.digit ?? '4'
  ] as [string, string, string, string];
  const sets4 = buildMain4Sets(top4Ranked);

  const avgTop4Score = Math.round((details.slice(0, 4).reduce((s, d) => s + d.finalScore, 0) / 4) * 10) / 10;
  const avgBottom6Score = details.slice(4).reduce((s, d) => s + d.finalScore, 0) / 6;
  const separationMargin = Math.round(Math.max(0, avgTop4Score - avgBottom6Score) * 10) / 10;
  const scoreSpread = Math.round(((details[0]?.finalScore ?? 50) - (details[9]?.finalScore ?? 50)) * 10) / 10;
  const overheatedDigits = details.filter((d) => d.isOverheated).map((d) => d.digit);

  // Check bottom 4 digits appearing in the immediately previous 4D draw
  const latest4D = nums4[0] || '';
  const bottom4 = details.slice(6).map((d) => d.digit);
  const eliminatedInPrev4D = latest4D ? bottom4.filter((d) => latest4D.includes(d)).length : 0;

  // Double/Ham/Triple Anomaly Guard across last 10 draws (checks 3-digit top >= 4/10)
  const last10Window = Math.min(10, n);
  let doubleCountLast10 = 0;
  for (let i = 0; i < last10Window; i++) {
    if (isDoubleHamOrTriple3D(tops3[i])) doubleCountLast10 += 1;
  }
  const isDoubleGuardActive = doubleCountLast10 > 3;

  // Deterministic confidence score (30% - 92%) peaking inside Real Green sweet spot
  const minAvg = 48;
  const maxAvg = 74;
  const minSep = 16;
  const maxSep = 38;

  let avgTerm: number;
  if (avgTop4Score >= minAvg && avgTop4Score < maxAvg) {
    const center = (minAvg + maxAvg) / 2;
    const half = (maxAvg - minAvg) / 2;
    avgTerm = 11 - (Math.abs(avgTop4Score - center) / half) * 5;
  } else if (avgTop4Score < minAvg) {
    avgTerm = -Math.min(24, 10 + (minAvg - avgTop4Score) * 1.4);
  } else {
    avgTerm = -Math.min(24, 12 + (avgTop4Score - maxAvg) * 1.6);
  }

  let sepTerm: number;
  if (separationMargin >= minSep && separationMargin < maxSep) {
    const center = (minSep + maxSep) / 2;
    const half = (maxSep - minSep) / 2;
    sepTerm = 10 - (Math.abs(separationMargin - center) / half) * 5;
  } else if (separationMargin < minSep) {
    sepTerm = -Math.min(22, 10 + (minSep - separationMargin) * 1.4);
  } else {
    sepTerm = -Math.min(22, 12 + (separationMargin - maxSep) * 1.5);
  }

  const doubleTerm =
    doubleCountLast10 <= 1
      ? 6
      : doubleCountLast10 === 2
        ? 3
        : doubleCountLast10 === 3
          ? 0
          : -Math.min(22, 10 + (doubleCountLast10 - 3) * 4.5);

  const elimTerm =
    eliminatedInPrev4D <= 1
      ? 6
      : eliminatedInPrev4D === 2
        ? 1
        : eliminatedInPrev4D === 3
          ? -12
          : -22;

  const rawConf = 60 + avgTerm + sepTerm + doubleTerm + elimTerm;
  const confidencePercent = Math.round(Math.max(30, Math.min(92, rawConf)));

  return {
    marketId,
    drawsAnalyzed: n,
    targetDayOfWeek: targetDay,
    dayOfWeekEnabled,
    dayOfWeekMode,
    effectiveWeights: weights,
    digitScores: details,
    top4DigitsRanked: top4Ranked,
    sets4,
    avgTop4Score,
    scoreSpread,
    separationMargin,
    eliminatedInPrev4D,
    doubleCountLast10,
    doubleDrawsLast10Total: last10Window,
    isDoubleGuardActive,
    overheatedDigits,
    confidencePercent,
    latest4D: latest4D || '----'
  };
}

export interface Main4SetZoneEvaluation {
  zone: CircuitBreakerState;
  reason: string;
  hideNumbers: boolean;
  greenMissStreakDisplay: string;
}

/**
 * Strict Signal Gate for Main Lotteries (6 markets — หวยชุด 4 ตัว 4 ชุด).
 * Numbers are shown ONLY on "เขียวแท้ (มั่นใจสูง)".
 * Any double/ham/triple anomaly (>=4/10), stale data, low confidence (<72%),
 * out-of-band score/separation, hot cut digits, or Circuit Breaker (6/6) hides 100% of numbers.
 */
export function evaluateMain4SetStrictZone(
  analysis: Main4SetAnalysis,
  state: {
    greenConsecutiveMisses: number;
    isCircuitBreakerActive: boolean;
    isDataStale?: boolean;
  }
): Main4SetZoneEvaluation {
  const missCount = state.greenConsecutiveMisses;

  // Priority 1: RED — Circuit Breaker Active
  if (state.isCircuitBreakerActive || missCount >= MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD) {
    const shownCount = Math.max(MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD, missCount);
    return {
      zone: 'red_pause',
      reason: `หลุดเฉพาะรอบเขียวครบ ${shownCount}/${MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD} รอบติดต่อกัน ระบบงดแสดงเลขเด่น 4 หลักและหวยชุด 4 ชุด และจะปลดล็อกอัตโนมัติเมื่อรอบจำลองกลับมาเข้าเป้าหวยชุด (4 ตัว/3 ตัว/2 ตัวหน้า-หลัง) อย่างน้อย 1 รอบ`,
      hideNumbers: true,
      greenMissStreakDisplay: `${shownCount}/${MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD}`
    };
  }

  // Priority 2: YELLOW — Strict Real Green Safeguards
  const yellowReasons: string[] = [];
  if (state.isDataStale) {
    yellowReasons.push('ข้อมูลผลรางวัลล่าสุดค้าง (กรุณาซิงค์ผลล่าสุดก่อน)');
  }
  if (analysis.isDoubleGuardActive) {
    yellowReasons.push(`พบเลขเบิ้ล/หาม/ตองสูง (${analysis.doubleCountLast10}/${analysis.doubleDrawsLast10Total} งวดล่าสุด ≥4/10)`);
  }
  if (analysis.confidencePercent < MAIN_4SET_MIN_CONFIDENCE) {
    yellowReasons.push(`ความมั่นใจไม่ถึงเกณฑ์เขียวแท้ (${analysis.confidencePercent}% < ${MAIN_4SET_MIN_CONFIDENCE}%)`);
  }
  if (analysis.avgTop4Score < 48) {
    yellowReasons.push(`คะแนนเฉลี่ย 4 ตัวเด่นต่ำกว่าเกณฑ์ (${analysis.avgTop4Score} < 48)`);
  } else if (analysis.avgTop4Score >= 74) {
    yellowReasons.push(`คะแนนกระจุกตัวสูงเกินโซนปลอดภัย (${analysis.avgTop4Score} ≥ 74)`);
  }
  if (analysis.scoreSpread < 12) {
    yellowReasons.push(`คะแนน 10 ตัวแบนราบเกินไป (ช่วงห่าง ${analysis.scoreSpread} < 12)`);
  }
  if (analysis.separationMargin < 16) {
    yellowReasons.push(`ระยะแยก 4 ตัวเด่นแคบเกินไป (Sep ${analysis.separationMargin} < 16)`);
  } else if (analysis.separationMargin >= 38) {
    yellowReasons.push(`ระยะแยก 4 ตัวเด่นฉีกเกินโซนเขียวแท้ (${analysis.separationMargin} ≥ 38)`);
  }
  if (analysis.eliminatedInPrev4D >= 3) {
    yellowReasons.push(`เลขตัดชนผล 4 ตัวงวดก่อนสูง (${analysis.eliminatedInPrev4D}/4 ตัว)`);
  }

  if (yellowReasons.length > 0) {
    return {
      zone: 'yellow_nearmiss',
      reason: yellowReasons.join(' · '),
      hideNumbers: true,
      greenMissStreakDisplay: `${missCount}/${MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD}`
    };
  }

  // Priority 3: GREEN — เขียวแท้ (มั่นใจสูง)
  return {
    zone: 'normal',
    reason: `ผ่านเกณฑ์เขียวแท้มั่นใจสูงครบทุกข้อ (มั่นใจ ${analysis.confidencePercent}% · เฉลี่ย 4 ตัว ${analysis.avgTop4Score} · Sep ${analysis.separationMargin} · เบิ้ล/หาม ${analysis.doubleCountLast10}/10)`,
    hideNumbers: false,
    greenMissStreakDisplay: `${missCount}/${MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD}`
  };
}

/**
 * Strict No-Lookahead Walk-Forward Backtest for Main 6 Lotteries (หวยชุด 4 ตัว 4 ชุด).
 * Counts as HIT if actual 4D matches ANY of the 4 sets on:
 * 4 ตัวตรง, 4 ตัวโต๊ด, 3 ตัวตรง, 3 ตัวโต๊ด, 2 ตัวหน้า, or 2 ตัวหลัง.
 */
export function runMain4SetWalkForwardBacktest(
  drawsNewestFirst: LotteryDraw4D[],
  marketId: Lottery4DType,
  requestedWindow = 200,
  options?: Win7EngineOptions
): Main4SetBacktestSummary {
  const validDraws = drawsNewestFirst.filter((d) => /^\d{4}$/.test(d.number4D));
  const dayOfWeekEnabled = options?.dayOfWeekEnabled !== false;
  const dayOfWeekMode: DayOfWeekFactorMode = options?.dayOfWeekMode === 'traditional' ? 'traditional' : 'empirical';
  const weights = resolveEffectiveWeights(options?.weights ?? DEFAULT_WIN7_WEIGHTS, dayOfWeekEnabled);

  const evalCount = Math.min(requestedWindow, Math.max(0, validDraws.length - 12));
  const chronological = validDraws.slice(0, evalCount).reverse();

  let greenConsecutiveMisses = 0;
  let isCircuitBreakerActive = false;
  let maxGreenConsecutiveMisses = 0;
  let circuitBreakerTriggers = 0;
  let shadowUnlocks = 0;

  let greenRounds = 0;
  let greenHits = 0;
  let greenPayoutBaht = 0;
  let yellowRounds = 0;
  let yellowHits = 0;
  let redRounds = 0;
  let redHits = 0;
  let allHits = 0;
  let allPayoutBaht = 0;

  let cumulativeGreenProfit = 0;
  let allCumulativeProfit = 0;

  const hitTierCounts: Record<Main4SetHitTier, number> = {
    '4straight': 0,
    '4toad': 0,
    '3straight': 0,
    '3toad': 0,
    '2front': 0,
    '2back': 0
  };
  const greenHitTierCounts: Record<Main4SetHitTier, number> = {
    '4straight': 0,
    '4toad': 0,
    '3straight': 0,
    '3toad': 0,
    '2front': 0,
    '2back': 0
  };

  const auditChrono: Main4SetBacktestAuditRow[] = [];
  const equityCurve: Main4SetBacktestSummary['equityCurve'] = [];

  for (let i = 0; i < chronological.length; i++) {
    const targetDraw = chronological[i];
    const priorDraws = validDraws.slice(evalCount - i);

    const analysis = computeMain4SetAnalysis(priorDraws, marketId, targetDraw.dayOfWeek, {
      weights,
      dayOfWeekEnabled,
      dayOfWeekMode
    });

    const evalZone = evaluateMain4SetStrictZone(analysis, {
      greenConsecutiveMisses,
      isCircuitBreakerActive,
      isDataStale: false
    });

    const setStrings = analysis.sets4.map((s) => s.number4D);
    const hitRes = evaluateMain4SetHit(targetDraw.number4D, setStrings);

    if (hitRes.isHit) {
      allHits += 1;
      for (const tier of hitRes.matchedTiers) hitTierCounts[tier] += 1;
    }
    allPayoutBaht += hitRes.payoutBaht;
    allCumulativeProfit += hitRes.payoutBaht - MAIN_4SET_STAKE_PER_ROUND;

    const isPlayed = evalZone.zone === 'normal';
    const stakeBaht = isPlayed ? MAIN_4SET_STAKE_PER_ROUND : 0;
    const payoutBaht = isPlayed ? hitRes.payoutBaht : 0;
    const netProfitBaht = payoutBaht - stakeBaht;
    cumulativeGreenProfit += netProfitBaht;

    const greenMissStreakAtDraw = greenConsecutiveMisses;
    let isShadowUnlockDraw = false;

    if (evalZone.zone === 'normal') {
      greenRounds += 1;
      if (hitRes.isHit) {
        greenHits += 1;
        greenPayoutBaht += hitRes.payoutBaht;
        for (const tier of hitRes.matchedTiers) greenHitTierCounts[tier] += 1;
        greenConsecutiveMisses = 0;
      } else {
        greenConsecutiveMisses += 1;
        if (greenConsecutiveMisses > maxGreenConsecutiveMisses) {
          maxGreenConsecutiveMisses = greenConsecutiveMisses;
        }
        if (greenConsecutiveMisses >= MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD && !isCircuitBreakerActive) {
          isCircuitBreakerActive = true;
          circuitBreakerTriggers += 1;
        }
      }
    } else if (evalZone.zone === 'yellow_nearmiss') {
      yellowRounds += 1;
      if (hitRes.isHit) yellowHits += 1;
    } else {
      redRounds += 1;
      if (hitRes.isHit) {
        redHits += 1;
        isCircuitBreakerActive = false;
        greenConsecutiveMisses = 0;
        isShadowUnlockDraw = true;
        shadowUnlocks += 1;
      } else {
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
      actual4D: targetDraw.number4D,
      top4DigitsRanked: analysis.top4DigitsRanked,
      sets4: setStrings,
      zone: evalZone.zone,
      zoneReason: isShadowUnlockDraw ? `${evalZone.reason} · ปลดล็อก! (รอบจำลองเข้า ${hitRes.label})` : evalZone.reason,
      confidencePercent: analysis.confidencePercent,
      doubleCountLast10: analysis.doubleCountLast10,
      greenMissStreakAtDraw,
      isShadowUnlockDraw,
      isTheoreticalHit: hitRes.isHit,
      bestTier: hitRes.bestTier,
      hitLabel: hitRes.label,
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
  const greenStakeBaht = greenRounds * MAIN_4SET_STAKE_PER_ROUND;
  const greenNetProfitBaht = greenPayoutBaht - greenStakeBaht;
  const greenRoiPercent = greenStakeBaht > 0 ? Math.round((greenNetProfitBaht / greenStakeBaht) * 1000) / 10 : 0;
  const greenHitRatePercent = greenRounds > 0 ? Math.round((greenHits / greenRounds) * 1000) / 10 : 0;

  const allStakeBaht = totalEval * MAIN_4SET_STAKE_PER_ROUND;
  const allNetProfitBaht = allPayoutBaht - allStakeBaht;
  const allRoiPercent = allStakeBaht > 0 ? Math.round((allNetProfitBaht / allStakeBaht) * 1000) / 10 : 0;
  const allHitRatePercent = totalEval > 0 ? Math.round((allHits / totalEval) * 1000) / 10 : 0;

  const zoneBreakdown: Main4SetZoneBreakdownRow[] = [
    {
      zone: 'green',
      label: '🟢 เขียวแท้ (มั่นใจสูง · ลง 4 ชุด)',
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
      label: '🟡 เหลือง (งดเล่น · ซ่อนเลข)',
      roundsCount: yellowRounds,
      playedCount: 0,
      hitCount: yellowHits,
      hitRatePercent: yellowRounds > 0 ? Math.round((yellowHits / yellowRounds) * 1000) / 10 : 0,
      stakeBaht: 0,
      payoutBaht: 0,
      netProfitBaht: 0,
      roiPercent: 0
    },
    {
      zone: 'red',
      label: '🔴 แดง (Circuit Breaker · งดเล่น)',
      roundsCount: redRounds,
      playedCount: 0,
      hitCount: redHits,
      hitRatePercent: redRounds > 0 ? Math.round((redHits / redRounds) * 1000) / 10 : 0,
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
    unitCostBaht: MAIN_4SET_UNIT_COST_BAHT,
    stakePerRound: MAIN_4SET_STAKE_PER_ROUND,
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
    hitTierCounts,
    greenHitTierCounts,
    zoneBreakdown,
    equityCurve,
    auditRows: [...auditChrono].reverse(),
    weightsUsed: weights,
    dayOfWeekEnabled,
    dayOfWeekMode
  };
}
