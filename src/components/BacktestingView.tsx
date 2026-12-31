import React, { useMemo, useState } from 'react';
import {
  DEFAULT_WIN7_WEIGHTS,
  LOTTERY_4D_META_MAP,
  autoTuneMarketWeights,
  evaluateMultiRegimeBacktest
} from '../data/lottery4DDatabase';
import {
  AutoTuneResult,
  Backtest4DAuditRow,
  Lottery4DType,
  LotteryDraw4D,
  Win7EngineOptions
} from '../types/lottery';
import {
  Activity,
  TrendingUp,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Search,
  BarChart3,
  CheckCircle2,
  PauseCircle,
  RefreshCw
} from 'lucide-react';

interface BacktestingViewProps {
  draws: LotteryDraw4D[];
  lotteryType: Lottery4DType;
  recalcVersion?: number;
  win7Options?: Win7EngineOptions;
  onUpdateWin7Options?: (opts: Win7EngineOptions) => void;
  onRecalculateAll?: () => Promise<void> | void;
  onNavigateToIngest?: () => void;
}

type AuditFilter = 'all' | 'win' | 'nearmiss' | 'cold' | 'defensive';

export const BacktestingView: React.FC<BacktestingViewProps> = ({
  draws,
  lotteryType,
  recalcVersion = 0,
  win7Options,
  onUpdateWin7Options,
  onRecalculateAll,
  onNavigateToIngest
}) => {
  const meta = LOTTERY_4D_META_MAP[lotteryType];
  const [windowSize, setWindowSize] = useState<number>(200);
  const [payoutInput, setPayoutInput] = useState<number>(win7Options?.toadPayoutRate ?? 150);
  const [filterMode, setFilterMode] = useState<AuditFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [localRecalcSeed, setLocalRecalcSeed] = useState(0);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [recalcDoneText, setRecalcDoneText] = useState<string | null>(null);
  const [isAutoTuning, setIsAutoTuning] = useState(false);
  const [tuneResult, setTuneResult] = useState<AutoTuneResult | null>(null);

  const effectiveWin7Options = useMemo<Win7EngineOptions>(
    () => ({
      ...win7Options,
      toadPayoutRate: Math.max(1, Number(payoutInput) || 150)
    }),
    [win7Options, payoutInput]
  );

  const report = useMemo(
    () => evaluateMultiRegimeBacktest(draws, lotteryType, windowSize, effectiveWin7Options),
    [draws, lotteryType, windowSize, effectiveWin7Options, recalcVersion, localRecalcSeed]
  );

  const win7Bt = report.win7Backtest;
  const m4Bt = report.main4SetBacktest;
  const isMain4Set = Boolean(m4Bt);
  const cb = report.circuitBreaker;

  const handleRunAutoTune = () => {
    setIsAutoTuning(true);
    setTuneResult(null);
    window.setTimeout(() => {
      try {
        const res = autoTuneMarketWeights(draws, lotteryType, windowSize, effectiveWin7Options);
        setTuneResult(res);
      } finally {
        setIsAutoTuning(false);
      }
    }, 10);
  };

  const handleApplyTunedWeights = () => {
    if (!tuneResult) return;
    onUpdateWin7Options?.({
      ...effectiveWin7Options,
      weights: tuneResult.tunedWeights
    });
    setLocalRecalcSeed((s) => s + 1);
    setRecalcDoneText(
      `บันทึกค่าน้ำหนัก Auto-Tune สำหรับ ${meta.shortName} เรียบร้อยแล้ว (กำไรสุทธิเพิ่ม ${tuneResult.profitDeltaBaht >= 0 ? '+' : ''}${tuneResult.profitDeltaBaht.toLocaleString()} บ.)`
    );
    setTimeout(() => setRecalcDoneText(null), 5000);
  };

  const handleResetDefaultWeights = () => {
    onUpdateWin7Options?.({
      ...effectiveWin7Options,
      weights: { ...DEFAULT_WIN7_WEIGHTS }
    });
    setTuneResult(null);
    setLocalRecalcSeed((s) => s + 1);
  };

  const handleRecalcClick = async () => {
    setIsRecalculating(true);
    setRecalcDoneText(null);
    try {
      if (onRecalculateAll) {
        await onRecalculateAll();
      }
      setLocalRecalcSeed((s) => s + 1);
      setRecalcDoneText(
        `คำนวณสถิติย้อนหลัง ${report.totalEvaluated} งวดใหม่เรียบร้อยแล้ว (เกณฑ์ 2 ตัวบน-ล่าง / 3 ตัวโต๊ด วิน 6 หลัก)`
      );
      setTimeout(() => setRecalcDoneText(null), 5000);
    } finally {
      setIsRecalculating(false);
    }
  };

  const filteredRows = useMemo<Backtest4DAuditRow[]>(() => {
    return report.auditRows.filter((row) => {
      if (filterMode === 'win' && !row.isWin) return false;
      if (filterMode === 'nearmiss' && !row.isNearMiss) return false;
      if (filterMode === 'cold' && (row.isWin || row.isNearMiss)) return false;
      if (filterMode === 'defensive' && row.circuitBreakerStateAtDraw === 'normal') return false;

      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const matches =
          row.actual4D.includes(q) ||
          row.drawDate.toLowerCase().includes(q) ||
          row.sniperSets.some((s) => s.includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [report.auditRows, filterMode, searchTerm]);

  // Build SVG equity curve geometry
  const chartSvg = useMemo(() => {
    const pts = report.equityCurve;
    if (pts.length === 0) return null;

    const width = 920;
    const height = 220;
    const padLeft = 56;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 30;
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;

    const vals = [0, ...pts.map((p) => p.cumulativeProfit)];
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const span = Math.max(1000, maxVal - minVal);

    const toX = (idx: number) =>
      padLeft + (pts.length <= 1 ? innerW / 2 : (idx / (pts.length - 1)) * innerW);
    const toY = (val: number) => padTop + ((maxVal - val) / span) * innerH;

    const polylinePoints = pts.map((p, i) => `${toX(i).toFixed(1)},${toY(p.cumulativeProfit).toFixed(1)}`).join(' ');
    const areaPoints = `${toX(0).toFixed(1)},${toY(0).toFixed(1)} ${polylinePoints} ${toX(pts.length - 1).toFixed(1)},${toY(0).toFixed(1)}`;
    const zeroY = toY(0);

    return {
      width,
      height,
      padLeft,
      padRight,
      zeroY,
      minVal,
      maxVal,
      polylinePoints,
      areaPoints,
      lastProfit: pts[pts.length - 1].cumulativeProfit
    };
  }, [report.equityCurve]);

  const cbColorClasses =
    cb.status === 'red_pause'
      ? {
          wrap: 'bg-rose-950/30 border-rose-500/40',
          badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
          title: 'text-rose-200',
          icon: <PauseCircle className="w-5 h-5 text-rose-400 shrink-0" />
        }
      : cb.status === 'yellow_nearmiss'
        ? {
            wrap: 'bg-amber-950/30 border-amber-500/40',
            badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
            title: 'text-amber-200',
            icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          }
        : {
            wrap: 'bg-emerald-950/25 border-emerald-500/35',
            badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
            title: 'text-emerald-200',
            icon: <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          };

  return (
    <div className="space-y-6">
      {/* Header Control Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="text-xs font-medium text-amber-400 mb-1">
            Multi-Regime Causal Walk-Forward Backtest · {meta.name}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            ทดสอบย้อนหลัง {report.totalEvaluated} งวดล่าสุด & ระบบประคองพอร์ตอัจฉริยะ
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            จำลองคำนวณงวดต่อวดแบบ Zero Look-Ahead (ใช้สถิติก่อนวันออกจริงเท่านั้น) พร้อมตรวจจับ Near-Miss และปรับขนาดเงินทุนอัตโนมัติ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {[50, 100, 200].map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWindowSize(w)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                windowSize === w
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {w} งวดล่าสุด
            </button>
          ))}
          <button
            type="button"
            onClick={handleRecalcClick}
            disabled={isRecalculating}
            className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRecalculating ? 'animate-spin' : ''}`} />
            <span>{isRecalculating ? 'กำลังคำนวณ...' : 'คำนวณสถิติย้อนหลังใหม่ทั้งหมด'}</span>
          </button>
          {onNavigateToIngest && (
            <button
              type="button"
              onClick={onNavigateToIngest}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
            >
              + นำเข้าผลย้อนหลังเพิ่ม
            </button>
          )}
        </div>
      </div>

      {recalcDoneText && (
        <div className="rounded-xl bg-emerald-950/40 border border-emerald-500/40 px-4 py-2.5 text-xs text-emerald-200 font-medium">
          {recalcDoneText}
        </div>
      )}

      {/* สถานะพอร์ต (เขียว: เข้า 2/3, รอบก่อนเข้า & 7 งวด ≥3 · เหลือง: ลดทุน 50% · แดง: แจ้งเตือนอย่างเดียว ซ่อนตัวเลข) */}
      <div className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cb.status === 'red_pause' ? 'bg-rose-950/60 border-2 border-rose-500' : cbColorClasses.wrap}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
              {cbColorClasses.icon}
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${cbColorClasses.badge}`}>
                  {cb.statusBadgeText}
                </span>
                <span className="text-xs text-slate-300 tabular-nums">
                  {cb.status === 'red_pause'
                    ? 'แจ้งเตือนอย่างเดียว · งดแสดงตัวเลขทั้งหมด'
                    : `เช็ก 3 & 7 งวดล่าสุด · หลุดติดกัน ${cb.consecutiveMisses} งวด`}
                </span>
                {cb.recent3DrawResults && cb.recent3DrawResults.length > 0 && (
                  <span className="text-xs font-mono text-slate-300 tabular-nums">
                    ({cb.recent3DrawResults
                      .map((r) => (r === 'win' ? 'เข้า' : r === 'near_miss' ? 'เฉียด' : 'หลุด'))
                      .join(' → ')})
                  </span>
                )}
              </div>
              <h2 className={`text-lg sm:text-xl font-extrabold ${cbColorClasses.title}`}>
                {cb.statusTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {cb.reason}
              </p>
            </div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800 rounded-xl px-4 py-3 shrink-0 min-w-[260px]">
            <div className="text-xs text-slate-400">งบลงทุนแนะนำสำหรับงวดถัดไป</div>
            <div className="text-xl font-bold text-white font-mono tabular-nums mt-0.5">
              {cb.recommendedBudgetBaht.toLocaleString()} บาท{' '}
              <span className="text-xs font-sans font-normal text-slate-400">
                {cb.status === 'red_pause'
                  ? '(งดลงทุนชั่วคราว)'
                  : `(${cb.recommendedSetsCount} ชุด × ${cb.recommendedUnitCostBaht} บ.)`}
              </span>
            </div>
            <div className={`text-xs mt-1 ${cb.status === 'red_pause' ? 'text-rose-300 font-semibold' : 'text-amber-300'}`}>
              {cb.defensiveRecommendation}
            </div>
          </div>
        </div>
      </div>

      {/* Main 6 Lotteries: หวยชุด 4 ตัว (4 ชุด) 6-Tier Walk-Forward Backtest */}
      {isMain4Set && m4Bt && (
        <div className="rounded-2xl bg-slate-900/85 border border-amber-500/35 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-amber-300">
                Strict No-Lookahead Walk-Forward · หวยชุด 4 ตัว (4 ชุด: ABCD · CDAB · ACBD · DBCA)
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                ผล Backtest หวยชุด 4 ตัว ({m4Bt.totalEvaluated} งวดล่าสุด) — นับเข้าทั้ง 6 ประเภทรางวัล
              </h2>
              <p className="text-xs text-slate-400">
                นับว่า &ldquo;เข้า&rdquo; เมื่อผลรางวัลตรงกับ 4 ตัวตรง, 4 ตัวโต๊ด, 3 ตัวตรง, 3 ตัวโต๊ด, 2 ตัวหน้า หรือ 2 ตัวหลัง ของชุดใดชุดหนึ่งใน 4 ชุด · จำลองทุน {m4Bt.unitCostBaht} บ./ชุด ({m4Bt.stakePerRound} บ./รอบ)
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-amber-200 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 shrink-0">
              4ตรง: 120k · 3ตรง: 41k · 4/3โต๊ด: 5k · 2หน้า/หลัง: 1.7k
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
            <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/35 p-3.5">
              <div className="text-[11px] text-emerald-300">อัตราเข้าเป้าโซนเขียวแท้ (มั่นใจสูง)</div>
              <div className="text-xl font-extrabold font-mono text-emerald-300 mt-0.5">
                {m4Bt.greenHitRatePercent}%
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                เข้า {m4Bt.greenHits}/{m4Bt.greenRounds} รอบเขียว
              </div>
            </div>
            <div className="rounded-xl bg-amber-950/25 border border-amber-500/35 p-3.5">
              <div className="text-[11px] text-amber-300">กำไร/ขาดทุนสุทธิโซนเขียว</div>
              <div className={`text-xl font-extrabold font-mono mt-0.5 ${m4Bt.greenNetProfitBaht >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                {m4Bt.greenNetProfitBaht >= 0 ? '+' : ''}{m4Bt.greenNetProfitBaht.toLocaleString()} บ.
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                ROI {m4Bt.greenRoiPercent}% · ทุน {m4Bt.greenStakeBaht.toLocaleString()} บ.
              </div>
            </div>
            <div className="rounded-xl bg-sky-950/30 border border-sky-500/35 p-3.5">
              <div className="text-[11px] text-sky-300">ประหยัดทุนขาดทุน (vs เล่นทุกงวด)</div>
              <div className={`text-xl font-extrabold font-mono mt-0.5 ${m4Bt.savedLossBaht >= 0 ? 'text-sky-300' : 'text-rose-300'}`}>
                {m4Bt.savedLossBaht >= 0 ? '+' : ''}{m4Bt.savedLossBaht.toLocaleString()} บ.
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                เล่นทุกงวดเข้า {m4Bt.allRoundsHits}/{m4Bt.totalEvaluated} ({m4Bt.allRoundsHitRatePercent}%)
              </div>
            </div>
            <div className="rounded-xl bg-rose-950/25 border border-rose-500/35 p-3.5">
              <div className="text-[11px] text-rose-300">Circuit Breaker (6/6 รอบ)</div>
              <div className="text-xl font-extrabold font-mono text-white mt-0.5">
                {m4Bt.circuitBreakerTriggers} ครั้ง
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                ปลดล็อก Shadow {m4Bt.shadowUnlocks} ครั้ง
              </div>
            </div>
          </div>

          {/* 6-Tier Prize Breakdown */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 font-mono tabular-nums text-center">
            {([
              { id: '4straight', label: '4 ตัวตรง' },
              { id: '4toad', label: '4 ตัวโต๊ด' },
              { id: '3straight', label: '3 ตัวตรง' },
              { id: '3toad', label: '3 ตัวโต๊ด' },
              { id: '2front', label: '2 ตัวหน้า' },
              { id: '2back', label: '2 ตัวหลัง' }
            ] as const).map((tier) => (
              <div key={tier.id} className="rounded-xl bg-slate-950/80 border border-slate-800 p-2.5 space-y-0.5">
                <div className="text-[10px] font-sans text-slate-400">{tier.label}</div>
                <div className="text-base font-extrabold text-amber-300">
                  {m4Bt.hitTierCounts[tier.id]} ครั้ง
                </div>
                <div className="text-[10px] text-emerald-300">
                  (เขียว {m4Bt.greenHitTierCounts[tier.id]})
                </div>
              </div>
            ))}
          </div>

          {/* Zone Accuracy Comparison Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">โซนความเสี่ยง</th>
                  <th className="py-2.5 px-3 text-right font-semibold">จำนวนรอบ</th>
                  <th className="py-2.5 px-3 text-right font-semibold">ลงเงินจริง</th>
                  <th className="py-2.5 px-3 text-right font-semibold">เข้าเป้า (6 เกณฑ์)</th>
                  <th className="py-2.5 px-3 text-right font-semibold">ความแม่นยำ</th>
                  <th className="py-2.5 px-3 text-right font-semibold">ทุนรวม</th>
                  <th className="py-2.5 px-3 text-right font-semibold">ผลตอบแทน</th>
                  <th className="py-2.5 px-3 text-right font-semibold">กำไร/ขาดทุนสุทธิ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono">
                {m4Bt.zoneBreakdown.map((row) => (
                  <tr
                    key={row.zone}
                    className={
                      row.zone === 'green'
                        ? 'bg-emerald-950/20 text-emerald-100'
                        : row.zone === 'yellow'
                          ? 'bg-amber-950/15 text-amber-100'
                          : row.zone === 'red'
                            ? 'bg-rose-950/15 text-rose-100'
                            : 'bg-slate-950/40 text-slate-200 font-semibold'
                    }
                  >
                    <td className="py-2.5 px-3 font-sans font-semibold whitespace-nowrap">{row.label}</td>
                    <td className="py-2.5 px-3 text-right">{row.roundsCount}</td>
                    <td className="py-2.5 px-3 text-right">{row.playedCount}</td>
                    <td className="py-2.5 px-3 text-right">{row.hitCount}</td>
                    <td className="py-2.5 px-3 text-right font-bold">{row.hitRatePercent}%</td>
                    <td className="py-2.5 px-3 text-right">{row.stakeBaht.toLocaleString()} บ.</td>
                    <td className="py-2.5 px-3 text-right">{row.payoutBaht.toLocaleString()} บ.</td>
                    <td
                      className={`py-2.5 px-3 text-right font-bold ${
                        row.netProfitBaht > 0
                          ? 'text-emerald-300'
                          : row.netProfitBaht < 0
                            ? 'text-rose-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {row.netProfitBaht > 0 ? '+' : ''}{row.netProfitBaht.toLocaleString()} บ. ({row.roiPercent}%)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Audit Rows for Main 4-Set System */}
          <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-xl border border-slate-800">
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="sticky top-0 bg-slate-950 text-slate-400 border-b border-slate-800 z-10">
                <tr>
                  <th className="py-2 px-3 font-semibold">งวดวันที่</th>
                  <th className="py-2 px-3 font-semibold">ผล 4D จริง</th>
                  <th className="py-2 px-3 font-semibold">เด่น A-B-C-D / 4 ชุด</th>
                  <th className="py-2 px-3 font-semibold">โซน</th>
                  <th className="py-2 px-3 font-semibold">ผลตรวจ</th>
                  <th className="py-2 px-3 text-right font-semibold">สุทธิ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {m4Bt.auditRows.slice(0, 60).map((row) => (
                  <tr key={row.drawId} className="hover:bg-slate-950/60">
                    <td className="py-2 px-3 whitespace-nowrap text-slate-300">{row.drawDate}</td>
                    <td className="py-2 px-3 font-mono font-bold text-amber-300">{row.actual4D}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-200">
                      <span className="text-sky-300 mr-1.5">[{row.top4DigitsRanked.join('-')}]</span>
                      {row.sets4.join(' · ')}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-semibold">
                      {row.zone === 'normal' ? (
                        <span className="text-emerald-300">เขียวแท้</span>
                      ) : row.zone === 'red_pause' ? (
                        <span className="text-rose-300">แดง (งด)</span>
                      ) : (
                        <span className="text-amber-300">เหลือง (งด)</span>
                      )}
                    </td>
                    <td className={`py-2 px-3 ${row.isTheoreticalHit ? 'text-emerald-300 font-semibold' : 'text-slate-400'}`}>
                      {row.hitLabel}
                    </td>
                    <td className={`py-2 px-3 text-right font-mono font-bold ${row.netProfitBaht > 0 ? 'text-emerald-300' : row.netProfitBaht < 0 ? 'text-rose-300' : 'text-slate-500'}`}>
                      {row.netProfitBaht > 0 ? '+' : ''}{row.netProfitBaht.toLocaleString()} บ.
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Win-7 3-Digit Toad (35 sets) 200-Draw Controls + Zone Accuracy Table + Auto-Tune (Stock 15 Lotteries) */}
      {!isMain4Set && win7Bt && (
        <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-emerald-400">
                Strict No-Lookahead Walk-Forward · วิน 8 หลัก 3 ตัวโต๊ด 56 ชุด (ทุน 56 บ. · จ่าย 150 บ. · กำไรสุทธิ +94 บ. · จุดคุ้มทุน 37.33%)
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                เปรียบเทียบความแม่นยำรายโซน ({win7Bt.totalEvaluated} งวดล่าสุด) &amp; Auto-Tune Market Weights
              </h2>
              <p className="text-xs text-slate-400">
                คำนวณงวดที่ t จากผลรางวัล 0..t-1 เท่านั้น · ข้ามการลงทุนในโซนเหลือง/แดง (เบิ้ล/หาม ≤2/10 · 10 งวดล่าสุด &gt; 37.33%) · ปลดล็อก Circuit Breaker เมื่อเข้าเป้าจำลอง ≥1 รอบ
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300">
                <span>อัตราจ่ายโต๊ด:</span>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={payoutInput}
                  onChange={(e) => {
                    const v = Math.max(1, Number(e.target.value) || 120);
                    setPayoutInput(v);
                    onUpdateWin7Options?.({ ...effectiveWin7Options, toadPayoutRate: v });
                  }}
                  className="w-16 bg-slate-900 border border-slate-700 rounded-md px-2 py-0.5 text-white font-mono text-right focus:outline-none focus:border-amber-400"
                />
                <span>บ.</span>
              </label>
              {[120, 150].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setPayoutInput(preset);
                    onUpdateWin7Options?.({ ...effectiveWin7Options, toadPayoutRate: preset });
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold cursor-pointer ${
                    payoutInput === preset
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {preset} บ.
                </button>
              ))}
              <button
                type="button"
                onClick={handleRunAutoTune}
                disabled={isAutoTuning}
                className="px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Activity className={`w-3.5 h-3.5 ${isAutoTuning ? 'animate-spin' : ''}`} />
                <span>{isAutoTuning ? 'กำลังจูน...' : 'Auto-Tune Market Weights'}</span>
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
            <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/35 p-3.5">
              <div className="text-[11px] text-emerald-300">กำไรสุทธิโซนเขียว (PLAY)</div>
              <div className={`text-xl font-extrabold font-mono mt-0.5 ${win7Bt.greenNetProfitBaht >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                {win7Bt.greenNetProfitBaht >= 0 ? '+' : ''}{win7Bt.greenNetProfitBaht.toLocaleString()} บ.
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                ROI {win7Bt.greenRoiPercent}% · เล่น {win7Bt.greenRounds} รอบ
              </div>
            </div>
            <div className="rounded-xl bg-sky-950/30 border border-sky-500/35 p-3.5">
              <div className="text-[11px] text-sky-300">ประหยัดทุนขาดทุน (vs เล่นทุกงวด)</div>
              <div className={`text-xl font-extrabold font-mono mt-0.5 ${win7Bt.savedLossBaht >= 0 ? 'text-sky-300' : 'text-rose-300'}`}>
                {win7Bt.savedLossBaht >= 0 ? '+' : ''}{win7Bt.savedLossBaht.toLocaleString()} บ.
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                เล่นทุกงวด {win7Bt.allRoundsNetProfitBaht.toLocaleString()} บ.
              </div>
            </div>
            <div className="rounded-xl bg-rose-950/25 border border-rose-500/35 p-3.5">
              <div className="text-[11px] text-rose-300">Circuit Breaker (2/2 รอบ)</div>
              <div className="text-xl font-extrabold font-mono text-white mt-0.5">
                {win7Bt.circuitBreakerTriggers} ครั้ง
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                ปลดล็อก Shadow {win7Bt.shadowUnlocks} ครั้ง
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5">
              <div className="text-[11px] text-slate-400">ค่าน้ำหนักที่ใช้งานปัจจุบัน</div>
              <div className="text-xs font-mono text-amber-300 font-bold mt-1 leading-relaxed">
                W1:{(win7Bt.weightsUsed.w1Momentum * 100).toFixed(0)} · W2:{(win7Bt.weightsUsed.w2GapReversion * 100).toFixed(0)} · W3:{(win7Bt.weightsUsed.w3MarkovCoOccur * 100).toFixed(0)} · W4:{(win7Bt.weightsUsed.w4DayOfWeek * 100).toFixed(0)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                ตัดร้อน3 -{win7Bt.weightsUsed.overheatedPenalty} · โซนคะแนน {win7Bt.weightsUsed.yellowAvgScoreThreshold}–{(win7Bt.weightsUsed.yellowMaxAvgScoreThreshold ?? 64) - 0.1} · Sep {win7Bt.weightsUsed.yellowMinSeparation ?? 18}–{(win7Bt.weightsUsed.yellowMaxSeparation ?? 36) - 0.1} · เบิ้ล ≤2/10 · คุ้มทุน 37.33%
              </div>
            </div>
          </div>

          {/* Zone Accuracy Comparison Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">โซนความเสี่ยง</th>
                  <th className="py-2.5 px-3 text-right font-semibold">จำนวนรอบ</th>
                  <th className="py-2.5 px-3 text-right font-semibold">ลงเงินจริง</th>
                  <th className="py-2.5 px-3 text-right font-semibold">เข้าเป้าโต๊ด</th>
                  <th className="py-2.5 px-3 text-right font-semibold">ความแม่นยำ</th>
                  <th className="py-2.5 px-3 text-right font-semibold">ทุนรวม</th>
                  <th className="py-2.5 px-3 text-right font-semibold">ผลตอบแทน</th>
                  <th className="py-2.5 px-3 text-right font-semibold">กำไร/ขาดทุนสุทธิ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono">
                {win7Bt.zoneBreakdown.map((row) => (
                  <tr
                    key={row.zone}
                    className={
                      row.zone === 'green'
                        ? 'bg-emerald-950/20 text-emerald-100'
                        : row.zone === 'yellow'
                          ? 'bg-amber-950/15 text-amber-100'
                          : row.zone === 'red'
                            ? 'bg-rose-950/15 text-rose-100'
                            : 'bg-slate-950/40 text-slate-200 font-semibold'
                    }
                  >
                    <td className="py-2.5 px-3 font-sans font-semibold whitespace-nowrap">{row.label}</td>
                    <td className="py-2.5 px-3 text-right">{row.roundsCount}</td>
                    <td className="py-2.5 px-3 text-right">{row.playedCount}</td>
                    <td className="py-2.5 px-3 text-right">{row.hitCount}</td>
                    <td className="py-2.5 px-3 text-right font-bold">{row.hitRatePercent}%</td>
                    <td className="py-2.5 px-3 text-right">{row.stakeBaht.toLocaleString()} บ.</td>
                    <td className="py-2.5 px-3 text-right">{row.payoutBaht.toLocaleString()} บ.</td>
                    <td
                      className={`py-2.5 px-3 text-right font-bold ${
                        row.netProfitBaht > 0
                          ? 'text-emerald-300'
                          : row.netProfitBaht < 0
                            ? 'text-rose-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {row.netProfitBaht > 0 ? '+' : ''}{row.netProfitBaht.toLocaleString()} บ. ({row.roiPercent}%)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Auto-Tune Result Box */}
          {tuneResult && (
            <div className="rounded-xl bg-indigo-950/35 border border-indigo-500/50 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1 text-xs">
                <div className="font-bold text-indigo-200">
                  ผลลัพธ์ Auto-Tune ({tuneResult.candidatesTested} ชุดค่าน้ำหนัก · {meta.shortName})
                </div>
                <div className="text-slate-300 font-mono tabular-nums">
                  เดิม: {tuneResult.baselineNetProfitBaht >= 0 ? '+' : ''}{tuneResult.baselineNetProfitBaht.toLocaleString()} บ. ({tuneResult.baselineGreenHitRate}% / {tuneResult.baselineGreenRounds} รอบ)
                  {'  →  '}
                  <strong className="text-emerald-300">
                    ใหม่: {tuneResult.tunedNetProfitBaht >= 0 ? '+' : ''}{tuneResult.tunedNetProfitBaht.toLocaleString()} บ. ({tuneResult.tunedGreenHitRate}% / {tuneResult.tunedGreenRounds} รอบ)
                  </strong>
                  {' '}
                  <span className="text-amber-300">
                    ({tuneResult.profitDeltaBaht >= 0 ? '+' : ''}{tuneResult.profitDeltaBaht.toLocaleString()} บ.)
                  </span>
                </div>
                <div className="text-[11px] font-mono text-indigo-300/90">
                  ชุดแนะนำ: W1={Math.round(tuneResult.tunedWeights.w1Momentum * 100)}% · W2={Math.round(tuneResult.tunedWeights.w2GapReversion * 100)}% · W3={Math.round(tuneResult.tunedWeights.w3MarkovCoOccur * 100)}% · W4={Math.round(tuneResult.tunedWeights.w4DayOfWeek * 100)}% · Penalty=-{tuneResult.tunedWeights.overheatedPenalty} · YellowThr={tuneResult.tunedWeights.yellowAvgScoreThreshold}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleApplyTunedWeights}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  นำค่าน้ำหนักนี้ไปใช้กับ {meta.shortName}
                </button>
                <button
                  type="button"
                  onClick={handleResetDefaultWeights}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  คืนค่าเริ่มต้น
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5 Key Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 tabular-nums">
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>กำไร/ขาดทุนสุทธิ ({report.totalEvaluated} งวด)</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div
            className={`text-2xl font-bold font-mono mt-2 ${
              report.netProfitBaht >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {report.netProfitBaht >= 0 ? '+' : ''}
            {report.netProfitBaht.toLocaleString()} บ.
          </div>
          <div className="text-xs text-slate-500 mt-1">
            ROI: {report.roiPercent >= 0 ? '+' : ''}{report.roiPercent}% · ทุนรวม {report.totalStakedBaht.toLocaleString()} บ.
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>Win Rate เข้าเป้า / เกาะกลุ่ม</span>
            <CheckCircle2 className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white mt-2">
            {report.winRatePercent}%{' '}
            <span className="text-sm font-normal text-amber-300">
              / {report.nearMissOrWinRatePercent}%
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            เข้าเต็ม {report.totalWinningDraws} งวด · Near-Miss {report.nearMissDraws} งวด
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>Max Drawdown สูงสุด</span>
            <ShieldAlert className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-rose-300 mt-2">
            -{report.maxDrawdownBaht.toLocaleString()} บ.
          </div>
          <div className="text-xs text-slate-500 mt-1">
            หลุดติดกันสูงสุด {report.maxConsecutiveLosses} งวด (เฉลี่ย {report.naturalLosingStreakAvg} งวด)
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>Consistency Score</span>
            <Activity className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-sky-300 mt-2">
            {report.consistencyScore} <span className="text-sm text-slate-500">/ 100</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            ความสม่ำเสมอของสูตรข้ามสัปดาห์
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>{meta.strategyMode === 'win4_3d' ? 'สถิติวิน 4 ตัว / 3D / 2D' : 'สถิติแตกย่อย 4D/3D/2D'}</span>
            <BarChart3 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-sm font-mono text-slate-200 mt-2 space-y-1">
            {meta.strategyMode === 'win4_3d' ? (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">แตก 3 ตัวตรง/โต๊ด:</span>
                  <span className="font-bold text-amber-300">{report.win3BackCount} งวด</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">วิน 2 ตัว 12 หาง:</span>
                  <span className="font-bold text-emerald-300">{report.win2BackCount} งวด</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">4 ตัวตรง / โต๊ด:</span>
                  <span className="font-bold text-amber-300">{report.win4StraightCount} / {report.win4ToadCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">3 ตัวท้าย / 2 ตัวท้าย:</span>
                  <span className="font-bold text-emerald-300">{report.win3BackCount} / {report.win2BackCount}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Primary Strategy Backtest: ชุดเลขเด่น 2 ตัว & วิน 6 หลัก (เน้นโต๊ด/ไม่ปักหลัก) */}
      {report.wheeling3DBacktest && (
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <div className="text-xs font-medium text-emerald-400">
                Primary Strategy Backtest · Dynamic Top 5 จาก 22 แหล่ง (7 งวดล่าสุด) + เลขดับ 4 หลัก
              </div>
              <h3 className="text-base font-bold text-white">
                อัตราเข้าเป้ากลยุทธ์หลัก: ชุดเลขเด่น 2 ตัว &amp; วิน 6 หลัก ({report.wheeling3DBacktest.totalEvaluated} งวด)
              </h3>
            </div>
            <div className="text-xs font-mono tabular-nums text-amber-300 font-bold">
              รวมเข้าเป้าจริง (2 ตัว 10 หาง หรือ โต๊ด 20 ชุด): {report.wheeling3DBacktest.primaryCombinedWinRatePercent ?? 0}%
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-1">
              <div className="text-xs text-slate-400">ชุดเลขเด่น 2 ตัว (กลับหน้า-หลัง)</div>
              <div className="text-2xl font-mono font-extrabold text-amber-300">
                {report.wheeling3DBacktest.focus2DWinRatePercent ?? 0}%
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                เข้า {report.wheeling3DBacktest.focus2DHitCount ?? 0}/{report.wheeling3DBacktest.totalEvaluated} งวด
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-1">
              <div className="text-xs text-slate-400">วิน 6 หลัก 3 ตัวโต๊ด 20 ชุด (ไม่สนหลัก)</div>
              <div className="text-2xl font-mono font-extrabold text-emerald-300">
                {report.wheeling3DBacktest.win6Toad20WinRatePercent ?? 0}%
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                เข้า {report.wheeling3DBacktest.win6Toad20HitCount ?? 0}/{report.wheeling3DBacktest.totalEvaluated} งวด
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-1">
              <div className="text-xs text-slate-400">วิน 6 หลัก 2 ตัว 15 คู่ (อ้างอิงแยก · ไม่นับรวม)</div>
              <div className="text-2xl font-mono font-extrabold text-sky-300">
                {report.wheeling3DBacktest.win6Two15WinRatePercent ?? 0}%
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                เข้า {report.wheeling3DBacktest.win6Two15HitCount ?? 0}/{report.wheeling3DBacktest.totalEvaluated} งวด
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-1">
              <div className="text-xs text-slate-400">รวมเข้าเป้าจริง (เด่น 2 ตัว 10 หาง + โต๊ด 20 ชุด)</div>
              <div className="text-2xl font-mono font-extrabold text-white">
                {report.wheeling3DBacktest.primaryCombinedWinRatePercent ?? 0}%
              </div>
              <div className="text-[11px] font-mono text-emerald-400">
                เข้า {report.wheeling3DBacktest.primaryCombinedHitCount ?? 0}/{report.wheeling3DBacktest.totalEvaluated} งวด
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Historical 7-Digit 3D Wheeling ROI Reference (6 Hot + 1 Cold Rebound vs 7 Hot & 210 vs Smart Trim Top 60) */}
      {report.wheeling3DBacktest && (
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <div className="text-xs font-medium text-amber-400">
                Historical Wheeling Benchmark ({report.wheeling3DBacktest.totalEvaluated} งวด · ข้อมูลเปรียบเทียบอ้างอิงเดิม — ระบบปัจจุบันหวยหุ้นใช้วิน 8 หลัก 56 ชุด)
              </div>
              <h3 className="text-base font-bold text-white">
                เปรียบเทียบผลตอบแทนอ้างอิง (ชุดทดสอบเก่า): 35 ชุด (ทุน 35 บ. → จ่าย 150 บ.) &amp; 3 ตัวตรง 210 vs Smart Trim 60
              </h3>
            </div>
            <div className="text-xs font-mono tabular-nums text-emerald-300">
              รวมชุดทดสอบ + กันเบิ้ล 15 เข้า {report.wheeling3DBacktest.combined3DHitCount}/{report.wheeling3DBacktest.totalEvaluated} งวด ({report.wheeling3DBacktest.combined3DWinRatePercent}%)
            </div>
          </div>

          {/* Toad 35 (35 Baht -> 150 Baht): 6 Hot + 1 Cold Rebound vs 7 Hot Baseline */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-xl bg-slate-950/70 border border-slate-800 p-4 tabular-nums">
            <div className="space-y-1">
              <div className="text-xs text-emerald-400 font-semibold">
                ชุดทดสอบอ้างอิง: 6 เลขร้อน + 1 เลขเย็นกันน็อก (35 ชุด)
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-mono font-extrabold text-emerald-300">
                  {report.wheeling3DBacktest.toad35WinRatePercent}%
                </span>
                <span className={`text-sm font-mono font-bold ${report.wheeling3DBacktest.toad35NetProfitBaht >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {report.wheeling3DBacktest.toad35NetProfitBaht >= 0 ? '+' : ''}
                  {report.wheeling3DBacktest.toad35NetProfitBaht.toLocaleString()} บ. (ROI {report.wheeling3DBacktest.toad35RoiPercent >= 0 ? '+' : ''}{report.wheeling3DBacktest.toad35RoiPercent}%)
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                เข้า {report.wheeling3DBacktest.toad35HitCount}/{report.wheeling3DBacktest.totalEvaluated} งวด · ทุนรวม {report.wheeling3DBacktest.toad35TotalStakeBaht.toLocaleString()} บ. → รับ {report.wheeling3DBacktest.toad35TotalPayoutBaht.toLocaleString()} บ.
              </div>
            </div>

            <div className="space-y-1 md:border-l md:border-slate-800 md:pl-4">
              <div className="text-xs text-slate-400 font-semibold">
                สูตรเดิม: 7 เลขร้อนทั้งหมด (Top 7 Dual-Window)
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-mono font-extrabold text-sky-300">
                  {report.wheeling3DBacktest.hot7BaselineWinRatePercent}%
                </span>
                <span className={`text-sm font-mono font-bold ${report.wheeling3DBacktest.hot7BaselineNetProfitBaht >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {report.wheeling3DBacktest.hot7BaselineNetProfitBaht >= 0 ? '+' : ''}
                  {report.wheeling3DBacktest.hot7BaselineNetProfitBaht.toLocaleString()} บ. (ROI {report.wheeling3DBacktest.hot7BaselineRoiPercent >= 0 ? '+' : ''}{report.wheeling3DBacktest.hot7BaselineRoiPercent}%)
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                เข้า {report.wheeling3DBacktest.hot7BaselineHitCount}/{report.wheeling3DBacktest.totalEvaluated} งวด · ทุน 35 บ./งวด · จ่าย 150 บ.
              </div>
            </div>

            <div className="space-y-1 md:border-l md:border-slate-800 md:pl-4">
              <div className="text-xs text-amber-300 font-semibold">
                ส่วนต่าง (6 ร้อน + 1 เย็น เทียบ 7 ร้อน)
              </div>
              <div className="text-2xl font-mono font-extrabold text-white">
                {report.wheeling3DBacktest.hotColdVsHot7DeltaPercent >= 0 ? '+' : ''}
                {report.wheeling3DBacktest.hotColdVsHot7DeltaPercent}% Win
              </div>
              <div className="text-[11px] font-mono text-amber-300">
                ROI ต่าง {report.wheeling3DBacktest.hotColdVsHot7RoiDeltaPercent >= 0 ? '+' : ''}
                {report.wheeling3DBacktest.hotColdVsHot7RoiDeltaPercent}% ({report.wheeling3DBacktest.toad35HitCount - report.wheeling3DBacktest.hot7BaselineHitCount >= 0 ? '+' : ''}{report.wheeling3DBacktest.toad35HitCount - report.wheeling3DBacktest.hot7BaselineHitCount} งวด)
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 bg-slate-950/60">
                  <th className="py-2.5 px-3 font-medium">กลยุทธ์ 3 ตัวตรง (7 หลัก)</th>
                  <th className="py-2.5 px-3 font-medium text-right">ชุด/งวด</th>
                  <th className="py-2.5 px-3 font-medium text-right">เข้าตรง (งวด / %)</th>
                  <th className="py-2.5 px-3 font-medium text-right">ทุนรวม</th>
                  <th className="py-2.5 px-3 font-medium text-right">รับรวม (1,000x)</th>
                  <th className="py-2.5 px-3 font-medium text-right">กำไร/ขาดทุนสุทธิ</th>
                  <th className="py-2.5 px-3 font-medium text-right">ROI (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono">
                <tr className="hover:bg-slate-950/50">
                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-200">
                    ลงเต็ม 210 ชุดตรง (P(7,3))
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-300">210</td>
                  <td className="py-2.5 px-3 text-right text-amber-300">
                    {report.wheeling3DBacktest.full210HitCount} ({report.wheeling3DBacktest.full210WinRatePercent}%)
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-300">
                    {report.wheeling3DBacktest.full210TotalStakeBaht.toLocaleString()} บ.
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-200">
                    {report.wheeling3DBacktest.full210TotalPayoutBaht.toLocaleString()} บ.
                  </td>
                  <td className={`py-2.5 px-3 text-right font-bold ${report.wheeling3DBacktest.full210NetProfitBaht >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {report.wheeling3DBacktest.full210NetProfitBaht >= 0 ? '+' : ''}
                    {report.wheeling3DBacktest.full210NetProfitBaht.toLocaleString()} บ.
                  </td>
                  <td className={`py-2.5 px-3 text-right font-bold ${report.wheeling3DBacktest.full210RoiPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {report.wheeling3DBacktest.full210RoiPercent >= 0 ? '+' : ''}
                    {report.wheeling3DBacktest.full210RoiPercent}%
                  </td>
                </tr>
                <tr className="hover:bg-slate-950/50 bg-emerald-950/15">
                  <td className="py-2.5 px-3 font-sans font-semibold text-emerald-300">
                    คัดพิเศษ Smart Trim Top 60 (ตัด Sum &lt;6/&gt;24 &amp; ตอง · ไม่ล็อกหลัก)
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-300">
                    {report.wheeling3DBacktest.smartTrim60AvgSetsCount}
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-300">
                    {report.wheeling3DBacktest.smartTrim60HitCount} ({report.wheeling3DBacktest.smartTrim60WinRatePercent}%)
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-200">
                    {report.wheeling3DBacktest.smartTrim60TotalStakeBaht.toLocaleString()} บ.
                  </td>
                  <td className="py-2.5 px-3 text-right text-white">
                    {report.wheeling3DBacktest.smartTrim60TotalPayoutBaht.toLocaleString()} บ.
                  </td>
                  <td className={`py-2.5 px-3 text-right font-bold ${report.wheeling3DBacktest.smartTrim60NetProfitBaht >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {report.wheeling3DBacktest.smartTrim60NetProfitBaht >= 0 ? '+' : ''}
                    {report.wheeling3DBacktest.smartTrim60NetProfitBaht.toLocaleString()} บ.
                  </td>
                  <td className={`py-2.5 px-3 text-right font-bold ${report.wheeling3DBacktest.smartTrim60RoiPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {report.wheeling3DBacktest.smartTrim60RoiPercent >= 0 ? '+' : ''}
                    {report.wheeling3DBacktest.smartTrim60RoiPercent}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="text-[11px] text-slate-400 font-mono tabular-nums flex flex-wrap items-center justify-between gap-2">
            <span>
              ส่วนต่าง ROI (Smart Trim 60 เทียบ 210 ชุด): <strong className="text-sky-300">{report.wheeling3DBacktest.smartTrim60RoiDeltaPercent >= 0 ? '+' : ''}{report.wheeling3DBacktest.smartTrim60RoiDeltaPercent}%</strong>
            </span>
            <span>
              ประหยัดต้นทุนเฉลี่ย <strong className="text-emerald-300">{report.wheeling3DBacktest.smartTrim60SavingsPerDrawBaht} บ./งวด</strong> ({Math.round((report.wheeling3DBacktest.smartTrim60SavingsPerDrawBaht / 210) * 100)}%)
            </span>
          </div>
        </div>
      )}

      {/* Equity Curve + Weekly Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Equity Curve */}
        <div className="lg:col-span-7 rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-white">
                กราฟเส้นสะสมกำไร (Equity Curve · {report.totalEvaluated} งวด)
              </h3>
              <p className="text-xs text-slate-400">
                {meta.strategyMode === 'win4_3d'
                  ? 'จำลอง 360 บ./งวด (เขียว 100%) · โหมดเหลืองลดทุน 50% (180 บ.) · โหมดแดงงดลงทุน (0 บ.)'
                  : 'รวมผลของการลดทุน 50% (180 บ.) เมื่อไม่ผ่านเกณฑ์สีเขียว และงดลงทุน (0 บ.) เมื่อหลุดครบ 3/3 งวด'}
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-300">
              จุดสูงสุด +{Math.max(0, ...report.equityCurve.map((p) => p.cumulativeProfit)).toLocaleString()} บ.
            </div>
          </div>

          {chartSvg ? (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartSvg.width} ${chartSvg.height}`}
                className="w-full h-56 min-w-[540px]"
                role="img"
                aria-label="กราฟเส้นกำไรสะสมย้อนหลัง"
              >
                <defs>
                  <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartSvg.lastProfit >= 0 ? '#10b981' : '#f43f5e'} stopOpacity="0.28" />
                    <stop offset="100%" stopColor={chartSvg.lastProfit >= 0 ? '#10b981' : '#f43f5e'} stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Zero Baseline */}
                <line
                  x1={chartSvg.padLeft}
                  y1={chartSvg.zeroY}
                  x2={chartSvg.width - chartSvg.padRight}
                  y2={chartSvg.zeroY}
                  stroke="#334155"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x={chartSvg.padLeft - 8}
                  y={chartSvg.zeroY + 4}
                  textAnchor="end"
                  fill="#64748b"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  0
                </text>
                <text
                  x={chartSvg.padLeft - 8}
                  y="24"
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  {chartSvg.maxVal >= 1000 ? `${Math.round(chartSvg.maxVal / 1000)}k` : chartSvg.maxVal}
                </text>
                <text
                  x={chartSvg.padLeft - 8}
                  y={chartSvg.height - 32}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  {chartSvg.minVal <= -1000 ? `${Math.round(chartSvg.minVal / 1000)}k` : chartSvg.minVal}
                </text>

                <polygon points={chartSvg.areaPoints} fill="url(#eqFill)" />
                <polyline
                  fill="none"
                  stroke={chartSvg.lastProfit >= 0 ? '#34d399' : '#fb7185'}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  points={chartSvg.polylinePoints}
                />
              </svg>
            </div>
          ) : (
            <div className="py-16 text-center text-xs text-slate-500">ไม่มีข้อมูลเพียงพอสำหรับวาดกราฟ</div>
          )}
        </div>

        {/* Weekly Win Rate Breakdown */}
        <div className="lg:col-span-5 rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-base font-bold text-white">Win Rate แยกรายสัปดาห์</h3>
            <p className="text-xs text-slate-400">
              ติดตามเสถียรภาพรายสัปดาห์ (อัตราเข้าเต็ม vs เกาะกลุ่ม Near-Miss)
            </p>
          </div>

          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1 tabular-nums">
            {report.weeklyBreakdown.slice(0, 14).map((wk) => (
              <div
                key={wk.weekKey}
                className="flex items-center justify-between gap-3 bg-slate-950/60 border border-slate-800/80 rounded-xl px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-200">{wk.weekLabel}</div>
                  <div className="text-[11px] text-slate-500">
                    {wk.drawsCount} งวด · เข้า {wk.winCount} · เฉียด {wk.nearMissCount}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="font-mono font-bold text-amber-300">
                      เข้า/เฉียด {wk.nearMissRatePercent}%
                    </div>
                    <div
                      className={`font-mono text-[11px] ${
                        wk.netProfitBaht >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {wk.netProfitBaht >= 0 ? '+' : ''}
                      {wk.netProfitBaht.toLocaleString()} บ.
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 200-Draw Audit Inspector Table */}
      <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-base font-bold text-white">
              ตารางตรวจสอบผลรายงวด (Audit Trail · {filteredRows.length} จาก {report.auditRows.length} งวด)
            </h3>
            <p className="text-xs text-slate-400">
              แสดงชุด 4 ตัวที่ระบบเลือกให้ล่วงหน้า สถานะ Circuit Breaker และผลการตรวจสอบเทียบเลขออกจริง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหาเลข 4 ตัว หรือวันที่..."
                className="bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-mono"
              />
            </div>

            {([
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'win', label: 'เข้าเป้า' },
              { id: 'nearmiss', label: 'Near-Miss' },
              { id: 'defensive', label: 'ลดพอร์ต/พัก' },
              { id: 'cold', label: 'หลุดขาด' }
            ] as { id: AuditFilter; label: string }[]).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilterMode(btn.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  filterMode === btn.id
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-slate-950 border border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs tabular-nums">
            <thead className="sticky top-0 bg-slate-950 text-slate-400 border-b border-slate-800 z-10">
              <tr>
                <th className="py-3 px-3 font-medium">งวดวันที่</th>
                <th className="py-3 px-3 font-medium">ผล 4D จริง</th>
                <th className="py-3 px-3 font-medium">ชุด 2 ตัวเด่นที่ AI คัดให้เล่น</th>
                <th className="py-3 px-3 font-medium">สถานะพอร์ต</th>
                <th className="py-3 px-3 font-medium">ผลการตรวจ</th>
                <th className="py-3 px-3 font-medium text-right">สุทธิ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredRows.map((row) => {
                const statusLabel =
                  row.circuitBreakerStateAtDraw === 'red_pause'
                    ? 'งดลงทุนชั่วคราว (0 บ.)'
                    : row.circuitBreakerStateAtDraw === 'yellow_nearmiss'
                      ? 'เฝ้าระวัง 1 ชุด'
                      : 'ปกติ 3 ชุด';
                const statusColor =
                  row.circuitBreakerStateAtDraw === 'red_pause'
                    ? 'text-rose-400'
                    : row.circuitBreakerStateAtDraw === 'yellow_nearmiss'
                      ? 'text-amber-300'
                      : 'text-emerald-400';

                return (
                  <tr key={row.drawId} className="hover:bg-slate-950/60 transition-colors">
                    <td className="py-3 px-3 text-slate-300 whitespace-nowrap">
                      <div className="font-medium text-white">{row.drawDate}</div>
                      <div className="text-[11px] text-slate-500">{row.dayOfWeek}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-mono font-bold text-base text-amber-300 tracking-wider">
                        {row.actual4D}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1.5 font-mono">
                        {row.sniperSets.map((setNum, idx) => {
                          const played = row.setsPlayedCount > 0 && idx < row.setsPlayedCount;
                          return (
                            <span
                              key={`${row.drawId}-${setNum}-${idx}`}
                              className={`px-2 py-0.5 rounded border text-xs ${
                                !played
                                  ? 'bg-slate-950/40 border-slate-800/60 text-slate-500 line-through'
                                  : setNum === row.actual4D
                                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold'
                                    : 'bg-slate-950 border-slate-700 text-slate-200'
                              }`}
                            >
                              {setNum}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className={`py-3 px-3 font-medium whitespace-nowrap ${statusColor}`}>
                      {statusLabel}
                    </td>
                    <td className="py-3 px-3 text-slate-300 max-w-xs">
                      <span
                        className={
                          row.isWin
                            ? 'text-emerald-300 font-semibold'
                            : row.isNearMiss
                              ? 'text-amber-300 font-medium'
                              : 'text-slate-400'
                        }
                      >
                        {row.detailText}
                      </span>
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono font-bold whitespace-nowrap ${
                        row.netProfitBaht > 0
                          ? 'text-emerald-400'
                          : row.netProfitBaht < 0
                            ? 'text-rose-400'
                            : 'text-slate-500'
                      }`}
                    >
                      {row.netProfitBaht > 0 ? '+' : ''}
                      {row.netProfitBaht.toLocaleString()} บ.
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
