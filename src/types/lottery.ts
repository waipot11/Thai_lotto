export type StockLotteryType =
  | 'stock_nikkei_am'
  | 'stock_china_am'
  | 'stock_hsi_am'
  | 'stock_taiwan'
  | 'stock_nikkei_pm'
  | 'stock_korea'
  | 'stock_china_pm'
  | 'stock_hsi_pm'
  | 'stock_singapore'
  | 'stock_thai_pm'
  | 'stock_india'
  | 'stock_egypt'
  | 'stock_uk'
  | 'stock_germany'
  | 'stock_dowjones';

export type Lottery4DType = 'lao' | 'malay' | 'vietnam' | 'thai' | 'baac' | 'gsb' | StockLotteryType;
export type LotteryType = Lottery4DType;

export type DrawImportSource =
  | 'database'
  | 'auto-feed'
  | 'gemini-search'
  | 'text-cleaner'
  | 'image-ocr'
  | 'manual';

export interface Lottery4DMeta {
  id: Lottery4DType;
  name: string;
  shortName: string;
  category?: 'lottery' | 'stock';
  stockSymbol?: string;
  stockSession?: 'morning' | 'afternoon' | 'close';
  countryCode: 'LA' | 'MY' | 'VN' | 'TH' | 'JP' | 'CN' | 'HK' | 'TW' | 'KR' | 'SG' | 'IN' | 'EG' | 'GB' | 'DE' | 'US';
  countryName: string;
  strategyMode: '4d' | 'win4_3d';
  scheduleLabel: string;
  drawDaysOfWeek: number[]; // 0 = Sun, 1 = Mon, ... 6 = Sat (or empty for date-based like 1 & 16)
  drawTimeLabel: string;
  drawTimeMinutes: number; // Official draw time in Bangkok minutes from 00:00 (e.g. 10:30 = 630)
  resultCompleteMinutes?: number; // When full prize announcement finishes (e.g. GSB 11:10 = 670)
  autoFetchTimeLabel: string; // Scheduled Stage-1 auto-fetch time (Bangkok GMT+7)
  autoFetchTimeMinutes: number; // Scheduled Stage-1 auto-fetch trigger in Bangkok minutes
  defaultDaysBeforeDraw: number; // 0 = draw day, 1 = 1 day before draw (e.g. Thai, BAAC, GSB)
  strictParsingRule: string;
  searchQueryHint: string;
  accentColor: 'emerald' | 'sky' | 'rose' | 'amber' | 'teal' | 'pink' | 'indigo' | 'cyan' | 'violet' | 'orange' | 'lime';
}

export interface LotteryDraw4D {
  id: string;
  lotteryType: Lottery4DType;
  drawDate: string; // e.g. "25 พฤศจิกายน 2569"
  dateIso: string; // "2026-11-25"
  dayOfWeek: string; // "วันพุธ"
  number4D: string; // Strictly 4 digits "0000"-"9999"
  rawPrize?: string; // Original 6-digit / 5-digit / 4-digit main prize for verification
  source: DrawImportSource;
}

// Legacy compatibility interface for older modules/utilities
export interface LotteryDraw {
  id: string;
  lotteryType?: string;
  drawDate: string;
  dateIso: string;
  dayOfWeek: string;
  firstPrize: string;
  last2Digits: string;
  first3Digits: string[];
  last3Digits: string[];
}

export interface DigitFrequencyItem {
  digit: string; // '0'..'9'
  count: number;
  percentage: number;
  expectedAvg: number;
  ratioToAvg: number; // >= 2.0 means Hot Outlier
  isHotOutlier: boolean;
  isHot: boolean;
  isCold: boolean;
  gapDraws: number; // draws since last seen at this position
}

export interface PositionStats4D {
  positionIndex: 0 | 1 | 2 | 3; // 0=พัน, 1=ร้อย, 2=สิบ, 3=หน่วย
  positionLabel: string;
  digits: DigitFrequencyItem[]; // sorted 0..9
  hotDigits: DigitFrequencyItem[]; // top 3
  coldDigits: DigitFrequencyItem[]; // bottom 3
  hotOutliers: DigitFrequencyItem[]; // ratioToAvg >= 2.0
}

export interface RatioStatItem {
  ratio: string; // e.g. '2:2', '3:1', '1:3', '4:0', '0:4'
  label: string;
  count: number;
  percentage: number;
}

export interface SumBucketStat {
  sum: number; // 0..36
  count: number;
  percentage: number;
  isOptimalZone: boolean;
}

export interface Positional4DStats {
  totalDraws: number;
  positions: [PositionStats4D, PositionStats4D, PositionStats4D, PositionStats4D];
  evenOddDistribution: RatioStatItem[]; // 4:0, 3:1, 2:2, 1:3, 0:4
  highLowDistribution: RatioStatItem[]; // 4:0, 3:1, 2:2, 1:3, 0:4 (0-4 Low, 5-9 High)
  sumDistribution: SumBucketStat[]; // 0..36
  optimalSumMin: number;
  optimalSumMax: number;
  optimalSumHitRate: number;
  topEvenOddRatios: string[];
  topHighLowRatios: string[];
  repeat4DRate: number;
}

export interface Sniper4DSet {
  rank: number;
  number4D: string;
  confidence: number;
  sum: number;
  evenOddRatio: string;
  highLowRatio: string;
  isHotOutlierAnchored: boolean;
  outlierNotes: string[];
  isAnchorDigitLocked?: boolean;
  anchorDigitNotes?: string[];
  rationale: string;
}

export interface DualWindowPositionSummary {
  positionIndex: 0 | 1 | 2 | 3;
  positionLabel: string;
  recent7Top3: string[];
  long200Top3: string[];
  anchorDigits: string[];
  lockedSetCount: number;
}

export interface DualWindowMomentumSummary {
  recentWindowDraws: number;
  longWindowDraws: number;
  recentWeightPct: number;
  longWeightPct: number;
  recent7TopDigitsOverall: string[];
  long200TopDigitsOverall: string[];
  anchorDigitsOverall: string[];
  anchorDigitsByPos: [string[], string[], string[], string[]];
  perPositionSummary: [
    DualWindowPositionSummary,
    DualWindowPositionSummary,
    DualWindowPositionSummary,
    DualWindowPositionSummary
  ];
  summaryNote: string;
}

export interface HedgingBreakdown {
  threeDigitFront: string[];
  threeDigitBack: string[];
  threeDigitAllUnique: string[];
  twoDigitFront: string[];
  twoDigitBack: string[];
  twoDigitAllUnique: string[];
}

export interface Wheeling3DBreakdown {
  coreDigits7: string[]; // 7 distinct core digits (6 Hot + 1 Cold Rebound, 70% board coverage) sorted ascending ('0'..'9')
  coreDigits7Ranked: string[]; // 7 distinct core digits ordered: [...hotDigits6, coldReboundDigit]
  hotDigits6: string[]; // Top 6 highest-scoring digits from Dual-Window Momentum (60% 7-draw + 40% 200-draw)
  coldReboundDigit: string; // Longest-absent digit in 3D last-3 positions over last 20 draws (not in hotDigits6)
  coldReboundGapDraws: number; // Consecutive draws since coldReboundDigit appeared in 3D last-3 positions
  hotDigits7Baseline: string[]; // Baseline Top 7 Dual-Window Hot digits (for A/B backtest comparison)
  top3Digits: string[]; // Top 3 ranked hot digits from hotDigits6
  toad35Sets: string[]; // C(7,3) = 35 non-repeating sorted 3-digit toad sets
  straight210Sets: string[]; // P(7,3) = 210 non-repeating 3-digit straight permutations from coreDigits7
  smartTrim60Sets: string[]; // Smart Trim Top 60 sets (only cutting extreme sums <6/>24 and triples)
  double15Sets: string[]; // 15 double sets (AAB, ABA, BAA from Top 3 hot digits)
  deadDigitsByPos: {
    hundred: string[];
    ten: string[];
    unit: string[];
  };
  smartTrimKillByPos: {
    hundred: string[];
    ten: string[];
    unit: string[];
  };
  filterFunnel: {
    totalPermutations: number; // 210
    afterLayer1DeadKillCount: number; // After Layer 1 positional dead/bottom-2 kill
    afterLayer2SumParityCount: number; // After Layer 2 Sum 10-19 & 2:1/1:2 parity filter
    selectedSmartTrimCount: number; // 55-60 (target Top 60)
    anchorMatchedInTop60Count: number; // How many of Smart Trim 60 sets contain Anchor Digit(s)
  };
}

export interface Wheeling3DBacktestSummary {
  totalEvaluated: number; // up to 200 draws
  toad35HitCount: number;
  toad35WinRatePercent: number;
  double15HitCount: number;
  double15WinRatePercent: number;
  combined3DHitCount: number; // toad35 OR double15 hit
  combined3DWinRatePercent: number;
  sniper4DWinRatePercent: number;
  advantageDeltaPercent: number; // toad35WinRatePercent - sniper4DWinRatePercent
  // Primary Focus Metrics: 2D Focus (โต๊ด/ไม่ปักหลัก) & Win-7 (35 ชุด 3 ตัวโต๊ด; win6* aliases kept for compat)
  focus2DHitCount?: number;
  focus2DWinRatePercent?: number;
  win6Toad20HitCount?: number;
  win6Toad20WinRatePercent?: number;
  win7Toad35HitCount?: number;
  win7Toad35WinRatePercent?: number;
  win6Two15HitCount?: number;
  win6Two15WinRatePercent?: number;
  primaryCombinedHitCount?: number; // focus2D OR win7Toad35 hit
  primaryCombinedWinRatePercent?: number;
  // 210-Set Full vs Smart Trim Top 60 ROI comparison (1 Baht/set vs 1,000 Baht payout)
  full210HitCount: number;
  full210WinRatePercent: number;
  full210TotalStakeBaht: number;
  full210TotalPayoutBaht: number;
  full210NetProfitBaht: number;
  full210RoiPercent: number;
  smartTrim60HitCount: number;
  smartTrim60WinRatePercent: number;
  smartTrim60AvgSetsCount: number;
  smartTrim60TotalStakeBaht: number;
  smartTrim60TotalPayoutBaht: number;
  smartTrim60NetProfitBaht: number;
  smartTrim60RoiPercent: number;
  smartTrim60RoiDeltaPercent: number; // smartTrim60RoiPercent - full210RoiPercent
  smartTrim60SavingsPerDrawBaht: number; // avg sets saved per draw vs 210 at 1 Baht/set
  // Toad 35 (35 Baht stake / 150 Baht payout): 6 Hot + 1 Cold Rebound vs 7 Hot Baseline
  toad35TotalStakeBaht: number;
  toad35TotalPayoutBaht: number;
  toad35NetProfitBaht: number;
  toad35RoiPercent: number;
  hot7BaselineHitCount: number;
  hot7BaselineWinRatePercent: number;
  hot7BaselineNetProfitBaht: number;
  hot7BaselineRoiPercent: number;
  hotColdVsHot7DeltaPercent: number; // toad35WinRatePercent - hot7BaselineWinRatePercent
  hotColdVsHot7RoiDeltaPercent: number; // toad35RoiPercent - hot7BaselineRoiPercent
}

export interface AvoidDigitStatEntry {
  digit: string;
  probPct: number;
  prob7Pct: number;
  prob200Pct: number;
  count200: number;
  gapDraws: number;
}

export interface AvoidDigitPositionItem {
  positionIndex: 0 | 1 | 2 | 3; // 0=พัน, 1=ร้อย, 2=สิบ, 3=หน่วย
  positionLabel: string; // 'หลักพัน' | 'หลักร้อย' | 'หลักสิบ' | 'หลักหน่วย'
  avoidDigits: string[]; // Bottom lowest-probability digits (typically 2 per position)
  lowestProbStats: AvoidDigitStatEntry[];
  rationale: string;
}

export interface Focus2DPairItem {
  pairSorted: string; // Canonical non-positional pair e.g. '48'
  straightPair: string; // Top ordered direction e.g. '48'
  reversePair: string; // Reversed pair e.g. '84'
  score: number;
  top5Votes: number; // How many of the Active Top 5 sources contain both/either digits
  rationale: string;
}

export interface Focus2DAndWin6Breakdown {
  // ชุดเลขเด่น 2 ตัว (เน้นโต๊ด/ไม่ปักหลัก)
  focus2DPairs: Focus2DPairItem[]; // Top 5 canonical pairs (โต๊ด 2 ตัว / กลับหน้า-หลัง)
  focus2DExpandedNumbers: string[]; // All straight + reverse numbers from Top 5 pairs (up to 10 unique 2D numbers)
  focus2DPrimary4: string[]; // Top 4 crisp 2D focus numbers
  // วิน 7 หลัก (เน้น 3 ตัวโต๊ด 35 ชุด · ฟิลด์ win6* ถูกซิงค์ให้เป็นชุดวิน 7 หลัก 35 ชุดเพื่อความเข้ากันได้)
  win6CoreDigits: string[]; // 7 distinct core digits sorted ascending ('0'..'9')
  win6CoreDigitsRanked: string[]; // 7 core digits ranked highest score -> lowest
  win7CoreDigits?: string[]; // 7 distinct core digits sorted ascending ('0'..'9')
  win7Toad35Sets?: string[]; // C(7,3) = 35 non-repeating 3-digit toad sets (เรียง 0 ไว้ท้ายเสมอ เช่น 120)
  win6LowestStatDigit: string; // Single lowest-stat digit in Win-7 (can be trimmed for Win-6 = 20 toad sets)
  win6DigitStats: { digit: string; score: number; rank: number }[];
  win6Toad20Sets: string[]; // C(7,3) = 35 non-repeating 3-digit toad sets (เรียง 0 ไว้ท้ายเสมอ เช่น 120)
  win6TwoDigit15Pairs: string[]; // C(7,2) = 21 unordered 2-digit toad pairs (ไม่ปักหลัก)
  win6TwoDigit30Perms: string[]; // P(7,2) = 42 ordered 2-digit numbers (ไม่รวมเบิ้ล)
  win6Budget2DPairs: string[]; // Budget mode: Top 8 pairs (16 หาง) cutting lowest-stat pairs
  win6Budget2DPerms: string[]; // Budget mode: 16 ordered 2-digit numbers (ไป-กลับ)
  win6Doubles6Sets: string[]; // double numbers AA from win7CoreDigits
  win6Top3DoubleHedge: {
    top3Digits: string[]; // Top 3 ranked digits of Win-6
    doubles2D: string[]; // 3 double numbers AA e.g. 00, 33, 11
    doublesAndHams3D: string[]; // 6 double/ham 3-digit hedge sets from Top 3 (zero-last toad & ABA ham)
  };
  // วิน 5 หลัก (ตัดตัวสถิติต่ำสุด 1 ตัวออก เหลือ 10 ชุดโต๊ด)
  win5CoreDigits: string[]; // 5 remaining digits sorted ascending
  win5Toad10Sets: string[]; // C(5,3) = 10 non-repeating 3-digit toad sets (เรียง 0 ไว้ท้ายเสมอ)
  win5TwoDigit10Pairs: string[]; // C(5,2) = 10 unordered 2-digit pairs
  win5TwoDigit20Perms: string[]; // P(5,2) = 20 ordered 2-digit perms
  win5Doubles5Sets: string[]; // 5 doubles AA from win5CoreDigits
  win6FilteredStraightSets: string[]; // P(6,3) = 120 filtered by positional Avoid Digits (พัน/ร้อย/สิบ/หน่วย)
  // สรุปเลขดับ/ควรเลี่ยง
  avoidDigitsByPosition: [
    AvoidDigitPositionItem,
    AvoidDigitPositionItem,
    AvoidDigitPositionItem,
    AvoidDigitPositionItem
  ];
  summaryNote: string;
}

export interface DynamicTop5SourceSummary {
  evalWindowDraws: number; // 7 draws
  totalArchiveDraws: number; // e.g. 219 draws
  activeTop5Ids: string[];
  activeTop5Names: string[];
  activeTop5Hits7: { id: string; sourceName: string; hits7: number; rank: number; effectiveWeight: number }[];
  mutedCount: number; // 17 muted sources
}

export type CircuitBreakerState = 'normal' | 'yellow_nearmiss' | 'red_pause';

export type DayOfWeekFactorMode = 'empirical' | 'traditional';

export interface Win7EngineWeights {
  w1Momentum: number; // Default 0.40
  w2GapReversion: number; // Default 0.30
  w3MarkovCoOccur: number; // Default 0.20
  w4DayOfWeek: number; // Default 0.10
  overheatedPenalty: number; // Default 12 (deducted when digit hits 3 consecutive draws)
  yellowAvgScoreThreshold: number; // Default 46
  yellowMaxAvgScoreThreshold?: number; // Default 64 (blocks over-concentrated fake Greens)
  yellowMinSpread: number; // Default 11
  yellowMinSeparation?: number; // Default 18
  yellowMaxSeparation?: number; // Default 36 (blocks over-extended reversion traps)
}

export interface Win7EngineOptions {
  weights?: Partial<Win7EngineWeights>;
  dayOfWeekEnabled?: boolean; // Toggle W4 on/off
  dayOfWeekMode?: DayOfWeekFactorMode; // empirical vs traditional
  toadPayoutRate?: number; // Default 150 (supports 120, 150, etc.)
}

export interface Win7DigitScoreDetail {
  digit: string; // '0'..'9'
  momentumScore: number; // 0..100 (W1)
  gapScore: number; // 0..100 (W2)
  markovScore: number; // 0..100 (W3)
  dayOfWeekScore: number; // 0..100 (W4)
  currentGap: number;
  avgGap: number;
  gapRatio: number;
  consecutiveStreak: number;
  isOverheated: boolean; // appeared 3 consecutive draws
  overheatedPenaltyApplied: number;
  rawScore: number;
  finalScore: number;
  rank: number; // 1..10
  isEliminated: boolean; // bottom 3
}

export interface Win7EngineAnalysis {
  marketId: Lottery4DType;
  drawsAnalyzed: number; // up to 500
  targetDayOfWeek: string;
  dayOfWeekEnabled: boolean;
  dayOfWeekMode: DayOfWeekFactorMode;
  effectiveWeights: Win7EngineWeights;
  digitScores: Win7DigitScoreDetail[]; // sorted by rank 1..10
  win7Digits: string[]; // sorted by score desc (rank 1..8)
  win7Ranked: string[]; // sorted by score desc (rank 1..8)
  eliminated3Digits: string[]; // bottom 2 weakest digits cut
  toad35Sets: string[]; // C(8,3)=56 non-repeating zero-last sets ranked by strength
  focus20Sets?: string[]; // C(6,3)=20 focused zero-last sets from top 6 highest-scoring digits
  avgTop7Score: number;
  scoreSpread: number; // max - min across 10 digits
  separationMargin?: number; // avgTop7Score - avgElim3Score
  eliminatedInPrev3D?: number; // count of eliminated 3 digits appearing in previous 3D top
  recent10HitCount?: number; // rolling 10-draw hit count used by Real Green gate
  overheatedDigits: string[];
  doubleCountLast10: number;
  doubleDrawsLast10Total: number;
  isDoubleGuardActive: boolean; // >= 4 doubles/hams/triples in last 10 draws
  confidencePercent: number;
  latest3D: string;
}

export interface Win7ZoneBreakdownRow {
  zone: 'green' | 'yellow' | 'red' | 'all';
  label: string;
  roundsCount: number;
  playedCount: number;
  hitCount: number;
  hitRatePercent: number;
  stakeBaht: number;
  payoutBaht: number;
  netProfitBaht: number;
  roiPercent: number;
}

export interface Win7BacktestAuditRow {
  drawId: string;
  drawDate: string;
  dateIso: string;
  dayOfWeek: string;
  actual3D: string;
  actual3DZeroLast: string;
  isActualDoubleOrTriple: boolean;
  win7Digits: string[];
  eliminated3Digits: string[];
  toad35Sets: string[];
  zone: CircuitBreakerState; // 'normal' | 'yellow_nearmiss' | 'red_pause'
  zoneReason: string;
  confidencePercent: number;
  doubleCountLast10: number;
  greenMissStreakAtDraw: number;
  isShadowUnlockDraw: boolean;
  isTheoreticalHit: boolean;
  isPlayed: boolean; // true only in Green
  stakeBaht: number; // 35 in Green, 0 in Yellow/Red
  payoutBaht: number;
  netProfitBaht: number;
  cumulativeGreenProfit: number;
}

export interface Win7BacktestSummary {
  lotteryType: Lottery4DType;
  requestedWindow: number;
  totalEvaluated: number;
  toadPayoutRate: number;
  stakePerRound: number; // 35 Baht
  greenRounds: number;
  greenHits: number;
  greenHitRatePercent: number;
  greenStakeBaht: number;
  greenPayoutBaht: number;
  greenNetProfitBaht: number;
  greenRoiPercent: number;
  allRoundsHits: number;
  allRoundsHitRatePercent: number;
  allRoundsNetProfitBaht: number;
  savedLossBaht: number; // greenNetProfitBaht - allRoundsNetProfitBaht
  yellowRounds: number;
  redRounds: number;
  circuitBreakerTriggers: number;
  shadowUnlocks: number;
  currentGreenConsecutiveMisses: number;
  currentIsCircuitBreakerActive: boolean;
  currentIsShadowSimulating: boolean;
  maxGreenConsecutiveMisses: number;
  zoneBreakdown: Win7ZoneBreakdownRow[];
  equityCurve: { index: number; label: string; cumulativeProfit: number; allCumulativeProfit: number }[];
  auditRows: Win7BacktestAuditRow[];
  weightsUsed: Win7EngineWeights;
  dayOfWeekEnabled: boolean;
  dayOfWeekMode: DayOfWeekFactorMode;
}

export interface AutoTuneResult {
  lotteryType: Lottery4DType;
  baselineWeights: Win7EngineWeights;
  tunedWeights: Win7EngineWeights;
  baselineNetProfitBaht: number;
  tunedNetProfitBaht: number;
  profitDeltaBaht: number;
  baselineRoiPercent: number;
  tunedRoiPercent: number;
  baselineGreenHitRate: number;
  tunedGreenHitRate: number;
  baselineGreenRounds: number;
  tunedGreenRounds: number;
  candidatesTested: number;
}

export type MarketSystemMode = 'main4set' | 'stock_win7';

export type Main4SetHitTier =
  | '4straight'
  | '4toad'
  | '3straight'
  | '3toad'
  | '2front'
  | '2back';

export interface Main4SetItem {
  rank: number; // 1..4
  pattern: 'ABCD' | 'CDAB' | 'ACBD' | 'DBCA';
  number4D: string;
}

export interface Main4SetAnalysis {
  marketId: Lottery4DType;
  drawsAnalyzed: number;
  targetDayOfWeek: string;
  dayOfWeekEnabled: boolean;
  dayOfWeekMode: DayOfWeekFactorMode;
  effectiveWeights: Win7EngineWeights;
  digitScores: Win7DigitScoreDetail[]; // sorted by rank 1..10
  top4DigitsRanked: [string, string, string, string]; // [A, B, C, D]
  sets4: Main4SetItem[]; // ABCD, CDAB, ACBD, DBCA
  avgTop4Score: number;
  scoreSpread: number;
  separationMargin: number; // avgTop4 - avgBottom6
  eliminatedInPrev4D: number; // how many of bottom 4 digits appeared in previous 4D
  doubleCountLast10: number;
  doubleDrawsLast10Total: number;
  isDoubleGuardActive: boolean; // >= 4/10 doubles/hams/triples
  overheatedDigits: string[];
  confidencePercent: number;
  latest4D: string;
}

export interface Main4SetHitEvaluation {
  isHit: boolean;
  bestTier: Main4SetHitTier | null;
  matchedTiers: Main4SetHitTier[];
  matchedSets: string[];
  label: string;
  payoutBaht: number;
}

export interface Main4SetZoneBreakdownRow {
  zone: 'green' | 'yellow' | 'red' | 'all';
  label: string;
  roundsCount: number;
  playedCount: number;
  hitCount: number;
  hitRatePercent: number;
  stakeBaht: number;
  payoutBaht: number;
  netProfitBaht: number;
  roiPercent: number;
}

export interface Main4SetBacktestAuditRow {
  drawId: string;
  drawDate: string;
  dateIso: string;
  dayOfWeek: string;
  actual4D: string;
  top4DigitsRanked: [string, string, string, string];
  sets4: string[]; // [ABCD, CDAB, ACBD, DBCA]
  zone: CircuitBreakerState;
  zoneReason: string;
  confidencePercent: number;
  doubleCountLast10: number;
  greenMissStreakAtDraw: number;
  isShadowUnlockDraw: boolean;
  isTheoreticalHit: boolean;
  bestTier: Main4SetHitTier | null;
  hitLabel: string;
  isPlayed: boolean;
  stakeBaht: number; // 480 in Green (4 sets x 120), 0 in Yellow/Red
  payoutBaht: number;
  netProfitBaht: number;
  cumulativeGreenProfit: number;
}

export interface Main4SetBacktestSummary {
  lotteryType: Lottery4DType;
  requestedWindow: number;
  totalEvaluated: number;
  unitCostBaht: number; // 120 per set
  stakePerRound: number; // 480 (4 x 120)
  greenRounds: number;
  greenHits: number;
  greenHitRatePercent: number;
  greenStakeBaht: number;
  greenPayoutBaht: number;
  greenNetProfitBaht: number;
  greenRoiPercent: number;
  allRoundsHits: number;
  allRoundsHitRatePercent: number;
  allRoundsNetProfitBaht: number;
  savedLossBaht: number;
  yellowRounds: number;
  redRounds: number;
  circuitBreakerTriggers: number;
  shadowUnlocks: number;
  currentGreenConsecutiveMisses: number;
  currentIsCircuitBreakerActive: boolean;
  currentIsShadowSimulating: boolean;
  maxGreenConsecutiveMisses: number;
  hitTierCounts: Record<Main4SetHitTier, number>; // across all evaluated rounds
  greenHitTierCounts: Record<Main4SetHitTier, number>; // strictly within Green played rounds
  zoneBreakdown: Main4SetZoneBreakdownRow[];
  equityCurve: { index: number; label: string; cumulativeProfit: number; allCumulativeProfit: number }[];
  auditRows: Main4SetBacktestAuditRow[];
  weightsUsed: Win7EngineWeights;
  dayOfWeekEnabled: boolean;
  dayOfWeekMode: DayOfWeekFactorMode;
}

export interface FacebookConfig {
  isEnabled: boolean;
  pageId: string;
  pageAccessToken: string;
  guardMode: 'post_hidden_card' | 'skip_post'; // hide numbers on card vs stop posting on Yellow/Red
  includeCaption: boolean;
  lastPostedByLottery?: Partial<Record<Lottery4DType, string>>;
}

export interface CircuitBreakerAnalysis {
  status: CircuitBreakerState;
  statusTitle: string;
  statusBadgeText: string;
  consecutiveMisses: number;
  greenConsecutiveMisses?: number; // Consecutive misses ONLY during Green (PLAY) rounds
  circuitBreakerThreshold?: number; // 2 misses in Green -> Red
  isShadowSimulating?: boolean;
  doubleCountLast10?: number;
  isDoubleGuardActive?: boolean;
  separationMargin?: number;
  eliminatedInPrev3D?: number;
  recent10HitCount?: number;
  confidencePercent?: number;
  hideNumbers?: boolean; // STRICT: true for BOTH Yellow and Red!
  recentNearMissCount: number;
  coldStreakWithoutNearMiss: number;
  naturalLosingStreakAvg: number;
  naturalColdStreakAvg: number;
  recent3DrawResults?: ('win' | 'near_miss' | 'cold_miss')[]; // Newest 3 draws audit
  recent3MissCount?: number;
  recommendedSetsCount: number; // 35 in normal, 0 in yellow_nearmiss/red_pause
  recommendedUnitCostBaht: number; // 1 Baht/set
  recommendedBudgetBaht: number; // 35 in normal, 0 in yellow_nearmiss/red_pause
  defensiveRecommendation: string;
  backupTwoAndThreeToad: {
    twoDigits: string[];
    threeDigitToad: string[];
  };
  reason: string;
}

export interface WeeklyWinRateItem {
  weekKey: string; // e.g. "2026-W47"
  weekLabel: string;
  drawsCount: number;
  winCount: number;
  nearMissCount: number;
  winRatePercent: number;
  nearMissRatePercent: number;
  netProfitBaht: number;
}

export interface Backtest4DAuditRow {
  drawId: string;
  drawDate: string;
  dateIso: string;
  dayOfWeek: string;
  actual4D: string;
  sniperSets: string[]; // 4 predicted 4D sets (or 1 during defensive scaling)
  superNumber4D: string;
  setsPlayedCount: number;
  stakeBaht: number;
  payoutBaht: number;
  netProfitBaht: number;
  hitType: '4d_straight' | '4d_toad' | '3d_back' | '2d_back' | 'near_miss' | 'cold_miss';
  matchedDigitsCount: number; // max distinct/positional digit overlap with actual4D
  isWin: boolean;
  isNearMiss: boolean;
  circuitBreakerStateAtDraw: CircuitBreakerState;
  detailText: string;
}

export interface Backtest4DReport {
  lotteryType: Lottery4DType;
  totalEvaluated: number; // up to 200 draws
  requestedWindow: number; // 200
  totalStakedBaht: number;
  totalPayoutBaht: number;
  netProfitBaht: number;
  roiPercent: number;
  win4StraightCount: number;
  win4ToadCount: number;
  win3BackCount: number;
  win2BackCount: number;
  totalWinningDraws: number;
  nearMissDraws: number;
  coldMissDraws: number;
  winRatePercent: number;
  nearMissOrWinRatePercent: number;
  maxConsecutiveLosses: number;
  maxDrawdownBaht: number;
  naturalLosingStreakAvg: number;
  naturalColdStreakAvg: number;
  consistencyScore: number; // 0-100 stability metric
  weeklyBreakdown: WeeklyWinRateItem[];
  circuitBreaker: CircuitBreakerAnalysis;
  wheeling3DBacktest?: Wheeling3DBacktestSummary;
  win7Backtest?: Win7BacktestSummary;
  main4SetBacktest?: Main4SetBacktestSummary;
  equityCurve: { index: number; label: string; cumulativeProfit: number }[];
  auditRows: Backtest4DAuditRow[];
}

export interface SmartFilterCriteria {
  evenOddRatios: string[]; // e.g. ['2:2', '3:1']
  highLowRatios: string[]; // e.g. ['2:2', '3:1', '1:3']
  sumMin: number; // 0..36
  sumMax: number; // 0..36
  killDigitsByPosition: [string[], string[], string[], string[]]; // pos 0..3
  excludeHistoricalRepeats: boolean;
}

export interface Filtered4DCandidate {
  number4D: string;
  sum: number;
  evenOddRatio: string;
  highLowRatio: string;
  aiScore: number;
}

export type Source4DCategory =
  | 'สถิติ & AI'
  | 'โหราศาสตร์ & กำลังวัน'
  | 'สูตรเฉพาะ 4 ประเทศ'
  | 'สำนักเลขชน';

export interface Lottery4DSourceEntry {
  id: string;
  rankIndex: number; // 1..22
  sourceName: string;
  category: Source4DCategory;
  weight: number;
  adaptiveMultiplier?: number; // Walk-forward causal multiplier (Top 5 > 0, muted 17 = 0)
  effectiveWeight?: number; // weight * adaptiveMultiplier (0 when muted)
  recentHitsCount?: number; // cumulative hits across archive
  hitsInLast7?: number; // hits in most recent 7 draws (0..7)
  isTop5Active?: boolean; // true only for Top 5 highest-hitting sources in last 7 draws
  selectionRank7?: number; // 1..22 rank in last 7 draws
  digits4D: [string, string, string, string];
  candidate4D: string;
  twoBack: string;
  rationale: string;
  matchesSuperCount: number; // 0..4 positional alignment with Super Number 4D
}

export interface PositionCollisionRow {
  digit: string; // '0'..'9'
  posCounts: [number, number, number, number]; // votes out of 22 (or active) at หลักพัน, หลักร้อย, หลักสิบ, หลักหน่วย
  top5PosCounts?: [number, number, number, number]; // votes from Top 5 active sources (0..5)
  uniqueSourcesCount: number; // out of 22 sources containing this digit anywhere
  totalVotes: number; // sum of posCounts
  isTopConsensusByPos: [boolean, boolean, boolean, boolean];
  isHotOutlierByPos: [boolean, boolean, boolean, boolean];
}

export interface DeepAnalysisSection4D {
  dayOfWeekTitle: string;
  dayPlanetaryDigits: string[];
  dayOfWeekSummary: string;
  regimeTrendSummary: string;
  consensusVerdict: string;
  adaptiveSummary?: string;
  markovTopPairs?: string[];
  positionalLeaders: {
    positionLabel: string;
    topDigit: string;
    votesOutOf22: number;
    runnerUpDigit: string;
    runnerUpVotes: number;
  }[];
  averageAgreementOutOf22: number;
}

export interface Win4StrategyBreakdown {
  coreDigits4: string[]; // 4 distinct core digits from 200-draw + 22-source fusion
  megaThreeStraight: string; // top-ranked 3-digit straight from coreDigits4
  threeDigitStraightSets: string[]; // 4 focus straight 3-digit sets (4 ชุดเน้น)
  threeDigitStraight24Sets: string[]; // all 24 straight 3-digit permutations (4*3*2) without doubles
  threeDigitDoubleHedgeSets: string[]; // top 4 double/harn 3-digit hedge sets formed from coreDigits4
  recentDoubleRatePct: number; // recent 20-draw 3D double/harn rate (%)
  doubleGapDraws: number; // consecutive draws without 3D double/harn
  isDoubleRiskElevated: boolean; // true if double/harn cycle is elevated
  threeDigitToadSets: string[]; // 4 sorted 3-digit toad combinations C(4,3)
  twoDigitNoDouble12: string[]; // 12 permutations 4*3
  twoDigitDoubles4: string[]; // 4 doubles
  rationale: string;
}

export interface PostDrawScorecard {
  drawDate: string;
  actual4D: string;
  actual3D: string;
  predictedHeadline: string;
  predictedSets: string[];
  hitStatus: 'exact_focus' | 'hit_24' | 'hit_4d' | 'hit_2d' | 'near_miss' | 'miss';
  hitMessage: string;
  matchedSourcesCount22: number;
  topMatchedSources: string[];
}

export interface AIPrediction4DResult {
  lotteryType: Lottery4DType;
  lotteryName: string;
  strategyMode: '4d' | 'win4_3d';
  drawDate: string;
  drawDateIso: string;
  dayOfWeek: string;
  superNumber4D: string;
  focus2DAndWin6: Focus2DAndWin6Breakdown;
  dynamicTop5Sources: DynamicTop5SourceSummary;
  avoidDigitsByPosition: [
    AvoidDigitPositionItem,
    AvoidDigitPositionItem,
    AvoidDigitPositionItem,
    AvoidDigitPositionItem
  ];
  sniperSets: Sniper4DSet[];
  win4Breakdown: Win4StrategyBreakdown;
  dualWindowMomentum: DualWindowMomentumSummary;
  hedgingBreakdown: HedgingBreakdown;
  wheeling3D: Wheeling3DBreakdown;
  wheeling3DBacktest: Wheeling3DBacktestSummary;
  backupThreeToad: string[];
  backupTwoBack: string[];
  hotOutliersSummary: {
    positionLabel: string;
    digit: string;
    ratioToAvg: number;
  }[];
  stats: Positional4DStats;
  circuitBreaker: CircuitBreakerAnalysis;
  systemMode?: MarketSystemMode;
  main4SetAnalysis?: Main4SetAnalysis;
  main4SetBacktest?: Main4SetBacktestSummary;
  win7Analysis?: Win7EngineAnalysis;
  win7Backtest?: Win7BacktestSummary;
  consistencyScore: number;
  winRate200: number;
  nearMissOrWinRate200: number;
  totalSourcesAnalyzed: number;
  sources22: Lottery4DSourceEntry[];
  collisionMatrix: PositionCollisionRow[];
  deepAnalysis: DeepAnalysisSection4D;
  narrative: string;
  generatedAt: string;
  latestDrawDateIso?: string;
  latestDrawDateStr?: string;
  latestDrawNumber4D?: string;
  latestDrawSource?: DrawImportSource;
  expectedCompletedDateIso?: string;
  expectedCompletedDateStr?: string;
  isDataStale?: boolean;
}

export interface NextDrawInfo {
  lotteryType?: Lottery4DType;
  lotteryName?: string;
  drawDateStr: string;
  drawDateIso: string;
  dayOfWeek: string;
  daysUntilDraw: number;
  drawTimeLabel?: string;
  autoPostDateIso: string;
  autoPostDateStr: string;
  daysUntilAutoPost: number;
  isAutoPostDue: boolean;
}

export interface GroundingSourceLink {
  title: string;
  uri: string;
}

export interface ExtractedDrawCandidate {
  id: string;
  drawDate: string;
  dateIso: string;
  dayOfWeek: string;
  number4D: string;
  rawPrize?: string;
  isValid4D: boolean;
  validationNote?: string;
  selected: boolean;
}

export interface TelegramConfig {
  isTelegramEnabled: boolean;
  scheduleMode?: 'per_lottery_offset' | 'fixed_time'; // per_lottery_offset = X minutes before each lottery's official draw time
  minutesBeforeDraw?: number; // 30..180 mins global fallback when scheduleMode === 'per_lottery_offset'
  minutesBeforeDrawByLottery?: Partial<Record<Lottery4DType, number>>; // Per-country lead minutes before draw
  notifyTimeByLottery?: Partial<Record<Lottery4DType, string>>; // Optional per-country custom HH:MM alert time
  scheduleTypeByLottery?: Partial<Record<Lottery4DType, 'offset' | 'custom_time'>>; // Per-country mode
  daysBeforeDraw: number; // Legacy global fallback: 0 (day of draw) to 3 days before
  daysBeforeDrawByLottery?: Partial<Record<Lottery4DType, number>>; // Per-lottery advance days (Thai/BAAC/GSB default to 1)
  notifyTime: string; // used when scheduleMode === 'fixed_time'
  botToken: string;
  chatId: string;
  messageThreadId?: string;
  pinMessage: boolean;
  disableNotification: boolean;
  includeSniperSets: boolean;
  includeDefensiveScaling: boolean;
  includeRedPauseAlert?: boolean;
  includeBackups: boolean;
  telegramWinMode?: 'win5_budget' | 'win6_standard';
  budgetSetsCount?: 1 | 3 | 4 | 5 | 12; // Default 3 sets (360 Baht)
  lotteryTypes: Lottery4DType[];
  stockLotteriesAutoEnabledV1?: boolean;
  sentLog?: Record<string, string>; // Anti-duplicate cron lock: marketId_YYYY-MM-DD -> ISO timestamp
  facebookConfig?: FacebookConfig;
  lastNotifiedDraw?: string;
  lastNotifiedByLottery?: Partial<Record<Lottery4DType, string>>;
  lastAutoFetchedByLottery?: Partial<Record<Lottery4DType, string>>;
  lastAutoFetchErrorByLottery?: Partial<Record<Lottery4DType, string>>;
}

export interface TelegramEnvStatus {
  hasBotToken: boolean;
  botTokenPreview?: string;
  hasChatId: boolean;
  chatIdPreview?: string;
  hasFacebookPageId?: boolean;
  hasFacebookToken?: boolean;
  hasGeminiKey?: boolean;
  hasSupabasePersistence?: boolean;
  hasKvPersistence?: boolean;
  hasCronSecret?: boolean;
  latestDrawsByLottery?: Partial<
    Record<
      Lottery4DType,
      {
        dateIso: string;
        drawDate: string;
        number4D: string;
        source: DrawImportSource;
        expectedCompletedDateIso: string;
        isStale: boolean;
      }
    >
  >;
}

export interface TelegramDiscoveredChat {
  chatId: string;
  title: string;
  type: string;
  username?: string;
}

export interface TelegramLog {
  id: string;
  timestamp: string;
  drawDate: string;
  message: string;
  status: 'sent' | 'scheduled' | 'failed' | 'simulated';
  chatSummary?: string;
  telegramMessageId?: number;
  errorMessage?: string;
}
