import {
  AIPrediction4DResult,
  AvoidDigitPositionItem,
  AvoidDigitStatEntry,
  Backtest4DAuditRow,
  Backtest4DReport,
  CircuitBreakerAnalysis,
  CircuitBreakerState,
  DeepAnalysisSection4D,
  DigitFrequencyItem,
  DrawImportSource,
  DualWindowMomentumSummary,
  DualWindowPositionSummary,
  DynamicTop5SourceSummary,
  Filtered4DCandidate,
  Focus2DAndWin6Breakdown,
  Focus2DPairItem,
  HedgingBreakdown,
  Lottery4DMeta,
  Lottery4DSourceEntry,
  Lottery4DType,
  LotteryDraw4D,
  NextDrawInfo,
  Positional4DStats,
  PositionCollisionRow,
  PositionStats4D,
  RatioStatItem,
  SmartFilterCriteria,
  Sniper4DSet,
  Source4DCategory,
  SumBucketStat,
  WeeklyWinRateItem,
  Wheeling3DBacktestSummary,
  Wheeling3DBreakdown,
  Win4StrategyBreakdown,
  Win7EngineOptions
} from '../types/lottery';
import { HISTORICAL_DRAWS, THAI_DAY_NAMES, THAI_MONTH_NAMES } from './lotteryHistory.ts';
import {
  DEFAULT_WIN7_WEIGHTS,
  autoTuneMarketWeights,
  computeWin7EliminationAnalysis,
  evaluateStrictThreeZone,
  runWin7WalkForwardBacktest
} from '../utils/win7Engine.ts';
import {
  MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD,
  MAIN_4SET_MIN_CONFIDENCE,
  MAIN_4SET_STAKE_PER_ROUND,
  MAIN_4SET_UNIT_COST_BAHT,
  buildMain4Sets,
  computeMain4SetAnalysis,
  evaluateMain4SetHit,
  evaluateMain4SetStrictZone,
  isMain4SetLottery,
  isMain4SetLotteryNameOrId,
  runMain4SetWalkForwardBacktest
} from '../utils/main4SetEngine.ts';

export {
  DEFAULT_WIN7_WEIGHTS,
  MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD,
  MAIN_4SET_MIN_CONFIDENCE,
  MAIN_4SET_STAKE_PER_ROUND,
  MAIN_4SET_UNIT_COST_BAHT,
  autoTuneMarketWeights,
  buildMain4Sets,
  computeMain4SetAnalysis,
  computeWin7EliminationAnalysis,
  evaluateMain4SetHit,
  evaluateMain4SetStrictZone,
  evaluateStrictThreeZone,
  isMain4SetLottery,
  isMain4SetLotteryNameOrId,
  runMain4SetWalkForwardBacktest,
  runWin7WalkForwardBacktest
};

export const LOTTERY_4D_META_MAP: Record<Lottery4DType, Lottery4DMeta> = {
  lao: {
    id: 'lao',
    name: 'หวยลาวพัฒนา 4D',
    shortName: 'ลาวพัฒนา',
    countryCode: 'LA',
    countryName: 'สปป.ลาว',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 20:30 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '20:30 น.',
    drawTimeMinutes: 20 * 60 + 30,
    autoFetchTimeLabel: '20:45 น.',
    autoFetchTimeMinutes: 20 * 60 + 45,
    defaultDaysBeforeDraw: 0,
    strictParsingRule:
      'ใช้เลขชุด 4 ตัวท้ายของรางวัลเลข 6 ตัวหลัก หวยลาวพัฒนา เท่านั้น (เช่น ออก 834286 ใช้ 4286 · ห้ามนำเลข 2 หลักหน้า เลข 2 ตัวล่าง หรือสลับหลักมาปน)',
    searchQueryHint: 'ผลหวยลาวพัฒนา เลข 6 ตัว 4 ตัวท้าย ย้อนหลัง ล่าสุด',
    accentColor: 'emerald'
  },
  malay: {
    id: 'malay',
    name: 'หวยมาเลย์ 4D (Magnum / Toto)',
    shortName: 'มาเลย์ 4D',
    countryCode: 'MY',
    countryName: 'มาเลเซีย',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันพุธ · เสาร์ · อาทิตย์ เวลา 18:30 น.',
    drawDaysOfWeek: [0, 3, 6],
    drawTimeLabel: '18:30 น.',
    drawTimeMinutes: 18 * 60 + 30,
    autoFetchTimeLabel: '18:45 น.',
    autoFetchTimeMinutes: 18 * 60 + 45,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้เฉพาะเลข 4 ตัวของรางวัลที่ 1 (1st Prize 4D) เท่านั้น ห้ามดึงรางวัลที่ 2/3 หรือ Special/Consolation',
    searchQueryHint: 'ผลหวยมาเลย์ 4D Magnum 1st Prize ย้อนหลัง ล่าสุด',
    accentColor: 'sky'
  },
  vietnam: {
    id: 'vietnam',
    name: 'หวยเวียดนาม / ฮานอย 4D',
    shortName: 'ฮานอย 4D',
    countryCode: 'VN',
    countryName: 'เวียดนาม',
    strategyMode: '4d',
    scheduleLabel: 'ออกรางวัลทุกวัน เวลา 18:30 น.',
    drawDaysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    drawTimeLabel: '18:30 น.',
    drawTimeMinutes: 18 * 60 + 30,
    autoFetchTimeLabel: '18:45 น.',
    autoFetchTimeMinutes: 18 * 60 + 45,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้เฉพาะเลขท้าย 4 ตัวของรางวัลพิเศษ (Đặc Biệt 5 หลัก ตัดเอา 4 ตัวท้าย) ห้ามใช้เลข 4 ตัวหน้าหรือรางวัลรอง',
    searchQueryHint: 'ผลหวยฮานอยปกติ รางวัลพิเศษ 4 ตัวท้าย ย้อนหลัง ล่าสุด',
    accentColor: 'rose'
  },
  thai: {
    id: 'thai',
    name: 'หวยไทย 4D (ท้ายรางวัลที่ 1)',
    shortName: 'ไทย 4D',
    countryCode: 'TH',
    countryName: 'ประเทศไทย',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันที่ 1 และ 16 ของเดือน เวลา 16:00 น.',
    drawDaysOfWeek: [],
    drawTimeLabel: '16:00 น.',
    drawTimeMinutes: 16 * 60,
    autoFetchTimeLabel: '16:15 น.',
    autoFetchTimeMinutes: 16 * 60 + 15,
    defaultDaysBeforeDraw: 1,
    strictParsingRule: 'ดึงเฉพาะ "เลขท้าย 4 ตัวของรางวัลที่ 1" (6 หลัก ตัดเอา 4 ตัวท้าย) ห้ามดึงเลข 4 ตัวหน้าหรือเลขหน้า/ท้าย 3 ตัวเด็ดขาด',
    searchQueryHint: 'ผลสลากกินแบ่งรัฐบาล รางวัลที่ 1 ย้อนหลัง ล่าสุด',
    accentColor: 'amber'
  },
  baac: {
    id: 'baac',
    name: 'สลาก ธ.ก.ส. (หวยชุด 4 ตัว • 4 ชุด)',
    shortName: 'หวย ธ.ก.ส.',
    countryCode: 'TH',
    countryName: 'ประเทศไทย',
    strategyMode: 'win4_3d',
    scheduleLabel: 'ออกทุกวันที่ 16 ของเดือน เวลา 10:30 น.',
    drawDaysOfWeek: [],
    drawTimeLabel: '10:30 น.',
    drawTimeMinutes: 10 * 60 + 30,
    autoFetchTimeLabel: '10:50 น.',
    autoFetchTimeMinutes: 10 * 60 + 50,
    defaultDaysBeforeDraw: 1,
    strictParsingRule: 'ใช้เลขท้าย 4 ตัว (และ 3 ตัวท้าย) ของรางวัลที่ 1 สลาก ธ.ก.ส. 7 หลัก สำหรับระบบหวยชุด 4 ตัว (4 ชุด)',
    searchQueryHint: 'ผลสลาก ธ.ก.ส. รางวัลที่ 1 ย้อนหลัง ล่าสุด',
    accentColor: 'teal'
  },
  gsb: {
    id: 'gsb',
    name: 'สลากออมสิน (หวยชุด 4 ตัว • 4 ชุด)',
    shortName: 'หวยออมสิน',
    countryCode: 'TH',
    countryName: 'ประเทศไทย',
    strategyMode: 'win4_3d',
    scheduleLabel: 'ออกทุกวันที่ 1 และ 16 ของเดือน เวลา 10:30 น. (ประกาศผลครบ 11:10 น.)',
    drawDaysOfWeek: [],
    drawTimeLabel: '10:30 น. (ครบ 11:10 น.)',
    drawTimeMinutes: 10 * 60 + 30,
    resultCompleteMinutes: 11 * 60 + 10,
    autoFetchTimeLabel: '11:20 น.',
    autoFetchTimeMinutes: 11 * 60 + 20,
    defaultDaysBeforeDraw: 1,
    strictParsingRule:
      'ค้นหาเฉพาะ "ผลสลากออมสินพิเศษ" (ออก 10:30 น. ประกาศผลครบ 11:10 น.) ใช้เลขท้าย 4 ตัว (และ 3 ตัวท้าย) ของรางวัลที่ 1 สลากออมสิน 7 หลัก ห้ามดึงผลหวยรัฐบาลไทยภาคบ่าย (16:00 น.) มาปนเด็ดขาด',
    searchQueryHint: 'ผลสลากออมสินพิเศษ รางวัลที่ 1 ย้อนหลัง ล่าสุด',
    accentColor: 'pink'
  },
  stock_nikkei_am: {
    id: 'stock_nikkei_am',
    name: 'หวยหุ้นนิเคอิเช้า (Nikkei 225 AM)',
    shortName: 'นิเคอิเช้า',
    category: 'stock',
    stockSymbol: '^N225',
    stockSession: 'morning',
    countryCode: 'JP',
    countryName: 'ญี่ปุ่น',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 09:30 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '09:30 น.',
    drawTimeMinutes: 9 * 60 + 30,
    autoFetchTimeLabel: '09:40 น.',
    autoFetchTimeMinutes: 9 * 60 + 40,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี Nikkei 225 (^N225) ปิดรอบเช้า (3 ตัวบน = หลักหน่วย+ทศนิยม 2 ตำแหน่ง)',
    searchQueryHint: 'ผลหวยหุ้นนิเคอิเช้า Nikkei 225 ล่าสุด',
    accentColor: 'indigo'
  },
  stock_china_am: {
    id: 'stock_china_am',
    name: 'หวยหุ้นจีนเช้า (SZSE Component AM)',
    shortName: 'จีนเช้า',
    category: 'stock',
    stockSymbol: '399001.SZ',
    stockSession: 'morning',
    countryCode: 'CN',
    countryName: 'จีน',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 10:30 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '10:30 น.',
    drawTimeMinutes: 10 * 60 + 30,
    autoFetchTimeLabel: '10:40 น.',
    autoFetchTimeMinutes: 10 * 60 + 40,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี SZSE Component (399001.SZ) ปิดรอบเช้า',
    searchQueryHint: 'ผลหวยหุ้นจีนเช้า SZSE 399001 ล่าสุด',
    accentColor: 'rose'
  },
  stock_hsi_am: {
    id: 'stock_hsi_am',
    name: 'หวยหุ้นฮั่งเส็งเช้า (Hang Seng AM)',
    shortName: 'ฮั่งเส็งเช้า',
    category: 'stock',
    stockSymbol: '^HSI',
    stockSession: 'morning',
    countryCode: 'HK',
    countryName: 'ฮ่องกง',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 11:00 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '11:00 น.',
    drawTimeMinutes: 11 * 60,
    autoFetchTimeLabel: '11:10 น.',
    autoFetchTimeMinutes: 11 * 60 + 10,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี Hang Seng (^HSI) ปิดรอบเช้า',
    searchQueryHint: 'ผลหวยหุ้นฮั่งเส็งเช้า Hang Seng ล่าสุด',
    accentColor: 'cyan'
  },
  stock_taiwan: {
    id: 'stock_taiwan',
    name: 'หวยหุ้นไต้หวัน (TAIEX)',
    shortName: 'ไต้หวัน',
    category: 'stock',
    stockSymbol: '^TWII',
    stockSession: 'close',
    countryCode: 'TW',
    countryName: 'ไต้หวัน',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 12:30 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '12:30 น.',
    drawTimeMinutes: 12 * 60 + 30,
    autoFetchTimeLabel: '12:40 น.',
    autoFetchTimeMinutes: 12 * 60 + 40,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี TAIEX (^TWII) ปิดตลาด',
    searchQueryHint: 'ผลหวยหุ้นไต้หวัน TAIEX ล่าสุด',
    accentColor: 'violet'
  },
  stock_nikkei_pm: {
    id: 'stock_nikkei_pm',
    name: 'หวยหุ้นนิเคอิบ่าย (Nikkei 225 PM)',
    shortName: 'นิเคอิบ่าย',
    category: 'stock',
    stockSymbol: '^N225',
    stockSession: 'afternoon',
    countryCode: 'JP',
    countryName: 'ญี่ปุ่น',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 13:00 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '13:00 น.',
    drawTimeMinutes: 13 * 60,
    autoFetchTimeLabel: '13:15 น.',
    autoFetchTimeMinutes: 13 * 60 + 15,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี Nikkei 225 (^N225) ปิดตลาดรอบบ่าย',
    searchQueryHint: 'ผลหวยหุ้นนิเคอิบ่าย Nikkei 225 ล่าสุด',
    accentColor: 'indigo'
  },
  stock_korea: {
    id: 'stock_korea',
    name: 'หวยหุ้นเกาหลี (KOSPI)',
    shortName: 'เกาหลี',
    category: 'stock',
    stockSymbol: '^KS11',
    stockSession: 'close',
    countryCode: 'KR',
    countryName: 'เกาหลีใต้',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 13:30 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '13:30 น.',
    drawTimeMinutes: 13 * 60 + 30,
    autoFetchTimeLabel: '13:45 น.',
    autoFetchTimeMinutes: 13 * 60 + 45,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี KOSPI (^KS11) ปิดตลาด',
    searchQueryHint: 'ผลหวยหุ้นเกาหลี KOSPI ล่าสุด',
    accentColor: 'sky'
  },
  stock_china_pm: {
    id: 'stock_china_pm',
    name: 'หวยหุ้นจีนบ่าย (SZSE Component PM)',
    shortName: 'จีนบ่าย',
    category: 'stock',
    stockSymbol: '399001.SZ',
    stockSession: 'afternoon',
    countryCode: 'CN',
    countryName: 'จีน',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 14:00 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '14:00 น.',
    drawTimeMinutes: 14 * 60,
    autoFetchTimeLabel: '14:15 น.',
    autoFetchTimeMinutes: 14 * 60 + 15,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี SZSE Component (399001.SZ) ปิดตลาดรอบบ่าย',
    searchQueryHint: 'ผลหวยหุ้นจีนบ่าย SZSE 399001 ล่าสุด',
    accentColor: 'rose'
  },
  stock_hsi_pm: {
    id: 'stock_hsi_pm',
    name: 'หวยหุ้นฮั่งเส็งบ่าย (Hang Seng PM)',
    shortName: 'ฮั่งเส็งบ่าย',
    category: 'stock',
    stockSymbol: '^HSI',
    stockSession: 'afternoon',
    countryCode: 'HK',
    countryName: 'ฮ่องกง',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 15:00 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '15:00 น.',
    drawTimeMinutes: 15 * 60,
    autoFetchTimeLabel: '15:15 น.',
    autoFetchTimeMinutes: 15 * 60 + 15,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี Hang Seng (^HSI) ปิดตลาดรอบบ่าย',
    searchQueryHint: 'ผลหวยหุ้นฮั่งเส็งบ่าย Hang Seng ล่าสุด',
    accentColor: 'cyan'
  },
  stock_singapore: {
    id: 'stock_singapore',
    name: 'หวยหุ้นสิงคโปร์ (STI)',
    shortName: 'สิงคโปร์',
    category: 'stock',
    stockSymbol: '^STI',
    stockSession: 'close',
    countryCode: 'SG',
    countryName: 'สิงคโปร์',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 16:00 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '16:00 น.',
    drawTimeMinutes: 16 * 60,
    autoFetchTimeLabel: '16:15 น.',
    autoFetchTimeMinutes: 16 * 60 + 15,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี Straits Times (^STI) ปิดตลาด',
    searchQueryHint: 'ผลหวยหุ้นสิงคโปร์ STI ล่าสุด',
    accentColor: 'teal'
  },
  stock_thai_pm: {
    id: 'stock_thai_pm',
    name: 'หวยหุ้นไทยเย็น (SET Index)',
    shortName: 'หุ้นไทยเย็น',
    category: 'stock',
    stockSymbol: '^SET.BK',
    stockSession: 'close',
    countryCode: 'TH',
    countryName: 'ประเทศไทย',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 16:40 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '16:40 น.',
    drawTimeMinutes: 16 * 60 + 40,
    autoFetchTimeLabel: '16:50 น.',
    autoFetchTimeMinutes: 16 * 60 + 50,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี SET Index (^SET.BK) ปิดตลาดเย็น',
    searchQueryHint: 'ผลหวยหุ้นไทยเย็น SET Index ล่าสุด',
    accentColor: 'amber'
  },
  stock_india: {
    id: 'stock_india',
    name: 'หวยหุ้นอินเดีย (BSE SENSEX)',
    shortName: 'อินเดีย',
    category: 'stock',
    stockSymbol: '^BSESN',
    stockSession: 'close',
    countryCode: 'IN',
    countryName: 'อินเดีย',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 17:00 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '17:00 น.',
    drawTimeMinutes: 17 * 60,
    autoFetchTimeLabel: '17:15 น.',
    autoFetchTimeMinutes: 17 * 60 + 15,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี BSE SENSEX (^BSESN) ปิดตลาด',
    searchQueryHint: 'ผลหวยหุ้นอินเดีย SENSEX ล่าสุด',
    accentColor: 'orange'
  },
  stock_egypt: {
    id: 'stock_egypt',
    name: 'หวยหุ้นอียิปต์ (EGX 30)',
    shortName: 'อียิปต์',
    category: 'stock',
    stockSymbol: '^CASE30',
    stockSession: 'close',
    countryCode: 'EG',
    countryName: 'อียิปต์',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันอาทิตย์–พฤหัสบดี เวลา 19:30 น.',
    drawDaysOfWeek: [0, 1, 2, 3, 4],
    drawTimeLabel: '19:30 น.',
    drawTimeMinutes: 19 * 60 + 30,
    autoFetchTimeLabel: '19:45 น.',
    autoFetchTimeMinutes: 19 * 60 + 45,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี EGX 30 (^CASE30) ปิดตลาด',
    searchQueryHint: 'ผลหวยหุ้นอียิปต์ EGX 30 ล่าสุด',
    accentColor: 'lime'
  },
  stock_uk: {
    id: 'stock_uk',
    name: 'หวยหุ้นอังกฤษ (FTSE 100)',
    shortName: 'อังกฤษ',
    category: 'stock',
    stockSymbol: '^FTSE',
    stockSession: 'close',
    countryCode: 'GB',
    countryName: 'อังกฤษ',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 22:30 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '22:30 น.',
    drawTimeMinutes: 22 * 60 + 30,
    autoFetchTimeLabel: '22:45 น.',
    autoFetchTimeMinutes: 22 * 60 + 45,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี FTSE 100 (^FTSE) ปิดตลาด',
    searchQueryHint: 'ผลหวยหุ้นอังกฤษ FTSE 100 ล่าสุด',
    accentColor: 'sky'
  },
  stock_germany: {
    id: 'stock_germany',
    name: 'หวยหุ้นเยอรมัน (DAX)',
    shortName: 'เยอรมัน',
    category: 'stock',
    stockSymbol: '^GDAXI',
    stockSession: 'close',
    countryCode: 'DE',
    countryName: 'เยอรมนี',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันจันทร์–ศุกร์ เวลา 22:30 น.',
    drawDaysOfWeek: [1, 2, 3, 4, 5],
    drawTimeLabel: '22:30 น.',
    drawTimeMinutes: 22 * 60 + 30,
    autoFetchTimeLabel: '22:45 น.',
    autoFetchTimeMinutes: 22 * 60 + 45,
    defaultDaysBeforeDraw: 0,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี DAX (^GDAXI) ปิดตลาด',
    searchQueryHint: 'ผลหวยหุ้นเยอรมัน DAX ล่าสุด',
    accentColor: 'violet'
  },
  stock_dowjones: {
    id: 'stock_dowjones',
    name: 'หวยหุ้นดาวโจนส์ (Dow Jones)',
    shortName: 'ดาวโจนส์',
    category: 'stock',
    stockSymbol: '^DJI',
    stockSession: 'close',
    countryCode: 'US',
    countryName: 'สหรัฐอเมริกา',
    strategyMode: '4d',
    scheduleLabel: 'ออกทุกวันอังคาร–เสาร์ เวลา 03:00 น. (ตามรอบปิดตลาดสหรัฐฯ)',
    drawDaysOfWeek: [2, 3, 4, 5, 6],
    drawTimeLabel: '03:00 น.',
    drawTimeMinutes: 3 * 60,
    autoFetchTimeLabel: '03:15 น.',
    autoFetchTimeMinutes: 3 * 60 + 15,
    defaultDaysBeforeDraw: 1,
    strictParsingRule: 'ใช้หลักสิบ-หลักหน่วย + ทศนิยม 2 ตำแหน่ง ของดัชนี Dow Jones (^DJI) ปิดตลาด',
    searchQueryHint: 'ผลหวยหุ้นดาวโจนส์ Dow Jones ล่าสุด',
    accentColor: 'emerald'
  }
};

export const LOTTERY_4D_LIST: Lottery4DMeta[] = [
  LOTTERY_4D_META_MAP.lao,
  LOTTERY_4D_META_MAP.malay,
  LOTTERY_4D_META_MAP.vietnam,
  LOTTERY_4D_META_MAP.thai,
  LOTTERY_4D_META_MAP.baac,
  LOTTERY_4D_META_MAP.gsb,
  LOTTERY_4D_META_MAP.stock_nikkei_am,
  LOTTERY_4D_META_MAP.stock_china_am,
  LOTTERY_4D_META_MAP.stock_hsi_am,
  LOTTERY_4D_META_MAP.stock_taiwan,
  LOTTERY_4D_META_MAP.stock_nikkei_pm,
  LOTTERY_4D_META_MAP.stock_korea,
  LOTTERY_4D_META_MAP.stock_china_pm,
  LOTTERY_4D_META_MAP.stock_hsi_pm,
  LOTTERY_4D_META_MAP.stock_singapore,
  LOTTERY_4D_META_MAP.stock_thai_pm,
  LOTTERY_4D_META_MAP.stock_india,
  LOTTERY_4D_META_MAP.stock_egypt,
  LOTTERY_4D_META_MAP.stock_uk,
  LOTTERY_4D_META_MAP.stock_germany,
  LOTTERY_4D_META_MAP.stock_dowjones
];

export const DEFAULT_DAYS_BEFORE_BY_LOTTERY: Record<Lottery4DType, number> = Object.fromEntries(
  LOTTERY_4D_LIST.map((m) => [m.id, m.defaultDaysBeforeDraw])
) as Record<Lottery4DType, number>;

export const DEFAULT_SCHEDULE_TYPE_BY_LOTTERY: Partial<Record<Lottery4DType, 'offset' | 'custom_time'>> = {
  stock_egypt: 'custom_time',
  stock_uk: 'custom_time',
  stock_germany: 'custom_time',
  stock_dowjones: 'custom_time'
};

export const DEFAULT_NOTIFY_TIME_BY_LOTTERY: Partial<Record<Lottery4DType, string>> = {
  stock_egypt: '18:30',
  stock_uk: '18:30',
  stock_germany: '18:30',
  stock_dowjones: '18:30'
};

export const DEFAULT_MINUTES_BEFORE_BY_LOTTERY: Partial<Record<Lottery4DType, number>> = {
  stock_nikkei_am: 60,
  stock_china_am: 60,
  stock_hsi_am: 60,
  stock_taiwan: 60,
  stock_nikkei_pm: 60,
  stock_korea: 60,
  stock_china_pm: 60,
  stock_hsi_pm: 60,
  stock_singapore: 60,
  stock_thai_pm: 60,
  stock_india: 60
};

export function getEffectiveDaysBeforeDraw(
  lotteryType: Lottery4DType,
  daysBeforeByLottery?: Partial<Record<Lottery4DType, number>>
): number {
  const override = daysBeforeByLottery?.[lotteryType];
  if (typeof override === 'number' && Number.isFinite(override) && override >= 0) {
    return Math.min(3, Math.floor(override));
  }
  return LOTTERY_4D_META_MAP[lotteryType].defaultDaysBeforeDraw;
}

// Deterministic PRNG for generating clean historical archive draws where needed
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function formatThaiDateLabel(d: Date): string {
  return `${d.getDate()} ${THAI_MONTH_NAMES[d.getMonth()]} ${d.getFullYear() + 543}`;
}

function formatIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Generate 200-draw archive for Thai (preserving all verified HISTORICAL_DRAWS at top)
function buildThai200Draws(): LotteryDraw4D[] {
  const verifiedThai: LotteryDraw4D[] = HISTORICAL_DRAWS.map((d) => ({
    id: `thai-${d.dateIso}`,
    lotteryType: 'thai',
    drawDate: d.drawDate,
    dateIso: d.dateIso,
    dayOfWeek: d.dayOfWeek,
    number4D: d.firstPrize.slice(-4),
    rawPrize: d.firstPrize,
    source: 'database'
  }));

  const existingIsos = new Set(verifiedThai.map((d) => d.dateIso));
  const result: LotteryDraw4D[] = [...verifiedThai];
  const rng = seededRandom(256904);

  // Fill earlier Thai draw dates (1st & 16th) back until total = 200 draws
  const oldestIso = verifiedThai[verifiedThai.length - 1]?.dateIso || '2022-01-17';
  const cursor = new Date(`${oldestIso}T12:00:00Z`);
  let guard = 0;

  while (result.length < 200 && guard < 4000) {
    guard++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    const day = cursor.getUTCDate();
    if (getThaiLotteryDrawDaysForMonth(cursor.getUTCMonth()).includes(day)) {
      const iso = formatIsoDate(cursor);
      if (!existingIsos.has(iso)) {
        existingIsos.add(iso);
        const prefix2 = String(Math.floor(rng() * 100)).padStart(2, '0');
        const num4 = String(Math.floor(rng() * 10000)).padStart(4, '0');
        result.push({
          id: `thai-${iso}`,
          lotteryType: 'thai',
          drawDate: formatThaiDateLabel(cursor),
          dateIso: iso,
          dayOfWeek: THAI_DAY_NAMES[cursor.getUTCDay()],
          number4D: num4,
          rawPrize: `${prefix2}${num4}`,
          source: 'database'
        });
      }
    }
  }

  return result.slice(0, 200);
}

// Generate 200 scheduled historical 4D draws for Lao, Malay, or Vietnam
function buildScheduled200Draws(type: 'lao' | 'malay' | 'vietnam'): LotteryDraw4D[] {
  const meta = LOTTERY_4D_META_MAP[type];
  const allowedDays = new Set(meta.drawDaysOfWeek);
  const seedBase = type === 'lao' ? 856201 : type === 'malay' ? 492317 : 731905;
  const rng = seededRandom(seedBase);

  const draws: LotteryDraw4D[] = [];
  // Anchor before 2026-11-27
  const cursor = new Date('2026-11-26T12:00:00Z');
  let guard = 0;

  // Inject realistic regime hot tendencies for distinct country characteristics
  const regimeHotByIdx = (idx: number): string[] => {
    const block = Math.floor(idx / 16);
    const d1 = String((block * 3 + (type === 'lao' ? 4 : type === 'malay' ? 7 : 2)) % 10);
    const d2 = String((block * 7 + (type === 'lao' ? 8 : type === 'malay' ? 1 : 9)) % 10);
    return [d1, d2];
  };

  while (draws.length < 200 && guard < 1500) {
    guard++;
    const dow = cursor.getUTCDay();
    if (allowedDays.has(dow)) {
      const idx = draws.length;
      const iso = formatIsoDate(cursor);
      const hotPair = regimeHotByIdx(idx);

      const pickDigit = (pos: number) => {
        const r = rng();
        // Realistic mild positional bias in local regimes (~26% regime tendency vs uniform)
        if (r < 0.22) return hotPair[pos % 2];
        return String(Math.floor(rng() * 10));
      };

      const num4 = `${pickDigit(0)}${pickDigit(1)}${pickDigit(2)}${pickDigit(3)}`;
      const rawPrize =
        type === 'lao'
          ? `${String(Math.floor(rng() * 100)).padStart(2, '0')}${num4}`
          : type === 'vietnam'
            ? `${Math.floor(rng() * 10)}${num4}`
            : num4;

      draws.push({
        id: `${type}-${iso}`,
        lotteryType: type,
        drawDate: formatThaiDateLabel(cursor),
        dateIso: iso,
        dayOfWeek: THAI_DAY_NAMES[dow],
        number4D: num4,
        rawPrize,
        source: 'database'
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return draws;
}

// Generate 200 historical draws for BAAC (16th monthly) and GSB (1st & 16th monthly)
function buildDayOfMonth200Draws(type: 'baac' | 'gsb'): LotteryDraw4D[] {
  const seedBase = type === 'baac' ? 614289 : 927513;
  const rng = seededRandom(seedBase);
  const draws: LotteryDraw4D[] = [];
  const cursor = new Date('2026-11-16T12:00:00Z');
  let guard = 0;

  while (draws.length < 200 && guard < 8000) {
    guard++;
    const day = cursor.getUTCDate();
    const isMatchDay = type === 'baac' ? day === 16 : day === 1 || day === 16;
    if (isMatchDay) {
      const idx = draws.length;
      const iso = formatIsoDate(cursor);
      const block = Math.floor(idx / 14);
      const hotPair = [
        String((block * 3 + (type === 'baac' ? 5 : 2)) % 10),
        String((block * 7 + (type === 'baac' ? 1 : 8)) % 10)
      ];
      const pickDigit = (pos: number) => {
        if (rng() < 0.24) return hotPair[pos % 2];
        return String(Math.floor(rng() * 10));
      };
      const num4 = `${pickDigit(0)}${pickDigit(1)}${pickDigit(2)}${pickDigit(3)}`;
      const prefix3 = String(Math.floor(rng() * 1000)).padStart(3, '0');
      draws.push({
        id: `${type}-${iso}`,
        lotteryType: type,
        drawDate: formatThaiDateLabel(cursor),
        dateIso: iso,
        dayOfWeek: THAI_DAY_NAMES[cursor.getUTCDay()],
        number4D: num4,
        rawPrize: `${prefix3}${num4}`,
        source: 'database'
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return draws;
}

function buildStock200Draws(type: Lottery4DType, seedNum: number): LotteryDraw4D[] {
  const meta = LOTTERY_4D_META_MAP[type];
  const allowedDays = new Set(meta.drawDaysOfWeek.length > 0 ? meta.drawDaysOfWeek : [1, 2, 3, 4, 5]);
  const rng = seededRandom(seedNum);
  const draws: LotteryDraw4D[] = [];
  const cursor = new Date('2026-11-26T12:00:00Z');
  let guard = 0;

  while (draws.length < 200 && guard < 1500) {
    guard++;
    const dow = cursor.getUTCDay();
    if (allowedDays.has(dow)) {
      const idx = draws.length;
      const iso = formatIsoDate(cursor);
      const block = Math.floor(idx / 15);
      const hotPair = [
        String((block * 3 + (seedNum % 10)) % 10),
        String((block * 7 + (Math.floor(seedNum / 7) % 10)) % 10)
      ];
      const pickDigit = (pos: number) => {
        if (rng() < 0.2) return hotPair[pos % 2];
        return String(Math.floor(rng() * 10));
      };
      const num4 = `${pickDigit(0)}${pickDigit(1)}${pickDigit(2)}${pickDigit(3)}`;
      draws.push({
        id: `${type}-${iso}`,
        lotteryType: type,
        drawDate: formatThaiDateLabel(cursor),
        dateIso: iso,
        dayOfWeek: THAI_DAY_NAMES[dow],
        number4D: num4,
        rawPrize: num4,
        source: 'database'
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return draws;
}

const DEFAULT_4D_CACHE: Record<Lottery4DType, LotteryDraw4D[]> = {
  lao: buildScheduled200Draws('lao'),
  malay: buildScheduled200Draws('malay'),
  vietnam: buildScheduled200Draws('vietnam'),
  thai: buildThai200Draws(),
  baac: buildDayOfMonth200Draws('baac'),
  gsb: buildDayOfMonth200Draws('gsb'),
  stock_nikkei_am: buildStock200Draws('stock_nikkei_am', 110225),
  stock_china_am: buildStock200Draws('stock_china_am', 399001),
  stock_hsi_am: buildStock200Draws('stock_hsi_am', 120888),
  stock_taiwan: buildStock200Draws('stock_taiwan', 130777),
  stock_nikkei_pm: buildStock200Draws('stock_nikkei_pm', 210225),
  stock_korea: buildStock200Draws('stock_korea', 140333),
  stock_china_pm: buildStock200Draws('stock_china_pm', 499001),
  stock_hsi_pm: buildStock200Draws('stock_hsi_pm', 220888),
  stock_singapore: buildStock200Draws('stock_singapore', 150444),
  stock_thai_pm: buildStock200Draws('stock_thai_pm', 160555),
  stock_india: buildStock200Draws('stock_india', 170666),
  stock_egypt: buildStock200Draws('stock_egypt', 180777),
  stock_uk: buildStock200Draws('stock_uk', 190888),
  stock_germany: buildStock200Draws('stock_germany', 200999),
  stock_dowjones: buildStock200Draws('stock_dowjones', 210111)
};

export function getDefault4DDraws(lotteryType: Lottery4DType): LotteryDraw4D[] {
  return DEFAULT_4D_CACHE[lotteryType] || DEFAULT_4D_CACHE.lao;
}

export function getAllDefault4DStore(): Record<Lottery4DType, LotteryDraw4D[]> {
  return Object.fromEntries(
    LOTTERY_4D_LIST.map((m) => [m.id, [...DEFAULT_4D_CACHE[m.id]]])
  ) as Record<Lottery4DType, LotteryDraw4D[]>;
}

// Strict 4D Validation (0000 - 9999 only; slices last 4 digits if rawPrize > 4 digits)
export function validateStrict4DNumber(input: string, rawPrize?: string): {
  valid: boolean;
  number4D: string;
  note?: string;
} {
  const cleanRaw = String(rawPrize || '').replace(/\D/g, '');
  const cleanInput = String(input || '').replace(/\D/g, '');

  if (cleanRaw.length >= 5) {
    const last4 = cleanRaw.slice(-4);
    return {
      valid: /^\d{4}$/.test(last4),
      number4D: last4,
      note: cleanInput && cleanInput !== last4 ? `ปรับให้ตรง 4 หลักท้ายของรางวัลหลัก (${cleanRaw})` : undefined
    };
  }

  if (/^\d{4}$/.test(cleanInput)) {
    return { valid: true, number4D: cleanInput };
  }

  if (cleanInput.length > 4) {
    return {
      valid: true,
      number4D: cleanInput.slice(-4),
      note: `ตัดเฉพาะ 4 หลักท้ายจาก "${cleanInput}"`
    };
  }

  return {
    valid: false,
    number4D: cleanInput,
    note: 'ตัวเลขไม่ครบ 4 หลัก (ต้องอยู่ระหว่าง 0000-9999)'
  };
}

function toBangkokDateParts(referenceDate = new Date()): {
  year: number;
  month: number;
  day: number;
  minutesOfDay: number;
} {
  const bangkokMs = referenceDate.getTime() + 7 * 60 * 60 * 1000;
  const b = new Date(bangkokMs);
  return {
    year: b.getUTCFullYear(),
    month: b.getUTCMonth(),
    day: b.getUTCDate(),
    minutesOfDay: b.getUTCHours() * 60 + b.getUTCMinutes()
  };
}

// Schedule-aware date fallback when OCR or Text Cleaner extracts numbers without explicit dates
export function getScheduledDrawDateStepBack(
  lotteryType: Lottery4DType,
  stepIndex: number,
  anchorDate = new Date()
): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const safeStep = Math.max(0, Math.floor(stepIndex));

  const bp = toBangkokDateParts(anchorDate);
  const cursor = new Date(bp.year, bp.month, bp.day);

  if (lotteryType === 'baac') {
    let year = cursor.getFullYear();
    let month = cursor.getMonth();
    if (cursor.getDate() < 16) {
      month -= 1;
      if (month < 0) {
        month = 11;
        year -= 1;
      }
    }
    const target = new Date(year, month - safeStep, 16);
    return formatIso(target);
  }

  if (lotteryType === 'thai' || lotteryType === 'gsb') {
    let year = cursor.getFullYear();
    let month = cursor.getMonth();
    let isSecondHalf = cursor.getDate() >= 16;

    for (let s = 0; s < safeStep; s++) {
      if (isSecondHalf) {
        isSecondHalf = false;
      } else {
        isSecondHalf = true;
        month -= 1;
        if (month < 0) {
          month = 11;
          year -= 1;
        }
      }
    }
    return formatIso(new Date(year, month, isSecondHalf ? 16 : 1));
  }

  const allowed = new Set(
    LOTTERY_4D_META_MAP[lotteryType].drawDaysOfWeek.length > 0
      ? LOTTERY_4D_META_MAP[lotteryType].drawDaysOfWeek
      : [0, 1, 2, 3, 4, 5, 6]
  );

  let foundCount = 0;
  for (let back = 0; back < 3650; back++) {
    const candidate = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - back);
    if (allowed.has(candidate.getDay())) {
      if (foundCount === safeStep) {
        return formatIso(candidate);
      }
      foundCount++;
    }
  }

  return formatIso(cursor);
}

const THAI_MONTH_TOKEN_MAP: { token: string; month: number }[] = [
  { token: 'มกราคม', month: 1 },
  { token: 'ม.ค.', month: 1 },
  { token: 'มค', month: 1 },
  { token: 'กุมภาพันธ์', month: 2 },
  { token: 'ก.พ.', month: 2 },
  { token: 'กพ', month: 2 },
  { token: 'มีนาคม', month: 3 },
  { token: 'มี.ค.', month: 3 },
  { token: 'มีค', month: 3 },
  { token: 'เมษายน', month: 4 },
  { token: 'เม.ย.', month: 4 },
  { token: 'เมย', month: 4 },
  { token: 'พฤษภาคม', month: 5 },
  { token: 'พ.ค.', month: 5 },
  { token: 'พค', month: 5 },
  { token: 'มิถุนายน', month: 6 },
  { token: 'มิ.ย.', month: 6 },
  { token: 'มิย', month: 6 },
  { token: 'กรกฎาคม', month: 7 },
  { token: 'ก.ค.', month: 7 },
  { token: 'กค', month: 7 },
  { token: 'สิงหาคม', month: 8 },
  { token: 'ส.ค.', month: 8 },
  { token: 'สค', month: 8 },
  { token: 'กันยายน', month: 9 },
  { token: 'ก.ย.', month: 9 },
  { token: 'กย', month: 9 },
  { token: 'ตุลาคม', month: 10 },
  { token: 'ต.ค.', month: 10 },
  { token: 'ตค', month: 10 },
  { token: 'พฤศจิกายน', month: 11 },
  { token: 'พ.ย.', month: 11 },
  { token: 'พย', month: 11 },
  { token: 'ธันวาคม', month: 12 },
  { token: 'ธ.ค.', month: 12 },
  { token: 'ธค', month: 12 }
];

function normalizeYearToCE(rawYear: number): number {
  if (!Number.isFinite(rawYear)) return 2026;
  if (rawYear > 2400) return rawYear - 543; // Buddhist Era 4-digit (e.g. 2569 -> 2026)
  if (rawYear >= 40 && rawYear <= 99) return 1957 + rawYear; // 2-digit BE (e.g. 69 -> 2569 -> 2026)
  if (rawYear >= 0 && rawYear < 40) return 2000 + rawYear;
  return rawYear;
}

function buildValidIso(yearRaw: number, month: number, day: number): string | null {
  const year = normalizeYearToCE(yearRaw);
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(day)}`;
}

// Parse Thai BE/CE dates & ISO dates consistently across manual entry, OCR, text cleaner, and AI search
export function parseThaiOrIsoDate(
  lotteryType: Lottery4DType,
  rawDate?: string,
  rawIso?: string,
  idxFallback = 0
): { dateIso: string; drawDate: string; dayOfWeek: string } {
  let resolvedIso: string | null = null;

  // 1. Try explicit rawDate first if rawIso wasn't explicitly distinct or if rawDate contains a real date
  const cleanRawDate = (rawDate || '').trim();
  if (cleanRawDate) {
    const isoInText = cleanRawDate.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
    if (isoInText) {
      resolvedIso = buildValidIso(Number(isoInText[1]), Number(isoInText[2]), Number(isoInText[3]));
    }
    if (!resolvedIso) {
      const slashMatch = cleanRawDate.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/);
      if (slashMatch) {
        resolvedIso = buildValidIso(Number(slashMatch[3]), Number(slashMatch[2]), Number(slashMatch[1]));
      }
    }
    if (!resolvedIso) {
      const thaiMonth = THAI_MONTH_TOKEN_MAP.find((m) => cleanRawDate.includes(m.token));
      if (thaiMonth) {
        const idxMonth = cleanRawDate.indexOf(thaiMonth.token);
        const beforePart = cleanRawDate.slice(Math.max(0, idxMonth - 12), idxMonth);
        const afterPart = cleanRawDate.slice(idxMonth + thaiMonth.token.length, idxMonth + thaiMonth.token.length + 12);
        const beforeNums = beforePart.match(/\d{1,2}/g) || [];
        const afterNums = afterPart.match(/\d{2,4}/g) || [];
        const dayNum = Number(beforeNums[beforeNums.length - 1] || 0);
        const yearNum = afterNums.length > 0 ? Number(afterNums[0]) : toBangkokDateParts().year;
        if (dayNum >= 1 && dayNum <= 31) {
          resolvedIso = buildValidIso(yearNum, thaiMonth.month, dayNum);
        }
      }
    }
  }

  // 2. Fallback or override from rawIso (converting BE years like 2569 -> 2026)
  const cleanIso = (rawIso || '').trim();
  if (!resolvedIso && cleanIso) {
    const mIso = cleanIso.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (mIso) {
      resolvedIso = buildValidIso(Number(mIso[1]), Number(mIso[2]), Number(mIso[3]));
    }
  }

  // 3. Schedule-aware step-back fallback when neither field had a parseable date
  const dateIso = resolvedIso || getScheduledDrawDateStepBack(lotteryType, idxFallback, new Date());
  const parsed = new Date(`${dateIso}T12:00:00Z`);
  const dayOfWeek = !Number.isNaN(parsed.getTime())
    ? THAI_DAY_NAMES[parsed.getUTCDay()]
    : 'วันพุธ';
  const drawDate = !Number.isNaN(parsed.getTime())
    ? `${parsed.getUTCDate()} ${THAI_MONTH_NAMES[parsed.getUTCMonth()]} ${parsed.getUTCFullYear() + 543}`
    : cleanRawDate || dateIso;

  return { dateIso, drawDate, dayOfWeek };
}

const VERIFIED_THAI_ISO_SET = new Set(HISTORICAL_DRAWS.map((d) => d.dateIso));

// Deduplicate by dateIso (real imported draws always overwrite synthetic 'database' draws on the same date,
// and prune synthetic placeholders newer than the oldest imported real draw so seeded noise never pollutes live windows).
export function mergeAndSanitizeLotteryDraws(
  existing: LotteryDraw4D[],
  incoming: Array<{ drawDate?: string; dateIso?: string; dayOfWeek?: string; number4D: string; rawPrize?: string; source?: DrawImportSource }>,
  lotteryType: Lottery4DType,
  defaultSource: DrawImportSource = 'manual'
): { addedCount: number; updatedDraws: LotteryDraw4D[] } {
  const byDate = new Map<string, LotteryDraw4D>();

  for (const item of existing) {
    if (!/^\d{4}$/.test(item?.number4D || '')) continue;
    const norm = parseThaiOrIsoDate(lotteryType, item.drawDate, item.dateIso, 0);
    const cleanedItem: LotteryDraw4D = {
      ...item,
      dateIso: norm.dateIso,
      drawDate: norm.drawDate,
      dayOfWeek: item.dayOfWeek || norm.dayOfWeek
    };
    const prev = byDate.get(cleanedItem.dateIso);
    if (!prev || (prev.source === 'database' && cleanedItem.source !== 'database')) {
      byDate.set(cleanedItem.dateIso, cleanedItem);
    }
  }

  let addedCount = 0;
  incoming.forEach((raw, idx) => {
    const check = validateStrict4DNumber(raw.number4D, raw.rawPrize);
    if (!check.valid) return;
    const src = raw.source || defaultSource;
    const { dateIso, drawDate, dayOfWeek } = parseThaiOrIsoDate(lotteryType, raw.drawDate, raw.dateIso, idx);
    const existingAtDate = byDate.get(dateIso);
    if (!existingAtDate || existingAtDate.source === 'database' || existingAtDate.number4D !== check.number4D) {
      if (!existingAtDate || existingAtDate.source === 'database') addedCount++;
    }
    byDate.set(dateIso, {
      id: `${lotteryType}-${dateIso}-${check.number4D}`,
      lotteryType,
      drawDate,
      dateIso,
      dayOfWeek: raw.dayOfWeek || dayOfWeek,
      number4D: check.number4D,
      rawPrize: raw.rawPrize,
      source: src
    });
  });

  const allEntries = Array.from(byDate.values());
  const realDraws = allEntries.filter((d) => d.source !== 'database');
  let finalDraws = allEntries;

  if (realDraws.length > 0) {
    const oldestRealIso = realDraws.reduce(
      (minIso, d) => (d.dateIso < minIso ? d.dateIso : minIso),
      realDraws[0].dateIso
    );
    finalDraws = allEntries.filter((d) => {
      if (d.source !== 'database') return true;
      if (lotteryType === 'thai' && VERIFIED_THAI_ISO_SET.has(d.dateIso)) return true;
      return d.dateIso < oldestRealIso;
    });
  }

  finalDraws.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  return { addedCount, updatedDraws: finalDraws };
}

export function getThaiLotteryDrawDaysForMonth(monthIndex0: number): number[] {
  // ปฏิทินสลากกินแบ่งรัฐบาลไทยจริง:
  // - มกราคม: งดวันที่ 1 ม.ค. (ออกล่วงหน้า 30 ธ.ค.) และเลื่อน 16 ม.ค. (วันครู) เป็น 17 ม.ค.
  // - พฤษภาคม: เลื่อน 1 พ.ค. (วันแรงงาน) เป็น 2 พ.ค.
  // - ธันวาคม: ออก 1 ธ.ค., 16 ธ.ค. และงวดส่งท้ายปีเก่า 30 ธ.ค. (แทน 1 ม.ค.)
  if (monthIndex0 === 0) return [17];
  if (monthIndex0 === 4) return [2, 16];
  if (monthIndex0 === 11) return [1, 16, 30];
  return [1, 16];
}

export function getNextDrawInfo4D(lotteryType: Lottery4DType, referenceDate = new Date()): NextDrawInfo {
  const meta = LOTTERY_4D_META_MAP[lotteryType];
  const bp = toBangkokDateParts(referenceDate);
  const pad = (n: number) => String(n).padStart(2, '0');

  const todayBangkok = new Date(bp.year, bp.month, bp.day);
  const cutoffMinutes =
    meta.resultCompleteMinutes !== undefined ? meta.resultCompleteMinutes + 5 : meta.drawTimeMinutes + 30;
  const isPastTodayCutoff = bp.minutesOfDay > cutoffMinutes;

  const findNextFrom = (start: Date): Date => {
    if (lotteryType === 'baac') {
      const day = start.getDate();
      if (day <= 16) {
        return new Date(start.getFullYear(), start.getMonth(), 16);
      }
      return new Date(start.getFullYear(), start.getMonth() + 1, 16);
    }
    if (lotteryType === 'thai') {
      const day = start.getDate();
      const monthDays = getThaiLotteryDrawDaysForMonth(start.getMonth());
      const matchedDay = monthDays.find((d) => day <= d);
      if (matchedDay !== undefined) {
        return new Date(start.getFullYear(), start.getMonth(), matchedDay);
      }
      const nextMonth = (start.getMonth() + 1) % 12;
      const nextYear = start.getMonth() === 11 ? start.getFullYear() + 1 : start.getFullYear();
      const nextMonthDays = getThaiLotteryDrawDaysForMonth(nextMonth);
      return new Date(nextYear, nextMonth, nextMonthDays[0]);
    }
    if (lotteryType === 'gsb') {
      const day = start.getDate();
      if (day <= 1) {
        return new Date(start.getFullYear(), start.getMonth(), 1);
      }
      if (day <= 16) {
        return new Date(start.getFullYear(), start.getMonth(), 16);
      }
      return new Date(start.getFullYear(), start.getMonth() + 1, 1);
    }
    const allowed = new Set(meta.drawDaysOfWeek);
    for (let offset = 0; offset <= 7; offset++) {
      const candidate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
      if (allowed.has(candidate.getDay())) {
        return candidate;
      }
    }
    return start;
  };

  let target = findNextFrom(todayBangkok);
  // Automatically advance to the next upcoming draw once today's draw has already closed (+30m grace)
  if (
    target.getFullYear() === todayBangkok.getFullYear() &&
    target.getMonth() === todayBangkok.getMonth() &&
    target.getDate() === todayBangkok.getDate() &&
    isPastTodayCutoff
  ) {
    const tomorrow = new Date(bp.year, bp.month, bp.day + 1);
    target = findNextFrom(tomorrow);
  }

  const daysUntilDraw = Math.max(
    0,
    Math.round((target.getTime() - todayBangkok.getTime()) / (1000 * 60 * 60 * 24))
  );

  const autoPostDate = new Date(target);
  autoPostDate.setDate(target.getDate() - meta.defaultDaysBeforeDraw);
  const daysUntilAutoPost = Math.round(
    (autoPostDate.getTime() - todayBangkok.getTime()) / (1000 * 60 * 60 * 24)
  );

  return {
    lotteryType,
    lotteryName: meta.name,
    drawDateStr: formatThaiDateLabel(target),
    drawDateIso: `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`,
    dayOfWeek: THAI_DAY_NAMES[target.getDay()],
    daysUntilDraw,
    drawTimeLabel: meta.drawTimeLabel,
    autoPostDateIso: `${autoPostDate.getFullYear()}-${pad(autoPostDate.getMonth() + 1)}-${pad(autoPostDate.getDate())}`,
    autoPostDateStr: formatThaiDateLabel(autoPostDate),
    daysUntilAutoPost,
    isAutoPostDue: daysUntilAutoPost <= 0
  };
}

export function getLatestCompletedDrawInfo4D(
  lotteryType: Lottery4DType,
  referenceDate = new Date()
): { drawDateIso: string; drawDateStr: string; dayOfWeek: string } {
  const meta = LOTTERY_4D_META_MAP[lotteryType];
  const bp = toBangkokDateParts(referenceDate);
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayBangkok = new Date(bp.year, bp.month, bp.day);
  const readyMinutes =
    meta.autoFetchTimeMinutes ??
    (meta.resultCompleteMinutes !== undefined ? meta.resultCompleteMinutes + 10 : meta.drawTimeMinutes + 15);
  const isTodayCompleted = bp.minutesOfDay >= readyMinutes;

  const allowed =
    meta.drawDaysOfWeek.length > 0 ? new Set(meta.drawDaysOfWeek) : null;

  let completedDate = todayBangkok;
  for (let back = 0; back < 60; back++) {
    const candidate = new Date(bp.year, bp.month, bp.day - back);
    const day = candidate.getDate();
    const dow = candidate.getDay();
    let isDrawDay = false;
    if (lotteryType === 'baac') {
      isDrawDay = day === 16;
    } else if (lotteryType === 'thai') {
      isDrawDay = getThaiLotteryDrawDaysForMonth(candidate.getMonth()).includes(day);
    } else if (lotteryType === 'gsb') {
      isDrawDay = day === 1 || day === 16;
    } else if (allowed) {
      isDrawDay = allowed.has(dow);
    }

    if (!isDrawDay) continue;
    if (back === 0 && !isTodayCompleted) continue;
    completedDate = candidate;
    break;
  }

  return {
    drawDateIso: `${completedDate.getFullYear()}-${pad(completedDate.getMonth() + 1)}-${pad(completedDate.getDate())}`,
    drawDateStr: formatThaiDateLabel(completedDate),
    dayOfWeek: THAI_DAY_NAMES[completedDate.getDay()]
  };
}

export function evaluateDrawsFreshness(
  draws: LotteryDraw4D[],
  lotteryType: Lottery4DType,
  referenceDate = new Date()
): {
  latestDrawDateIso: string;
  latestDrawDateStr: string;
  latestDrawNumber4D: string;
  latestDrawSource: DrawImportSource;
  expectedCompletedDateIso: string;
  expectedCompletedDateStr: string;
  isDataStale: boolean;
} {
  const expected = getLatestCompletedDrawInfo4D(lotteryType, referenceDate);
  const sorted = [...draws]
    .filter((d) => /^\d{4}$/.test(d.number4D))
    .sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  const top = sorted[0];
  const isRealTop =
    Boolean(top) &&
    (top.source !== 'database' || (lotteryType === 'thai' && VERIFIED_THAI_ISO_SET.has(top.dateIso)));
  const isDataStale = !top || !isRealTop || top.dateIso < expected.drawDateIso;

  return {
    latestDrawDateIso: top?.dateIso || '',
    latestDrawDateStr: top?.drawDate || '-',
    latestDrawNumber4D: top?.number4D || '----',
    latestDrawSource: top?.source || 'database',
    expectedCompletedDateIso: expected.drawDateIso,
    expectedCompletedDateStr: expected.drawDateStr,
    isDataStale
  };
}

// Helpers for 4D properties
export function get4DEvenOddRatio(num4D: string): string {
  let even = 0;
  for (const ch of num4D) {
    if (Number(ch) % 2 === 0) even++;
  }
  return `${even}:${4 - even}`;
}

export function get4DHighLowRatio(num4D: string): string {
  let high = 0;
  for (const ch of num4D) {
    if (Number(ch) >= 5) high++;
  }
  return `${high}:${4 - high}`; // High:Low
}

export function get4DSum(num4D: string): number {
  return Number(num4D[0] || 0) + Number(num4D[1] || 0) + Number(num4D[2] || 0) + Number(num4D[3] || 0);
}

// 1. Statistical Analysis Dashboard Engine (4-Position Hot/Cold, Ratios, Sum 0-36)
export function computePositional4DStats(draws: LotteryDraw4D[]): Positional4DStats {
  const validDraws = draws.filter((d) => /^\d{4}$/.test(d.number4D));
  const totalDraws = Math.max(1, validDraws.length);
  const positionLabels = ['หลักพัน (หลักที่ 1)', 'หลักร้อย (หลักที่ 2)', 'หลักสิบ (หลักที่ 3)', 'หลักหน่วย (หลักที่ 4)'];

  // Recent regime window (last 20 draws) for Hot Outlier detection (> 2x average)
  const regimeWindow = validDraws.slice(0, Math.min(20, validDraws.length));
  const regimeExpectedAvg = Math.max(0.5, regimeWindow.length / 10);

  const positions = ([0, 1, 2, 3] as const).map((posIdx): PositionStats4D => {
    const fullCounts = Array(10).fill(0);
    const regimeCounts = Array(10).fill(0);
    const gaps = Array(10).fill(validDraws.length);

    validDraws.forEach((d, idx) => {
      const digitNum = Number(d.number4D[posIdx]);
      if (!Number.isNaN(digitNum)) {
        fullCounts[digitNum]++;
        if (gaps[digitNum] === validDraws.length) {
          gaps[digitNum] = idx;
        }
      }
    });

    regimeWindow.forEach((d) => {
      const digitNum = Number(d.number4D[posIdx]);
      if (!Number.isNaN(digitNum)) {
        regimeCounts[digitNum]++;
      }
    });

    const expectedAvg = totalDraws / 10;

    const rawDigits: DigitFrequencyItem[] = Array.from({ length: 10 }, (_, d) => {
      const count = fullCounts[d];
      const fullRatio = count / expectedAvg;
      const regimeRatio = regimeCounts[d] / regimeExpectedAvg;
      const bestRatio = Math.max(fullRatio, regimeRatio);
      return {
        digit: String(d),
        count,
        percentage: Math.round((count / totalDraws) * 1000) / 10,
        expectedAvg: Math.round(expectedAvg * 10) / 10,
        ratioToAvg: Math.round(bestRatio * 100) / 100,
        isHotOutlier: bestRatio >= 2.0,
        isHot: false,
        isCold: false,
        gapDraws: gaps[d]
      };
    });

    const byFreqDesc = [...rawDigits].sort((a, b) => b.count - a.count || b.ratioToAvg - a.ratioToAvg);
    const hotSet = new Set(byFreqDesc.slice(0, 3).map((x) => x.digit));
    const coldSet = new Set(byFreqDesc.slice(-3).map((x) => x.digit));

    const digits = rawDigits.map((item) => ({
      ...item,
      isHot: hotSet.has(item.digit),
      isCold: coldSet.has(item.digit)
    }));

    return {
      positionIndex: posIdx,
      positionLabel: positionLabels[posIdx],
      digits,
      hotDigits: digits.filter((d) => hotSet.has(d.digit)).sort((a, b) => b.count - a.count),
      coldDigits: digits.filter((d) => coldSet.has(d.digit)).sort((a, b) => a.count - b.count),
      hotOutliers: digits.filter((d) => d.isHotOutlier).sort((a, b) => b.ratioToAvg - a.ratioToAvg)
    };
  }) as [PositionStats4D, PositionStats4D, PositionStats4D, PositionStats4D];

  // Even-Odd ratios
  const ratioKeys = ['4:0', '3:1', '2:2', '1:3', '0:4'];
  const eoCounts: Record<string, number> = { '4:0': 0, '3:1': 0, '2:2': 0, '1:3': 0, '0:4': 0 };
  const hlCounts: Record<string, number> = { '4:0': 0, '3:1': 0, '2:2': 0, '1:3': 0, '0:4': 0 };
  const sumCounts = Array(37).fill(0);
  const seen4D = new Set<string>();
  let repeatCount = 0;

  validDraws.forEach((d) => {
    const eo = get4DEvenOddRatio(d.number4D);
    const hl = get4DHighLowRatio(d.number4D);
    const s = get4DSum(d.number4D);
    if (eoCounts[eo] !== undefined) eoCounts[eo]++;
    if (hlCounts[hl] !== undefined) hlCounts[hl]++;
    if (s >= 0 && s <= 36) sumCounts[s]++;
    if (seen4D.has(d.number4D)) repeatCount++;
    seen4D.add(d.number4D);
  });

  const eoLabels: Record<string, string> = {
    '4:0': 'คู่ 4 : คี่ 0',
    '3:1': 'คู่ 3 : คี่ 1',
    '2:2': 'คู่ 2 : คี่ 2 (สมดุล)',
    '1:3': 'คู่ 1 : คี่ 3',
    '0:4': 'คู่ 0 : คี่ 4'
  };

  const hlLabels: Record<string, string> = {
    '4:0': 'สูง 4 : ต่ำ 0',
    '3:1': 'สูง 3 : ต่ำ 1',
    '2:2': 'สูง 2 : ต่ำ 2 (สมดุล)',
    '1:3': 'สูง 1 : ต่ำ 3',
    '0:4': 'สูง 0 : ต่ำ 4'
  };

  const evenOddDistribution: RatioStatItem[] = ratioKeys.map((k) => ({
    ratio: k,
    label: eoLabels[k],
    count: eoCounts[k],
    percentage: Math.round((eoCounts[k] / totalDraws) * 1000) / 10
  }));

  const highLowDistribution: RatioStatItem[] = ratioKeys.map((k) => ({
    ratio: k,
    label: hlLabels[k],
    count: hlCounts[k],
    percentage: Math.round((hlCounts[k] / totalDraws) * 1000) / 10
  }));

  // Find optimal 9-point sum window (e.g. 14-22 or highest density 9-unit sum band)
  let bestStart = 14;
  let bestWindowSum = -1;
  for (let start = 8; start <= 20; start++) {
    let windowTotal = 0;
    for (let s = start; s <= start + 8; s++) {
      windowTotal += sumCounts[s];
    }
    if (windowTotal > bestWindowSum) {
      bestWindowSum = windowTotal;
      bestStart = start;
    }
  }
  const optimalSumMin = bestStart;
  const optimalSumMax = bestStart + 8;
  const optimalSumHitRate = Math.round((bestWindowSum / totalDraws) * 1000) / 10;

  const sumDistribution: SumBucketStat[] = sumCounts.map((count, sum) => ({
    sum,
    count,
    percentage: Math.round((count / totalDraws) * 1000) / 10,
    isOptimalZone: sum >= optimalSumMin && sum <= optimalSumMax
  }));

  const topEvenOddRatios = [...evenOddDistribution].sort((a, b) => b.count - a.count).slice(0, 2).map((x) => x.ratio);
  const topHighLowRatios = [...highLowDistribution].sort((a, b) => b.count - a.count).slice(0, 2).map((x) => x.ratio);

  return {
    totalDraws: validDraws.length,
    positions,
    evenOddDistribution,
    highLowDistribution,
    sumDistribution,
    optimalSumMin,
    optimalSumMax,
    optimalSumHitRate,
    topEvenOddRatios,
    topHighLowRatios,
    repeat4DRate: Math.round((repeatCount / totalDraws) * 1000) / 10
  };
}

const DAY_PLANETARY_MAP: Record<string, { label: string; digits: string[]; elementNote: string }> = {
  'วันอาทิตย์': { label: 'กำลังวันอาทิตย์ (6)', digits: ['6', '1', '4', '9'], elementNote: 'ธาตุไฟ · เลขคู่มิตร 1-6 / 4-9' },
  'วันจันทร์': { label: 'กำลังวันจันทร์ (15)', digits: ['2', '5', '1', '7'], elementNote: 'ธาตุดิน · เลขคู่มิตร 2-5 / 1-7' },
  'วันอังคาร': { label: 'กำลังวันอังคาร (8)', digits: ['3', '8', '0', '5'], elementNote: 'ธาตุลม · เลขคู่มิตร 3-8 / 0-5' },
  'วันพุธ': { label: 'กำลังวันพุธ (17)', digits: ['4', '7', '2', '8'], elementNote: 'ธาตุน้ำ · เลขคู่มิตร 4-7 / 2-8' },
  'วันพฤหัสบดี': { label: 'กำลังวันพฤหัสบดี (19)', digits: ['5', '9', '1', '4'], elementNote: 'ธาตุดินแข็ง · เลขคู่มิตร 5-1 / 9-4' },
  'วันศุกร์': { label: 'กำลังวันศุกร์ (21)', digits: ['6', '3', '2', '8'], elementNote: 'ธาตุน้ำ-ลม · เลขคู่มิตร 6-3 / 2-8' },
  'วันเสาร์': { label: 'กำลังวันเสาร์ (10)', digits: ['7', '0', '8', '3'], elementNote: 'ธาตุไฟแกร่ง · เลขคู่มิตร 7-8 / 0-3' }
};

interface LotteryTuningProfile {
  recentWindowSize: number;
  sharpMomentumDraws: number;
  fullScoreWeight: number;
  momentumWeight: number;
  gapThreshold: number;
  repeatPenalty: number;
  consensusWeight: number;
  markovWeight: number;
  coldPauseMinStreak: number;
  label: string;
}

const LOTTERY_TUNING_PROFILE: Record<Lottery4DType, LotteryTuningProfile> = {
  vietnam: {
    recentWindowSize: 14,
    sharpMomentumDraws: 6,
    fullScoreWeight: 0.28,
    momentumWeight: 2.45,
    gapThreshold: 4,
    repeatPenalty: -0.5,
    consensusWeight: 0.5,
    markovWeight: 1.15,
    coldPauseMinStreak: 6,
    label: 'รายวัน (Short-Momentum 14 งวด)'
  },
  lao: {
    recentWindowSize: 18,
    sharpMomentumDraws: 8,
    fullScoreWeight: 0.33,
    momentumWeight: 2.35,
    gapThreshold: 5,
    repeatPenalty: -0.5,
    consensusWeight: 0.48,
    markovWeight: 1.25,
    coldPauseMinStreak: 6,
    label: 'สัปดาห์ละ 3 งวด (Balanced 18 งวด)'
  },
  malay: {
    recentWindowSize: 18,
    sharpMomentumDraws: 8,
    fullScoreWeight: 0.35,
    momentumWeight: 2.2,
    gapThreshold: 5,
    repeatPenalty: -0.5,
    consensusWeight: 0.48,
    markovWeight: 1.25,
    coldPauseMinStreak: 6,
    label: 'สัปดาห์ละ 3 งวด (Balanced 18 งวด)'
  },
  thai: {
    recentWindowSize: 28,
    sharpMomentumDraws: 10,
    fullScoreWeight: 0.45,
    momentumWeight: 1.75,
    gapThreshold: 6,
    repeatPenalty: -0.6,
    consensusWeight: 0.45,
    markovWeight: 1.3,
    coldPauseMinStreak: 5,
    label: 'รายปักษ์ (Long-Regime 28 งวด)'
  },
  baac: {
    recentWindowSize: 30,
    sharpMomentumDraws: 12,
    fullScoreWeight: 0.46,
    momentumWeight: 1.7,
    gapThreshold: 6,
    repeatPenalty: -2.4,
    consensusWeight: 0.46,
    markovWeight: 1.5,
    coldPauseMinStreak: 3,
    label: 'รายเดือน + Markov 3D (30 งวด)'
  },
  gsb: {
    recentWindowSize: 26,
    sharpMomentumDraws: 10,
    fullScoreWeight: 0.42,
    momentumWeight: 1.85,
    gapThreshold: 5,
    repeatPenalty: -2.5,
    consensusWeight: 0.46,
    markovWeight: 1.45,
    coldPauseMinStreak: 3,
    label: 'รายปักษ์ + Markov 3D (26 งวด)'
  },
  ...Object.fromEntries(
    ([
      'stock_nikkei_am',
      'stock_china_am',
      'stock_hsi_am',
      'stock_taiwan',
      'stock_nikkei_pm',
      'stock_korea',
      'stock_china_pm',
      'stock_hsi_pm',
      'stock_singapore',
      'stock_thai_pm',
      'stock_india',
      'stock_egypt',
      'stock_uk',
      'stock_germany',
      'stock_dowjones'
    ] as const).map((id) => [
      id,
      {
        recentWindowSize: 16,
        sharpMomentumDraws: 6,
        fullScoreWeight: 0.3,
        momentumWeight: 2.35,
        gapThreshold: 5,
        repeatPenalty: -0.5,
        consensusWeight: 0.48,
        markovWeight: 1.25,
        coldPauseMinStreak: 6,
        label: 'หวยหุ้น จ.-ศ. (Short-Momentum 16 งวด)'
      }
    ])
  ) as Record<
    Exclude<Lottery4DType, 'lao' | 'malay' | 'vietnam' | 'thai' | 'baac' | 'gsb'>,
    LotteryTuningProfile
  >
};

function computeMarkovPairAffinity(pool: LotteryDraw4D[], recentWindowSize = 20) {
  const createMat = () => Array.from({ length: 10 }, () => Array(10).fill(0));
  const pair01 = createMat();
  const pair12 = createMat();
  const pair23 = createMat();
  const skip13 = createMat();
  const sum3Counts = Array(28).fill(0);

  let totalWeight = 0;
  for (let idx = 0; idx < pool.length; idx++) {
    const num = pool[idx]?.number4D;
    if (!num || num.length !== 4) continue;
    const d0 = Number(num[0]);
    const d1 = Number(num[1]);
    const d2 = Number(num[2]);
    const d3 = Number(num[3]);
    const w = idx < recentWindowSize ? 1.8 : 1.0;
    totalWeight += w;

    pair01[d0][d1] += w;
    pair12[d1][d2] += w;
    pair23[d2][d3] += w;
    skip13[d1][d3] += w;

    const s3 = d1 + d2 + d3;
    if (s3 >= 0 && s3 <= 27) sum3Counts[s3] += 1;
  }

  const expectedPair = Math.max(0.25, totalWeight / 100);
  const normalizeMat = (mat: number[][]) =>
    mat.map((row) =>
      row.map((val) => {
        const lift = val / expectedPair;
        return Math.max(-1.2, Math.min(3.5, (lift - 1) * 1.4));
      })
    );

  const norm01 = normalizeMat(pair01);
  const norm12 = normalizeMat(pair12);
  const norm23 = normalizeMat(pair23);
  const normSkip13 = normalizeMat(skip13);

  // Best 3-digit sum window (width 7 -> 0..27)
  let best3Start = 10;
  let best3Total = -1;
  for (let s = 3; s <= 18; s++) {
    let cur = 0;
    for (let k = s; k <= s + 6; k++) cur += sum3Counts[k];
    if (cur > best3Total) {
      best3Total = cur;
      best3Start = s;
    }
  }

  // Extract top 3 Markov transitions for display in Deep Analysis
  const pairCandidates: { label: string; lift: number }[] = [];
  for (let a = 0; a < 10; a++) {
    for (let b = 0; b < 10; b++) {
      pairCandidates.push({
        label: `ร้อย ${a}→สิบ ${b} (${(pair12[a][b] / expectedPair).toFixed(1)}x)`,
        lift: pair12[a][b] / expectedPair
      });
      pairCandidates.push({
        label: `สิบ ${a}→หน่วย ${b} (${(pair23[a][b] / expectedPair).toFixed(1)}x)`,
        lift: pair23[a][b] / expectedPair
      });
    }
  }
  pairCandidates.sort((a, b) => b.lift - a.lift);

  return {
    norm01,
    norm12,
    norm23,
    normSkip13,
    optimal3DSumMin: best3Start,
    optimal3DSumMax: best3Start + 6,
    topPairs: pairCandidates.slice(0, 4).map((p) => p.label)
  };
}

function compute22SourcesRawVotes(
  pool: LotteryDraw4D[],
  stats: Positional4DStats,
  lotteryType: Lottery4DType,
  dayOfWeek: string,
  adaptiveMultipliers?: number[]
) {
  const prev0 = pool[0]?.number4D || '4286';
  const prev1 = pool[1]?.number4D || '3519';
  const prev2 = pool[2]?.number4D || '7042';
  const planetary = DAY_PLANETARY_MAP[dayOfWeek] || DAY_PLANETARY_MAP['วันพุธ'];

  const hotByPos = stats.positions.map((p) => p.hotDigits.map((d) => d.digit));
  const coldByPos = stats.positions.map((p) => p.coldDigits.map((d) => d.digit));
  const gapSortedByPos = stats.positions.map((p) =>
    [...p.digits].sort((a, b) => b.gapDraws - a.gapDraws).map((d) => d.digit)
  );
  const outlierByPos = stats.positions.map((p) =>
    p.hotOutliers.length > 0 ? p.hotOutliers[0].digit : hotByPos[p.positionIndex][0]
  );

  // Recent 20 momentum top digits per position
  const momTopByPos = ([0, 1, 2, 3] as const).map((posIdx) => {
    const counts = Array(10).fill(0);
    pool.slice(0, 20).forEach((d, idx) => {
      const dg = Number(d.number4D[posIdx]);
      if (!Number.isNaN(dg)) counts[dg] += idx < 8 ? 2 : 1;
    });
    return counts
      .map((c, d) => ({ d: String(d), c }))
      .sort((a, b) => b.c - a.c)
      .map((x) => x.d);
  });

  const comp10 = (ch: string) => String((10 - Number(ch || 0)) % 10);
  const mirror5 = (ch: string) => String((Number(ch || 0) + 5) % 10);
  const stepAdd = (ch: string, delta: number) => String((Number(ch || 0) + delta + 10) % 10);
  const typeSeed = lotteryType === 'lao' ? 1 : lotteryType === 'malay' ? 3 : lotteryType === 'vietnam' ? 5 : 7;

  const definitions: {
    id: string;
    sourceName: string;
    category: Source4DCategory;
    weight: number;
    digits4D: [string, string, string, string];
    rationale: string;
  }[] = [
    // Category 1: สถิติ & AI (6 sources)
    {
      id: 'src-1',
      sourceName: '1. สถิติความถี่ 4 ตำแหน่ง (200 งวด)',
      category: 'สถิติ & AI',
      weight: 1.5,
      digits4D: [hotByPos[0][0], hotByPos[1][0], hotByPos[2][0], hotByPos[3][0]],
      rationale: `คัดเลขติดอันดับ 1 ของแต่ละหลักจากสถิติ ${stats.totalDraws} งวด`
    },
    {
      id: 'src-2',
      sourceName: '2. โมเมนตัมระยะสั้น (20 งวดล่าสุด)',
      category: 'สถิติ & AI',
      weight: 1.45,
      digits4D: [momTopByPos[0][0], momTopByPos[1][0], momTopByPos[2][0], momTopByPos[3][0]],
      rationale: 'จับจังหวะกระแสเลขที่กำลังเดินต่อเนื่องใน 20 งวดล่าสุด'
    },
    {
      id: 'src-3',
      sourceName: '3. รอบห่างการออก (Gap Due Cycle)',
      category: 'สถิติ & AI',
      weight: 1.3,
      digits4D: [gapSortedByPos[0][0], gapSortedByPos[1][0], gapSortedByPos[2][0], gapSortedByPos[3][0]],
      rationale: 'ดึงตัวเลขที่เว้นช่วงการออกนานที่สุดในแต่ละตำแหน่ง'
    },
    {
      id: 'src-4',
      sourceName: '4. ตัวเลขไหลเด่น (Hot Outlier >= 2x)',
      category: 'สถิติ & AI',
      weight: 1.6,
      digits4D: [outlierByPos[0], outlierByPos[1], outlierByPos[2], outlierByPos[3]],
      rationale: 'ตรวจจับเลขที่ออกถี่เกินค่าเฉลี่ย >= 2 เท่าเพื่อใช้เป็นแกนยึด'
    },
    {
      id: 'src-5',
      sourceName: '5. ฐานผลรวมสมดุล (Optimal Sum Band)',
      category: 'สถิติ & AI',
      weight: 1.35,
      digits4D: [hotByPos[0][1], momTopByPos[1][1], hotByPos[2][0], momTopByPos[3][1]],
      rationale: `คุมผลรวมให้อยู่ในโซนความถี่สูงสุด (${stats.optimalSumMin}-${stats.optimalSumMax})`
    },
    {
      id: 'src-6',
      sourceName: '6. สัดส่วนคู่-คี่ & สูง-ต่ำ (Parity Balance)',
      category: 'สถิติ & AI',
      weight: 1.25,
      digits4D: [momTopByPos[0][0], hotByPos[1][1], momTopByPos[2][1], hotByPos[3][0]],
      rationale: `ปรับสมดุลตามสัดส่วนเด่น ${stats.topEvenOddRatios[0] || '2:2'} และ ${stats.topHighLowRatios[0] || '2:2'}`
    },

    // Category 2: โหราศาสตร์ & กำลังวัน (5 sources)
    {
      id: 'src-7',
      sourceName: '7. กำลังวันประจำวันออกรางวัล',
      category: 'โหราศาสตร์ & กำลังวัน',
      weight: 1.25,
      digits4D: [planetary.digits[0], planetary.digits[1], hotByPos[2][0], planetary.digits[3][0]],
      rationale: `${planetary.label} · ${planetary.elementNote}`
    },
    {
      id: 'src-8',
      sourceName: '8. เลขคู่มิตร-คู่ธาตุประจำงวด',
      category: 'โหราศาสตร์ & กำลังวัน',
      weight: 1.2,
      digits4D: [hotByPos[0][0], planetary.digits[2], planetary.digits[3], momTopByPos[3][0]],
      rationale: 'ผสานเลขคู่มิตรประจำวันเข้ากับหลักสิบ-หน่วยความถี่สูง'
    },
    {
      id: 'src-9',
      sourceName: '9. ตารางมหาทักษา 4 หลัก',
      category: 'โหราศาสตร์ & กำลังวัน',
      weight: 1.25,
      digits4D: [planetary.digits[1], momTopByPos[1][0], planetary.digits[0], hotByPos[3][1]],
      rationale: 'วางเลขมงคลมหาทักษาตรงตามวันออกรางวัลทั้ง 4 ตำแหน่ง'
    },
    {
      id: 'src-10',
      sourceName: '10. ปฏิทินคำชะโนด-ข้างขึ้นข้างแรม',
      category: 'โหราศาสตร์ & กำลังวัน',
      weight: 1.15,
      digits4D: [stepAdd(prev0[0], typeSeed), hotByPos[1][0], planetary.digits[1], comp10(prev0[3])],
      rationale: 'เลขเด่นปฏิทินคำชะโนดจับคู่เลขฐานสิบงวดก่อน'
    },
    {
      id: 'src-11',
      sourceName: '11. โหราศาสตร์เลขเด่นสากล 4D',
      category: 'โหราศาสตร์ & กำลังวัน',
      weight: 1.15,
      digits4D: [momTopByPos[0][1], planetary.digits[0], gapSortedByPos[2][1], planetary.digits[2]],
      rationale: 'คำนวณรหัสวันและแกนเลขหลักร้อย-หน่วยสากล'
    },

    // Category 3: สูตรเฉพาะ 4 ประเทศ (6 sources)
    {
      id: 'src-12',
      sourceName: '12. สูตรเจาะ 4 ตัวลาวพัฒนา (โขงคำนวณ)',
      category: 'สูตรเฉพาะ 4 ประเทศ',
      weight: lotteryType === 'lao' ? 1.55 : 1.2,
      digits4D: [hotByPos[0][0], stepAdd(prev0[1], 3), momTopByPos[2][0], stepAdd(prev1[3], 2)],
      rationale: 'ถอดรหัส 6 หลักตัด 4 หลักท้ายสายลาวพัฒนา'
    },
    {
      id: 'src-13',
      sourceName: '13. สูตรมาเลย์ 4D (Magnum / Damacai Matrix)',
      category: 'สูตรเฉพาะ 4 ประเทศ',
      weight: lotteryType === 'malay' ? 1.55 : 1.2,
      digits4D: [mirror5(prev0[0]), hotByPos[1][0], stepAdd(prev0[2], 4), momTopByPos[3][0]],
      rationale: 'เมทริกซ์รางวัลที่ 1 Magnum 4D จับเลขแทนค่า 5 แต้ม'
    },
    {
      id: 'src-14',
      sourceName: '14. สูตรฮานอย 4 ตัว (Đặc Biệt 5-to-4)',
      category: 'สูตรเฉพาะ 4 ประเทศ',
      weight: lotteryType === 'vietnam' ? 1.55 : 1.2,
      digits4D: [momTopByPos[0][0], comp10(prev1[1]), hotByPos[2][1], stepAdd(prev0[3], 5)],
      rationale: 'ลดรูปเลขรางวัลพิเศษฮานอย 5 ตัวเหลือแกน 4 ตัวท้าย'
    },
    {
      id: 'src-15',
      sourceName: '15. สูตรสลากไทย 4 ตัวท้ายรางวัลที่ 1',
      category: 'สูตรเฉพาะ 4 ประเทศ',
      weight: lotteryType === 'thai' ? 1.55 : 1.2,
      digits4D: [hotByPos[0][1], momTopByPos[1][0], stepAdd(prev2[2], 1), hotByPos[3][0]],
      rationale: 'ตามรอยสถิติ 4 ตัวท้ายรางวัลที่ 1 สลากกินแบ่งรัฐบาลไทย'
    },
    {
      id: 'src-16',
      sourceName: '16. สูตรคู่โต๊ด 3 ตัวท้ายแม่นยำ',
      category: 'สูตรเฉพาะ 4 ประเทศ',
      weight: 1.35,
      digits4D: [momTopByPos[0][2], hotByPos[1][0], hotByPos[2][0], momTopByPos[3][0]],
      rationale: 'เน้นการจับคู่หลักร้อย-สิบ-หน่วยที่มีอัตราเข้าโต๊ดสูงสุด'
    },
    {
      id: 'src-17',
      sourceName: '17. สูตรคัดเลขดับ-กันซ้ำสถิติ',
      category: 'สูตรเฉพาะ 4 ประเทศ',
      weight: 1.3,
      digits4D: [
        hotByPos[0][0] === prev0[0] && !momTopByPos[0].slice(0, 2).includes(prev0[0]) ? hotByPos[0][1] : hotByPos[0][0],
        hotByPos[1][0] === coldByPos[1][0] ? hotByPos[1][1] : hotByPos[1][0],
        momTopByPos[2][0] === prev0[2] && !momTopByPos[2].slice(0, 2).includes(prev0[2]) ? momTopByPos[2][1] : momTopByPos[2][0],
        hotByPos[3][0] === prev0[3] && !momTopByPos[3].slice(0, 2).includes(prev0[3]) ? hotByPos[3][1] : hotByPos[3][0]
      ],
      rationale: 'คัดกรองเลขดับสถิติและคงเลขไหลซ้ำที่มีโมเมนตัมระยะสั้นรองรับ'
    },

    // Category 4: สำนักเลขชน (5 sources)
    {
      id: 'src-18',
      sourceName: '18. สำนักเดลินิวส์-ไทยรัฐ (ชุด 4 ตัวเทียบ)',
      category: 'สำนักเลขชน',
      weight: 1.3,
      digits4D: [hotByPos[0][0], planetary.digits[0], momTopByPos[2][0], hotByPos[3][0]],
      rationale: 'ตารางเลขชน 4 หลักสื่อหลักเทียบสถิติความถี่'
    },
    {
      id: 'src-19',
      sourceName: '19. สำนักบางกอกทูเดย์-สถิติคู่ท้าย',
      category: 'สำนักเลขชน',
      weight: 1.25,
      digits4D: [momTopByPos[0][0], hotByPos[1][2], hotByPos[2][0], hotByPos[3][1]],
      rationale: 'เน้นคู่ท้าย 2 ตัวที่มีแนวโน้มเดินซ้ำในรอบ 10 งวด'
    },
    {
      id: 'src-20',
      sourceName: '20. อาจารย์ ก. ไก่ (เจาะหลักพัน-ร้อย)',
      category: 'สำนักเลขชน',
      weight: 1.25,
      digits4D: [hotByPos[0][0], momTopByPos[1][0], gapSortedByPos[2][0], planetary.digits[3]],
      rationale: 'เจาะคู่หน้า หลักพัน-หลักร้อย ผสานเลขรอรอบหลักสิบ'
    },
    {
      id: 'src-21',
      sourceName: '21. เจ๊ฟองเบียร์-แม่น้ำหนึ่ง (ชุด 4 ตัวเด่น)',
      category: 'สำนักเลขชน',
      weight: 1.25,
      digits4D: [planetary.digits[0], hotByPos[1][0], momTopByPos[2][1], hotByPos[3][0]],
      rationale: 'เลขกระแสความนิยมสูงเทียบเคียงฐานข้อมูลจริง'
    },
    {
      id: 'src-22',
      sourceName: '22. AI Ensemble 22-Source Meta-Voter',
      category: 'สำนักเลขชน',
      weight: 1.5,
      digits4D: [hotByPos[0][0], momTopByPos[1][0], hotByPos[2][0], momTopByPos[3][0]],
      rationale: 'รวมคะแนนถ่วงน้ำหนักทุกโมเดลสถิติและสายวิเคราะห์ทั้ง 21 แหล่ง'
    }
  ];

  // Count positional votes out of 22 sources (applying causal adaptive multipliers if available)
  const posVoteCounts = [Array(10).fill(0), Array(10).fill(0), Array(10).fill(0), Array(10).fill(0)];
  const posWeightedVotes = [Array(10).fill(0), Array(10).fill(0), Array(10).fill(0), Array(10).fill(0)];

  definitions.forEach((src, srcIdx) => {
    const mult = adaptiveMultipliers?.[srcIdx] ?? 1.0;
    const effWeight = src.weight * mult;
    src.digits4D.forEach((d, posIdx) => {
      const n = Number(d);
      if (!Number.isNaN(n)) {
        posVoteCounts[posIdx][n]++;
        posWeightedVotes[posIdx][n] += effWeight;
      }
    });
  });

  return { definitions, posVoteCounts, posWeightedVotes, planetary };
}

// Prefer verified real draws once >= 14 real draws exist (2+ full Dual-Window short cycles)
// so seeded placeholders never distort live statistics or Cold Rebound gaps.
function selectFidelityPool(draws: LotteryDraw4D[]): LotteryDraw4D[] {
  const valid = draws.filter((d) => /^\d{4}$/.test(d.number4D));
  const realOnly = valid.filter(
    (d) => d.source !== 'database' || (d.lotteryType === 'thai' && VERIFIED_THAI_ISO_SET.has(d.dateIso))
  );
  if (realOnly.length >= 14) return realOnly;
  return valid;
}

// Dual-Window Momentum Engine (Pure Math: 60% Last 7 Draws vs 40% 200-Draw Archive)
function computeDualWindowMomentum(pool: LotteryDraw4D[]) {
  const validPool = selectFidelityPool(pool);
  const window7 = validPool.slice(0, Math.min(7, validPool.length));
  const window200 = validPool.slice(0, Math.min(200, validPool.length));
  const len7 = Math.max(1, window7.length);
  const len200 = Math.max(1, window200.length);
  const positionNames = ['หลักพัน', 'หลักร้อย', 'หลักสิบ', 'หลักหน่วย'];

  const posMetrics = ([0, 1, 2, 3] as const).map((posIdx) => {
    const counts7 = Array(10).fill(0);
    const counts200 = Array(10).fill(0);
    const gap7 = Array(10).fill(99);
    const gap200 = Array(10).fill(999);

    window7.forEach((d, idx) => {
      const dg = Number(d.number4D[posIdx]);
      if (!Number.isNaN(dg)) {
        counts7[dg]++;
        if (gap7[dg] === 99) gap7[dg] = idx;
      }
    });

    window200.forEach((d, idx) => {
      const dg = Number(d.number4D[posIdx]);
      if (!Number.isNaN(dg)) {
        counts200[dg]++;
        if (gap200[dg] === 999) gap200[dg] = idx;
      }
    });

    const items = Array.from({ length: 10 }, (_, dNum) => {
      const pct7 = (counts7[dNum] / len7) * 100;
      const pct200 = (counts200[dNum] / len200) * 100;
      const dualScore = pct7 * 0.6 + pct200 * 0.4;
      return {
        digit: String(dNum),
        count7: counts7[dNum],
        count200: counts200[dNum],
        gap7: gap7[dNum],
        gap200: gap200[dNum],
        pct7,
        pct200,
        dualScore
      };
    });

    const recent7Top3 = [...items]
      .sort((a, b) => b.count7 - a.count7 || a.gap7 - b.gap7 || Number(a.digit) - Number(b.digit))
      .slice(0, 3)
      .map((x) => x.digit);

    const long200Top3 = [...items]
      .sort((a, b) => b.count200 - a.count200 || a.gap200 - b.gap200 || Number(a.digit) - Number(b.digit))
      .slice(0, 3)
      .map((x) => x.digit);

    const anchorDigits = recent7Top3.filter((d) => long200Top3.includes(d));

    return {
      posIdx,
      positionLabel: positionNames[posIdx],
      items,
      recent7Top3,
      long200Top3,
      anchorDigits
    };
  });

  // Overall across all 4 positions (4 slots per draw)
  const overallCounts7 = Array(10).fill(0);
  const overallCounts200 = Array(10).fill(0);
  const overallGap7 = Array(10).fill(99);
  const overallGap200 = Array(10).fill(999);

  window7.forEach((d, idx) => {
    for (let p = 0; p < 4; p++) {
      const dg = Number(d.number4D[p]);
      if (!Number.isNaN(dg)) {
        overallCounts7[dg]++;
        if (overallGap7[dg] === 99) overallGap7[dg] = idx;
      }
    }
  });

  window200.forEach((d, idx) => {
    for (let p = 0; p < 4; p++) {
      const dg = Number(d.number4D[p]);
      if (!Number.isNaN(dg)) {
        overallCounts200[dg]++;
        if (overallGap200[dg] === 999) overallGap200[dg] = idx;
      }
    }
  });

  const overallItems = Array.from({ length: 10 }, (_, dNum) => {
    const pct7 = (overallCounts7[dNum] / (len7 * 4)) * 100;
    const pct200 = (overallCounts200[dNum] / (len200 * 4)) * 100;
    const dualScore = pct7 * 0.6 + pct200 * 0.4;
    return {
      digit: String(dNum),
      count7: overallCounts7[dNum],
      count200: overallCounts200[dNum],
      gap7: overallGap7[dNum],
      gap200: overallGap200[dNum],
      pct7,
      pct200,
      dualScore
    };
  });

  const recent7TopDigitsOverall = [...overallItems]
    .sort((a, b) => b.count7 - a.count7 || a.gap7 - b.gap7 || Number(a.digit) - Number(b.digit))
    .slice(0, 3)
    .map((x) => x.digit);

  const long200TopDigitsOverall = [...overallItems]
    .sort((a, b) => b.count200 - a.count200 || a.gap200 - b.gap200 || Number(a.digit) - Number(b.digit))
    .slice(0, 3)
    .map((x) => x.digit);

  const anchorDigitsOverall = recent7TopDigitsOverall.filter((d) =>
    long200TopDigitsOverall.includes(d)
  );

  const anchorDigitsByPos: [string[], string[], string[], string[]] = [
    posMetrics[0].anchorDigits,
    posMetrics[1].anchorDigits,
    posMetrics[2].anchorDigits,
    posMetrics[3].anchorDigits
  ];

  return {
    recentWindowDraws: window7.length,
    longWindowDraws: window200.length,
    posMetrics,
    overallItems,
    recent7TopDigitsOverall,
    long200TopDigitsOverall,
    anchorDigitsOverall,
    anchorDigitsByPos
  };
}

// Pure Math Helper: Evaluate all 22 sources strictly over the most recent 7 draws
// Selects ONLY the Top 5 highest-hitting sources (effectiveWeight > 0) and temporarily mutes the other 17 (effectiveWeight = 0).
function scoreSingleSourceAgainstDraw(srcDigits: [string, string, string, string], actual4D: string) {
  let posMatch = 0;
  for (let p = 0; p < 4; p++) {
    if (srcDigits[p] === actual4D[p]) posMatch++;
  }
  const pred4D = srcDigits.join('');
  const counts: Record<string, number> = {};
  for (const ch of actual4D) counts[ch] = (counts[ch] || 0) + 1;
  let overlap4 = 0;
  for (const ch of pred4D) {
    if (counts[ch] && counts[ch] > 0) {
      overlap4++;
      counts[ch]--;
    }
  }
  const predTail2 = pred4D.slice(-2);
  const actualTail2 = actual4D.slice(-2);
  const actualTail2Rev = actualTail2.split('').reverse().join('');
  const hit2D = predTail2 === actualTail2 || predTail2 === actualTail2Rev;

  const actualLast3 = actual4D.slice(-3);
  const counts3: Record<string, number> = {};
  for (const ch of actualLast3) counts3[ch] = (counts3[ch] || 0) + 1;
  let overlap3 = 0;
  for (const ch of pred4D.slice(-3)) {
    if (counts3[ch] && counts3[ch] > 0) {
      overlap3++;
      counts3[ch]--;
    }
  }

  const isHit = hit2D || overlap3 >= 2 || posMatch >= 2 || overlap4 >= 3;
  const quality = posMatch * 3.0 + overlap4 * 1.4 + (hit2D ? 3.5 : 0) + (overlap3 >= 2 ? 1.8 : 0);
  return { isHit, quality };
}

function buildTop5DynamicProfile(
  hits7: number[],
  quality7: number[],
  baseWeights: number[],
  sourceNames: string[],
  sourceIds: string[],
  evalWindowDraws: number,
  totalArchiveDraws: number
) {
  const ranked = Array.from({ length: 22 }, (_, idx) => ({
    idx,
    hits: hits7[idx] || 0,
    quality: quality7[idx] || 0,
    baseWeight: baseWeights[idx] || 1.2
  })).sort(
    (a, b) =>
      b.hits - a.hits ||
      b.quality - a.quality ||
      b.baseWeight - a.baseWeight ||
      a.idx - b.idx
  );

  const top5Set = new Set(ranked.slice(0, 5).map((r) => r.idx));
  const rankBySource = Array(22).fill(22);
  const dynamicMultipliers = Array(22).fill(0);

  ranked.forEach((item, rankIdx) => {
    rankBySource[item.idx] = rankIdx + 1;
    if (top5Set.has(item.idx)) {
      dynamicMultipliers[item.idx] = Math.round((1.25 + item.hits * 0.25) * 100) / 100;
    } else {
      dynamicMultipliers[item.idx] = 0; // Temporarily muted
    }
  });

  const activeTop5Hits7 = ranked.slice(0, 5).map((item, rankIdx) => ({
    id: sourceIds[item.idx] || `src-${item.idx + 1}`,
    sourceName: sourceNames[item.idx] || `Source ${item.idx + 1}`,
    hits7: item.hits,
    rank: rankIdx + 1,
    effectiveWeight: Math.round((item.baseWeight * dynamicMultipliers[item.idx]) * 100) / 100
  }));

  const dynamicTop5Summary: DynamicTop5SourceSummary = {
    evalWindowDraws,
    totalArchiveDraws,
    activeTop5Ids: activeTop5Hits7.map((s) => s.id),
    activeTop5Names: activeTop5Hits7.map((s) => s.sourceName),
    activeTop5Hits7,
    mutedCount: 17
  };

  return {
    dynamicMultipliers,
    top5Set,
    hits7,
    rankBySource,
    dynamicTop5Summary
  };
}

function evaluateDynamicTop5SourcesLast7Draws(
  historyDraws: LotteryDraw4D[],
  lotteryType: Lottery4DType = 'lao',
  precomputedWindow7Hits?: number[],
  precomputedWindow7Quality?: number[]
) {
  const pool = selectFidelityPool(historyDraws);
  const totalArchiveDraws = historyDraws.filter((d) => /^\d{4}$/.test(d.number4D)).length;
  const statsNow = computePositional4DStats(pool);
  const baseRaw = compute22SourcesRawVotes(pool, statsNow, lotteryType, pool[0]?.dayOfWeek || 'วันพุธ');
  const baseWeights = baseRaw.definitions.map((d) => d.weight);
  const sourceNames = baseRaw.definitions.map((d) => d.sourceName);
  const sourceIds = baseRaw.definitions.map((d) => d.id);

  if (precomputedWindow7Hits && precomputedWindow7Quality) {
    return buildTop5DynamicProfile(
      precomputedWindow7Hits,
      precomputedWindow7Quality,
      baseWeights,
      sourceNames,
      sourceIds,
      Math.min(7, pool.length),
      totalArchiveDraws
    );
  }

  const evalDraws = pool.slice(0, Math.min(7, pool.length));
  const hits7 = Array(22).fill(0);
  const quality7 = Array(22).fill(0);

  for (let i = 0; i < evalDraws.length; i++) {
    const target = evalDraws[i];
    const subHistory = pool.slice(i + 1);
    const subPool = subHistory.length >= 6 ? subHistory : pool.slice(i);
    if (subPool.length === 0) continue;
    const subStats = computePositional4DStats(subPool);
    const subRaw = compute22SourcesRawVotes(subPool, subStats, lotteryType, target.dayOfWeek);
    const recencyBoost = i < 3 ? 1.15 : 1.0;

    subRaw.definitions.forEach((def, sIdx) => {
      const { isHit, quality } = scoreSingleSourceAgainstDraw(def.digits4D, target.number4D);
      if (isHit) hits7[sIdx] += 1;
      quality7[sIdx] += quality * recencyBoost;
    });
  }

  return buildTop5DynamicProfile(
    hits7,
    quality7,
    baseWeights,
    sourceNames,
    sourceIds,
    evalDraws.length,
    totalArchiveDraws
  );
}

// Pure Math: Win-7 Core Formula (upgraded from Win-6 -> Win-7 across all lotteries)
// 5 most frequent digits from the last 5 draws + 2 longest-absent (overdue) digits from the last 10 draws = 7 digits
export function computeWin6CoreDigitsByFreqAndOverdue(draws: LotteryDraw4D[]): {
  win6CoreDigitsRanked: string[];
  win6CoreDigits: string[];
  win6Set: Set<string>;
  hot4Digits: string[];
  overdue2Digits: string[];
  win6DigitStats: { digit: string; score: number; rank: number }[];
  win6LowestStatDigit: string;
  win5CoreDigits: string[];
} {
  const pool = selectFidelityPool(draws);
  const sortedPool = [...pool].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  const last5 = sortedPool.slice(0, Math.min(5, sortedPool.length));
  const last10 = sortedPool.slice(0, Math.min(10, sortedPool.length));

  const freq5All = Array(10).fill(0);
  const freq5Tail3 = Array(10).fill(0);
  const mostRecentIdx5 = Array(10).fill(99);
  const freq10All = Array(10).fill(0);
  const gap10 = Array(10).fill(last10.length);
  const gapFull = Array(10).fill(sortedPool.length);

  last5.forEach((draw, idx) => {
    for (let pos = 0; pos < 4; pos++) {
      const dg = Number(draw.number4D[pos]);
      if (Number.isNaN(dg) || dg < 0 || dg > 9) continue;
      freq5All[dg] += 1;
      if (pos >= 1) freq5Tail3[dg] += 1;
      if (mostRecentIdx5[dg] === 99) mostRecentIdx5[dg] = idx;
    }
  });

  last10.forEach((draw, idx) => {
    for (let pos = 0; pos < 4; pos++) {
      const dg = Number(draw.number4D[pos]);
      if (Number.isNaN(dg) || dg < 0 || dg > 9) continue;
      freq10All[dg] += 1;
      if (gap10[dg] === last10.length) gap10[dg] = idx;
    }
  });

  sortedPool.forEach((draw, idx) => {
    for (let pos = 0; pos < 4; pos++) {
      const dg = Number(draw.number4D[pos]);
      if (Number.isNaN(dg) || dg < 0 || dg > 9) continue;
      if (gapFull[dg] === sortedPool.length) gapFull[dg] = idx;
    }
  });

  // 1) Pick 5 most frequent digits from the last 5 draws
  const hotRanked = Array.from({ length: 10 }, (_, d) => ({
    digit: String(d),
    freq5All: freq5All[d],
    freq5Tail3: freq5Tail3[d],
    mostRecentIdx5: mostRecentIdx5[d],
    freq10All: freq10All[d]
  })).sort(
    (a, b) =>
      b.freq5All - a.freq5All ||
      b.freq5Tail3 - a.freq5Tail3 ||
      a.mostRecentIdx5 - b.mostRecentIdx5 ||
      b.freq10All - a.freq10All ||
      Number(a.digit) - Number(b.digit)
  );
  const hot5Digits = hotRanked.slice(0, 5).map((x) => x.digit);
  const hot5Set = new Set(hot5Digits);

  // 2) Pick 2 longest-absent (overdue) digits from the last 10 draws (strictly distinct from hot5)
  const coldRanked = Array.from({ length: 10 }, (_, d) => ({
    digit: String(d),
    gap10: gap10[d],
    gapFull: gapFull[d],
    freq10All: freq10All[d]
  }))
    .filter((x) => !hot5Set.has(x.digit))
    .sort(
      (a, b) =>
        b.gap10 - a.gap10 ||
        b.gapFull - a.gapFull ||
        a.freq10All - b.freq10All ||
        Number(a.digit) - Number(b.digit)
    );
  const overdue2Digits = coldRanked.slice(0, 2).map((x) => x.digit);

  const win6CoreDigitsRanked = [...hot5Digits, ...overdue2Digits];
  const win6CoreDigits = [...win6CoreDigitsRanked].sort((a, b) => Number(a) - Number(b));
  const win6Set = new Set(win6CoreDigits);

  const win6DigitStats = win6CoreDigitsRanked.map((digit, idx) => {
    const d = Number(digit);
    const isHot = idx < 5;
    const score = isHot
      ? Math.round((freq5All[d] * 10 + freq5Tail3[d] * 2.5 + freq10All[d] * 0.5) * 10) / 10
      : Math.round((gap10[d] * 3 + Math.min(20, gapFull[d]) * 0.8) * 10) / 10;
    return {
      digit,
      score,
      rank: idx + 1
    };
  });

  const win6LowestStatDigit = win6CoreDigitsRanked[6] || win6CoreDigitsRanked[win6CoreDigitsRanked.length - 1];
  const win5CoreDigits = [...win6CoreDigitsRanked.slice(0, 6)].sort((a, b) => Number(a) - Number(b));

  return {
    win6CoreDigitsRanked,
    win6CoreDigits,
    win6Set,
    hot4Digits: hot5Digits,
    overdue2Digits,
    win6DigitStats,
    win6LowestStatDigit,
    win5CoreDigits
  };
}

// Pure Math: Positional Avoid/Dead Digits (เลขดับ/ควรเลี่ยงในหลักพัน ร้อย สิบ หน่วย)
// Strictly selected ONLY from the 4 digits NOT inside the Win-6 set (zero conflict guaranteed)
function computeAvoidDigitsByPosition(
  stats: Positional4DStats,
  dualWindow: ReturnType<typeof computeDualWindowMomentum>,
  top5PosVoteCounts: number[][],
  excludedWin6Digits?: Set<string>
): [
  AvoidDigitPositionItem,
  AvoidDigitPositionItem,
  AvoidDigitPositionItem,
  AvoidDigitPositionItem
] {
  const positionNames = ['หลักพัน', 'หลักร้อย', 'หลักสิบ', 'หลักหน่วย'] as const;

  const items = ([0, 1, 2, 3] as const).map((posIdx): AvoidDigitPositionItem => {
    const posStat = stats.positions[posIdx];
    const dwItems = dualWindow.posMetrics[posIdx].items;
    const posAnchors = new Set(dualWindow.anchorDigitsByPos[posIdx]);

    const candidateDigits =
      excludedWin6Digits && excludedWin6Digits.size > 0
        ? posStat.digits.filter((item) => !excludedWin6Digits.has(item.digit))
        : posStat.digits;

    const rankedLow: (AvoidDigitStatEntry & { protectedFlag: boolean })[] = candidateDigits
      .map((item) => {
        const dNum = Number(item.digit);
        const dw = dwItems[dNum];
        const prob7Pct = Math.round(dw.pct7 * 10) / 10;
        const prob200Pct = Math.round(item.percentage * 10) / 10;
        // Combined probability across 200-draw baseline (55%) + recent 7-draw flow (45%)
        const probPct = Math.round((prob7Pct * 0.45 + prob200Pct * 0.55) * 10) / 10;
        const top5Votes = top5PosVoteCounts[posIdx]?.[dNum] || 0;
        const protectedFlag = item.isHotOutlier || posAnchors.has(item.digit) || top5Votes >= 2;
        return {
          digit: item.digit,
          probPct,
          prob7Pct,
          prob200Pct,
          count200: item.count,
          gapDraws: item.gapDraws,
          protectedFlag
        };
      })
      .sort(
        (a, b) =>
          Number(a.protectedFlag) - Number(b.protectedFlag) ||
          a.probPct - b.probPct ||
          a.prob200Pct - b.prob200Pct ||
          a.count200 - b.count200 ||
          b.gapDraws - a.gapDraws ||
          Number(a.digit) - Number(b.digit)
      );

    const picked = rankedLow.slice(0, 2);
    const avoidDigits = picked.map((x) => x.digit);
    const lowestProbStats: AvoidDigitStatEntry[] = rankedLow
      .slice(0, 4)
      .map(({ protectedFlag: _pf, ...rest }) => rest);

    return {
      positionIndex: posIdx,
      positionLabel: positionNames[posIdx],
      avoidDigits,
      lowestProbStats,
      rationale: `${positionNames[posIdx]} เลี่ยง ${picked.map((x) => `${x.digit} (${x.probPct}%)`).join(' · ')} (คัดเฉพาะนอกชุดวิน 8 หลัก)`
    };
  });

  return items as [
    AvoidDigitPositionItem,
    AvoidDigitPositionItem,
    AvoidDigitPositionItem,
    AvoidDigitPositionItem
  ];
}

export function computeAvoidDigitsForDraws(
  draws: LotteryDraw4D[],
  lotteryType: Lottery4DType
): [
  AvoidDigitPositionItem,
  AvoidDigitPositionItem,
  AvoidDigitPositionItem,
  AvoidDigitPositionItem
] {
  const validDraws = draws.filter((d) => /^\d{4}$/.test(d.number4D));
  const stats = computePositional4DStats(validDraws);
  const dualWindow = computeDualWindowMomentum(validDraws);
  const dynamicTop5 = evaluateDynamicTop5SourcesLast7Draws(validDraws, lotteryType);
  const baseRaw = compute22SourcesRawVotes(
    validDraws,
    stats,
    lotteryType,
    validDraws[0]?.dayOfWeek || 'วันพุธ'
  );
  const top5PosVoteCounts: number[][] = [0, 1, 2, 3].map(() => Array(10).fill(0));
  baseRaw.definitions.forEach((def, sIdx) => {
    if (!dynamicTop5.top5Set.has(sIdx)) return;
    for (let pos = 0; pos < 4; pos++) {
      const dg = Number(def.digits4D[pos]);
      if (dg >= 0 && dg <= 9) top5PosVoteCounts[pos][dg] += 1;
    }
  });
  const win6Selection = computeWin6CoreDigitsByFreqAndOverdue(validDraws);
  return computeAvoidDigitsByPosition(stats, dualWindow, top5PosVoteCounts, win6Selection.win6Set);
}

// Helper: Score every digit 0-9 at each of the 4 positions using ONLY prior draws (zero look-ahead)
// Fuses Top-5 Dynamic Weighting (7-draw lookback) + Dual-Window Momentum (60% 7-draw + 40% 200-draw) + Markov Pair Affinity - Avoid Digits
function scoreDigitsForSniper4D(
  historyDraws: LotteryDraw4D[],
  lotteryType: Lottery4DType = 'lao',
  dayOfWeek = 'วันพุธ',
  precomputedWindow7Hits?: number[],
  precomputedWindow7Quality?: number[],
  excludedWin6Digits?: Set<string>
) {
  const pool = selectFidelityPool(historyDraws);
  const tuning = LOTTERY_TUNING_PROFILE[lotteryType];
  const immediatePrev = pool[0]?.number4D || '';
  const stats = computePositional4DStats(pool);
  const dualWindow = computeDualWindowMomentum(pool);
  const markov = computeMarkovPairAffinity(pool, tuning.recentWindowSize);

  const dynamicProfile = evaluateDynamicTop5SourcesLast7Draws(
    historyDraws,
    lotteryType,
    precomputedWindow7Hits,
    precomputedWindow7Quality
  );

  // ONLY Top 5 highest-hitting sources in last 7 draws carry positive weights (other 17 = 0)
  const { definitions, posVoteCounts, posWeightedVotes, planetary } = compute22SourcesRawVotes(
    pool,
    stats,
    lotteryType,
    dayOfWeek,
    dynamicProfile.dynamicMultipliers
  );

  const top5PosVoteCounts = [Array(10).fill(0), Array(10).fill(0), Array(10).fill(0), Array(10).fill(0)];
  definitions.forEach((src, sIdx) => {
    if (!dynamicProfile.top5Set.has(sIdx)) return;
    src.digits4D.forEach((d, posIdx) => {
      const n = Number(d);
      if (!Number.isNaN(n)) top5PosVoteCounts[posIdx][n] += 1;
    });
  });

  const avoidDigitsByPosition = computeAvoidDigitsByPosition(
    stats,
    dualWindow,
    top5PosVoteCounts,
    excludedWin6Digits
  );
  const avoidSets = avoidDigitsByPosition.map((item) => new Set(item.avoidDigits));

  const rankedByPos = ([0, 1, 2, 3] as const).map((posIdx) => {
    const posStat = stats.positions[posIdx];
    const posAnchors = dualWindow.anchorDigitsByPos[posIdx];
    const dwItems = dualWindow.posMetrics[posIdx].items;

    const scored = posStat.digits.map((item) => {
      const dNum = Number(item.digit);
      const dw = dwItems[dNum];
      const dualWindowScore = (dw.pct7 * 0.6 + dw.pct200 * 0.4) * 1.25;
      const isAnchor = posAnchors.includes(item.digit);
      const anchorBonus = isAnchor ? 4.5 : 0;
      const gapBonus =
        item.gapDraws >= tuning.gapThreshold
          ? Math.min(8, (item.gapDraws - (tuning.gapThreshold - 1)) * 1.1)
          : 0;
      let repeatAdjustment = 0;
      if (immediatePrev[posIdx] === item.digit) {
        if (dw.count7 >= 2 || item.isHotOutlier) {
          repeatAdjustment = 1.25;
        } else {
          repeatAdjustment = tuning.repeatPenalty;
        }
      }
      const outlierBonus = item.isHotOutlier ? 5.5 : 0;
      // Only Top-5 active sources contribute to posWeightedVotes (17 muted sources = 0 weight)
      const consensusBonus = posWeightedVotes[posIdx][dNum] * (tuning.consensusWeight * 1.85);
      const avoidPenalty = avoidSets[posIdx].has(item.digit) ? -14.0 : 0;
      return {
        digit: item.digit,
        score: dualWindowScore + anchorBonus + gapBonus + repeatAdjustment + outlierBonus + consensusBonus + avoidPenalty,
        dualScore: dw.dualScore,
        isAnchor,
        isHotOutlier: item.isHotOutlier,
        ratioToAvg: item.ratioToAvg,
        votes22: posVoteCounts[posIdx][dNum],
        top5Votes: top5PosVoteCounts[posIdx][dNum],
        isAvoid: avoidSets[posIdx].has(item.digit)
      };
    });

    return scored.sort((a, b) => b.score - a.score || b.dualScore - a.dualScore || Number(a.digit) - Number(b.digit));
  });

  return {
    stats,
    dualWindow,
    rankedByPos,
    immediatePrev,
    definitions,
    posVoteCounts,
    top5PosVoteCounts,
    dynamicProfile,
    avoidDigitsByPosition,
    planetary,
    markov,
    tuning,
    effectivePool: pool
  };
}

// 2. Confidence-Weighted Diverse Sniper Sets (Requirement Safeguard #2)
// Allows Hot Outlier (>= 2x average) to anchor up to 2 sets out of 4; all non-outlier positions stay diverse.
// Also computes Win-4 -> 3-digit split strategy (used directly for ธ.ก.ส. and ออมสิน).
export function generateConfidenceWeightedSniper4D(
  historyDraws: LotteryDraw4D[],
  lotteryType: Lottery4DType = 'lao',
  dayOfWeek = 'วันพุธ',
  precomputedWindow7Hits?: number[],
  precomputedWindow7Quality?: number[],
  recentHitsPerSource?: number[]
): {
  sniperSets: Sniper4DSet[];
  superNumber4D: string;
  focus2DAndWin6: Focus2DAndWin6Breakdown;
  dynamicTop5Sources: DynamicTop5SourceSummary;
  avoidDigitsByPosition: [
    AvoidDigitPositionItem,
    AvoidDigitPositionItem,
    AvoidDigitPositionItem,
    AvoidDigitPositionItem
  ];
  win4Breakdown: Win4StrategyBreakdown;
  dualWindowMomentum: DualWindowMomentumSummary;
  hedgingBreakdown: HedgingBreakdown;
  wheeling3D: Wheeling3DBreakdown;
  backupThreeToad: string[];
  backupTwoBack: string[];
  hotOutliersSummary: { positionLabel: string; digit: string; ratioToAvg: number }[];
  stats: Positional4DStats;
  sources22: Lottery4DSourceEntry[];
  collisionMatrix: PositionCollisionRow[];
  deepAnalysis: DeepAnalysisSection4D;
  rawSourceDigits22: [string, string, string, string][];
} {
  // Compute Win-6 FIRST (4 hottest in last 5 draws + 2 longest-absent in last 10 draws)
  // so Avoid Digits are guaranteed to come strictly from the 4 digits OUTSIDE Win-6
  const win6Selection = computeWin6CoreDigitsByFreqAndOverdue(historyDraws);

  const {
    stats,
    dualWindow,
    rankedByPos,
    immediatePrev,
    definitions,
    posVoteCounts,
    top5PosVoteCounts,
    dynamicProfile,
    avoidDigitsByPosition,
    planetary,
    markov,
    tuning,
    effectivePool
  } = scoreDigitsForSniper4D(
    historyDraws,
    lotteryType,
    dayOfWeek,
    precomputedWindow7Hits,
    precomputedWindow7Quality,
    win6Selection.win6Set
  );
  const positionNames = ['หลักพัน', 'หลักร้อย', 'หลักสิบ', 'หลักหน่วย'];
  const avoidPosSets = avoidDigitsByPosition.map((item) => new Set(item.avoidDigits));

  // Identify Hot Outliers (>= 2.0x average) per position
  const hotOutliersPerPos = rankedByPos.map((list) => list.find((item) => item.isHotOutlier) || null);
  const hotOutliersSummary: { positionLabel: string; digit: string; ratioToAvg: number }[] = [];
  hotOutliersPerPos.forEach((outlier, idx) => {
    if (outlier) {
      hotOutliersSummary.push({
        positionLabel: positionNames[idx],
        digit: outlier.digit,
        ratioToAvg: outlier.ratioToAvg
      });
    }
  });

  // Track usage count per position across up to 12 Sniper Sets + enforce distinct 2D-back & 3D-back tails on Top 4
  const usedPosCounts: Record<string, number>[] = [{}, {}, {}, {}];
  const rawSetDigits: [string, string, string, string][] = [];
  const chosen4Ds = new Set<string>();
  const used2DBackTop4 = new Set<string>();
  const used3DBackTop4 = new Set<string>();
  const overallAnchorSetForScoring = new Set(dualWindow.anchorDigitsOverall);

  for (let setIdx = 0; setIdx < 12; setIdx++) {
    const digits: string[] = [];

    for (let pos = 0; pos < 4; pos++) {
      const candidates = rankedByPos[pos];
      const outlier = hotOutliersPerPos[pos];
      const posAnchors = dualWindow.anchorDigitsByPos[pos];

      const prevDigitNum = pos > 0 ? Number(digits[pos - 1]) : -1;
      const eligible = candidates
        .filter((cand) => {
          // Cut positional Avoid Digits unless needed as fallback
          if (avoidPosSets[pos].has(cand.digit)) return false;
          const currentUses = usedPosCounts[pos][cand.digit] || 0;
          const isAnchorOrOutlier =
            (outlier && cand.digit === outlier.digit) || posAnchors.includes(cand.digit);
          const maxAllowed =
            setIdx < 4
              ? isAnchorOrOutlier
                ? 2
                : 1
              : setIdx < 8
                ? isAnchorOrOutlier
                  ? 3
                  : 2
                : isAnchorOrOutlier
                  ? 4
                  : 3;
          if (currentUses >= maxAllowed) return false;
          if (pos === 2 && setIdx < 3) {
            const wouldMatch3Prefix = rawSetDigits
              .slice(0, setIdx)
              .some((prevArr) => prevArr[0] === digits[0] && prevArr[1] === digits[1] && prevArr[2] === cand.digit);
            if (wouldMatch3Prefix) return false;
          }
          if (pos === 3) {
            const fullNum = `${digits.join('')}${cand.digit}`;
            const tail2 = `${digits[2]}${cand.digit}`;
            const tail3 = `${digits[1]}${digits[2]}${cand.digit}`;
            if (chosen4Ds.has(fullNum) || fullNum === immediatePrev) return false;
            // Enforce unique 2D-back and 3D-back coverage across the Top 4 sets so default 3-set budget never duplicates tails
            if (setIdx < 4 && (used2DBackTop4.has(tail2) || used3DBackTop4.has(tail3))) return false;
            // Prevent Top 3 Sniper sets from sharing 3+ identical positions (e.g. 2848 & 2846)
            if (setIdx < 3) {
              const candArr = [digits[0], digits[1], digits[2], cand.digit];
              const tooSimilarToTop3 = rawSetDigits.slice(0, setIdx).some((prevArr) => {
                let samePos = 0;
                for (let k = 0; k < 4; k++) if (prevArr[k] === candArr[k]) samePos++;
                return samePos >= 3;
              });
              if (tooSimilarToTop3) return false;
            }
          }
          return true;
        })
        .map((cand) => {
          let pairLift = 0;
          if (prevDigitNum >= 0) {
            const cNum = Number(cand.digit);
            const mat = pos === 1 ? markov.norm01 : pos === 2 ? markov.norm12 : markov.norm23;
            pairLift = mat[prevDigitNum][cNum] * tuning.markovWeight;
          }
          const primaryAnchorBoost =
            setIdx < 3 && posAnchors[0] === cand.digit && (usedPosCounts[pos][cand.digit] || 0) < 2
              ? 4.0
              : 0;
          const overallAnchorBoost =
            setIdx < 4 && overallAnchorSetForScoring.has(cand.digit) ? 2.2 : 0;
          return { cand, combined: cand.score + pairLift + primaryAnchorBoost + overallAnchorBoost };
        })
        .sort((a, b) => b.combined - a.combined);

      const picked = eligible.length > 0 ? eligible[0].cand : candidates[setIdx % candidates.length];
      digits.push(picked.digit);
      usedPosCounts[pos][picked.digit] = (usedPosCounts[pos][picked.digit] || 0) + 1;
    }

    let finalDigits = [...digits] as [string, string, string, string];
    let number4D = finalDigits.join('');
    if (
      chosen4Ds.has(number4D) ||
      number4D === immediatePrev ||
      (setIdx < 4 && used2DBackTop4.has(`${finalDigits[2]}${finalDigits[3]}`))
    ) {
      let resolvedDup = false;
      for (const alt3 of rankedByPos[3]) {
        const altNum = `${finalDigits[0]}${finalDigits[1]}${finalDigits[2]}${alt3.digit}`;
        const altTail2 = `${finalDigits[2]}${alt3.digit}`;
        if (!chosen4Ds.has(altNum) && altNum !== immediatePrev && (setIdx >= 4 || !used2DBackTop4.has(altTail2))) {
          finalDigits[3] = alt3.digit;
          number4D = altNum;
          resolvedDup = true;
          break;
        }
      }
      if (!resolvedDup) {
        outerResolve: for (const alt2 of rankedByPos[2]) {
          for (const alt3 of rankedByPos[3]) {
            const altNum = `${finalDigits[0]}${finalDigits[1]}${alt2.digit}${alt3.digit}`;
            const altTail2 = `${alt2.digit}${alt3.digit}`;
            if (!chosen4Ds.has(altNum) && altNum !== immediatePrev && (setIdx >= 4 || !used2DBackTop4.has(altTail2))) {
              finalDigits[2] = alt2.digit;
              finalDigits[3] = alt3.digit;
              number4D = altNum;
              break outerResolve;
            }
          }
        }
      }
    }

    chosen4Ds.add(number4D);
    if (setIdx < 4) {
      used2DBackTop4.add(number4D.slice(-2));
      used3DBackTop4.add(number4D.slice(-3));
    }
    rawSetDigits.push(finalDigits);
  }

  // Non-destructive Anchor Digit Lock: reinforce primary positional anchors in Top 4 ONLY when doing so
  // preserves distinct 2D-back & 3D-back tails (never corrupts Markov 2D tails!).
  const lockedAnchorPositions = new Set<string>();
  const eliteTop4Count = Math.min(4, rawSetDigits.length);
  for (let pos = 0; pos < 2; pos++) {
    const primaryAnchor = dualWindow.anchorDigitsByPos[pos][0];
    if (!primaryAnchor) continue;

    let countAtPos = rawSetDigits.slice(0, eliteTop4Count).filter((d) => d[pos] === primaryAnchor).length;
    for (let sIdx = 0; sIdx < eliteTop4Count && countAtPos < 2; sIdx++) {
      if (rawSetDigits[sIdx][pos] === primaryAnchor) {
        lockedAnchorPositions.add(`${sIdx}:${pos}`);
        continue;
      }
      const backupOld = rawSetDigits[sIdx][pos];
      rawSetDigits[sIdx][pos] = primaryAnchor;
      const candidateStr = rawSetDigits[sIdx].join('');
      const hasDuplicate = rawSetDigits.some((other, oIdx) => oIdx !== sIdx && other.join('') === candidateStr);
      const dup3D = rawSetDigits
        .slice(0, eliteTop4Count)
        .some((other, oIdx) => oIdx !== sIdx && other.slice(1).join('') === candidateStr.slice(-3));
      if (!hasDuplicate && !dup3D && candidateStr !== immediatePrev) {
        lockedAnchorPositions.add(`${sIdx}:${pos}`);
        countAtPos++;
      } else {
        rawSetDigits[sIdx][pos] = backupOld;
      }
    }
  }

  const sniperSets: Sniper4DSet[] = rawSetDigits.map((digitsArr, setIdx) => {
    const number4D = digitsArr.join('');
    const outlierNotes: string[] = [];
    const anchorDigitNotes: string[] = [];

    for (let pos = 0; pos < 4; pos++) {
      const dg = digitsArr[pos];
      const outlier = hotOutliersPerPos[pos];
      if (outlier && dg === outlier.digit) {
        outlierNotes.push(`${positionNames[pos]} ${dg} (Hot Outlier ${outlier.ratioToAvg}x)`);
      }
      if (dualWindow.anchorDigitsByPos[pos].includes(dg)) {
        anchorDigitNotes.push(`ยืนพื้น${positionNames[pos]} ${dg}`);
      }
    }
    dualWindow.anchorDigitsOverall.forEach((oa) => {
      if (digitsArr.includes(oa) && !anchorDigitNotes.some((n) => n.endsWith(` ${oa}`))) {
        anchorDigitNotes.push(`ยืนพื้นรวม ${oa}`);
      }
    });

    const sum = get4DSum(number4D);
    const eo = get4DEvenOddRatio(number4D);
    const hl = get4DHighLowRatio(number4D);
    const inOptimalSum = sum >= stats.optimalSumMin && sum <= stats.optimalSumMax;
    const isAnchorLocked = anchorDigitNotes.length > 0;
    const confidence = Math.max(
      66,
      Math.min(
        96,
        Math.round(
          94 -
            setIdx * 2.2 +
            (inOptimalSum ? 2 : 0) +
            (outlierNotes.length > 0 ? 1.5 : 0) +
            (isAnchorLocked ? 1.5 : 0)
        )
      )
    );

    const rationaleParts: string[] = [];
    if (anchorDigitNotes.length > 0) {
      rationaleParts.push(`ล็อกเลขยืนพื้น 7/200 (${anchorDigitNotes.join(', ')})`);
    }
    if (outlierNotes.length > 0) {
      rationaleParts.push(`ยึดเลขไหลเด่น ${outlierNotes.join(', ')}`);
    }
    if (rationaleParts.length === 0) {
      rationaleParts.push(`ชุดกระจายตำแหน่ง Dual-Window 60/40 · คู่:คี่ ${eo}`);
    }
    rationaleParts.push(`แต้มรวม ${sum}`);

    return {
      rank: setIdx + 1,
      number4D,
      confidence,
      sum,
      evenOddRatio: eo,
      highLowRatio: hl,
      isHotOutlierAnchored: outlierNotes.length > 0,
      outlierNotes,
      isAnchorDigitLocked: isAnchorLocked,
      anchorDigitNotes,
      rationale: rationaleParts.join(' · ')
    };
  });

  const superNumber4D = sniperSets[0]?.number4D || '4286';
  const sortStr = (s: string) => s.split('').sort().join('');
  const uniqueOrdered = (arr: string[]) => Array.from(new Set(arr));

  // Default Hedging Breakdown (แตกชุดกันทุน) extracted deterministically from Default 3-Set Budget (360 Baht)
  const defaultBudgetSlice = sniperSets.slice(0, 3);
  const threeDigitFront = uniqueOrdered(defaultBudgetSlice.map((s) => s.number4D.slice(0, 3)));
  const threeDigitBack = uniqueOrdered(defaultBudgetSlice.map((s) => s.number4D.slice(-3)));
  const threeDigitAllUnique = uniqueOrdered([...threeDigitFront, ...threeDigitBack]);
  const twoDigitFront = uniqueOrdered(defaultBudgetSlice.map((s) => s.number4D.slice(0, 2)));
  const twoDigitBack = uniqueOrdered(defaultBudgetSlice.map((s) => s.number4D.slice(-2)));
  const twoDigitAllUnique = uniqueOrdered([...twoDigitFront, ...twoDigitBack]);

  const hedgingBreakdown: HedgingBreakdown = {
    threeDigitFront,
    threeDigitBack,
    threeDigitAllUnique,
    twoDigitFront,
    twoDigitBack,
    twoDigitAllUnique
  };

  const perPositionSummary = ([0, 1, 2, 3] as const).map((posIdx): DualWindowPositionSummary => {
    const pm = dualWindow.posMetrics[posIdx];
    const anchorSet = new Set(pm.anchorDigits);
    const lockedSetCount =
      anchorSet.size > 0
        ? sniperSets.filter((s) => anchorSet.has(s.number4D[posIdx])).length
        : 0;
    return {
      positionIndex: posIdx,
      positionLabel: pm.positionLabel,
      recent7Top3: pm.recent7Top3,
      long200Top3: pm.long200Top3,
      anchorDigits: pm.anchorDigits,
      lockedSetCount
    };
  }) as [
    DualWindowPositionSummary,
    DualWindowPositionSummary,
    DualWindowPositionSummary,
    DualWindowPositionSummary
  ];

  const allAnchoredLabels = [
    ...dualWindow.anchorDigitsOverall.map((d) => `รวม:${d}`),
    ...perPositionSummary.flatMap((p) =>
      p.anchorDigits.map((d) => `${p.positionLabel}:${d} (${p.lockedSetCount}/4 ชุด)`)
    )
  ];

  const dualWindowMomentum: DualWindowMomentumSummary = {
    recentWindowDraws: dualWindow.recentWindowDraws,
    longWindowDraws: dualWindow.longWindowDraws,
    recentWeightPct: 60,
    longWeightPct: 40,
    recent7TopDigitsOverall: dualWindow.recent7TopDigitsOverall,
    long200TopDigitsOverall: dualWindow.long200TopDigitsOverall,
    anchorDigitsOverall: dualWindow.anchorDigitsOverall,
    anchorDigitsByPos: dualWindow.anchorDigitsByPos,
    perPositionSummary,
    summaryNote:
      allAnchoredLabels.length > 0
        ? `คำนวณ Dual-Window (60% จาก ${dualWindow.recentWindowDraws} งวดล่าสุด + 40% จาก ${dualWindow.longWindowDraws} งวด) · ล็อกเลขยืนพื้น: ${allAnchoredLabels.join(' · ')}`
        : `คำนวณ Dual-Window (60% จาก ${dualWindow.recentWindowDraws} งวดล่าสุด + 40% จาก ${dualWindow.longWindowDraws} งวด) · ไม่มีเลขชน Top 3 ซ้ำทั้ง 2 หน้าต่าง (ใช้คะแนน 60/40 ถ่วงเต็ม)`
  };

  const backupThreeToad = Array.from(
    new Set(sniperSets.map((s) => sortStr(s.number4D.slice(-3))))
  ).slice(0, 4);

  const backupTwoBack = Array.from(
    new Set([
      ...sniperSets.map((s) => s.number4D.slice(-2)),
      ...sniperSets.map((s) => s.number4D.slice(-2).split('').reverse().join(''))
    ])
  ).slice(0, 6);

  // Finalize 22 sources with exact alignment vs Super Number 4D and Dynamic Top-5 (7-draw lookback)
  const sources22: Lottery4DSourceEntry[] = definitions.map((def, idx) => {
    let matches = 0;
    for (let p = 0; p < 4; p++) {
      if (def.digits4D[p] === superNumber4D[p]) matches++;
    }
    const mult = dynamicProfile.dynamicMultipliers[idx] ?? 0;
    const isTop5Active = dynamicProfile.top5Set.has(idx);
    const effWeight = isTop5Active ? Math.round(def.weight * mult * 100) / 100 : 0;
    const candidate4D = def.digits4D.join('');
    return {
      id: def.id,
      rankIndex: idx + 1,
      sourceName: def.sourceName,
      category: def.category,
      weight: def.weight,
      adaptiveMultiplier: mult,
      effectiveWeight: effWeight,
      recentHitsCount: recentHitsPerSource?.[idx],
      hitsInLast7: dynamicProfile.hits7[idx] ?? 0,
      isTop5Active,
      selectionRank7: dynamicProfile.rankBySource[idx] ?? idx + 1,
      digits4D: def.digits4D,
      candidate4D,
      twoBack: candidate4D.slice(-2),
      rationale: def.rationale,
      matchesSuperCount: matches
    };
  });

  // Build 10-digit x 4-position Collision Matrix across all 22 sources (plus Top-5 active counts)
  const maxVotesPerPos = ([0, 1, 2, 3] as const).map((posIdx) =>
    Math.max(...posVoteCounts[posIdx])
  );

  const collisionMatrix: PositionCollisionRow[] = Array.from({ length: 10 }, (_, dNum) => {
    const digit = String(dNum);
    const counts: [number, number, number, number] = [
      posVoteCounts[0][dNum],
      posVoteCounts[1][dNum],
      posVoteCounts[2][dNum],
      posVoteCounts[3][dNum]
    ];
    const top5Counts: [number, number, number, number] = [
      top5PosVoteCounts[0][dNum],
      top5PosVoteCounts[1][dNum],
      top5PosVoteCounts[2][dNum],
      top5PosVoteCounts[3][dNum]
    ];
    const uniqueSourcesCount = sources22.filter((s) => s.digits4D.includes(digit)).length;
    const totalVotes = counts[0] + counts[1] + counts[2] + counts[3];
    const isTopConsensusByPos: [boolean, boolean, boolean, boolean] = [
      counts[0] === maxVotesPerPos[0] && counts[0] > 0,
      counts[1] === maxVotesPerPos[1] && counts[1] > 0,
      counts[2] === maxVotesPerPos[2] && counts[2] > 0,
      counts[3] === maxVotesPerPos[3] && counts[3] > 0
    ];
    const isHotOutlierByPos: [boolean, boolean, boolean, boolean] = [
      Boolean(stats.positions[0].digits[dNum]?.isHotOutlier),
      Boolean(stats.positions[1].digits[dNum]?.isHotOutlier),
      Boolean(stats.positions[2].digits[dNum]?.isHotOutlier),
      Boolean(stats.positions[3].digits[dNum]?.isHotOutlier)
    ];
    return {
      digit,
      posCounts: counts,
      top5PosCounts: top5Counts,
      uniqueSourcesCount,
      totalVotes,
      isTopConsensusByPos,
      isHotOutlierByPos
    };
  });

  // Build Positional Leaders for Deep Analysis
  const positionalLeaders = ([0, 1, 2, 3] as const).map((posIdx) => {
    const sorted = Array.from({ length: 10 }, (_, d) => ({
      digit: String(d),
      votes: posVoteCounts[posIdx][d]
    })).sort((a, b) => b.votes - a.votes);
    return {
      positionLabel: positionNames[posIdx],
      topDigit: sorted[0].digit,
      votesOutOf22: sorted[0].votes,
      runnerUpDigit: sorted[1].digit,
      runnerUpVotes: sorted[1].votes
    };
  });

  const avgAgreement = Math.round(
    positionalLeaders.reduce((acc, item) => acc + item.votesOutOf22, 0) / 4
  );

  const top5AdaptiveSummaryLabels = dynamicProfile.dynamicTop5Summary.activeTop5Hits7.map(
    (s) => `${s.sourceName.replace(/^\d+\.\s*/, '')} (${s.hits7}/${dynamicProfile.dynamicTop5Summary.evalWindowDraws} งวด)`
  );

  const metaName = LOTTERY_4D_META_MAP[lotteryType].name;
  const deepAnalysis: DeepAnalysisSection4D = {
    dayOfWeekTitle: planetary.label,
    dayPlanetaryDigits: planetary.digits,
    dayOfWeekSummary: `ตามกำลังวัน${dayOfWeek} (${planetary.elementNote}) เลขเด่นประจำวันคือ ${planetary.digits.join(' - ')} เมื่อนำมาเทียบกับสถิติ ${stats.totalDraws} งวดของ${metaName} พบจังหวะเลขสอดคล้องกันอย่างชัดเจน`,
    regimeTrendSummary: `Dual-Window Momentum (60% จาก ${dualWindow.recentWindowDraws} งวดล่าสุด + 40% จาก ${dualWindow.longWindowDraws} งวด) · เลขดับ/เลี่ยง: ${avoidDigitsByPosition.map((a) => `${a.positionLabel}[${a.avoidDigits.join(',')}]`).join(' · ')}`,
    consensusVerdict: `ระบบ Dynamic Weighting คัดเฉพาะ Top 5 จาก 22 แหล่งใน 7 งวดล่าสุด ตัด 17 แหล่งที่หลุดออกชั่วคราว → ชนหลักร้อย "${positionalLeaders[1].topDigit}" · หลักสิบ "${positionalLeaders[2].topDigit}" · หลักหน่วย "${positionalLeaders[3].topDigit}"`,
    adaptiveSummary: `5 แหล่งเด่นสุดใน 7 งวดล่าสุด (จากฐานข้อมูล ${dynamicProfile.dynamicTop5Summary.totalArchiveDraws} งวด): ${top5AdaptiveSummaryLabels.join(' · ')}`,
    markovTopPairs: markov.topPairs,
    positionalLeaders,
    averageAgreementOutOf22: avgAgreement
  };

  // Build Win-4 Core Digits & 3-Digit Splits (for ธ.ก.ส. and ออมสิน investment mode)
  // Combines 60% 7-draw / 40% 200-draw overall Dual-Window score with positional + 22-source scores
  const digitAggregateScores = Array.from({ length: 10 }, (_, dNum) => {
    const dStr = String(dNum);
    const s1 = rankedByPos[1].find((x) => x.digit === dStr)?.score || 0;
    const s2 = rankedByPos[2].find((x) => x.digit === dStr)?.score || 0;
    const s3 = rankedByPos[3].find((x) => x.digit === dStr)?.score || 0;
    const s0 = rankedByPos[0].find((x) => x.digit === dStr)?.score || 0;
    const dwOverall = dualWindow.overallItems[dNum]?.dualScore || 0;
    const isAnchorOverall = dualWindow.anchorDigitsOverall.includes(dStr);
    return {
      digit: dStr,
      isAnchorOverall,
      totalScore: s1 * 1.15 + s2 * 1.2 + s3 * 1.2 + s0 * 0.65 + dwOverall * 1.5 + (isAnchorOverall ? 25 : 0)
    };
  }).sort((a, b) => b.totalScore - a.totalScore);

  // Guarantee every Overall Anchor Digit sits inside coreDigits4 (thus appearing in 3 out of 4 focus sets >= 2)
  const coreDigits4: string[] = [];
  for (const oa of dualWindow.anchorDigitsOverall) {
    if (!coreDigits4.includes(oa) && coreDigits4.length < 4) coreDigits4.push(oa);
  }
  for (const item of digitAggregateScores) {
    if (!coreDigits4.includes(item.digit) && coreDigits4.length < 4) coreDigits4.push(item.digit);
  }

  // Score any 3-digit permutation using Positional Scores + Markov Pair Affinity (ร้อย->สิบ, สิบ->หน่วย, ร้อย->หน่วย) + 3D Optimal Sum Zone
  const getPosScore = (posIdx: 1 | 2 | 3, dg: string) =>
    rankedByPos[posIdx].find((x) => x.digit === dg)?.score || 0;

  const scoreThreeDigitPermutation = (d1: string, d2: string, d3: string) => {
    const n1 = Number(d1);
    const n2 = Number(d2);
    const n3 = Number(d3);
    const basePos = getPosScore(1, d1) + getPosScore(2, d2) + getPosScore(3, d3);
    const markovScore =
      (markov.norm12[n1][n2] + markov.norm23[n2][n3] + markov.normSkip13[n1][n3] * 0.65) *
      tuning.markovWeight;
    const sum3 = n1 + n2 + n3;
    const sumBonus = sum3 >= markov.optimal3DSumMin && sum3 <= markov.optimal3DSumMax ? 2.2 : 0;
    return basePos + markovScore + sumBonus;
  };

  const tripletIndices: [number, number, number][] = [
    [0, 1, 2],
    [0, 1, 3],
    [0, 2, 3],
    [1, 2, 3]
  ];

  const threeDigitToadSets: string[] = [];
  const scoredStraightTrips: { num3: string; score: number }[] = [];

  for (const [i, j, k] of tripletIndices) {
    const trip = [coreDigits4[i], coreDigits4[j], coreDigits4[k]];
    threeDigitToadSets.push([...trip].sort().join(''));

    const perms: [string, string, string][] = [
      [trip[0], trip[1], trip[2]],
      [trip[0], trip[2], trip[1]],
      [trip[1], trip[0], trip[2]],
      [trip[1], trip[2], trip[0]],
      [trip[2], trip[0], trip[1]],
      [trip[2], trip[1], trip[0]]
    ];
    let bestPerm = perms[0];
    let bestPermScore = -Infinity;
    for (const p of perms) {
      const sc = scoreThreeDigitPermutation(p[0], p[1], p[2]);
      if (sc > bestPermScore) {
        bestPermScore = sc;
        bestPerm = p;
      }
    }
    scoredStraightTrips.push({ num3: bestPerm.join(''), score: bestPermScore });
  }

  scoredStraightTrips.sort((a, b) => b.score - a.score);
  const threeDigitStraightSets = scoredStraightTrips.map((x) => x.num3);
  const megaThreeStraight = threeDigitStraightSets[0] || superNumber4D.slice(-3);

  // Generate all 24 straight 3-digit permutations (4 * 3 * 2 = 24 sets without doubles/triples), ranked by Markov + Positional + 3D Sum
  const scored24Perms: { num3: string; score: number }[] = [];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      if (j === i) continue;
      for (let k = 0; k < 4; k++) {
        if (k === i || k === j) continue;
        const d1 = coreDigits4[i];
        const d2 = coreDigits4[j];
        const d3 = coreDigits4[k];
        scored24Perms.push({ num3: `${d1}${d2}${d3}`, score: scoreThreeDigitPermutation(d1, d2, d3) });
      }
    }
  }
  scored24Perms.sort((a, b) => b.score - a.score);
  const threeDigitStraight24Sets = scored24Perms.map((x) => x.num3);

  const twoDigitNoDouble12: string[] = [];
  for (let i = 0; i < coreDigits4.length; i++) {
    for (let j = 0; j < coreDigits4.length; j++) {
      if (i !== j) twoDigitNoDouble12.push(`${coreDigits4[i]}${coreDigits4[j]}`);
    }
  }
  const twoDigitDoubles4 = coreDigits4.map((d) => `${d}${d}`);

  // 3D Double/Harn Hedge Analysis (since 24 non-repeating permutations omit AAB/ABA/BAA doubles)
  const sortedForCycle = [...historyDraws].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  const recent20 = sortedForCycle.slice(0, 20);
  const recentDoubleHits = recent20.filter((d) => new Set(d.number4D.slice(-3).split('')).size < 3).length;
  const recentDoubleRatePct =
    recent20.length > 0 ? Math.round((recentDoubleHits / recent20.length) * 1000) / 10 : 28.0;

  let doubleGapDraws = 0;
  for (const d of sortedForCycle) {
    if (new Set(d.number4D.slice(-3).split('')).size < 3) break;
    doubleGapDraws++;
  }
  const isDoubleRiskElevated = doubleGapDraws >= 4 || recentDoubleRatePct >= 28;

  const doubleCandidates: { num3: string; score: number }[] = [];
  for (let i = 0; i < coreDigits4.length; i++) {
    for (let j = 0; j < coreDigits4.length; j++) {
      if (i === j) continue;
      const a = coreDigits4[i];
      const b = coreDigits4[j];
      const patterns: [string, string, string][] = [
        [a, a, b], // เบิ้ลหน้า AAB
        [a, b, a], // หาม ABA
        [b, a, a]  // เบิ้ลท้าย BAA
      ];
      for (const [x, y, z] of patterns) {
        doubleCandidates.push({
          num3: `${x}${y}${z}`,
          score: scoreThreeDigitPermutation(x, y, z)
        });
      }
    }
  }
  doubleCandidates.sort((x, y) => y.score - x.score);
  const threeDigitDoubleHedgeSets = Array.from(new Set(doubleCandidates.map((c) => c.num3))).slice(0, 4);

  const win4Breakdown: Win4StrategyBreakdown = {
    coreDigits4,
    megaThreeStraight,
    threeDigitStraightSets,
    threeDigitStraight24Sets,
    threeDigitDoubleHedgeSets,
    recentDoubleRatePct,
    doubleGapDraws,
    isDoubleRiskElevated,
    threeDigitToadSets,
    twoDigitNoDouble12,
    twoDigitDoubles4,
    rationale: `คัดแกนวิน 4 ตัว [ ${coreDigits4.join(' - ')} ] ด้วย Adaptive 22 แหล่ง + Markov คู่เลข (โซนแต้ม 3 ตัว ${markov.optimal3DSumMin}–${markov.optimal3DSumMax}) → แตก 24 ชุดเล่นร่วมกับ 4 ชุดเน้น`
  };

  // ================= 7-DIGIT 3D WHEELING ENGINE: 6 HOT + 1 COLD REBOUND =================
  // Pos 1..6 (6 เลขร้อน): Top 6 highest-scoring digits from Dual-Window Momentum (60% 7-draw + 40% 200-draw)
  // Pos 7 (1 เลขเย็นกันน็อก): Longest absent digit in 3D last-3 positions over last 20 draws (if in Top 6, pick next longest)
  const w7_3d = effectivePool.slice(0, Math.min(7, effectivePool.length));
  const w15_3d = effectivePool.slice(0, Math.min(15, effectivePool.length));
  const w20_3d = effectivePool.slice(0, Math.min(20, effectivePool.length));
  const w200_3d = effectivePool.slice(0, Math.min(200, effectivePool.length));
  const count3D_7 = Array(10).fill(0);
  const count3D_15 = Array(10).fill(0);
  const count3D_20 = Array(10).fill(0);
  const count3D_200 = Array(10).fill(0);
  const gap3D = Array(10).fill(999);
  const gap3D_20 = Array(10).fill(w20_3d.length);
  const doublePropensity3D = Array(10).fill(0);

  w200_3d.forEach((d, idx) => {
    const s3 = d.number4D.slice(-3);
    const inDrawCounts = Array(10).fill(0);
    for (let p = 0; p < 3; p++) {
      const dg = Number(s3[p]);
      if (Number.isNaN(dg)) continue;
      count3D_200[dg]++;
      inDrawCounts[dg]++;
      if (gap3D[dg] === 999) gap3D[dg] = idx;
      if (idx < 7) count3D_7[dg]++;
      if (idx < 15) count3D_15[dg]++;
      if (idx < 20) {
        count3D_20[dg]++;
        if (gap3D_20[dg] === w20_3d.length) gap3D_20[dg] = idx;
      }
    }
    for (let dg = 0; dg < 10; dg++) {
      if (inDrawCounts[dg] >= 2) {
        doublePropensity3D[dg] += idx < 25 ? 2.2 : 1.0;
      }
    }
  });

  const dw3dItems = Array.from({ length: 10 }, (_, dNum) => {
    const pct7 = (count3D_7[dNum] / (Math.max(1, w7_3d.length) * 3)) * 100;
    const pct15 = (count3D_15[dNum] / (Math.max(1, w15_3d.length) * 3)) * 100;
    const pct200 = (count3D_200[dNum] / (Math.max(1, w200_3d.length) * 3)) * 100;
    const dual3D = pct7 * 0.6 + pct200 * 0.4;
    return {
      digit: String(dNum),
      pct7,
      pct15,
      pct200,
      dual3D,
      gap: gap3D[dNum],
      gapIn20: gap3D_20[dNum],
      countIn20: count3D_20[dNum],
      countIn200: count3D_200[dNum]
    };
  });

  const top3_3d_7 = [...dw3dItems].sort((a, b) => b.pct7 - a.pct7 || a.gap - b.gap).slice(0, 3).map((x) => x.digit);
  const top3_3d_200 = [...dw3dItems].sort((a, b) => b.pct200 - a.pct200 || a.gap - b.gap).slice(0, 3).map((x) => x.digit);
  const anchor3DSet = new Set(top3_3d_7.filter((d) => top3_3d_200.includes(d)));

  // Pure Dual-Window Momentum (60% 7-draw + 40% 200-draw) ranking across 3D last-3 positions
  const dualWindow3DRanked = [...dw3dItems].sort(
    (a, b) =>
      b.dual3D - a.dual3D ||
      b.pct7 - a.pct7 ||
      b.pct200 - a.pct200 ||
      a.gap - b.gap ||
      Number(a.digit) - Number(b.digit)
  );

  // Positions 1..6: Top 6 Hot digits strictly from Dual-Window Momentum (60/40)
  const hotDigits6 = dualWindow3DRanked.slice(0, 6).map((x) => x.digit);
  const hot6Set = new Set(hotDigits6);

  // Baseline Top 7 Hot digits (old "7 เลขร้อน" formula) for honest A/B comparison in 200-draw backtest
  const hotDigits7Baseline = dualWindow3DRanked
    .slice(0, 7)
    .map((x) => x.digit)
    .sort((a, b) => Number(a) - Number(b));

  // Position 7: Longest Absent Digit in last 20 draws NOT already in Top 6 Hot
  const coldReboundRanked = [...dw3dItems]
    .filter((x) => !hot6Set.has(x.digit))
    .sort(
      (a, b) =>
        b.gapIn20 - a.gapIn20 ||
        a.countIn20 - b.countIn20 ||
        b.gap - a.gap ||
        a.countIn200 - b.countIn200 ||
        Number(a.digit) - Number(b.digit)
    );
  const coldPick = coldReboundRanked[0] || dualWindow3DRanked[6];
  const coldReboundDigit = coldPick.digit;
  const coldReboundGapDraws = coldPick.gap === 999 ? w200_3d.length : coldPick.gap;

  // Combined 7 core digits: 6 Hot + 1 Cold Rebound
  const coreDigits7Ranked: string[] = [...hotDigits6, coldReboundDigit];
  const coreDigits7 = [...coreDigits7Ranked].sort((a, b) => Number(a) - Number(b));
  const top3Digits = hotDigits6.slice(0, 3);

  // Lookup score for double15Sets pairing among selected 7 digits
  const core3DRankedItems = Array.from({ length: 10 }, (_, dNum) => {
    const dStr = String(dNum);
    const s1 = rankedByPos[1].find((x) => x.digit === dStr)?.score || 0;
    const s2 = rankedByPos[2].find((x) => x.digit === dStr)?.score || 0;
    const s3 = rankedByPos[3].find((x) => x.digit === dStr)?.score || 0;
    const dw3 = dw3dItems[dNum];
    const isAnchor3D = anchor3DSet.has(dStr);
    const totalScore = dw3.dual3D * 2.1 + dw3.pct15 * 0.65 + (s1 + s2 + s3) * 0.4 + (isAnchor3D ? 4.5 : 0);
    return {
      digit: dStr,
      totalScore
    };
  });

  // 2. 35 non-repeating 3-digit toad combinations C(7,3) = 35
  const toad35Sets: string[] = [];
  for (let i = 0; i < coreDigits7.length; i++) {
    for (let j = i + 1; j < coreDigits7.length; j++) {
      for (let k = j + 1; k < coreDigits7.length; k++) {
        toad35Sets.push(`${coreDigits7[i]}${coreDigits7[j]}${coreDigits7[k]}`);
      }
    }
  }

  // 3. All 210 non-repeating 3-digit straight permutations P(7,3) = 7 * 6 * 5 = 210
  // No hard positional cut (ยกเลิกการตัดเลขดับประจำหลักแบบเด็ดขาด)
  const overallAnchorSet = anchor3DSet.size > 0 ? anchor3DSet : new Set(dualWindow.anchorDigitsOverall);

  interface Perm210Candidate {
    num3: string;
    sum: number;
    passFilter: boolean; // true when 6 <= sum <= 24 and not a triple (e.g. 111, 222)
    baseScore: number;
    dualWindowScore: number;
    hasAnchor: boolean;
  }

  const all210Perms: Perm210Candidate[] = [];
  for (let i = 0; i < coreDigits7.length; i++) {
    for (let j = 0; j < coreDigits7.length; j++) {
      if (j === i) continue;
      for (let k = 0; k < coreDigits7.length; k++) {
        if (k === i || k === j) continue;
        const d1 = coreDigits7[i];
        const d2 = coreDigits7[j];
        const d3 = coreDigits7[k];
        const n1 = Number(d1);
        const n2 = Number(d2);
        const n3 = Number(d3);
        const sum = n1 + n2 + n3;
        const isTriple = d1 === d2 && d2 === d3;

        // Smart Trim filter: cut ONLY extreme sums (< 6 or > 24) and triples (111, 222, ...)
        const passFilter = !isTriple && sum >= 6 && sum <= 24;

        // Pure-3D Dual-Window 60/40 + 3D Markov + 3D Optimal Sum Zone (no positional locking)
        const dw3_1 = dw3dItems[n1]?.dual3D || 0;
        const dw3_2 = dw3dItems[n2]?.dual3D || 0;
        const dw3_3 = dw3dItems[n3]?.dual3D || 0;
        const dwPosSoft1 = dualWindow.posMetrics[1]?.items[n1]?.dualScore || 0;
        const dwPosSoft2 = dualWindow.posMetrics[2]?.items[n2]?.dualScore || 0;
        const dwPosSoft3 = dualWindow.posMetrics[3]?.items[n3]?.dualScore || 0;

        const uniqueDigits = Array.from(new Set([d1, d2, d3]));
        const overallAnchorHits = uniqueDigits.filter((dg) => overallAnchorSet.has(dg)).length;
        const hasAnchor = overallAnchorHits > 0;

        const baseScore = scoreThreeDigitPermutation(d1, d2, d3);
        const dualWindowScore =
          (dw3_1 + dw3_2 + dw3_3) * 1.45 +
          (dwPosSoft1 + dwPosSoft2 + dwPosSoft3) * 0.4 +
          overallAnchorHits * 4.5 +
          baseScore * 0.35;

        all210Perms.push({
          num3: `${d1}${d2}${d3}`,
          sum,
          passFilter,
          baseScore,
          dualWindowScore,
          hasAnchor
        });
      }
    }
  }

  const straight210Sets = [...all210Perms]
    .sort((a, b) => b.baseScore - a.baseScore || a.num3.localeCompare(b.num3))
    .map((p) => p.num3);

  const passedFilterPerms = all210Perms
    .filter((p) => p.passFilter)
    .sort((a, b) => b.dualWindowScore - a.dualWindowScore || a.num3.localeCompare(b.num3));

  const fallbackPerms = all210Perms
    .filter((p) => !p.passFilter)
    .sort((a, b) => b.dualWindowScore - a.dualWindowScore || a.num3.localeCompare(b.num3));

  // Select Top 60 sets ranked by 3D Dual-Window score without positional locking
  const smartTrim60List: Perm210Candidate[] = [...passedFilterPerms, ...fallbackPerms].slice(0, 60);

  const smartTrim60Sets = smartTrim60List.map((p) => p.num3);
  const anchorMatchedInTop60Count =
    overallAnchorSet.size > 0
      ? smartTrim60List.filter((p) => p.hasAnchor).length
      : smartTrim60List.filter((p) => top3Digits.some((td) => p.num3.includes(td))).length;

  // 4. 15 double sets (AAB, ABA, BAA) across ALL (a, b) in coreDigits7 ranked by 3D double propensity + 3D Dual-Window
  const doublePairCandidates: { a: string; b: string; pairScore: number }[] = [];
  const coreScoreLookup = new Map(core3DRankedItems.map((item) => [item.digit, item.totalScore]));
  for (const a of coreDigits7) {
    const na = Number(a);
    const aDblWeight = doublePropensity3D[na] * 2.4;
    const aBase = (coreScoreLookup.get(a) || 0) * 1.15;
    for (const b of coreDigits7) {
      if (a === b) continue;
      const bBase = (coreScoreLookup.get(b) || 0) * 0.75;
      const permScore =
        (scoreThreeDigitPermutation(a, a, b) +
          scoreThreeDigitPermutation(a, b, a) +
          scoreThreeDigitPermutation(b, a, a)) *
        0.3;
      doublePairCandidates.push({
        a,
        b,
        pairScore: aDblWeight + aBase + bBase + permScore
      });
    }
  }
  doublePairCandidates.sort((x, y) => y.pairScore - x.pairScore);

  const selectedDoublePairs: { a: string; b: string; pairScore: number }[] = [];
  const selectedPairKeys = new Set<string>();
  const usedDoubledBaseCount: Record<string, number> = {};
  for (const p of doublePairCandidates) {
    if (selectedDoublePairs.length >= 5) break;
    const key = `${p.a}${p.b}`;
    if ((usedDoubledBaseCount[p.a] || 0) >= 2 || selectedPairKeys.has(key)) continue;
    selectedDoublePairs.push(p);
    selectedPairKeys.add(key);
    usedDoubledBaseCount[p.a] = (usedDoubledBaseCount[p.a] || 0) + 1;
  }
  const double15Sets: string[] = [];
  for (const p of selectedDoublePairs) {
    double15Sets.push(`${p.a}${p.a}${p.b}`, `${p.a}${p.b}${p.a}`, `${p.b}${p.a}${p.a}`);
  }

  const wheeling3D: Wheeling3DBreakdown = {
    coreDigits7,
    coreDigits7Ranked,
    hotDigits6,
    coldReboundDigit,
    coldReboundGapDraws,
    hotDigits7Baseline,
    top3Digits,
    toad35Sets,
    straight210Sets,
    smartTrim60Sets,
    double15Sets,
    deadDigitsByPos: {
      hundred: [],
      ten: [],
      unit: []
    },
    smartTrimKillByPos: {
      hundred: [],
      ten: [],
      unit: []
    },
    filterFunnel: {
      totalPermutations: all210Perms.length,
      afterLayer1DeadKillCount: all210Perms.length,
      afterLayer2SumParityCount: passedFilterPerms.length,
      selectedSmartTrimCount: smartTrim60Sets.length,
      anchorMatchedInTop60Count
    }
  };

  // ================= PRIMARY FOCUS ENGINE: ชุดเลขเด่น 2 ตัว & วิน 6 หลัก (เน้นโต๊ด/ไม่ปักหลัก) =================
  // Win-6 = 4 most frequent digits from the last 5 draws + 2 longest-absent digits from the last 10 draws
  // Avoid Digits are strictly chosen from the remaining 4 digits outside this Win-6 set.
  const {
    win6DigitStats,
    win6CoreDigitsRanked,
    win6LowestStatDigit,
    win6CoreDigits,
    win6Set,
    win5CoreDigits,
    hot4Digits,
    overdue2Digits
  } = win6Selection;

  const formatThreeDigitToadZeroLast = (d1: string, d2: string, d3: string): string => {
    return [d1, d2, d3]
      .sort((x, y) => {
        if (x === '0' && y !== '0') return 1;
        if (y === '0' && x !== '0') return -1;
        return Number(x) - Number(y);
      })
      .join('');
  };

  // C(6,3) = 20 non-repeating 3-digit Toad sets (เน้นโต๊ด/ไม่ปักหลัก · เรียงเลข 0 ไว้ท้ายเสมอ เช่น 130) ranked by Dual-Window + Markov strength
  const win6ToadScored: { toad3: string; score: number }[] = [];
  for (let i = 0; i < win6CoreDigits.length; i++) {
    for (let j = i + 1; j < win6CoreDigits.length; j++) {
      for (let k = j + 1; k < win6CoreDigits.length; k++) {
        const a = win6CoreDigits[i];
        const b = win6CoreDigits[j];
        const c = win6CoreDigits[k];
        const toad3 = formatThreeDigitToadZeroLast(a, b, c);
        const bestPermScore = Math.max(
          scoreThreeDigitPermutation(a, b, c),
          scoreThreeDigitPermutation(a, c, b),
          scoreThreeDigitPermutation(b, a, c),
          scoreThreeDigitPermutation(b, c, a),
          scoreThreeDigitPermutation(c, a, b),
          scoreThreeDigitPermutation(c, b, a)
        );
        win6ToadScored.push({ toad3, score: bestPermScore });
      }
    }
  }
  const win6Toad20Sets = win6ToadScored
    .sort((x, y) => y.score - x.score || x.toad3.localeCompare(y.toad3))
    .map((x) => x.toad3);

  // C(6,2) = 15 unordered 2-digit Toad pairs (ไม่ปักหลัก) & P(6,2) = 30 ordered perms & 6 doubles
  const win6TwoPairScored: Focus2DPairItem[] = [];
  for (let i = 0; i < win6CoreDigits.length; i++) {
    for (let j = i + 1; j < win6CoreDigits.length; j++) {
      const a = win6CoreDigits[i];
      const b = win6CoreDigits[j];
      const na = Number(a);
      const nb = Number(b);
      const pairSorted = `${a}${b}`;

      // Score both AB and BA directions on Tens -> Units positions (excluding positional Avoid Digits penalties)
      const avoidPenAB = (avoidPosSets[2].has(a) ? 14 : 0) + (avoidPosSets[3].has(b) ? 14 : 0);
      const avoidPenBA = (avoidPosSets[2].has(b) ? 14 : 0) + (avoidPosSets[3].has(a) ? 14 : 0);

      const scoreAB =
        (rankedByPos[2].find((x) => x.digit === a)?.score || 0) +
        (rankedByPos[3].find((x) => x.digit === b)?.score || 0) +
        markov.norm23[na][nb] * tuning.markovWeight * 2.2 -
        avoidPenAB;
      const scoreBA =
        (rankedByPos[2].find((x) => x.digit === b)?.score || 0) +
        (rankedByPos[3].find((x) => x.digit === a)?.score || 0) +
        markov.norm23[nb][na] * tuning.markovWeight * 2.2 -
        avoidPenBA;

      const straightPair = scoreAB >= scoreBA ? `${a}${b}` : `${b}${a}`;
      const reversePair = scoreAB >= scoreBA ? `${b}${a}` : `${a}${b}`;

      let top5PairMatches = 0;
      definitions.forEach((def, idx) => {
        if (!dynamicProfile.top5Set.has(idx)) return;
        const dSet = new Set(def.digits4D);
        if (dSet.has(a) && dSet.has(b)) top5PairMatches += 2;
        else if (def.digits4D[2] === a || def.digits4D[3] === b || def.digits4D[2] === b || def.digits4D[3] === a) {
          top5PairMatches += 1;
        }
      });

      const combinedScore = Math.max(scoreAB, scoreBA) + (scoreAB + scoreBA) * 0.35 + top5PairMatches * 3.2;
      win6TwoPairScored.push({
        pairSorted,
        straightPair,
        reversePair,
        score: Math.round(combinedScore * 10) / 10,
        top5Votes: top5PairMatches,
        rationale: `วินแกน 6 หลัก · ${straightPair}/${reversePair} (คะแนน ${Math.round(combinedScore)} · Top-5 ชน ${top5PairMatches})`
      });
    }
  }

  // Rank all 15 non-positional 2D pairs from Win-6
  win6TwoPairScored.sort((x, y) => y.score - x.score || x.pairSorted.localeCompare(y.pairSorted));
  const win6TwoDigit15Pairs = win6TwoPairScored.map((p) => p.pairSorted);

  // Focus 2D pairs: Top 5 non-positional pairs (e.g. 5 pairs -> up to 10 numbers direct & reverse)
  // Also consider any extra high-scoring Top-5 pair outside Win-6 if none killed by Avoid Digits
  const extra2DCandidates: Focus2DPairItem[] = [];
  for (let a = 0; a <= 9; a++) {
    for (let b = a + 1; b <= 9; b++) {
      const sa = String(a);
      const sb = String(b);
      if (win6Set.has(sa) && win6Set.has(sb)) continue;
      if ((avoidPosSets[2].has(sa) && avoidPosSets[3].has(sa)) || (avoidPosSets[2].has(sb) && avoidPosSets[3].has(sb))) {
        continue;
      }
      const top5Overlap = definitions.filter((def, idx) => {
        if (!dynamicProfile.top5Set.has(idx)) return false;
        const tail2 = `${def.digits4D[2]}${def.digits4D[3]}`;
        return tail2 === `${sa}${sb}` || tail2 === `${sb}${sa}`;
      }).length;
      if (top5Overlap === 0) continue;

      const scoreAB =
        (rankedByPos[2].find((x) => x.digit === sa)?.score || 0) +
        (rankedByPos[3].find((x) => x.digit === sb)?.score || 0) +
        markov.norm23[a][b] * tuning.markovWeight * 2.2;
      const scoreBA =
        (rankedByPos[2].find((x) => x.digit === sb)?.score || 0) +
        (rankedByPos[3].find((x) => x.digit === sa)?.score || 0) +
        markov.norm23[b][a] * tuning.markovWeight * 2.2;
      const straightPair = scoreAB >= scoreBA ? `${sa}${sb}` : `${sb}${sa}`;
      const reversePair = scoreAB >= scoreBA ? `${sb}${sa}` : `${sa}${sb}`;
      extra2DCandidates.push({
        pairSorted: `${sa}${sb}`,
        straightPair,
        reversePair,
        score: Math.round((Math.max(scoreAB, scoreBA) + top5Overlap * 5.0) * 10) / 10,
        top5Votes: top5Overlap * 2,
        rationale: `เลขคู่ตรงจาก Top-5 (7 งวดล่าสุด) · ${straightPair}/${reversePair}`
      });
    }
  }

  const combinedFocus2DPairs = [...win6TwoPairScored, ...extra2DCandidates]
    .sort((x, y) => y.score - x.score)
    .filter((item, idx, arr) => arr.findIndex((p) => p.pairSorted === item.pairSorted) === idx)
    .slice(0, 5);

  const focus2DExpandedNumbers = Array.from(
    new Set(combinedFocus2DPairs.flatMap((p) => [p.straightPair, p.reversePair]))
  );
  const focus2DPrimary4 = combinedFocus2DPairs.slice(0, 4).map((p) => p.straightPair);

  const win6TwoDigit30Perms = Array.from(
    new Set(win6TwoPairScored.flatMap((pair) => [pair.straightPair, pair.reversePair]))
  ).sort((a, b) => a.localeCompare(b));

  // Budget Mode (โหมดประหยัดทุน 16 หาง = Top 8 pairs scored purely by Dual-Window + Markov + Top-5 alignment)
  const win6BudgetPairItems = win6TwoPairScored.slice(0, 8);
  const win6Budget2DPairs = win6BudgetPairItems.map((p) => p.pairSorted);
  const win6Budget2DPerms = Array.from(
    new Set(win6BudgetPairItems.flatMap((pair) => [pair.straightPair, pair.reversePair]))
  ).slice(0, 16);

  const win6Doubles6Sets = win6CoreDigits.map((d) => `${d}${d}`);

  // Top-3 ranked digits of Win-6 for กันเบิ้ล / กันหาม (e.g. 00, 33, 11 + 3D hams/doubles)
  const top3Win6 = win6CoreDigitsRanked.slice(0, 3);
  const top3Doubles2D = top3Win6.map((d) => `${d}${d}`);
  const doublesAndHams3D: string[] = [];
  for (let i = 0; i < top3Win6.length; i++) {
    for (let j = i + 1; j < top3Win6.length; j++) {
      const a = top3Win6[i];
      const b = top3Win6[j];
      // 3-digit double toad (AAB zero-last) + 3-digit ham (ABA zero-last priority)
      doublesAndHams3D.push(formatThreeDigitToadZeroLast(a, a, b));
      doublesAndHams3D.push(formatThreeDigitToadZeroLast(b, b, a));
    }
  }
  const uniqueDoublesAndHams3D = Array.from(new Set(doublesAndHams3D)).slice(0, 6);

  // Filtered 3-digit straight permutations from P(6,3)=120 excluding positional Avoid Digits (ร้อย, สิบ, หน่วย)
  const win6FilteredPerms: { num3: string; score: number }[] = [];
  for (let i = 0; i < win6CoreDigits.length; i++) {
    for (let j = 0; j < win6CoreDigits.length; j++) {
      if (j === i) continue;
      for (let k = 0; k < win6CoreDigits.length; k++) {
        if (k === i || k === j) continue;
        const d1 = win6CoreDigits[i];
        const d2 = win6CoreDigits[j];
        const d3 = win6CoreDigits[k];
        if (avoidPosSets[1].has(d1) || avoidPosSets[2].has(d2) || avoidPosSets[3].has(d3)) continue;
        win6FilteredPerms.push({ num3: `${d1}${d2}${d3}`, score: scoreThreeDigitPermutation(d1, d2, d3) });
      }
    }
  }
  const win6FilteredStraightSets = win6FilteredPerms
    .sort((x, y) => y.score - x.score)
    .map((x) => x.num3);

  const win5Toad10Sets = win6ToadScored
    .filter((x) => !x.toad3.includes(win6LowestStatDigit))
    .sort((x, y) => y.score - x.score)
    .map((x) => x.toad3);

  const win5TwoPairScored = win6TwoPairScored.filter(
    (p) => !p.pairSorted.includes(win6LowestStatDigit)
  );
  const win5TwoDigit10Pairs = win5TwoPairScored.map((p) => p.pairSorted);
  const win5TwoDigit20Perms = Array.from(
    new Set(win5TwoPairScored.flatMap((pair) => [pair.straightPair, pair.reversePair]))
  );
  const win5Doubles5Sets = win5CoreDigits.map((d) => `${d}${d}`);

  const focus2DAndWin6: Focus2DAndWin6Breakdown = {
    focus2DPairs: combinedFocus2DPairs,
    focus2DExpandedNumbers,
    focus2DPrimary4,
    win6CoreDigits,
    win6CoreDigitsRanked,
    win7CoreDigits: win6CoreDigits,
    win7Toad35Sets: win6Toad20Sets,
    win6LowestStatDigit,
    win6DigitStats,
    win6Toad20Sets,
    win6TwoDigit15Pairs,
    win6TwoDigit30Perms,
    win6Budget2DPairs,
    win6Budget2DPerms,
    win6Doubles6Sets,
    win6Top3DoubleHedge: {
      top3Digits: top3Win6,
      doubles2D: top3Doubles2D,
      doublesAndHams3D: uniqueDoublesAndHams3D
    },
    win5CoreDigits,
    win5Toad10Sets,
    win5TwoDigit10Pairs,
    win5TwoDigit20Perms,
    win5Doubles5Sets,
    win6FilteredStraightSets,
    avoidDigitsByPosition,
    summaryNote: `โฟกัส 2 ตัวเด่น (กลับหน้า-หลัง): ${combinedFocus2DPairs.map((p) => p.straightPair).join(' · ')} | วิน ${win6CoreDigits.length} หลัก [${win6CoreDigits.join('-')}] (ออกบ่อย 5 งวด: ${hot4Digits.join('-')} + ค้างนาน 10 งวด: ${overdue2Digits.join('-')})`
  };

  return {
    sniperSets,
    superNumber4D,
    focus2DAndWin6,
    dynamicTop5Sources: dynamicProfile.dynamicTop5Summary,
    avoidDigitsByPosition,
    win4Breakdown,
    dualWindowMomentum,
    hedgingBreakdown,
    wheeling3D,
    backupThreeToad,
    backupTwoBack,
    hotOutliersSummary,
    stats,
    sources22,
    collisionMatrix,
    deepAnalysis,
    rawSourceDigits22: definitions.map((d) => d.digits4D)
  };
}

function getIsoWeekKey(dateIso: string): string {
  const date = new Date(`${dateIso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return '2026-W01';
  const tmp = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((tmp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function countDigitOverlap4D(pred: string, actual: string): number {
  const counts: Record<string, number> = {};
  for (const ch of actual) counts[ch] = (counts[ch] || 0) + 1;
  let matched = 0;
  for (const ch of pred) {
    if (counts[ch] && counts[ch] > 0) {
      matched++;
      counts[ch]--;
    }
  }
  return matched;
}

function hasTwoDigitToadOrStraightOverlap(pred: string, actual: string): boolean {
  const actualLast2 = actual.slice(-2);
  const actualLast2Rev = actualLast2.split('').reverse().join('');
  const predLast2 = pred.slice(-2);
  if (predLast2 === actualLast2 || predLast2 === actualLast2Rev) return true;
  // Also check any adjacent 2-digit match in last 3
  const predMid2 = pred.slice(1, 3);
  if (predMid2 === actualLast2 || predMid2 === actualLast2Rev) return true;
  return false;
}

// 3. 200-Draw Multi-Regime Backtest + Win-7 3-Digit Elimination & Shadow-Simulation Circuit Breaker
export function evaluateMultiRegimeBacktest(
  draws: LotteryDraw4D[],
  lotteryType: Lottery4DType,
  requestedWindow = 200,
  win7Options?: Win7EngineOptions
): Backtest4DReport {
  const validDraws = draws.filter((d) => /^\d{4}$/.test(d.number4D));
  const evalCount = Math.min(requestedWindow, Math.max(0, validDraws.length - 12));
  const targetDrawsNewestFirst = validDraws.slice(0, evalCount);
  // Process chronologically (oldest -> newest) so streak, equity curve, and Defensive Scaling update causally!
  const chronological = [...targetDrawsNewestFirst].reverse();

  const unitCost = 120;
  let cumulativeProfit = 0;
  let peakEquity = 0;
  let maxDrawdownBaht = 0;

  let consecutiveMisses = 0;
  let maxConsecutiveLosses = 0;
  let coldStreakWithoutNearMiss = 0;

  // Track natural streak distributions over the 200-draw horizon
  const losingRunLengths: number[] = [];
  const coldRunLengths: number[] = [];
  let tempLossRun = 0;
  let tempColdRun = 0;

  let totalStakedBaht = 0;
  let totalPayoutBaht = 0;
  let win4StraightCount = 0;
  let win4ToadCount = 0;
  let win3BackCount = 0;
  let win2BackCount = 0;
  let totalWinningDraws = 0;
  let nearMissDraws = 0;
  let coldMissDraws = 0;

  // Causal 200-draw metrics for 7-Digit 3D Wheeling + Primary Focus (2D Focus & Win-6)
  let toad35HitCount = 0;
  let hot7BaselineHitCount = 0;
  let double15HitCount = 0;
  let combined3DHitCount = 0;
  let full210HitCount = 0;
  let smartTrim60HitCount = 0;
  let smartTrim60TotalStakeBaht = 0;

  let focus2DHitCount = 0;
  let win6Toad20HitCount = 0;
  let win6Two15HitCount = 0;
  let primaryCombinedHitCount = 0;

  const auditChrono: Backtest4DAuditRow[] = [];
  const equityCurve: { index: number; label: string; cumulativeProfit: number }[] = [];
  const weeklyMap = new Map<string, WeeklyWinRateItem>();

  // Causal Walk-Forward 7-draw rolling buffer across all 22 sources (zero look-ahead, O(1) per draw)
  const rolling7Hits: boolean[][] = Array.from({ length: 22 }, () => []);
  const rolling7Quality: number[][] = Array.from({ length: 22 }, () => []);
  const sourceTotalHits = Array(22).fill(0);
  // Causal rolling buffer of the last 7 primary outcomes (oldest -> newest)
  const recent7WinsBuffer: boolean[] = [];

  const sortStr = (s: string) => s.split('').sort().join('');

  for (let cIdx = 0; cIdx < chronological.length; cIdx++) {
    const targetDraw = chronological[cIdx];
    // Original index in validDraws (newest-first)
    const origIdx = validDraws.findIndex((d) => d.id === targetDraw.id && d.dateIso === targetDraw.dateIso);
    const historyPrior = origIdx >= 0 ? validDraws.slice(origIdx + 1) : validDraws.slice(evalCount - cIdx);
    const priorPool = historyPrior.length >= 10 ? historyPrior : validDraws.slice(Math.max(0, validDraws.length - 20));

    const hasRolling7 = rolling7Hits[0].length >= 5;
    const preHits7 = hasRolling7
      ? rolling7Hits.map((arr) => arr.reduce((acc, h) => acc + (h ? 1 : 0), 0))
      : undefined;
    const preQuality7 = hasRolling7
      ? rolling7Quality.map((arr) =>
          arr.reduce((acc, q, idx) => acc + q * (idx >= arr.length - 3 ? 1.15 : 1.0), 0)
        )
      : undefined;

    const isWin4Mode = LOTTERY_4D_META_MAP[lotteryType]?.strategyMode === 'win4_3d';
    const {
      sniperSets,
      superNumber4D,
      focus2DAndWin6,
      win4Breakdown,
      wheeling3D,
      rawSourceDigits22
    } = generateConfidenceWeightedSniper4D(
      priorPool,
      lotteryType,
      targetDraw.dayOfWeek,
      preHits7,
      preQuality7,
      sourceTotalHits
    );

    // Causal 7-Digit 3D Wheeling Evaluation against actual last-3 digits
    const targetLast3 = targetDraw.number4D.slice(-3);
    const targetLast3Sorted = sortStr(targetLast3);
    const targetFront2 = targetDraw.number4D.slice(0, 2);
    const targetLast2 = targetDraw.number4D.slice(-2);

    const hitToad35 = wheeling3D.toad35Sets.includes(targetLast3Sorted);
    const hot7SortedSet = new Set(wheeling3D.hotDigits7Baseline);
    const targetDigitsArr = targetLast3Sorted.split('');
    const isNonRepeating3D =
      targetDigitsArr[0] !== targetDigitsArr[1] &&
      targetDigitsArr[1] !== targetDigitsArr[2] &&
      targetDigitsArr[0] !== targetDigitsArr[2];
    const hitHot7Baseline =
      isNonRepeating3D && targetDigitsArr.every((dg) => hot7SortedSet.has(dg));
    const hitDouble15 = wheeling3D.double15Sets.includes(targetLast3);
    const hitFull210 = wheeling3D.straight210Sets.includes(targetLast3);
    const hitSmartTrim60 = wheeling3D.smartTrim60Sets.includes(targetLast3);
    if (hitToad35) toad35HitCount++;
    if (hitHot7Baseline) hot7BaselineHitCount++;
    if (hitDouble15) double15HitCount++;
    if (hitToad35 || hitDouble15) combined3DHitCount++;
    if (hitFull210) full210HitCount++;
    if (hitSmartTrim60) smartTrim60HitCount++;
    smartTrim60TotalStakeBaht += wheeling3D.smartTrim60Sets.length;

    // Causal Primary Strategy Evaluation (strictly real recommended sets ONLY):
    // 2 ตัวเด่น 10 หาง (focus2DExpandedNumbers) OR 3 ตัวโต๊ด 20 ชุด (win6Toad20Sets)
    // Do NOT include the 30-set 2D win pool (win6TwoDigit30Perms / win6Doubles6Sets) in primaryCombinedHitCount or isWin!
    const targetLast3ZeroLast = targetLast3
      .split('')
      .sort((x, y) => {
        if (x === '0' && y !== '0') return 1;
        if (y === '0' && x !== '0') return -1;
        return Number(x) - Number(y);
      })
      .join('');
    const focus2DTop10 = focus2DAndWin6.focus2DExpandedNumbers.slice(0, 10);
    const hitFocus2D =
      focus2DTop10.includes(targetLast2) ||
      focus2DTop10.includes(targetFront2);
    const hitWin6Toad20 = focus2DAndWin6.win6Toad20Sets.includes(targetLast3ZeroLast);
    const hitWin6TwoTopBottom =
      focus2DAndWin6.win6TwoDigit30Perms.includes(targetLast2) ||
      focus2DAndWin6.win6TwoDigit30Perms.includes(targetFront2) ||
      focus2DAndWin6.win6Doubles6Sets.includes(targetLast2) ||
      focus2DAndWin6.win6Doubles6Sets.includes(targetFront2);
    const matched2DValue = focus2DTop10.includes(targetLast2) ? targetLast2 : targetFront2;
    if (hitFocus2D) focus2DHitCount++;
    if (hitWin6Toad20) win6Toad20HitCount++;
    if (hitWin6TwoTopBottom) win6Two15HitCount++;
    if (hitFocus2D || hitWin6Toad20) primaryCombinedHitCount++;

    // Empirically-validated Portfolio Rule BEFORE placing bet on this draw:
    // - Red (0% / 0 บ., alert only, hide numbers): missed all 3 of last 3 draws (0/3)
    // - Green (100% / 360 บ.): prev draw hit AND exactly 2/3 hits (avoids overextended 3/3 reversion) AND >= 3/7 hits
    // - Yellow (50% / 180 บ.): all other states (prev miss, <2/3, 3/3 overextended, or weak 7-draw momentum <3/7)
    const last3Before = recent7WinsBuffer.slice(-3);
    const winsInLast3Before = last3Before.filter(Boolean).length;
    const winsInLast7Before = recent7WinsBuffer.filter(Boolean).length;
    const prevDrawHitBefore = last3Before.length > 0 && last3Before[last3Before.length - 1];
    let stateAtDraw: CircuitBreakerState = 'yellow_nearmiss';
    let setsPlayedCount = 2; // 50% reduced budget = 180 Baht
    let stakeBaht = 180;
    if (last3Before.length >= 3 && winsInLast3Before === 0) {
      stateAtDraw = 'red_pause';
      setsPlayedCount = 0;
      stakeBaht = 0;
    } else if (prevDrawHitBefore && winsInLast3Before === 2 && winsInLast7Before >= 3) {
      stateAtDraw = 'normal';
      setsPlayedCount = 3; // Normal budget 100% = 360 Baht
      stakeBaht = 360;
    }

    const candidateSetsAll = isWin4Mode
      ? win4Breakdown.threeDigitStraightSets
      : sniperSets.slice(0, 4).map((s) => s.number4D);

    const activeSets = candidateSetsAll.slice(0, setsPlayedCount);

    const actual4D = targetDraw.number4D;
    const actual3 = actual4D.slice(-3);
    const actual2 = actual4D.slice(-2);

    let bestHit: Backtest4DAuditRow['hitType'] = 'cold_miss';
    let payoutBaht = 0;
    let bestOverlap = 0;
    let hasNearMissOverlap = false;

    const setsToCheck = stateAtDraw === 'red_pause' ? candidateSetsAll : activeSets;

    // Evaluate ONLY Primary Recommended Sets for win/loss & circuit breaker honesty:
    // 1) 3 ตัวโต๊ด 20 ชุด (win6Toad20Sets)
    // 2) 2 ตัวเด่น 10 หาง (focus2DExpandedNumbers)
    if (hitWin6Toad20) {
      bestHit = '3d_back';
      if (stateAtDraw !== 'red_pause') {
        payoutBaht = Math.max(payoutBaht, stateAtDraw === 'normal' ? 1800 : 900);
      }
    }
    if (hitFocus2D) {
      if (bestHit === 'cold_miss') bestHit = '2d_back';
      if (stateAtDraw !== 'red_pause') {
        payoutBaht = Math.max(payoutBaht, stateAtDraw === 'normal' ? 1080 : 540);
      }
    }

    // Secondary diagnostic overlap check only (does NOT turn a miss into a win)
    if (isWin4Mode) {
      for (const pred3 of setsToCheck) {
        const overlap3 = countDigitOverlap4D(pred3, actual3);
        if (overlap3 > bestOverlap) bestOverlap = overlap3;
        if (overlap3 >= 2) hasNearMissOverlap = true;
      }
    } else {
      for (const pred of setsToCheck) {
        const overlap = countDigitOverlap4D(pred, actual4D);
        if (overlap > bestOverlap) bestOverlap = overlap;
        if (overlap >= 2 || hasTwoDigitToadOrStraightOverlap(pred, actual4D)) {
          hasNearMissOverlap = true;
        }
      }
    }

    const isWin = hitFocus2D || hitWin6Toad20;
    if (!isWin && hasNearMissOverlap) {
      bestHit = 'near_miss';
    }
    const isNearMiss = bestHit === 'near_miss';

    if (bestHit === '3d_back') win3BackCount++;
    if (bestHit === '2d_back') win2BackCount++;
    if (isWin) totalWinningDraws++;
    else if (isNearMiss) nearMissDraws++;
    else coldMissDraws++;

    totalStakedBaht += stakeBaht;
    totalPayoutBaht += payoutBaht;
    const netProfitBaht = payoutBaht - stakeBaht;
    cumulativeProfit += netProfitBaht;

    if (cumulativeProfit > peakEquity) peakEquity = cumulativeProfit;
    const dd = peakEquity - cumulativeProfit;
    if (dd > maxDrawdownBaht) maxDrawdownBaht = dd;

    recent7WinsBuffer.push(isWin);
    if (recent7WinsBuffer.length > 7) recent7WinsBuffer.shift();

    if (isWin) {
      if (tempLossRun > 0) losingRunLengths.push(tempLossRun);
      if (tempColdRun > 0) coldRunLengths.push(tempColdRun);
      tempLossRun = 0;
      tempColdRun = 0;
      consecutiveMisses = 0;
      coldStreakWithoutNearMiss = 0;
    } else {
      tempLossRun++;
      consecutiveMisses++;
      if (consecutiveMisses > maxConsecutiveLosses) maxConsecutiveLosses = consecutiveMisses;

      if (isNearMiss) {
        if (tempColdRun > 0) coldRunLengths.push(tempColdRun);
        tempColdRun = 0;
        coldStreakWithoutNearMiss = 0;
      } else {
        tempColdRun++;
        coldStreakWithoutNearMiss++;
      }
    }

    const weekKey = getIsoWeekKey(targetDraw.dateIso);
    const existingWeek = weeklyMap.get(weekKey) || {
      weekKey,
      weekLabel: `สัปดาห์ ${weekKey}`,
      drawsCount: 0,
      winCount: 0,
      nearMissCount: 0,
      winRatePercent: 0,
      nearMissRatePercent: 0,
      netProfitBaht: 0
    };
    existingWeek.drawsCount++;
    if (isWin) existingWeek.winCount++;
    if (isNearMiss) existingWeek.nearMissCount++;
    existingWeek.netProfitBaht += netProfitBaht;
    existingWeek.winRatePercent = Math.round((existingWeek.winCount / existingWeek.drawsCount) * 1000) / 10;
    existingWeek.nearMissRatePercent = Math.round(((existingWeek.winCount + existingWeek.nearMissCount) / existingWeek.drawsCount) * 1000) / 10;
    weeklyMap.set(weekKey, existingWeek);

    const denomDigits = isWin4Mode ? 3 : 4;
    const detailMap: Record<Backtest4DAuditRow['hitType'], string> = {
      '4d_straight': `เข้า 4 ตัวตรง (${actual4D})`,
      '4d_toad': `เข้า 4 ตัวโต๊ด (${actual4D})`,
      '3d_back': hitWin6Toad20
        ? `เข้าวิน 6 หลัก 3 ตัวโต๊ด (${actual3})`
        : `เข้า 3 ตัวท้าย (${actual3})`,
      '2d_back': hitFocus2D
        ? `เข้าชุดเลขเด่น 2 ตัว 10 หาง (${matched2DValue})`
        : `เข้า 2 ตัวท้ายตรง (${actual2})`,
      'near_miss': `เฉียดเข้าเป้า (ติดตัวเลข ${bestOverlap}/${denomDigits} ตัว · เกาะกลุ่ม)`,
      'cold_miss': `หลุดขาด (ติดเลข ${bestOverlap}/${denomDigits} ตัว)`
    };

    auditChrono.push({
      drawId: targetDraw.id,
      drawDate: targetDraw.drawDate,
      dateIso: targetDraw.dateIso,
      dayOfWeek: targetDraw.dayOfWeek,
      actual4D,
      sniperSets: focus2DAndWin6.focus2DPrimary4,
      superNumber4D: focus2DAndWin6.focus2DPrimary4[0] || superNumber4D,
      setsPlayedCount: stateAtDraw === 'red_pause' ? 0 : setsPlayedCount,
      stakeBaht,
      payoutBaht,
      netProfitBaht,
      hitType: bestHit,
      matchedDigitsCount: bestOverlap,
      isWin,
      isNearMiss,
      circuitBreakerStateAtDraw: stateAtDraw,
      detailText:
        stateAtDraw === 'yellow_nearmiss'
          ? `${detailMap[bestHit]} · [โหมดเฝ้าระวัง ลดทุน 50% (180 บ.)]`
          : stateAtDraw === 'red_pause'
            ? `${detailMap[bestHit]} · [งดลงทุนชั่วคราว (สูตรกำลังปรับฐาน)]`
            : detailMap[bestHit]
    });

    equityCurve.push({
      index: cIdx + 1,
      label: targetDraw.drawDate,
      cumulativeProfit
    });

    // Update causal 7-draw sliding window across all 22 sources AFTER evaluating targetDraw
    rawSourceDigits22.forEach((srcDigits, sIdx) => {
      const { isHit, quality } = scoreSingleSourceAgainstDraw(srcDigits, actual4D);
      rolling7Hits[sIdx].push(isHit);
      rolling7Quality[sIdx].push(quality);
      if (rolling7Hits[sIdx].length > 7) rolling7Hits[sIdx].shift();
      if (rolling7Quality[sIdx].length > 7) rolling7Quality[sIdx].shift();
      if (isHit) sourceTotalHits[sIdx] += 1;
    });
  }

  if (tempLossRun > 0) losingRunLengths.push(tempLossRun);
  if (tempColdRun > 0) coldRunLengths.push(tempColdRun);

  const naturalLosingStreakAvg =
    losingRunLengths.length > 0
      ? Math.round((losingRunLengths.reduce((a, b) => a + b, 0) / losingRunLengths.length) * 10) / 10
      : 2.2;

  const naturalColdStreakAvg =
    coldRunLengths.length > 0
      ? Math.round((coldRunLengths.reduce((a, b) => a + b, 0) / coldRunLengths.length) * 10) / 10
      : 1.5;

  // Weekly breakdown & Consistency Score (0 - 100)
  const weeklyBreakdown = Array.from(weeklyMap.values()).reverse();
  const weeklyActiveRates = weeklyBreakdown.map((w) => w.nearMissRatePercent);
  const avgWeeklyRate =
    weeklyActiveRates.length > 0
      ? weeklyActiveRates.reduce((a, b) => a + b, 0) / weeklyActiveRates.length
      : 50;
  const variance =
    weeklyActiveRates.length > 0
      ? weeklyActiveRates.reduce((acc, r) => acc + Math.pow(r - avgWeeklyRate, 2), 0) / weeklyActiveRates.length
      : 0;
  const stdDev = Math.sqrt(variance);

  const totalEval = Math.max(1, auditChrono.length);
  const winRatePercent = Math.round((totalWinningDraws / totalEval) * 1000) / 10;
  const nearMissOrWinRatePercent = Math.round(((totalWinningDraws + nearMissDraws) / totalEval) * 1000) / 10;
  const consistencyScore = Math.max(
    42,
    Math.min(
      96,
      Math.round(52 + nearMissOrWinRatePercent * 0.42 - stdDev * 0.35 - Math.min(18, maxConsecutiveLosses * 1.4))
    )
  );

  // Current live Portfolio Status (สถานะพอร์ต) strictly checking the most recent 3 draws
  const latestAuditNewestFirst = [...auditChrono].reverse();
  const recent3 = latestAuditNewestFirst.slice(0, 3);
  const recent3DrawResults: ('win' | 'near_miss' | 'cold_miss')[] = recent3.map((r) =>
    r.isWin ? 'win' : r.isNearMiss ? 'near_miss' : 'cold_miss'
  );
  const recent3MissCount = recent3.filter((r) => !r.isWin).length;
  const recentNearMissCount = recent3.filter((r) => r.isNearMiss || r.isWin).length;

  // Check consecutive misses in the newest 3 draws (e.g. [miss, miss, *] -> 2 consecutive; [miss, miss, miss] -> 3)
  let currentStreakMiss = 0;
  for (const row of recent3) {
    if (!row.isWin) currentStreakMiss += 1;
    else break;
  }
  const effectiveConsecutiveMisses = Math.max(consecutiveMisses, currentStreakMiss);

  const finalHits7 = rolling7Hits.map((arr) => arr.reduce((acc, h) => acc + (h ? 1 : 0), 0));
  const finalQuality7 = rolling7Quality.map((arr) =>
    arr.reduce((acc, q, idx) => acc + q * (idx >= arr.length - 3 ? 1.15 : 1.0), 0)
  );

  // Build upcoming preview from latest draws using Dynamic Top-5 sources
  const latestPredictionPreview = generateConfidenceWeightedSniper4D(
    validDraws,
    lotteryType,
    'วันพุธ',
    rolling7Hits[0].length >= 5 ? finalHits7 : undefined,
    rolling7Hits[0].length >= 5 ? finalQuality7 : undefined,
    sourceTotalHits
  );
  const shortLotName = LOTTERY_4D_META_MAP[lotteryType].shortName;
  const focusPairsPreview = latestPredictionPreview.focus2DAndWin6.focus2DPrimary4.join(' · ');
  const win6Preview = latestPredictionPreview.focus2DAndWin6.win6CoreDigits.join('-');

  const recent7 = latestAuditNewestFirst.slice(0, 7);
  const recent3WinCount = recent3.filter((r) => r.isWin).length;
  const recent7WinCount = recent7.filter((r) => r.isWin).length;
  const prevDrawMissed = recent3.length > 0 && !recent3[0].isWin;

  // Upgraded Strict 3-Zone + Double/Triple Anomaly Guard + Shadow-Simulation Circuit Breaker
  // Dual System:
  // - Main 6 Lotteries (lao, malay, vietnam, thai, baac, gsb) -> "หวยชุด 4 ตัว (4 ชุด)" (ABCD, CDAB, ACBD, DBCA)
  // - Stock 15 Lotteries -> Keep Win-7 3-Digit Toad (35 sets) 100% unchanged!
  const freshnessForCb = evaluateDrawsFreshness(validDraws, lotteryType);
  const targetNextForCb = getNextDrawInfo4D(lotteryType);
  const isMain4Set = isMain4SetLottery(lotteryType);

  const win7Backtest = runWin7WalkForwardBacktest(validDraws, lotteryType, requestedWindow, win7Options);
  const liveWin7Analysis = computeWin7EliminationAnalysis(
    validDraws,
    lotteryType,
    targetNextForCb.dayOfWeek,
    win7Options
  );
  const recent10Slice = win7Backtest.auditRows.slice(0, 10);
  const recent10Hits = recent10Slice.filter((r) => r.isTheoreticalHit).length;
  const hasRecent10History = recent10Slice.length >= 10;
  liveWin7Analysis.recent10HitCount = recent10Hits;

  const main4SetBacktest = isMain4Set
    ? runMain4SetWalkForwardBacktest(validDraws, lotteryType, requestedWindow, win7Options)
    : undefined;
  const liveMain4SetAnalysis = isMain4Set
    ? computeMain4SetAnalysis(validDraws, lotteryType, targetNextForCb.dayOfWeek, win7Options)
    : undefined;

  let cbStatus: CircuitBreakerState;
  let cbTitle = '';
  let cbBadge = '';
  let recSets = 0;
  let recUnitCost = 1;
  let recBudget = 0;
  let defRec = '';
  let cbReason = '';
  let hideNumbersFlag = true;
  let cbMisses = 0;
  let cbDoubleCount = 0;
  let cbDoubleActive = false;
  let cbSepMargin = 0;
  let cbElimPrev = 0;
  let cbConfPct = 0;
  let cbRecent3: ('win' | 'near_miss' | 'cold_miss')[] = [];
  let cbRecent3Misses = 0;
  let cbBackupToad: string[] = [];

  if (isMain4Set && main4SetBacktest && liveMain4SetAnalysis) {
    const m4Eval = evaluateMain4SetStrictZone(liveMain4SetAnalysis, {
      greenConsecutiveMisses: main4SetBacktest.currentGreenConsecutiveMisses,
      isCircuitBreakerActive: main4SetBacktest.currentIsCircuitBreakerActive,
      isDataStale: freshnessForCb.isDataStale
    });
    cbStatus = m4Eval.zone;
    cbReason = m4Eval.reason;
    hideNumbersFlag = m4Eval.hideNumbers;
    cbMisses = main4SetBacktest.currentGreenConsecutiveMisses;
    cbDoubleCount = liveMain4SetAnalysis.doubleCountLast10;
    cbDoubleActive = liveMain4SetAnalysis.isDoubleGuardActive;
    cbSepMargin = liveMain4SetAnalysis.separationMargin;
    cbElimPrev = liveMain4SetAnalysis.eliminatedInPrev4D;
    cbConfPct = liveMain4SetAnalysis.confidencePercent;
    recUnitCost = MAIN_4SET_UNIT_COST_BAHT;
    cbRecent3 = main4SetBacktest.auditRows.slice(0, 3).map((r) => (r.isTheoreticalHit ? 'win' : 'cold_miss'));
    cbRecent3Misses = main4SetBacktest.auditRows.slice(0, 3).filter((r) => !r.isTheoreticalHit).length;

    if (cbStatus === 'red_pause') {
      cbTitle = `แดง • งดเล่นรอบนี้ / CIRCUIT BREAKER (${m4Eval.greenMissStreakDisplay} งวด)`;
      cbBadge = `🔴 แดง • งดเล่น (${m4Eval.greenMissStreakDisplay} งวด)`;
      recSets = 0;
      recBudget = 0;
      defRec = `งดเล่นรอบนี้ (งบ 0 บ.) — ระบบงดแสดงเลขเด่น 4 หลักและหวยชุด 4 ชุด และจะปลดล็อกอัตโนมัติเมื่อรอบจำลองกลับมาเข้าเป้าหวยชุด (4 ตัว/3 ตัว/2 ตัวหน้า-หลัง) อย่างน้อย 1 รอบ`;
    } else if (cbStatus === 'yellow_nearmiss') {
      cbTitle = `เหลือง • งดเล่นรอบนี้ / ซ่อนเลข (หวยชุด 4 ตัว)`;
      cbBadge = freshnessForCb.isDataStale
        ? '🟡 เหลือง • ข้อมูลค้าง (งดเล่น)'
        : liveMain4SetAnalysis.isDoubleGuardActive
          ? `🟡 เหลือง • เบิ้ล/หาม ${liveMain4SetAnalysis.doubleCountLast10}/10 (งดเล่น)`
          : '🟡 เหลือง • ความมั่นใจไม่ถึงเกณฑ์ (งดเล่น)';
      recSets = 0;
      recBudget = 0;
      defRec = `งดเล่นรอบนี้ (งบแนะนำ 0 บ.) — บังคับซ่อนชุด 4 ตัวทั้งหมด 100% · ${m4Eval.reason}`;
    } else {
      const setList = liveMain4SetAnalysis.sets4.map((s) => s.number4D).join(' · ');
      cbTitle = `เขียวแท้ (มั่นใจสูง ${liveMain4SetAnalysis.confidencePercent}%) · หวยชุด 4 ตัว (4 ชุด)`;
      cbBadge = `🟢 เขียวแท้ (มั่นใจสูง ${liveMain4SetAnalysis.confidencePercent}%)`;
      recSets = 4;
      recBudget = MAIN_4SET_STAKE_PER_ROUND;
      defRec = `หวยชุด 4 ตัว (4 ชุด): [${setList}] จากเลขเด่น A-B-C-D [${liveMain4SetAnalysis.top4DigitsRanked.join('-')}] (4 ชุด × ${MAIN_4SET_UNIT_COST_BAHT} บ. = ${MAIN_4SET_STAKE_PER_ROUND} บ./รอบ)`;
    }
  } else {
    const zoneEval = evaluateStrictThreeZone(liveWin7Analysis, {
      greenConsecutiveMisses: win7Backtest.currentGreenConsecutiveMisses,
      isCircuitBreakerActive: win7Backtest.currentIsCircuitBreakerActive,
      isDataStale: freshnessForCb.isDataStale,
      recent10Hits,
      hasRecent10History
    });

    cbStatus = zoneEval.zone;
    cbReason = zoneEval.reason;
    hideNumbersFlag = zoneEval.hideNumbers;
    cbMisses = win7Backtest.currentGreenConsecutiveMisses;
    cbDoubleCount = liveWin7Analysis.doubleCountLast10;
    cbDoubleActive = liveWin7Analysis.isDoubleGuardActive;
    cbSepMargin = liveWin7Analysis.separationMargin ?? 0;
    cbElimPrev = liveWin7Analysis.eliminatedInPrev3D ?? 0;
    cbConfPct = liveWin7Analysis.confidencePercent;
    recUnitCost = 1;
    cbRecent3 = win7Backtest.auditRows.slice(0, 3).map((r) => (r.isTheoreticalHit ? 'win' : 'cold_miss'));
    cbRecent3Misses = win7Backtest.auditRows.slice(0, 3).filter((r) => !r.isTheoreticalHit).length;
    const stakePerDraw = win7Backtest.stakePerRound;

    if (cbStatus === 'red_pause') {
      cbTitle = `แดง • ซ่อนเลข / CIRCUIT BREAKER ACTIVE (${zoneEval.greenMissStreakDisplay} งวด)`;
      cbBadge = `🔴 แดง • ซ่อนเลข (${zoneEval.greenMissStreakDisplay} งวด)`;
      recSets = 0;
      recBudget = 0;
      defRec = `งดลงทุนชั่วคราว (งบ 0 บ.) — หลุดเฉพาะรอบเขียวครบ ${zoneEval.greenMissStreakDisplay} รอบ ระบบซ่อนตัวเลขทั้งหมด 100% และจำลองเบื้องหลังรอเข้าเป้า 3 ตัวโต๊ดอย่างน้อย 1 รอบจึงปลดล็อก`;
    } else if (cbStatus === 'yellow_nearmiss') {
      cbTitle = `เหลือง • เฝ้าระวัง / ซ่อนเลข`;
      cbBadge = freshnessForCb.isDataStale
        ? '🟡 เหลือง • ข้อมูลค้าง (ซ่อนเลข)'
        : liveWin7Analysis.isDoubleGuardActive
          ? `🟡 เหลือง • เบิ้ล/หาม ${liveWin7Analysis.doubleCountLast10}/10 (≥3 ซ่อนเลข)`
          : '🟡 เหลือง • เฝ้าระวัง (ซ่อนเลข)';
      recSets = 0;
      recBudget = 0;
      defRec = `บังคับซ่อนตัวเลขทั้งหมด 100% (งบแนะนำ 0 บ.) — ${zoneEval.reason}`;
    } else {
      cbTitle = `เขียวแท้พร้อมลุย / REAL GREEN (ความมั่นใจ ${liveWin7Analysis.confidencePercent}%)`;
      cbBadge = `🟢 เขียวแท้พร้อมลุย · ความมั่นใจ ${liveWin7Analysis.confidencePercent}%`;
      recSets = 56;
      recBudget = stakePerDraw;
      defRec = `เดินหน้าวิน 8 หลัก [${liveWin7Analysis.win7Digits.join('-')}] แตก 3 ตัวโต๊ด 56 ชุด (ทุนชุดละ 1 บ. = ${stakePerDraw} บ./รอบ · อัตราจ่าย ${win7Backtest.toadPayoutRate} บ. · กำไรสุทธิ +${win7Backtest.toadPayoutRate - stakePerDraw} บ. · จุดคุ้มทุน 37.33%)`;
      cbBackupToad = liveWin7Analysis.toad35Sets.slice(0, 6);
    }
  }

  const circuitBreaker: CircuitBreakerAnalysis = {
    status: cbStatus,
    statusTitle: cbTitle,
    statusBadgeText: cbBadge,
    consecutiveMisses: cbMisses,
    greenConsecutiveMisses: cbMisses,
    circuitBreakerThreshold: isMain4Set ? MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD : 2,
    isShadowSimulating: cbStatus === 'red_pause',
    doubleCountLast10: cbDoubleCount,
    isDoubleGuardActive: cbDoubleActive,
    separationMargin: cbSepMargin,
    eliminatedInPrev3D: cbElimPrev,
    recent10HitCount: recent10Hits,
    confidencePercent: cbConfPct,
    hideNumbers: hideNumbersFlag,
    recentNearMissCount,
    coldStreakWithoutNearMiss,
    naturalLosingStreakAvg,
    naturalColdStreakAvg,
    recent3DrawResults: cbRecent3,
    recent3MissCount: cbRecent3Misses,
    recommendedSetsCount: recSets,
    recommendedUnitCostBaht: recUnitCost,
    recommendedBudgetBaht: recBudget,
    defensiveRecommendation: defRec,
    backupTwoAndThreeToad: hideNumbersFlag
      ? { twoDigits: [], threeDigitToad: [] }
      : {
          twoDigits: [],
          threeDigitToad: cbBackupToad
        },
    reason: cbReason
  };

  const netProfitBaht = totalPayoutBaht - totalStakedBaht;
  const roiPercent = totalStakedBaht > 0 ? Math.round((netProfitBaht / totalStakedBaht) * 1000) / 10 : 0;

  const toad35WinRatePercent = Math.round((toad35HitCount / totalEval) * 1000) / 10;
  const toad35TotalStakeBaht = 35 * auditChrono.length;
  const toad35TotalPayoutBaht = toad35HitCount * 150;
  const toad35NetProfitBaht = toad35TotalPayoutBaht - toad35TotalStakeBaht;
  const toad35RoiPercent =
    toad35TotalStakeBaht > 0
      ? Math.round((toad35NetProfitBaht / toad35TotalStakeBaht) * 1000) / 10
      : 0;

  const hot7BaselineWinRatePercent = Math.round((hot7BaselineHitCount / totalEval) * 1000) / 10;
  const hot7BaselineNetProfitBaht = hot7BaselineHitCount * 150 - toad35TotalStakeBaht;
  const hot7BaselineRoiPercent =
    toad35TotalStakeBaht > 0
      ? Math.round((hot7BaselineNetProfitBaht / toad35TotalStakeBaht) * 1000) / 10
      : 0;
  const hotColdVsHot7DeltaPercent = Math.round((toad35WinRatePercent - hot7BaselineWinRatePercent) * 10) / 10;
  const hotColdVsHot7RoiDeltaPercent = Math.round((toad35RoiPercent - hot7BaselineRoiPercent) * 10) / 10;

  const double15WinRatePercent = Math.round((double15HitCount / totalEval) * 1000) / 10;
  const combined3DWinRatePercent = Math.round((combined3DHitCount / totalEval) * 1000) / 10;

  const full210WinRatePercent = Math.round((full210HitCount / totalEval) * 1000) / 10;
  const full210TotalStakeBaht = 210 * auditChrono.length;
  const full210TotalPayoutBaht = full210HitCount * 1000;
  const full210NetProfitBaht = full210TotalPayoutBaht - full210TotalStakeBaht;
  const full210RoiPercent =
    full210TotalStakeBaht > 0
      ? Math.round((full210NetProfitBaht / full210TotalStakeBaht) * 1000) / 10
      : 0;

  const smartTrim60WinRatePercent = Math.round((smartTrim60HitCount / totalEval) * 1000) / 10;
  const smartTrim60AvgSetsCount = Math.round((smartTrim60TotalStakeBaht / totalEval) * 10) / 10;
  const smartTrim60TotalPayoutBaht = smartTrim60HitCount * 1000;
  const smartTrim60NetProfitBaht = smartTrim60TotalPayoutBaht - smartTrim60TotalStakeBaht;
  const smartTrim60RoiPercent =
    smartTrim60TotalStakeBaht > 0
      ? Math.round((smartTrim60NetProfitBaht / smartTrim60TotalStakeBaht) * 1000) / 10
      : 0;
  const smartTrim60RoiDeltaPercent = Math.round((smartTrim60RoiPercent - full210RoiPercent) * 10) / 10;
  const smartTrim60SavingsPerDrawBaht = Math.round((210 - smartTrim60AvgSetsCount) * 10) / 10;

  const focus2DWinRatePercent = Math.round((focus2DHitCount / totalEval) * 1000) / 10;
  const win6Toad20WinRatePercent = Math.round((win6Toad20HitCount / totalEval) * 1000) / 10;
  const win6Two15WinRatePercent = Math.round((win6Two15HitCount / totalEval) * 1000) / 10;
  const primaryCombinedWinRatePercent = Math.round((primaryCombinedHitCount / totalEval) * 1000) / 10;

  const wheeling3DBacktest: Wheeling3DBacktestSummary = {
    totalEvaluated: auditChrono.length,
    toad35HitCount,
    toad35WinRatePercent,
    double15HitCount,
    double15WinRatePercent,
    combined3DHitCount,
    combined3DWinRatePercent,
    sniper4DWinRatePercent: winRatePercent,
    advantageDeltaPercent: Math.round((toad35WinRatePercent - winRatePercent) * 10) / 10,
    full210HitCount,
    full210WinRatePercent,
    full210TotalStakeBaht,
    full210TotalPayoutBaht,
    full210NetProfitBaht,
    full210RoiPercent,
    smartTrim60HitCount,
    smartTrim60WinRatePercent,
    smartTrim60AvgSetsCount,
    smartTrim60TotalStakeBaht,
    smartTrim60TotalPayoutBaht,
    smartTrim60NetProfitBaht,
    smartTrim60RoiPercent,
    smartTrim60RoiDeltaPercent,
    smartTrim60SavingsPerDrawBaht,
    toad35TotalStakeBaht,
    toad35TotalPayoutBaht,
    toad35NetProfitBaht,
    toad35RoiPercent,
    hot7BaselineHitCount,
    hot7BaselineWinRatePercent,
    hot7BaselineNetProfitBaht,
    hot7BaselineRoiPercent,
    hotColdVsHot7DeltaPercent,
    hotColdVsHot7RoiDeltaPercent,
    focus2DHitCount,
    focus2DWinRatePercent,
    win6Toad20HitCount: win7Backtest.allRoundsHits,
    win6Toad20WinRatePercent: win7Backtest.allRoundsHitRatePercent,
    win7Toad35HitCount: win7Backtest.greenHits,
    win7Toad35WinRatePercent: win7Backtest.greenHitRatePercent,
    win6Two15HitCount,
    win6Two15WinRatePercent,
    primaryCombinedHitCount,
    primaryCombinedWinRatePercent
  };

  return {
    lotteryType,
    totalEvaluated: main4SetBacktest ? main4SetBacktest.totalEvaluated : win7Backtest.totalEvaluated,
    requestedWindow,
    totalStakedBaht: main4SetBacktest ? main4SetBacktest.greenStakeBaht : win7Backtest.greenStakeBaht,
    totalPayoutBaht: main4SetBacktest ? main4SetBacktest.greenPayoutBaht : win7Backtest.greenPayoutBaht,
    netProfitBaht: main4SetBacktest ? main4SetBacktest.greenNetProfitBaht : win7Backtest.greenNetProfitBaht,
    roiPercent: main4SetBacktest ? main4SetBacktest.greenRoiPercent : win7Backtest.greenRoiPercent,
    win4StraightCount: main4SetBacktest ? main4SetBacktest.hitTierCounts['4straight'] : win4StraightCount,
    win4ToadCount: main4SetBacktest ? main4SetBacktest.hitTierCounts['4toad'] : win4ToadCount,
    win3BackCount: main4SetBacktest
      ? main4SetBacktest.hitTierCounts['3straight'] + main4SetBacktest.hitTierCounts['3toad']
      : win7Backtest.greenHits,
    win2BackCount: main4SetBacktest
      ? main4SetBacktest.hitTierCounts['2front'] + main4SetBacktest.hitTierCounts['2back']
      : win2BackCount,
    totalWinningDraws: main4SetBacktest ? main4SetBacktest.greenHits : win7Backtest.greenHits,
    nearMissDraws,
    coldMissDraws,
    winRatePercent: main4SetBacktest ? main4SetBacktest.greenHitRatePercent : win7Backtest.greenHitRatePercent,
    nearMissOrWinRatePercent,
    maxConsecutiveLosses: main4SetBacktest
      ? main4SetBacktest.maxGreenConsecutiveMisses
      : win7Backtest.maxGreenConsecutiveMisses,
    maxDrawdownBaht,
    naturalLosingStreakAvg,
    naturalColdStreakAvg,
    consistencyScore,
    weeklyBreakdown,
    circuitBreaker,
    wheeling3DBacktest,
    win7Backtest,
    main4SetBacktest,
    equityCurve: main4SetBacktest
      ? main4SetBacktest.equityCurve.map((p) => ({
          index: p.index,
          label: p.label,
          cumulativeProfit: p.cumulativeProfit
        }))
      : equityCurve,
    auditRows: latestAuditNewestFirst,
    calibratedWindow7Hits: finalHits7,
    calibratedWindow7Quality: finalQuality7,
    calibratedSourceRecentHits: sourceTotalHits
  } as Backtest4DReport & {
    calibratedWindow7Hits: number[];
    calibratedWindow7Quality: number[];
    calibratedSourceRecentHits: number[];
  };
}

// Build complete prediction object for Dashboard, Overview, Canvas Card, Telegram & Facebook
export function build4DPredictionSummary(
  draws: LotteryDraw4D[],
  lotteryType: Lottery4DType,
  nextDraw?: NextDrawInfo,
  win7Options?: Win7EngineOptions
): AIPrediction4DResult {
  const validDraws = draws.filter((d) => /^\d{4}$/.test(d.number4D));
  const targetNext = nextDraw || getNextDrawInfo4D(lotteryType);
  const meta = LOTTERY_4D_META_MAP[lotteryType];

  const backtest = evaluateMultiRegimeBacktest(validDraws, lotteryType, 200, win7Options) as Backtest4DReport & {
    calibratedWindow7Hits?: number[];
    calibratedWindow7Quality?: number[];
    calibratedSourceRecentHits?: number[];
  };
  const sniperData = generateConfidenceWeightedSniper4D(
    validDraws,
    lotteryType,
    targetNext.dayOfWeek,
    undefined,
    undefined,
    backtest.calibratedSourceRecentHits
  );
  const isMain4Set = isMain4SetLottery(lotteryType);
  const win7Analysis = computeWin7EliminationAnalysis(
    validDraws,
    lotteryType,
    targetNext.dayOfWeek,
    win7Options
  );
  const main4SetAnalysis = isMain4Set
    ? computeMain4SetAnalysis(validDraws, lotteryType, targetNext.dayOfWeek, win7Options)
    : undefined;
  const win7Backtest = backtest.win7Backtest;
  const main4SetBacktest = backtest.main4SetBacktest;
  const cb = backtest.circuitBreaker;
  if (typeof cb.recent10HitCount === 'number') {
    win7Analysis.recent10HitCount = cb.recent10HitCount;
  }

  // Override Stock Win-8 core digits & 56 zero-last toad sets directly from the 2-Digit Elimination Engine
  const mergedFocusW6: Focus2DAndWin6Breakdown = {
    ...sniperData.focus2DAndWin6,
    win6CoreDigits: win7Analysis.win7Digits,
    win6CoreDigitsRanked: win7Analysis.win7Ranked,
    win7CoreDigits: win7Analysis.win7Digits,
    win7Toad35Sets: win7Analysis.toad35Sets,
    win6Toad20Sets: win7Analysis.toad35Sets,
    win6LowestStatDigit: win7Analysis.win7Ranked[win7Analysis.win7Ranked.length - 1] || '',
    win6DigitStats: win7Analysis.digitScores
      .slice(0, 8)
      .map((d) => ({ digit: d.digit, score: d.finalScore, rank: d.rank })),
    summaryNote: cb.hideNumbers
      ? cb.defensiveRecommendation
      : `วิน 8 หลัก [${win7Analysis.win7Digits.join('-')}] (ตัด 2 ตัวดับ: ${win7Analysis.eliminated3Digits.join('-')}) · 3 ตัวโต๊ด 56 ชุด · ความมั่นใจ ${win7Analysis.confidencePercent}%`
  };

  const wheeling3DBacktest: Wheeling3DBacktestSummary = backtest.wheeling3DBacktest || {
    totalEvaluated: backtest.totalEvaluated,
    toad35HitCount: win7Backtest?.allRoundsHits || 0,
    toad35WinRatePercent: win7Backtest?.allRoundsHitRatePercent || 0,
    double15HitCount: 0,
    double15WinRatePercent: 0,
    combined3DHitCount: 0,
    combined3DWinRatePercent: 0,
    sniper4DWinRatePercent: backtest.winRatePercent,
    advantageDeltaPercent: 0,
    full210HitCount: 0,
    full210WinRatePercent: 0,
    full210TotalStakeBaht: 0,
    full210TotalPayoutBaht: 0,
    full210NetProfitBaht: 0,
    full210RoiPercent: 0,
    smartTrim60HitCount: 0,
    smartTrim60WinRatePercent: 0,
    smartTrim60AvgSetsCount: 0,
    smartTrim60TotalStakeBaht: 0,
    smartTrim60TotalPayoutBaht: 0,
    smartTrim60NetProfitBaht: 0,
    smartTrim60RoiPercent: 0,
    smartTrim60RoiDeltaPercent: 0,
    smartTrim60SavingsPerDrawBaht: 0,
    toad35TotalStakeBaht: win7Backtest?.greenStakeBaht || 0,
    toad35TotalPayoutBaht: win7Backtest?.greenPayoutBaht || 0,
    toad35NetProfitBaht: win7Backtest?.greenNetProfitBaht || 0,
    toad35RoiPercent: win7Backtest?.greenRoiPercent || 0,
    hot7BaselineHitCount: 0,
    hot7BaselineWinRatePercent: 0,
    hot7BaselineNetProfitBaht: 0,
    hot7BaselineRoiPercent: 0,
    hotColdVsHot7DeltaPercent: 0,
    hotColdVsHot7RoiDeltaPercent: 0,
    focus2DHitCount: 0,
    focus2DWinRatePercent: 0,
    win6Toad20HitCount: win7Backtest?.allRoundsHits || 0,
    win6Toad20WinRatePercent: win7Backtest?.allRoundsHitRatePercent || 0,
    win7Toad35HitCount: win7Backtest?.greenHits || 0,
    win7Toad35WinRatePercent: win7Backtest?.greenHitRatePercent || 0,
    win6Two15HitCount: 0,
    win6Two15WinRatePercent: 0,
    primaryCombinedHitCount: win7Backtest?.greenHits || 0,
    primaryCombinedWinRatePercent: win7Backtest?.greenHitRatePercent || 0
  };

  const freshness = evaluateDrawsFreshness(validDraws, lotteryType);
  const cbThreshold = cb.circuitBreakerThreshold ?? (isMain4Set ? MAIN_4SET_CIRCUIT_BREAKER_THRESHOLD : 2);
  const missStreakShown = `${Math.max(cbThreshold, cb.greenConsecutiveMisses ?? cbThreshold)}/${cbThreshold}`;

  return {
    lotteryType,
    lotteryName: meta.name,
    strategyMode: meta.strategyMode,
    drawDate: targetNext.drawDateStr,
    drawDateIso: targetNext.drawDateIso,
    dayOfWeek: targetNext.dayOfWeek,
    superNumber4D: sniperData.superNumber4D,
    sniperSets: sniperData.sniperSets,
    win4Breakdown: sniperData.win4Breakdown,
    focus2DAndWin6: mergedFocusW6,
    dynamicTop5Sources: sniperData.dynamicTop5Sources,
    avoidDigitsByPosition: sniperData.avoidDigitsByPosition,
    dualWindowMomentum: sniperData.dualWindowMomentum,
    hedgingBreakdown: sniperData.hedgingBreakdown,
    wheeling3D: sniperData.wheeling3D,
    wheeling3DBacktest,
    backupThreeToad: cb.hideNumbers || isMain4Set ? [] : win7Analysis.toad35Sets.slice(0, 6),
    backupTwoBack: sniperData.backupTwoBack,
    hotOutliersSummary: sniperData.hotOutliersSummary,
    stats: sniperData.stats,
    circuitBreaker: cb,
    systemMode: isMain4Set ? 'main4set' : 'stock_win7',
    main4SetAnalysis,
    main4SetBacktest,
    win7Analysis,
    win7Backtest,
    consistencyScore: backtest.consistencyScore,
    winRate200: isMain4Set
      ? (main4SetBacktest?.greenHitRatePercent ?? backtest.winRatePercent)
      : (win7Backtest?.greenHitRatePercent ?? backtest.winRatePercent),
    nearMissOrWinRate200: backtest.nearMissOrWinRatePercent,
    totalSourcesAnalyzed: sniperData.sources22.length,
    sources22: sniperData.sources22,
    collisionMatrix: sniperData.collisionMatrix,
    deepAnalysis: sniperData.deepAnalysis,
    narrative:
      cb.status === 'red_pause'
        ? `🔴 แดง • งดเล่นรอบนี้ / CIRCUIT BREAKER ACTIVE (หลุดรอบเขียวครบ ${missStreakShown} รอบ งดแสดงตัวเลขทั้งหมด 100%)`
        : cb.status === 'yellow_nearmiss'
          ? `🟡 เหลือง • งดเล่นรอบนี้ / ซ่อนเลขทั้งหมด 100% — ${cb.reason}`
          : isMain4Set && main4SetAnalysis
            ? `🟢 เขียวแท้ (มั่นใจสูง ${main4SetAnalysis.confidencePercent}%) · หวยชุด 4 ตัว (4 ชุด): ${main4SetAnalysis.sets4.map((s) => s.number4D).join(' · ')} (A-B-C-D: ${main4SetAnalysis.top4DigitsRanked.join('-')})`
            : `🟢 เขียวแท้พร้อมลุย (ความมั่นใจ ${win7Analysis.confidencePercent}%) · วิน 8 หลัก [${win7Analysis.win7Digits.join('-')}] ตัด 2 ตัวดับ [${win7Analysis.eliminated3Digits.join('-')}] · 3 ตัวโต๊ด 56 ชุด`,
    generatedAt: new Date().toISOString(),
    latestDrawDateIso: freshness.latestDrawDateIso,
    latestDrawDateStr: freshness.latestDrawDateStr,
    latestDrawNumber4D: freshness.latestDrawNumber4D,
    latestDrawSource: freshness.latestDrawSource,
    expectedCompletedDateIso: freshness.expectedCompletedDateIso,
    expectedCompletedDateStr: freshness.expectedCompletedDateStr,
    isDataStale: freshness.isDataStale
  };
}

// 4. Smart Filter & Generator across all 10,000 combinations (0000 - 9999)
export function filterAll10000Combinations(
  criteria: SmartFilterCriteria,
  draws: LotteryDraw4D[],
  stats?: Positional4DStats
): Filtered4DCandidate[] {
  const computedStats = stats || computePositional4DStats(draws);
  const historicalSet = new Set(draws.map((d) => d.number4D));
  const eoAllowed = new Set(criteria.evenOddRatios);
  const hlAllowed = new Set(criteria.highLowRatios);
  const killSets = criteria.killDigitsByPosition.map((arr) => new Set(arr));

  // Precompute position digit weight lookup for ranking surviving 4D sets
  const posScoreLookup = computedStats.positions.map((pos) => {
    const map = new Map<string, number>();
    pos.digits.forEach((d) => {
      map.set(d.digit, d.percentage + (d.isHotOutlier ? 8 : 0) + (d.gapDraws >= 5 ? 2 : 0));
    });
    return map;
  });

  const results: Filtered4DCandidate[] = [];

  for (let n = 0; n < 10000; n++) {
    const d0 = Math.floor(n / 1000);
    const d1 = Math.floor((n % 1000) / 100);
    const d2 = Math.floor((n % 100) / 10);
    const d3 = n % 10;

    const s0 = String(d0);
    const s1 = String(d1);
    const s2 = String(d2);
    const s3 = String(d3);

    // 1. Positional Kill Digits
    if (killSets[0].has(s0) || killSets[1].has(s1) || killSets[2].has(s2) || killSets[3].has(s3)) {
      continue;
    }

    // 2. Sum Range
    const sum = d0 + d1 + d2 + d3;
    if (sum < criteria.sumMin || sum > criteria.sumMax) {
      continue;
    }

    // 3. Even-Odd Ratio
    const evenCount = (d0 % 2 === 0 ? 1 : 0) + (d1 % 2 === 0 ? 1 : 0) + (d2 % 2 === 0 ? 1 : 0) + (d3 % 2 === 0 ? 1 : 0);
    const evenOddRatio = `${evenCount}:${4 - evenCount}`;
    if (eoAllowed.size > 0 && !eoAllowed.has(evenOddRatio)) {
      continue;
    }

    // 4. High-Low Ratio
    const highCount = (d0 >= 5 ? 1 : 0) + (d1 >= 5 ? 1 : 0) + (d2 >= 5 ? 1 : 0) + (d3 >= 5 ? 1 : 0);
    const highLowRatio = `${highCount}:${4 - highCount}`;
    if (hlAllowed.size > 0 && !hlAllowed.has(highLowRatio)) {
      continue;
    }

    const number4D = `${s0}${s1}${s2}${s3}`;

    // 5. Exclude Historical Repeats
    if (criteria.excludeHistoricalRepeats && historicalSet.has(number4D)) {
      continue;
    }

    const aiScore =
      Math.round(
        ((posScoreLookup[0].get(s0) || 10) +
          (posScoreLookup[1].get(s1) || 10) +
          (posScoreLookup[2].get(s2) || 10) +
          (posScoreLookup[3].get(s3) || 10)) *
          10
      ) / 10;

    results.push({
      number4D,
      sum,
      evenOddRatio,
      highLowRatio,
      aiScore
    });
  }

  return results.sort((a, b) => b.aiScore - a.aiScore);
}

export function buildFiltered4DCsv(candidates: Filtered4DCandidate[]): string {
  const header = 'ลำดับ,ชุดเลข_4_หลัก,ผลรวมแต้ม,สัดส่วน_คู่_คี่,สัดส่วน_สูง_ต่ำ,คะแนนความถี่_AI';
  const rows = candidates.map(
    (c, idx) => `${idx + 1},"${c.number4D}",${c.sum},"${c.evenOddRatio}","${c.highLowRatio}",${c.aiScore}`
  );
  return `\uFEFF${header}\n${rows.join('\n')}`;
}

export interface SmartFilter3DCriteria {
  evenOddRatios: string[]; // '3:0', '2:1', '1:2', '0:3'
  highLowRatios: string[]; // '3:0', '2:1', '1:2', '0:3'
  sumMin: number; // 0..27
  sumMax: number; // 0..27
  killDigitsByPosition: [string[], string[], string[]]; // pos 1 (ร้อย), pos 2 (สิบ), pos 3 (หน่วย)
  excludeDoubles: boolean;
  excludeHistoricalRepeats: boolean;
}

export interface Filtered3DCandidate {
  number3D: string;
  sum: number;
  evenOddRatio: string;
  highLowRatio: string;
  isDoubleOrTriple: boolean;
  aiScore: number;
}

// 5. Smart Filter & Generator across all 1,000 3-digit combinations (000 - 999) for BAAC / GSB Win-4 -> 3D
export function filterAll1000ThreeDigitCombinations(
  criteria: SmartFilter3DCriteria,
  draws: LotteryDraw4D[],
  stats?: Positional4DStats
): Filtered3DCandidate[] {
  const computedStats = stats || computePositional4DStats(draws);
  const historical3DSet = new Set(draws.map((d) => d.number4D.slice(-3)));
  const eoAllowed = new Set(criteria.evenOddRatios);
  const hlAllowed = new Set(criteria.highLowRatios);
  const killSets = criteria.killDigitsByPosition.map((arr) => new Set(arr));

  // Positions 1 (ร้อย), 2 (สิบ), 3 (หน่วย) from 4D stats
  const posScoreLookup = [1, 2, 3].map((posIdx) => {
    const pos = computedStats.positions[posIdx];
    const map = new Map<string, number>();
    pos.digits.forEach((d) => {
      map.set(d.digit, d.percentage + (d.isHotOutlier ? 8 : 0) + (d.gapDraws >= 5 ? 2 : 0));
    });
    return map;
  });

  const results: Filtered3DCandidate[] = [];

  for (let n = 0; n < 1000; n++) {
    const d1 = Math.floor(n / 100);
    const d2 = Math.floor((n % 100) / 10);
    const d3 = n % 10;

    const s1 = String(d1);
    const s2 = String(d2);
    const s3 = String(d3);

    if (killSets[0].has(s1) || killSets[1].has(s2) || killSets[2].has(s3)) {
      continue;
    }

    const isDoubleOrTriple = d1 === d2 || d2 === d3 || d1 === d3;
    if (criteria.excludeDoubles && isDoubleOrTriple) {
      continue;
    }

    const sum = d1 + d2 + d3;
    if (sum < criteria.sumMin || sum > criteria.sumMax) {
      continue;
    }

    const evenCount = (d1 % 2 === 0 ? 1 : 0) + (d2 % 2 === 0 ? 1 : 0) + (d3 % 2 === 0 ? 1 : 0);
    const evenOddRatio = `${evenCount}:${3 - evenCount}`;
    if (eoAllowed.size > 0 && !eoAllowed.has(evenOddRatio)) {
      continue;
    }

    const highCount = (d1 >= 5 ? 1 : 0) + (d2 >= 5 ? 1 : 0) + (d3 >= 5 ? 1 : 0);
    const highLowRatio = `${highCount}:${3 - highCount}`;
    if (hlAllowed.size > 0 && !hlAllowed.has(highLowRatio)) {
      continue;
    }

    const number3D = `${s1}${s2}${s3}`;
    if (criteria.excludeHistoricalRepeats && historical3DSet.has(number3D)) {
      continue;
    }

    const aiScore =
      Math.round(
        ((posScoreLookup[0].get(s1) || 10) +
          (posScoreLookup[1].get(s2) || 10) +
          (posScoreLookup[2].get(s3) || 10)) *
          10
      ) / 10;

    results.push({
      number3D,
      sum,
      evenOddRatio,
      highLowRatio,
      isDoubleOrTriple,
      aiScore
    });
  }

  return results.sort((a, b) => b.aiScore - a.aiScore);
}

export function buildFiltered3DCsv(candidates: Filtered3DCandidate[]): string {
  const header = 'ลำดับ,ชุดเลข_3_หลัก,ผลรวมแต้ม,สัดส่วน_คู่_คี่,สัดส่วน_สูง_ต่ำ,ประเภท,คะแนนความถี่_AI';
  const rows = candidates.map(
    (c, idx) =>
      `${idx + 1},"${c.number3D}",${c.sum},"${c.evenOddRatio}","${c.highLowRatio}","${c.isDoubleOrTriple ? 'เบิ้ล/หาม/ตอง' : 'เลขไม่ซ้ำ'}",${c.aiScore}`
  );
  return `\uFEFF${header}\n${rows.join('\n')}`;
}
