import React, { useEffect, useMemo, useState } from 'react';
import {
  AIPrediction4DResult,
  DayOfWeekFactorMode,
  LotteryDraw4D,
  NextDrawInfo,
  PostDrawScorecard,
  Source4DCategory,
  Win7EngineOptions
} from '../types/lottery';
import {
  Target,
  ShieldCheck,
  AlertTriangle,
  PauseCircle,
  Sparkles,
  Download,
  Send,
  BarChart2,
  Sliders,
  Globe,
  Flame,
  BookOpen,
  Table2,
  ListChecks,
  Search,
  Copy,
  Check,
  RefreshCw,
  Loader2,
  Award,
  Zap,
  Ban,
  Filter,
  Share2,
  Image as ImageIcon
} from 'lucide-react';
import { copyTextSafely } from '../utils/clipboard';
import { renderLotteryCardToCanvas } from '../utils/canvasCard';
import { formatFacebookCaptionText } from '../utils/telegramFormat';
import { isMain4SetLotteryNameOrId } from '../utils/main4SetEngine';

interface DashboardViewProps {
  prediction: AIPrediction4DResult;
  nextDraw: NextDrawInfo;
  totalDrawsInDb: number;
  win7Options?: Win7EngineOptions;
  onUpdateWin7Options?: (opts: Win7EngineOptions) => void;
  onDrawsUpdated?: (nextDraws: LotteryDraw4D[]) => void;
  onRecalculateStats?: () => Promise<void> | void;
  onNavigateToIngest: () => void;
  onNavigateToStatistics: () => void;
  onNavigateToBacktest: () => void;
  onNavigateToTelegram: () => void;
  onOpenCardModal: () => void;
}

type ConsensusSubTab = 'collision' | 'sources' | 'deep_analysis';
type CategoryFilter = 'all' | 'top5' | Source4DCategory;
type BudgetSetCountOption = 1 | 3 | 4 | 5 | 12;

const BUDGET_MODE_OPTIONS: { count: BudgetSetCountOption; label: string; costBaht: number }[] = [
  { count: 1, label: '1 ชุด (120 บ.)', costBaht: 120 },
  { count: 3, label: '3 ชุด (360 บ.)', costBaht: 360 },
  { count: 4, label: '4 ชุด (480 บ.)', costBaht: 480 },
  { count: 5, label: '5 ชุด (600 บ.)', costBaht: 600 },
  { count: 12, label: '12 ชุด (1,440 บ.)', costBaht: 1440 }
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  prediction,
  nextDraw,
  totalDrawsInDb,
  win7Options,
  onUpdateWin7Options,
  onDrawsUpdated,
  onRecalculateStats,
  onNavigateToIngest,
  onNavigateToStatistics,
  onNavigateToBacktest,
  onNavigateToTelegram,
  onOpenCardModal
}) => {
  const cb = prediction.circuitBreaker;
  const isRedPause = cb.status === 'red_pause';
  const isYellowGuard = cb.status === 'yellow_nearmiss';
  const hideNumbers = isRedPause || isYellowGuard || Boolean(cb.hideNumbers);
  const isMain4Set = prediction.systemMode === 'main4set' && Boolean(prediction.main4SetAnalysis);
  const isMain4SetMarket =
    prediction.systemMode === 'main4set' ||
    isMain4SetLotteryNameOrId(prediction.lotteryType, prediction.lotteryName);
  const cbThreshold = cb.circuitBreakerThreshold ?? (isMain4SetMarket ? 6 : 2);
  const greenMissShown = `${Math.max(cbThreshold, cb.greenConsecutiveMisses ?? cbThreshold)}/${cbThreshold}`;
  const m4Info = prediction.main4SetAnalysis;
  const m4Bt = prediction.main4SetBacktest;
  const win7Info = prediction.win7Analysis;
  const isWin4Mode = prediction.strategyMode === 'win4_3d';
  const focusW6 = prediction.focus2DAndWin6;
  const dynTop5 = prediction.dynamicTop5Sources;
  const avoidPositions = prediction.avoidDigitsByPosition;
  const w3Bt = prediction.wheeling3DBacktest;
  const dayOfWeekEnabled = win7Options?.dayOfWeekEnabled !== false;
  const dayOfWeekMode: DayOfWeekFactorMode = win7Options?.dayOfWeekMode === 'traditional' ? 'traditional' : 'empirical';

  const [consensusTab, setConsensusTab] = useState<ConsensusSubTab>('collision');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('top5');
  const [sourceQuery, setSourceQuery] = useState('');
  const [budgetSetsCount, setBudgetSetsCount] = useState<BudgetSetCountOption>(3);

  const [copiedFocus2D, setCopiedFocus2D] = useState(false);
  const [copiedFocus20, setCopiedFocus20] = useState(false);
  const [copiedWin6Toad20, setCopiedWin6Toad20] = useState(false);
  const [copiedWin6Two30, setCopiedWin6Two30] = useState(false);
  const [copiedWin6Straight, setCopiedWin6Straight] = useState(false);
  const [copiedDoubleHam, setCopiedDoubleHam] = useState(false);
  const [copiedFbCaption, setCopiedFbCaption] = useState(false);
  const [downloadedFbCard, setDownloadedFbCard] = useState(false);
  const [copied24Sets, setCopied24Sets] = useState(false);
  const [copiedHedge, setCopiedHedge] = useState(false);
  const [winPoolMode, setWinPoolMode] = useState<'win6' | 'win5'>('win6');
  const [twoDigitMode, setTwoDigitMode] = useState<'full' | 'budget'>('full');
  const [showSecondary4D, setShowSecondary4D] = useState(false);
  const [showExtraDetails, setShowExtraDetails] = useState(false);

  const [isVerifyingLatest, setIsVerifyingLatest] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [recalcNotice, setRecalcNotice] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [lastScorecard, setLastScorecard] = useState<PostDrawScorecard | null>(null);

  useEffect(() => {
    setLastScorecard(null);
    setVerifyNotice(null);
  }, [prediction.lotteryType]);

  const activeSniperSets = useMemo(
    () => prediction.sniperSets.slice(0, budgetSetsCount),
    [prediction.sniperSets, budgetSetsCount]
  );

  const activeHedging = useMemo(() => {
    const uniq = (arr: string[]) => Array.from(new Set(arr));
    const nums = activeSniperSets.map((s) => s.number4D);
    if (nums.length === 0) return prediction.hedgingBreakdown;
    return {
      threeDigitFront: uniq(nums.map((n) => n.slice(0, 3))),
      threeDigitBack: uniq(nums.map((n) => n.slice(-3))),
      twoDigitFront: uniq(nums.map((n) => n.slice(0, 2))),
      twoDigitBack: uniq(nums.map((n) => n.slice(-2)))
    };
  }, [activeSniperSets, prediction.hedgingBreakdown]);

  const handleCopyGroup = async (
    text: string,
    setter: React.Dispatch<React.SetStateAction<boolean>>
  ) => {
    await copyTextSafely(text);
    setter(true);
    setTimeout(() => setter(false), 2000);
  };

  const budget2DPairs = focusW6.win6Budget2DPairs || focusW6.win6TwoDigit15Pairs.slice(0, 9);
  const budget2DPerms =
    focusW6.win6Budget2DPerms ||
    budget2DPairs.flatMap((pair) => [pair, `${pair[1]}${pair[0]}`]);
  const top3DoubleHedge = focusW6.win6Top3DoubleHedge || {
    top3Digits: focusW6.win6CoreDigitsRanked.slice(0, 3),
    doubles2D: focusW6.win6CoreDigitsRanked.slice(0, 3).map((d) => `${d}${d}`),
    doublesAndHams3D: []
  };
  const starred5Pairs = focusW6.focus2DPairs.slice(0, 5);

  const lowestStatDigit =
    focusW6.win6LowestStatDigit || focusW6.win6CoreDigitsRanked[focusW6.win6CoreDigitsRanked.length - 1];
  const win5Toad10Sets =
    focusW6.win5Toad10Sets ||
    focusW6.win6Toad20Sets.filter((t) => !t.includes(lowestStatDigit));
  const win5Two10Pairs =
    focusW6.win5TwoDigit10Pairs ||
    focusW6.win6TwoDigit15Pairs.filter((p) => !p.includes(lowestStatDigit));
  const win5Two20Perms =
    focusW6.win5TwoDigit20Perms ||
    win5Two10Pairs.flatMap((pair) => [pair, `${pair[1]}${pair[0]}`]);
  const win5Doubles5Sets =
    focusW6.win5Doubles5Sets ||
    focusW6.win6Doubles6Sets.filter((d) => !d.includes(lowestStatDigit));

  const activeToadSets = winPoolMode === 'win5' ? win5Toad10Sets : focusW6.win6Toad20Sets;
  const activeDoubleSets = winPoolMode === 'win5' ? win5Doubles5Sets : focusW6.win6Doubles6Sets;

  const displayed2DPairs =
    winPoolMode === 'win5'
      ? win5Two10Pairs
      : twoDigitMode === 'budget'
        ? budget2DPairs
        : focusW6.win6TwoDigit15Pairs;
  const displayed2DPerms =
    winPoolMode === 'win5'
      ? win5Two20Perms
      : twoDigitMode === 'budget'
        ? budget2DPerms
        : focusW6.win6TwoDigit30Perms;

  const handleCopyFacebookCaption = async () => {
    const caption = formatFacebookCaptionText(prediction);
    await handleCopyGroup(caption, setCopiedFbCaption);
  };

  const handleDownloadFacebookCard = () => {
    const canvas = document.createElement('canvas');
    const cardFooter = isMain4Set
      ? 'AI หวยหลัก 6 ตลาด · หวยชุด 4 ตัว (4 ชุด)'
      : 'AI หวยหุ้น · วิน 8 หลัก 3 ตัวโต๊ด 56 ชุด';
    renderLotteryCardToCanvas(canvas, prediction, cardFooter);
    const link = document.createElement('a');
    link.download = `fb-card-${prediction.lotteryType}-${prediction.drawDateIso}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setDownloadedFbCard(true);
    setTimeout(() => setDownloadedFbCard(false), 2500);
  };

  const handleRecalculateStats = async () => {
    setIsRecalculating(true);
    setRecalcNotice(null);
    setLastScorecard(null);
    try {
      await onRecalculateStats?.();
      setRecalcNotice(
        `คำนวณสถิติย้อนหลัง ${w3Bt?.totalEvaluated ?? 200} งวดใหม่เรียบร้อย (เกณฑ์หวยหุ้น: วิน 8 หลัก โต๊ด 56 ชุด · จุดคุ้มทุน 37.33%)`
      );
      setTimeout(() => setRecalcNotice(null), 5000);
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleVerifyLatestDraw = async () => {
    setIsVerifyingLatest(true);
    setVerifyNotice(null);
    try {
      const res = await fetch('/api/4d/verify-latest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lotteryType: prediction.lotteryType })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ไม่สามารถตรวจผลล่าสุดอัตโนมัติได้');
      }
      if (Array.isArray(data.draws) && onDrawsUpdated) {
        onDrawsUpdated(data.draws);
      }
      if (data.scorecard) {
        setLastScorecard(data.scorecard as PostDrawScorecard);
      }
      const latest = data.latestVerified;
      setVerifyNotice({
        ok: true,
        text:
          data.addedCount > 0
            ? `อัปเดตผลจริงงวดล่าสุดแล้ว (${latest?.drawDate}: ${latest?.number4D}) · เพิ่มใหม่ ${data.addedCount} งวดและปรับ Dynamic Top 5 ทันที`
            : `ฐานข้อมูลตรงกับงวดล่าสุดแล้ว (${latest?.drawDate}: ${latest?.number4D})`
      });
    } catch (err: any) {
      setVerifyNotice({
        ok: false,
        text: err?.message || 'ตรวจผลอัตโนมัติไม่สำเร็จ'
      });
    } finally {
      setIsVerifyingLatest(false);
    }
  };

  const activeTop5SourcesList = useMemo(
    () =>
      prediction.sources22
        .filter((s) => s.isTop5Active)
        .sort((a, b) => (a.selectionRank7 || 99) - (b.selectionRank7 || 99)),
    [prediction.sources22]
  );

  const filteredSources = useMemo(() => {
    return prediction.sources22
      .filter((src) => {
        if (categoryFilter === 'top5' && !src.isTop5Active) return false;
        if (categoryFilter !== 'all' && categoryFilter !== 'top5' && src.category !== categoryFilter) {
          return false;
        }
        if (sourceQuery.trim()) {
          const q = sourceQuery.trim().toLowerCase();
          return (
            src.sourceName.toLowerCase().includes(q) ||
            src.candidate4D.includes(q) ||
            src.rationale.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (a.selectionRank7 || 99) - (b.selectionRank7 || 99));
  }, [prediction.sources22, categoryFilter, sourceQuery]);

  const cbVisual =
    cb.status === 'red_pause'
      ? {
          box: 'bg-rose-950/50 border-rose-500/70',
          label: 'text-rose-300',
          title: 'text-rose-100',
          icon: <PauseCircle className="w-6 h-6 text-rose-400 shrink-0" />
        }
      : cb.status === 'yellow_nearmiss'
        ? {
            box: 'bg-amber-950/35 border-amber-500/45',
            label: 'text-amber-300',
            title: 'text-white',
            icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          }
        : {
            box: 'bg-emerald-950/25 border-emerald-500/35',
            label: 'text-emerald-300',
            title: 'text-white',
            icon: <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          };

  const recent3Results = cb.recent3DrawResults || [];

  return (
    <div className="space-y-6">
      {/* 1. Primary Hero Section: ชุดเลขเด่น 2 ตัว & วิน 6 หลัก + สถานะพอร์ต 3 งวดล่าสุด */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 sm:p-7 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 border-b border-slate-800 pb-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="text-amber-400 font-semibold">{prediction.lotteryName}</span>
              <span aria-hidden="true">·</span>
              <span>งวด {nextDraw.drawDateStr} ({nextDraw.dayOfWeek})</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">ฐานข้อมูล {totalDrawsInDb} งวด</span>
              {prediction.latestDrawDateStr && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-medium tabular-nums ${
                      prediction.isDataStale ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    ผลล่าสุด: {prediction.latestDrawDateStr} ({prediction.latestDrawNumber4D || '----'})
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="text-sky-300 font-medium tabular-nums">
                Dynamic Top {dynTop5.activeTop5Ids.length}/{prediction.totalSourcesAnalyzed} แหล่ง ({dynTop5.evalWindowDraws} งวดล่าสุด)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${
                  isMain4Set
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                    : 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200'
                }`}
              >
                {isMain4Set ? 'หวยชุด 4 ตัว (4 ชุด)' : 'หวยหุ้น · วิน 8 หลัก (โต๊ด 56 ชุด)'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {isMain4Set
                ? 'หวยชุด 4 ตัว (4 ชุด) — คัดเลขเด่น 4 ตัวหลัก (A, B, C, D)'
                : 'วิน 8 หลัก & 3 ตัวโต๊ด 56 ชุด (ระบบหวยหุ้น)'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl">
              {prediction.narrative}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleVerifyLatestDraw}
              disabled={isVerifyingLatest}
              className="px-3.5 py-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {isVerifyingLatest ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>{isVerifyingLatest ? 'กำลังซิงค์ผล...' : 'ดึงผลจริงล่าสุด & ตรวจเป้า'}</span>
            </button>
            <button
              type="button"
              onClick={onNavigateToIngest}
              className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe className="w-4 h-4" />
              <span>ดึงผล AI / อัปเดตสถิติ</span>
            </button>
            <button
              type="button"
              onClick={onOpenCardModal}
              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span>{isMain4Set ? 'แชร์การ์ด 4 ชุด' : 'แชร์การ์ดวิน 8'}</span>
            </button>
          </div>
        </div>

        {/* Red Pause Full-Width Alert Banner when 2+ consecutive misses in last 3 draws */}
        {cb.status === 'red_pause' && (
          <div className="rounded-xl border-2 border-rose-500 bg-rose-950/65 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3">
              <PauseCircle className="w-7 h-7 text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
              <div className="space-y-0.5">
                <div className="text-base sm:text-lg font-extrabold text-rose-100">
                  งดลงทุนชั่วคราว (สูตรกำลังปรับฐาน)
                </div>
                <p className="text-xs sm:text-sm text-rose-200/90">
                  {cb.reason}
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right shrink-0 font-mono tabular-nums">
              <div className="text-[11px] text-rose-300">สถิติ 3 งวดล่าสุด</div>
              <div className="text-base font-extrabold text-white">
                หลุดติดกัน {cb.consecutiveMisses} งวด · งบ 0 บ.
              </div>
            </div>
          </div>
        )}

        {prediction.isDataStale && (
          <div className="rounded-xl border border-amber-500/45 bg-amber-950/35 px-4 py-3 text-xs text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>แจ้งเตือนข้อมูลผลรางวัลยังไม่อัปเดต:</strong> ฐานข้อมูลจริงล่าสุดอยู่ที่{' '}
                <span className="font-semibold text-white">
                  {prediction.latestDrawDateStr || '-'} ({prediction.latestDrawNumber4D || '----'})
                </span>{' '}
                — ขาดผลงวดที่ออกแล้ว{' '}
                <span className="font-semibold text-amber-300">
                  {prediction.expectedCompletedDateStr || '-'}
                </span>{' '}
                (กรุณากดซิงค์ผลล่าสุดเพื่ออัปเดต Top 5 ใน 7 งวดให้ตรงปัจจุบัน)
              </span>
            </div>
            <button
              type="button"
              onClick={handleVerifyLatestDraw}
              disabled={isVerifyingLatest}
              className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isVerifyingLatest ? 'กำลังซิงค์...' : 'ซิงค์ผลล่าสุดทันที'}
            </button>
          </div>
        )}

        {verifyNotice && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs flex items-center justify-between gap-2 ${
              verifyNotice.ok
                ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/35 border-rose-500/40 text-rose-200'
            }`}
          >
            <span>{verifyNotice.text}</span>
            <button
              type="button"
              onClick={() => setVerifyNotice(null)}
              className="text-slate-400 hover:text-white cursor-pointer shrink-0"
            >
              ปิด
            </button>
          </div>
        )}

        {lastScorecard && (
          <div
            className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
              lastScorecard.hitStatus === 'exact_focus' ||
              lastScorecard.hitStatus === 'hit_4d' ||
              lastScorecard.hitStatus === 'hit_24'
                ? 'bg-emerald-950/35 border-emerald-500/45'
                : lastScorecard.hitStatus === 'hit_2d' || lastScorecard.hitStatus === 'near_miss'
                  ? 'bg-amber-950/30 border-amber-500/40'
                  : 'bg-slate-950/75 border-slate-700'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
                <Award className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Post-Draw Scorecard · เทียบผลจริงงวด {lastScorecard.drawDate}</span>
              </div>
              <button
                type="button"
                onClick={() => setLastScorecard(null)}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                ซ่อนรายงาน
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center text-xs tabular-nums">
              <div className="md:col-span-4 flex items-center gap-3">
                <div>
                  <div className="text-[11px] text-slate-400">ผลออกจริง 4D (3 ตัว / 2 ตัวท้าย)</div>
                  <div className="text-xl font-mono font-extrabold text-amber-300 tracking-wider">
                    {lastScorecard.actual4D}{' '}
                    <span className="text-sm text-emerald-300">({lastScorecard.actual3D})</span>
                  </div>
                </div>
              </div>
              <div className="md:col-span-5 space-y-0.5">
                <div className="font-semibold text-white">{lastScorecard.hitMessage}</div>
                <div className="text-[11px] text-slate-400 font-mono">
                  ชุดก่อนออก: {lastScorecard.predictedHeadline} ({lastScorecard.predictedSets.join(' · ')})
                </div>
              </div>
              <div className="md:col-span-3 md:text-right space-y-0.5">
                <div className="text-[11px] text-sky-300 font-semibold font-mono">
                  แหล่งเข้าเป้า ≥2 หลัก: {lastScorecard.matchedSourcesCount22}/22 แหล่ง
                </div>
                {lastScorecard.topMatchedSources.length > 0 && (
                  <div className="text-[11px] text-slate-400 truncate">
                    {lastScorecard.topMatchedSources.slice(0, 2).join(', ')}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Centerpiece Grid: Left (Focus 2D + Win-6 Core) | Right (Portfolio Status 3-Draw Guard) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: ชุดวิน 8 หลัก 3 ตัวโต๊ด 56 ชุด / หวยชุด 4 ตัว 4 ชุด (บังคับซ่อนทั้งหมด 100% ทั้งโซนเหลืองและโซนแดง) */}
          <div className="lg:col-span-7 bg-slate-950/70 border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
            {hideNumbers ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 space-y-4">
                <div
                  className={`w-16 h-16 rounded-2xl flex items-center justify-center border ${
                    isRedPause
                      ? 'bg-rose-500/20 border-rose-500/50'
                      : 'bg-amber-500/20 border-amber-500/50'
                  }`}
                >
                  {isRedPause ? (
                    <Ban className="w-8 h-8 text-rose-400" />
                  ) : (
                    <AlertTriangle className="w-8 h-8 text-amber-400" />
                  )}
                </div>
                <div className="space-y-1.5 max-w-lg">
                  <div
                    className={`text-xl font-extrabold ${
                      isRedPause ? 'text-rose-200' : 'text-amber-200'
                    }`}
                  >
                    {isRedPause
                      ? `🔴 แดง • ซ่อนตัวเลขทั้งหมด 100% (${greenMissShown} งวด)`
                      : '🟡 เหลือง • เฝ้าระวัง / ซ่อนตัวเลขทั้งหมด 100%'}
                  </div>
                  <p
                    className={`text-sm leading-relaxed ${
                      isRedPause ? 'text-rose-100/85' : 'text-amber-100/85'
                    }`}
                  >
                    {cb.reason}
                  </p>
                  <p className="text-xs text-slate-400 pt-1">
                    {isRedPause
                      ? isMain4Set
                        ? 'CIRCUIT BREAKER ACTIVE: งดเล่นรอบนี้ ระบบจำลองผลเบื้องหลังทุกงวด และจะปลดล็อกเมื่อเข้าเป้า (4/3/2 ตัว) อย่างน้อย 1 รอบ'
                        : 'CIRCUIT BREAKER ACTIVE: ระบบจำลองผลเบื้องหลังทุกงวด และจะปลดล็อกกลับมาทันทีเมื่อรอบจำลองเข้าเป้า 3 ตัวโต๊ดอย่างน้อย 1 รอบ'
                      : isMain4Set
                        ? 'งดเล่นรอบนี้: ระบบบังคับซ่อนชุดตัวเลข 4 ชุดทั้งหมด 100% เพื่อแสดงเฉพาะรอบที่ผ่านเกณฑ์เขียวแท้ (มั่นใจสูง) เท่านั้น'
                        : 'ระบบงดแสดงเลข 8 หลักและชุด 56 ตัวโต๊ด เพื่อป้องกันการลงทุนในรอบที่มีความเสี่ยงสูง (งบแนะนำ 0 บาท)'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleDownloadFacebookCard}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isRedPause
                        ? 'bg-rose-600 hover:bg-rose-500 text-white'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {downloadedFbCard ? <Check className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
                    <span>
                      {downloadedFbCard
                        ? 'ดาวน์โหลดการ์ดแจ้งเตือนแล้ว!'
                        : isRedPause
                          ? 'ดาวน์โหลดการ์ดแจ้งเตือนสีแดง'
                          : 'ดาวน์โหลดการ์ดแจ้งเตือนสีเหลือง'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyFacebookCaption}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedFbCaption ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedFbCaption ? 'คัดลอกแจ้งเตือนแล้ว!' : 'คัดลอกข้อความแจ้งเตือน'}</span>
                  </button>
                </div>
              </div>
            ) : isMain4Set && m4Info ? (
            <>
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                    <Target className="w-4 h-4 shrink-0" />
                    <span>
                      🟢 เขียวแท้ (มั่นใจสูง {m4Info.confidencePercent}%) · หวยชุด 4 ตัว (4 ชุด)
                    </span>
                  </div>
                  <span className="text-xs font-mono text-amber-200 font-semibold">
                    เรียงความมั่นใจ A → B → C → D
                  </span>
                </div>

                {/* 4 Top Ranked Digits: A, B, C, D */}
                <div className="grid grid-cols-4 gap-2 sm:gap-3 font-mono tabular-nums">
                  {(['A', 'B', 'C', 'D'] as const).map((slot, idx) => (
                    <div
                      key={`hero-abcd-${slot}`}
                      className="rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border border-amber-300 shadow-sm py-2.5 sm:py-3 flex flex-col items-center justify-center"
                    >
                      <span className="text-[10px] sm:text-xs font-extrabold opacity-80">
                        {slot} (#{idx + 1})
                      </span>
                      <span className="text-2xl sm:text-4xl font-extrabold leading-tight">
                        {m4Info.top4DigitsRanked[idx]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Exact 4 Permuted Sets: ABCD, CDAB, ACBD, DBCA */}
              <div className="pt-4 border-t border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-amber-300">
                    หวยชุด 4 ตัว (4 ชุด): ABCD · CDAB · ACBD · DBCA
                  </span>
                  {m4Bt && (
                    <span className="font-mono text-slate-300 tabular-nums">
                      รอบเขียวแท้ ({m4Bt.greenRounds}/{m4Bt.totalEvaluated} งวด):{' '}
                      <strong className="text-emerald-300">
                        เข้า {m4Bt.greenHitRatePercent}%
                      </strong>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums">
                  {m4Info.sets4.map((item) => (
                    <div
                      key={`hero-set4-${item.pattern}`}
                      className="rounded-xl bg-slate-900 border border-amber-400/55 p-3 text-center space-y-1"
                    >
                      <div className="text-[10px] font-sans text-amber-300 font-semibold">
                        ชุดที่ {item.rank} · {item.pattern}
                      </div>
                      <div className="text-xl sm:text-2xl font-extrabold text-white tracking-widest">
                        {item.number4D}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyGroup(
                        m4Info.sets4.map((s) => s.number4D).join(','),
                        setCopiedWin6Toad20
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedWin6Toad20 ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedWin6Toad20 ? 'คัดลอก 4 ชุดแล้ว!' : 'คัดลอกหวยชุด 4 ชุด'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadFacebookCard}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {downloadedFbCard ? <Check className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
                    <span>{downloadedFbCard ? 'ดาวน์โหลดการ์ดแล้ว!' : 'ดาวน์โหลดการ์ดรูปภาพ'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyFacebookCaption}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedFbCaption ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedFbCaption ? 'คัดลอกข้อความแล้ว!' : 'คัดลอกข้อความแชร์'}</span>
                  </button>
                </div>
              </div>
            </>
            ) : (
            <>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                  <Target className="w-4 h-4 shrink-0" />
                  <span>
                    🟢 เขียวแท้พร้อมลุย (มั่นใจ {cb.confidencePercent ?? win7Info?.confidencePercent ?? 0}%) · วิน 8 หลัก 3 ตัวโต๊ด 56 ชุด
                  </span>
                </div>
                {win7Info && (
                  <span className="text-xs font-mono text-slate-400">
                    ตัด 2 ตัวดับ: <strong className="text-rose-300">{win7Info.eliminated3Digits.join(' · ')}</strong>
                  </span>
                )}
              </div>

              {/* 8 Golden Win-8 Digits (Ranked Highest Score -> Lowest) */}
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 sm:gap-2 font-mono tabular-nums">
                {(win7Info?.win7Ranked || win7Info?.win7Digits || focusW6.win6CoreDigitsRanked || focusW6.win7CoreDigits || focusW6.win6CoreDigits).map((dg, idx) => (
                  <div
                    key={`hero-w8-${dg}`}
                    className={`h-12 sm:h-14 rounded-xl flex flex-col items-center justify-center font-extrabold border shadow-sm ${
                      idx < 6
                        ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-amber-300'
                        : 'bg-gradient-to-b from-amber-500/80 to-amber-600/80 text-slate-950 border-amber-400/70'
                    }`}
                  >
                    <span className="text-xl sm:text-2xl leading-none">{dg}</span>
                    <span className="text-[9px] font-bold opacity-75 leading-none mt-0.5">#{idx + 1}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Pure 8x7 Grid of 56 3-Digit Toad Sets (zero-last) */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-amber-300">
                  3 ตัวโต๊ด 56 ชุด (เรียงเลข 0 ไว้ตำแหน่งสุดท้ายเสมอ · ทุน 56 บ. จ่าย 150 บ. · จุดคุ้มทุน 37.33%)
                </span>
                {prediction.win7Backtest && (
                  <span className="font-mono text-slate-300 tabular-nums">
                    รอบเขียว ({prediction.win7Backtest.greenRounds}/{prediction.win7Backtest.totalEvaluated} งวด):{' '}
                    <strong className={prediction.win7Backtest.greenHitRatePercent >= 37.33 ? 'text-emerald-300' : 'text-amber-300'}>
                      {prediction.win7Backtest.greenHitRatePercent}%
                    </strong>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-8 gap-1.5 font-mono tabular-nums">
                {(focusW6.win7Toad35Sets || focusW6.win6Toad20Sets).map((set3, idx) => (
                  <div
                    key={`hero-toad-${set3}`}
                    className={`py-1.5 px-1 rounded-lg border text-center text-xs sm:text-sm font-extrabold tracking-wider ${
                      idx < 8
                        ? 'bg-amber-500/15 border-amber-400/60 text-amber-200'
                        : 'bg-slate-900 border-slate-700/80 text-white'
                    }`}
                  >
                    {set3}
                  </div>
                ))}
              </div>

              {win7Info?.focus20Sets && win7Info.focus20Sets.length === 20 && (
                <div className="pt-3 border-t border-slate-800/80 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-orange-300">
                      🔥 ชุดคัดเน้น 20 ชุด (จาก 6 ตัวเด่นแรก: {(win7Info.win7Ranked || win7Info.win7Digits).slice(0, 6).join('-')})
                    </span>
                    <span className="text-[11px] text-slate-400">
                      ทางเลือกลดต้นทุน · ทุน 20 บ./รอบ
                    </span>
                  </div>
                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 font-mono tabular-nums">
                    {win7Info.focus20Sets.map((set3) => (
                      <div
                        key={`hero-f20-${set3}`}
                        className="py-1 px-1 rounded-md border bg-orange-500/10 border-orange-400/45 text-orange-200 text-center text-xs font-extrabold tracking-wider"
                      >
                        {set3}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCopyGroup(
                      (focusW6.win7Toad35Sets || focusW6.win6Toad20Sets).join(' '),
                      setCopiedWin6Toad20
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedWin6Toad20 ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedWin6Toad20 ? 'คัดลอก 56 ชุดแล้ว!' : 'คัดลอกโต๊ด 56 ชุด'}
                  </span>
                </button>

                {win7Info?.focus20Sets && win7Info.focus20Sets.length === 20 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyGroup(win7Info.focus20Sets!.join(' '), setCopiedFocus20)
                    }
                    className="px-3.5 py-2 rounded-xl bg-orange-500/20 hover:bg-orange-500/30 border border-orange-400/50 text-orange-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedFocus20 ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>
                      {copiedFocus20 ? 'คัดลอก 20 ชุดแล้ว!' : '🔥 คัดลอกชุดเน้น 20 ชุด'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDownloadFacebookCard}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {downloadedFbCard ? <Check className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
                  <span>
                    {downloadedFbCard ? 'ดาวน์โหลดการ์ดแล้ว!' : 'ดาวน์โหลดการ์ดรูปภาพ'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyFacebookCaption}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedFbCaption ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>
                    {copiedFbCaption ? 'คัดลอกข้อความแล้ว!' : 'คัดลอกข้อความแชร์'}
                  </span>
                </button>
              </div>
            </div>
            </>
            )}
          </div>

          {/* Right: สถานะพอร์ต (3 & 7-Draw Guard + Recalculate All Stats) + Top 5/22 Summary */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
            <div className={`rounded-2xl border p-5 space-y-3.5 ${cbVisual.box}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  {cbVisual.icon}
                  <div className="space-y-1 min-w-0">
                    <div className={`text-xs font-semibold ${cbVisual.label}`}>
                      สถานะ 3 โซน (เขียว: PLAY · เหลือง/แดง: ซ่อนตัวเลข 100% · CB {cb.greenConsecutiveMisses ?? 0}/{cbThreshold})
                    </div>
                    <div className={`text-base font-extrabold ${cbVisual.title}`}>
                      {cb.statusTitle}
                    </div>
                    <p className="text-xs text-slate-200/90 leading-relaxed">
                      {cb.defensiveRecommendation}
                    </p>
                  </div>
                </div>
              </div>

              {/* 3 Recent Draws Visual Strip */}
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span>ผล 3 งวดล่าสุด (ใหม่ → เก่า) · เบิ้ล/หาม {cb.doubleCountLast10 ?? 0}/10</span>
                  <span className="font-mono tabular-nums font-semibold">
                    CB รอบเขียว {cb.greenConsecutiveMisses ?? 0}/{cbThreshold} งวด
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
                  {[0, 1, 2].map((idx) => {
                    const res = recent3Results[idx];
                    const label =
                      res === 'win'
                        ? 'เข้าเป้า'
                        : res === 'near_miss'
                          ? 'เฉียด'
                          : res === 'cold_miss'
                            ? 'หลุด'
                            : '-';
                    const cls =
                      res === 'win'
                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                        : res === 'near_miss'
                          ? 'bg-amber-500/20 border-amber-500/45 text-amber-300'
                          : 'bg-rose-500/20 border-rose-500/50 text-rose-300';
                    return (
                      <div key={idx} className={`rounded-lg border px-2.5 py-1.5 text-center ${cls}`}>
                        <div className="text-[10px] opacity-80">งวดล่าสุด -{idx + 1}</div>
                        <div className="font-bold">{label}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-center tabular-nums">
                <div>
                  <div className="text-[11px] text-slate-400">งวดถัดไป</div>
                  <div className="text-sm font-bold text-white font-mono">
                    {cb.status === 'red_pause' ? 'งดลงทุน' : `${cb.recommendedSetsCount} ชุด`}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">งบแนะนำ/งวด</div>
                  <div
                    className={`text-sm font-bold font-mono ${
                      cb.status === 'red_pause' ? 'text-rose-300' : 'text-amber-300'
                    }`}
                  >
                    {cb.recommendedBudgetBaht} บ.
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">เสถียรภาพ 200 งวด</div>
                  <div className="text-sm font-bold text-emerald-300 font-mono">
                    {prediction.consistencyScore}/100
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleRecalculateStats}
                  disabled={isRecalculating}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-emerald-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <RefreshCw className={`w-3 h-3 ${isRecalculating ? 'animate-spin' : ''}`} />
                  <span>
                    {isRecalculating ? 'กำลังคำนวณใหม่...' : 'คำนวณสถิติย้อนหลังใหม่ทั้งหมด'}
                  </span>
                </button>
                {recalcNotice && (
                  <span className="text-[11px] text-emerald-300 font-medium">
                    {recalcNotice}
                  </span>
                )}
              </div>
            </div>

            {/* Dynamic Top-5 of 22 Sources Quick Card */}
            <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-sky-300">
                  Dynamic Weighting · 5 แหล่งแม่นสุด (ใน {dynTop5.evalWindowDraws} งวดล่าสุด)
                </span>
                <span className="text-slate-400 font-mono tabular-nums">
                  ตัด {dynTop5.mutedCount} แหล่งออกชั่วคราว
                </span>
              </div>
              <div className="space-y-1.5 text-xs">
                {activeTop5SourcesList.slice(0, 5).map((src, idx) => (
                  <div
                    key={src.id}
                    className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/70 last:border-b-0 tabular-nums"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] text-amber-300 font-bold shrink-0">
                        #{idx + 1}
                      </span>
                      <span className="text-slate-200 truncate">{src.sourceName}</span>
                    </div>
                    <div className="flex items-center gap-2.5 font-mono shrink-0">
                      {!isRedPause && (
                        <span className="text-amber-300 font-bold">{src.candidate4D}</span>
                      )}
                      <span className="text-emerald-300 text-[11px]">
                        เข้า {src.hitsInLast7 ?? 0}/{dynTop5.evalWindowDraws} งวด
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {!isRedPause && (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setShowExtraDetails((prev) => !prev)}
          className="w-full rounded-xl bg-slate-900/75 hover:bg-slate-900 border border-slate-800 px-4 py-3 text-xs sm:text-sm font-semibold text-slate-300 hover:text-white flex items-center justify-between transition-colors cursor-pointer"
        >
          <span>
            {showExtraDetails
              ? 'ซ่อนข้อมูลวิเคราะห์เพิ่มเติม (2 ตัวเด่น / เลขดับ / 22 แหล่ง / 4D)'
              : 'ดูข้อมูลวิเคราะห์เพิ่มเติม (2 ตัวเด่น / เลขดับ 4 หลัก / 22 แหล่ง / 4D)'}
          </span>
          <span className="text-amber-300 font-mono text-xs">
            {showExtraDetails ? '▲ ซ่อน' : '▼ กางดู'}
          </span>
        </button>

        {/* Compact Scoring Engine & Day-of-Week Factor Toggle */}
        {(isMain4Set ? m4Info : win7Info) && (
          <div className="rounded-2xl bg-slate-950/75 border border-slate-800 p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-indigo-300">
                  {isMain4Set && m4Info
                    ? `4-Digit Top-4 Engine (A-B-C-D) · วิเคราะห์จากผล 4 ตัวบนย้อนหลัง ${m4Info.drawsAnalyzed} งวด (สูงสุด 500)`
                    : `3-Digit Elimination Engine · วิเคราะห์จาก 3 ตัวบนย้อนหลัง ${win7Info?.drawsAnalyzed ?? 0} งวด (สูงสุด 500)`}
                </div>
                {isMain4Set && m4Info ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300 font-mono tabular-nums">
                    <span>W1 Momentum: {(m4Info.effectiveWeights.w1Momentum * 100).toFixed(0)}%</span>
                    <span>W2 Gap: {(m4Info.effectiveWeights.w2GapReversion * 100).toFixed(0)}%</span>
                    <span>W3 Markov: {(m4Info.effectiveWeights.w3MarkovCoOccur * 100).toFixed(0)}%</span>
                    <span>W4 กำลังวัน: {(m4Info.effectiveWeights.w4DayOfWeek * 100).toFixed(0)}%</span>
                    <span className={m4Info.isDoubleGuardActive ? 'text-amber-300 font-bold' : 'text-emerald-300'}>
                      เบิ้ล/หาม: {m4Info.doubleCountLast10}/{m4Info.doubleDrawsLast10Total} (เกณฑ์ ≤3)
                    </span>
                    <span className={m4Info.confidencePercent >= 72 ? 'text-emerald-300' : 'text-amber-300 font-bold'}>
                      มั่นใจ: {m4Info.confidencePercent}% (เกณฑ์ ≥72%)
                    </span>
                    <span className={m4Info.avgTop4Score >= 48 && m4Info.avgTop4Score < 74 ? 'text-emerald-300' : 'text-amber-300 font-bold'}>
                      AvgTop4: {m4Info.avgTop4Score} (48–73.9)
                    </span>
                    <span className={m4Info.separationMargin >= 16 && m4Info.separationMargin < 38 ? 'text-emerald-300' : 'text-amber-300 font-bold'}>
                      Sep: {m4Info.separationMargin} (16–37.9)
                    </span>
                  </div>
                ) : win7Info ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300 font-mono tabular-nums">
                    <span>W1 Momentum: {(win7Info.effectiveWeights.w1Momentum * 100).toFixed(0)}%</span>
                    <span>W2 Gap: {(win7Info.effectiveWeights.w2GapReversion * 100).toFixed(0)}%</span>
                    <span>W3 Markov: {(win7Info.effectiveWeights.w3MarkovCoOccur * 100).toFixed(0)}%</span>
                    <span>W4 กำลังวัน: {(win7Info.effectiveWeights.w4DayOfWeek * 100).toFixed(0)}%</span>
                    <span className={win7Info.isDoubleGuardActive ? 'text-amber-300 font-bold' : 'text-emerald-300'}>
                      เบิ้ล/หาม 10 งวดล่าสุด: {win7Info.doubleCountLast10}/{win7Info.doubleDrawsLast10Total} (เกณฑ์ ≤2)
                    </span>
                  {!isMain4Set && win7Info && typeof win7Info.separationMargin === 'number' && (
                    <span
                      className={
                        win7Info.separationMargin >= (win7Info.effectiveWeights.yellowMinSeparation ?? 18) &&
                        win7Info.separationMargin < (win7Info.effectiveWeights.yellowMaxSeparation ?? 36)
                          ? 'text-emerald-300'
                          : 'text-amber-300 font-bold'
                      }
                    >
                      Sep: {win7Info.separationMargin} (18–35.9)
                    </span>
                  )}
                  {!isMain4Set && win7Info && typeof win7Info.eliminatedInPrev3D === 'number' && (
                    <span className={win7Info.eliminatedInPrev3D <= 1 ? 'text-emerald-300' : 'text-amber-300 font-bold'}>
                      ดับชนงวดก่อน: {win7Info.eliminatedInPrev3D}/2 (เกณฑ์ ≤1)
                    </span>
                  )}
                  {!isMain4Set && win7Info && typeof win7Info.recent10HitCount === 'number' && (
                    <span className={win7Info.recent10HitCount >= 4 ? 'text-emerald-300' : 'text-amber-300 font-bold'}>
                      เข้า 10 งวด: {win7Info.recent10HitCount}/10 ({win7Info.recent10HitCount * 10}% · คุ้มทุน 37.33%)
                    </span>
                  )}
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWin7Options?.({
                      ...win7Options,
                      dayOfWeekEnabled: !dayOfWeekEnabled
                    })
                  }
                  className={`px-3 py-1.5 rounded-lg font-semibold border transition-colors cursor-pointer ${
                    dayOfWeekEnabled
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  W4 กำลังวัน: {dayOfWeekEnabled ? 'เปิด' : 'ปิด'}
                </button>
                {dayOfWeekEnabled && (
                  <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWin7Options?.({
                          ...win7Options,
                          dayOfWeekEnabled: true,
                          dayOfWeekMode: 'empirical'
                        })
                      }
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                        dayOfWeekMode === 'empirical'
                          ? 'bg-indigo-500 text-white font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      สถิติจริง
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWin7Options?.({
                          ...win7Options,
                          dayOfWeekEnabled: true,
                          dayOfWeekMode: 'traditional'
                        })
                      }
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                        dayOfWeekMode === 'traditional'
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      กำลังวันตำรา
                    </button>
                  </div>
                )}
              </div>
            </div>

            {!hideNumbers && (isMain4Set && m4Info ? m4Info.digitScores : win7Info?.digitScores) && (
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 font-mono tabular-nums text-center">
                {(isMain4Set && m4Info ? m4Info.digitScores : win7Info!.digitScores).map((ds, idx) => (
                  <div
                    key={`ds-${ds.digit}`}
                    className={`rounded-lg border p-2 space-y-0.5 ${
                      isMain4Set
                        ? idx < 4
                          ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                          : 'bg-slate-900/60 border-slate-800 text-slate-400'
                        : ds.isEliminated
                          ? 'bg-rose-950/30 border-rose-500/35 text-rose-300/80'
                          : 'bg-emerald-950/25 border-emerald-500/35 text-emerald-200'
                    }`}
                  >
                    <div className="text-sm font-extrabold">{ds.digit}</div>
                    <div className="text-[11px] font-bold">{ds.finalScore}</div>
                    <div className="text-[9px] text-slate-400">
                      {isMain4Set
                        ? idx < 4
                          ? `${(['A', 'B', 'C', 'D'] as const)[idx]}`
                          : `#${ds.rank}`
                        : ds.isEliminated
                          ? 'ตัดทิ้ง'
                          : `#${ds.rank}`}
                      {ds.isOverheated ? ' · ร้อน3' : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {showExtraDetails && !hideNumbers && (
        <>
      {/* 2. Primary Strategy Panel: วิน 6 หลัก (20 โต๊ด + 15 คู่ 2 ตัว + โหมดประหยัดทุน + กันเบิ้ล/กันหาม) */}
      <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5 sm:p-6 space-y-6">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-emerald-400">
              Primary Focus Engine · ชุดเลขเด่น 2 ตัว &amp; วิน 6 หลัก (เน้นโต๊ด/ไม่ปักหลัก)
            </div>
            <h2 className="text-xl font-bold text-white">
              แตกชุดวิน 6 หลัก [{focusW6.win6CoreDigits.join(' - ')}] — โต๊ด 20 ชุด &amp; 2 ตัว 15 คู่ไม่ปักหลัก
            </h2>
            <p className="text-xs text-slate-400 font-mono tabular-nums">
              {focusW6.summaryNote}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            {w3Bt && (
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-[11px] text-slate-400 font-sans">เด่น 2 ตัว (กลับ)</div>
                  <div className="text-base font-bold text-amber-300">
                    {w3Bt.focus2DWinRatePercent ?? 0}%
                  </div>
                </div>
                <div className="h-7 w-px bg-slate-800" aria-hidden="true" />
                <div>
                  <div className="text-[11px] text-slate-400 font-sans">โต๊ด 20 ชุด</div>
                  <div className="text-base font-bold text-emerald-300">
                    {w3Bt.win6Toad20WinRatePercent ?? 0}%
                  </div>
                </div>
                <div className="h-7 w-px bg-slate-800" aria-hidden="true" />
                <div>
                  <div className="text-[11px] text-slate-400 font-sans">วิน 2 ตัว 15 คู่</div>
                  <div className="text-base font-bold text-sky-300">
                    {w3Bt.win6Two15WinRatePercent ?? 0}%
                  </div>
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadFacebookCard}
                className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {downloadedFbCard ? <Check className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
                <span>
                  {downloadedFbCard
                    ? 'ดาวน์โหลดการ์ดแล้ว!'
                    : 'ดาวน์โหลดการ์ดรูปภาพ (แชร์ Facebook)'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCopyFacebookCaption}
                className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-xs font-bold text-slate-950 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedFbCaption ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>
                  {copiedFbCaption ? 'คัดลอกแคปชัน Facebook แล้ว' : 'คัดลอกแคปชันโพสต์ Facebook'}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenCardModal}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                ดูตัวอย่างการ์ด
              </button>
            </div>
          </div>
        </div>

        {/* Group A: 3 ตัวโต๊ด (สลับ วิน 6 หลัก 20 ชุด / ตัดเลขสถิติต่ำสุดเหลือ วิน 5 หลัก 10 ชุด) */}
        <div className="rounded-xl bg-emerald-950/20 border border-emerald-500/35 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[11px] font-bold text-emerald-400">
                {winPoolMode === 'win5'
                  ? `โหมดลดต้นทุน 50% · ตัดเลขสถิติต่ำสุด (${lowestStatDigit}) เหลือวิน 5 หลัก [${focusW6.win5CoreDigits?.join('-') || ''}]`
                  : 'ชุดทำกำไรหลัก (ไม่สนตำแหน่ง · ทุน 20 ชุด)'}
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                {winPoolMode === 'win5'
                  ? `1. วิน 5 หลัก 3 ตัวโต๊ด 10 ชุด (C(5,3) · ตัดเลข ${lowestStatDigit} ออก · เรียงเลข 0 ท้ายเสมอ)`
                  : '1. วิน 6 หลัก 3 ตัวโต๊ด 20 ชุด (C(6,3) · เรียงเลข 0 ไว้ตำแหน่งสุดท้ายเสมอ)'}
              </h3>
              <p className="text-[11px] text-slate-300">
                {winPoolMode === 'win5'
                  ? `ตัดเลข ${lowestStatDigit} ที่มีค่าสถิติต่ำสุดออก เหลือ 10 ชุดโต๊ดเพื่อประหยัดทุนลงครึ่งหนึ่ง (ยังคงเรียง 0 ไว้ตำแหน่งสุดท้าย)`
                  : `ขอแค่เลขท้าย 3 ตัวมาครบในวง 6 หลัก (${focusW6.win6CoreDigits.join('-')}) เข้าเป้าทันที · เรียง 0 ไว้ท้ายสุด (เช่น 130) กันเว็บตัดเลขศูนย์หน้า`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setWinPoolMode('win6')}
                  className={`px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    winPoolMode === 'win6'
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  วิน 6 หลัก (20 โต๊ด)
                </button>
                <button
                  type="button"
                  onClick={() => setWinPoolMode('win5')}
                  className={`px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    winPoolMode === 'win5'
                      ? 'bg-rose-500 text-white font-bold'
                      : 'text-rose-300 hover:text-rose-200'
                  }`}
                >
                  ตัด {lowestStatDigit} → วิน 5 หลัก (10 โต๊ด)
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleCopyGroup(activeToadSets.join(','), setCopiedWin6Toad20)}
                className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedWin6Toad20 ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copiedWin6Toad20
                    ? `คัดลอก ${activeToadSets.length} ชุดแล้ว`
                    : `คัดลอกโต๊ด ${activeToadSets.length} ชุด (คั่นด้วย ,)`}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2 font-mono tabular-nums">
            {activeToadSets.map((num3) => (
              <div
                key={`w6t-${num3}`}
                className="py-2 rounded-lg bg-slate-950 border border-emerald-500/25 text-center text-sm font-bold text-emerald-300"
              >
                {num3}
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-slate-950/90 border border-slate-800 px-3 py-2 space-y-1">
            <div className="text-[11px] text-slate-400">
              รูปแบบพร้อมวาง ({activeToadSets.length} ชุดโต๊ด · คั่นด้วย , ไม่มีช่องว่าง):
            </div>
            <div className="font-mono text-xs text-emerald-200 break-all select-all tabular-nums">
              {activeToadSets.join(',')}
            </div>
          </div>
        </div>

        {/* Group B: วิน 6 หลัก 2 ตัว (สลับโหมดเต็ม 30 หาง / โหมดประหยัดทุน 16-20 หาง / วิน 5 หลัก 20 หาง) + กันเบิ้ล + 3 ตัวตรง */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">
                  2. วิน {winPoolMode === 'win5' ? '5' : '6'} หลัก 2 ตัวไม่ปักหลัก (
                  {winPoolMode === 'win5'
                    ? `วิน 5 หลัก 10 คู่ · 20 หางไป-กลับ`
                    : twoDigitMode === 'budget'
                      ? `โหมดประหยัดทุน ${budget2DPairs.length} คู่ · ${budget2DPerms.length} หาง`
                      : 'เต็ม 15 คู่ · 30 หางไป-กลับ'}
                  )
                </h3>
                <p className="text-[11px] text-slate-400">
                  {winPoolMode === 'win5'
                    ? `ตัดคู่ที่มีเลข ${lowestStatDigit} (สถิติต่ำสุด) ออกแล้ว เหลือ 10 คู่ (20 หาง) ลดต้นทุนแทงบน-ล่าง`
                    : twoDigitMode === 'budget'
                      ? `ตัด ${Math.max(0, focusW6.win6TwoDigit15Pairs.length - budget2DPairs.length)} คู่ที่มีค่าสถิติต่ำสุดออก เหลือคัดเน้น ${budget2DPerms.length} หางเพื่อคุ้มทุนแทงบน-ล่าง`
                      : 'คู่ที่มีดาว ★ คือคู่ชนจากชุดเลขเด่นติดดาว 5 คู่หลักของงวดนี้'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {winPoolMode === 'win6' && (
                  <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setTwoDigitMode('full')}
                      className={`px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        twoDigitMode === 'full'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      เต็ม 15 คู่ (30 หาง)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTwoDigitMode('budget')}
                      className={`px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        twoDigitMode === 'budget'
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-amber-300 hover:text-amber-200'
                      }`}
                    >
                      โหมดประหยัดทุน (คัดเน้น {budget2DPerms.length} หาง)
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    handleCopyGroup(displayed2DPerms.join(','), setCopiedWin6Two30)
                  }
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-amber-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedWin6Two30 ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedWin6Two30
                      ? `คัดลอก ${displayed2DPerms.length} หางแล้ว`
                      : `คัดลอก ${displayed2DPerms.length} หาง (ไป-กลับ)`}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 font-mono tabular-nums">
              {displayed2DPairs.map((pair) => {
                const rev = `${pair[1]}${pair[0]}`;
                const isFocus =
                  starred5Pairs.some(
                    (fp) => fp.pairSorted === pair || fp.straightPair === pair || fp.reversePair === pair
                  ) || focusW6.focus2DExpandedNumbers.includes(pair);
                return (
                  <div
                    key={`p15-${pair}`}
                    className={`py-2 px-1 rounded-lg border text-center ${
                      isFocus
                        ? 'bg-amber-500/15 border-amber-400/60 text-amber-300 font-extrabold'
                        : 'bg-slate-950 border-slate-800 text-slate-200 font-semibold'
                    }`}
                  >
                    <div className="text-sm">
                      {pair}/{rev}
                    </div>
                    {isFocus && <div className="text-[10px] font-sans text-amber-200">★ เด่น</div>}
                  </div>
                );
              })}
            </div>

            <div className="rounded-lg bg-slate-950/90 border border-slate-800 px-3 py-2 space-y-1">
              <div className="text-[11px] text-slate-400">
                รูปแบบพร้อมวาง ({displayed2DPerms.length} หาง · คั่นด้วย ,):
              </div>
              <div className="font-mono text-xs text-amber-200 break-all select-all tabular-nums">
                {displayed2DPerms.join(',')}
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 lg:border-l lg:border-slate-800 lg:pl-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-white">
                3. กันเบิ้ล 2 ตัว {activeDoubleSets.length} หาง (จากวิน {winPoolMode === 'win5' ? '5' : '6'} หลัก)
              </h3>
              <p className="text-[11px] text-slate-400">
                เผื่อผลรางวัลออกเบิ้ลท้ายจากแกนวิน {winPoolMode === 'win5' ? '5' : '6'} หลัก
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
              {activeDoubleSets.map((dbl) => (
                <div
                  key={`dbl6-${dbl}`}
                  className="py-2 rounded-lg bg-slate-950 border border-slate-800 text-center text-sm font-bold text-sky-300"
                >
                  {dbl}
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-200">
                  3 ตัวตรงคัดเลขดับแล้ว ({focusW6.win6FilteredStraightSets.length}/120 ชุด)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyGroup(
                      focusW6.win6FilteredStraightSets.join(','),
                      setCopiedWin6Straight
                    )
                  }
                  className="text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {copiedWin6Straight ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedWin6Straight ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
                </button>
              </div>
              <div className="font-mono text-[11px] text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-2.5 max-h-20 overflow-y-auto break-all select-all tabular-nums">
                {focusW6.win6FilteredStraightSets.slice(0, 30).join(',')}
                {focusW6.win6FilteredStraightSets.length > 30 ? ' ...' : ''}
              </div>
            </div>
          </div>
        </div>

        {/* Group C: Compact Box ด้านล่างสำหรับ "ชุดกันเบิ้ล/กันหาม" (ดึงจาก 3 อันดับแรกของวิน 6 หลัก) */}
        <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-white">
                ชุดกันเบิ้ล/กันหาม (จาก 3 อันดับแรกของวิน 6 หลัก)
              </h3>
              <span className="text-xs font-mono text-amber-300 font-bold tabular-nums">
                แกน Top 3: {top3DoubleHedge.top3Digits.join(' · ')}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              ดึงเฉพาะเลขเด่น 3 อันดับแรกของวิน 6 หลัก เพื่อรองรับงวดที่ผลรางวัลออกเลขเบิ้ลหรือเลขหาม 3 ตัว (เรียง 0 ท้าย)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0 font-mono tabular-nums">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-sans text-slate-400">เบิ้ล 2 ตัว:</span>
              {top3DoubleHedge.doubles2D.map((d2) => (
                <span
                  key={`top3-d2-${d2}`}
                  className="px-2.5 py-1 rounded-md bg-amber-500/15 border border-amber-400/50 text-sm font-extrabold text-amber-300"
                >
                  {d2}
                </span>
              ))}
            </div>
            {top3DoubleHedge.doublesAndHams3D.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-sans text-slate-400">หาม/เบิ้ล 3 ตัว:</span>
                {top3DoubleHedge.doublesAndHams3D.map((d3) => (
                  <span
                    key={`top3-d3-${d3}`}
                    className="px-2 py-1 rounded-md bg-slate-900 border border-slate-700 text-xs font-bold text-sky-300"
                  >
                    {d3}
                  </span>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() =>
                handleCopyGroup(
                  [...top3DoubleHedge.doubles2D, ...top3DoubleHedge.doublesAndHams3D].join(','),
                  setCopiedDoubleHam
                )
              }
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-sans font-medium text-sky-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedDoubleHam ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedDoubleHam ? 'คัดลอกชุดกันเบิ้ลแล้ว' : 'คัดลอกชุดกันเบิ้ล/หาม'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Positional Avoid / Dead Digits Panel (เลขดับ / เลขควรเลี่ยง พัน ร้อย สิบ หน่วย) */}
      <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-rose-400 flex items-center gap-1.5">
              <Ban className="w-3.5 h-3.5" />
              <span>Positional Avoid Digits · คัดเฉพาะ 4 ตัวเลขที่ไม่อยู่ในชุดวิน 6 หลัก</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              เลขดับ / เลขควรเลี่ยงประจำหลัก (พัน · ร้อย · สิบ · หน่วย)
            </h2>
            <p className="text-xs text-slate-400">
              บังคับเลือกเฉพาะจาก 4 ตัวเลขที่ไม่อยู่ในชุดวิน 6 หลักเท่านั้น เพื่อไม่ให้ขัดแย้งกับเลขเด่นในชุดวิน และตัดออกจากชุดตัวตรงอัตโนมัติ
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
          {avoidPositions.map((posItem) => (
            <div
              key={posItem.positionIndex}
              className="rounded-xl bg-slate-950/75 border border-slate-800 p-4 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                <span className="text-sm font-bold text-white">{posItem.positionLabel}</span>
                <span className="text-xs font-mono font-bold text-rose-400">
                  เลี่ยง: {posItem.avoidDigits.join(' · ')}
                </span>
              </div>

              <div className="flex items-center gap-2 font-mono">
                {posItem.avoidDigits.map((dg) => (
                  <div
                    key={`avoid-${posItem.positionIndex}-${dg}`}
                    className="flex-1 py-2 rounded-lg bg-rose-950/40 border border-rose-500/45 text-center text-xl font-extrabold text-rose-300 line-through"
                  >
                    {dg}
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-[11px] font-mono">
                {posItem.lowestProbStats.slice(0, 3).map((st, i) => (
                  <div
                    key={`st-${posItem.positionIndex}-${st.digit}`}
                    className={`flex items-center justify-between ${
                      i < 2 ? 'text-rose-300 font-semibold' : 'text-slate-400'
                    }`}
                  >
                    <span>เลข {st.digit}</span>
                    <span>
                      โอกาส {st.probPct}% · ออก {st.count200} ครั้ง
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. 22-Source Dynamic Top-5 Weighting, Collision Matrix & Deep Analysis */}
      <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-medium text-sky-400 mb-1">
              Dynamic Weighting · คัด {dynTop5.activeTop5Ids.length} จาก {prediction.totalSourcesAnalyzed} แหล่งที่เข้าบ่อยสุดใน {dynTop5.evalWindowDraws} งวดล่าสุด
            </div>
            <h2 className="text-xl font-bold text-white">
              ระบบ Dynamic Weighting 22 แหล่ง &amp; ตารางชนเลข 4 หลัก
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              ตรวจสอบย้อนหลัง {dynTop5.evalWindowDraws} งวดล่าสุดจากฐาน {dynTop5.totalArchiveDraws} งวด คัดเฉพาะ {dynTop5.activeTop5Names.join(', ')} มาคำนวณและพักอีก {dynTop5.mutedCount} แหล่งชั่วคราว
            </p>
          </div>

          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 overflow-x-auto max-w-full shrink-0">
            <button
              type="button"
              onClick={() => setConsensusTab('collision')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                consensusTab === 'collision'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>ตารางชน Top 5 / 22 แหล่ง</span>
            </button>
            <button
              type="button"
              onClick={() => setConsensusTab('sources')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                consensusTab === 'sources'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>รายชื่อ 22 แหล่ง (Top 5 ใช้งาน)</span>
            </button>
            <button
              type="button"
              onClick={() => setConsensusTab('deep_analysis')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                consensusTab === 'deep_analysis'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>บทวิเคราะห์เจาะลึก</span>
            </button>
          </div>
        </div>

        {/* Positional Leaders Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
          {prediction.deepAnalysis.positionalLeaders.map((leader) => (
            <div
              key={leader.positionLabel}
              className="rounded-xl bg-slate-950/70 border border-slate-800 px-4 py-3 flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-[11px] text-slate-400">{leader.positionLabel} ชนสูงสุด</div>
                <div className="text-xs text-slate-300 mt-0.5">
                  รอง: เลข <span className="font-mono font-bold text-slate-200">{leader.runnerUpDigit}</span> ({leader.runnerUpVotes}/5)
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-mono font-extrabold text-amber-300 leading-none">
                  {leader.topDigit}
                </div>
                <div className="text-[11px] font-mono text-emerald-400 mt-1">
                  {leader.votesOutOf22} คะแนนชน
                </div>
              </div>
            </div>
          ))}
        </div>

        {consensusTab === 'collision' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 bg-slate-950/60">
                  <th className="py-3 px-3 font-medium">เลข (0–9)</th>
                  <th className="py-3 px-3 font-medium">หลักพัน (Top5 / 22)</th>
                  <th className="py-3 px-3 font-medium">หลักร้อย (Top5 / 22)</th>
                  <th className="py-3 px-3 font-medium">หลักสิบ (Top5 / 22)</th>
                  <th className="py-3 px-3 font-medium">หลักหน่วย (Top5 / 22)</th>
                  <th className="py-3 px-3 font-medium text-right">โหวต Top 5 รวม</th>
                  <th className="py-3 px-3 font-medium text-right">ชนทั้งหมด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {prediction.collisionMatrix.map((row) => {
                  const top5Sum = (row.top5PosCounts || [0, 0, 0, 0]).reduce((a, b) => a + b, 0);
                  return (
                    <tr key={row.digit} className="hover:bg-slate-950/50 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-base text-white">
                        {row.digit}
                      </td>
                      {[0, 1, 2, 3].map((posIdx) => {
                        const top5Cnt = row.top5PosCounts ? row.top5PosCounts[posIdx] : 0;
                        const allCnt = row.posCounts[posIdx];
                        const isTop = row.isTopConsensusByPos[posIdx];
                        const isOutlier = row.isHotOutlierByPos[posIdx];
                        return (
                          <td key={posIdx} className="py-2.5 px-3">
                            <div className="flex items-center gap-2 font-mono">
                              <span
                                className={`font-semibold ${
                                  isTop
                                    ? 'text-amber-300 font-bold'
                                    : top5Cnt >= 2
                                      ? 'text-emerald-300'
                                      : 'text-slate-400'
                                }`}
                              >
                                {top5Cnt}/5
                              </span>
                              <span className="text-[11px] text-slate-500">({allCnt}/22)</span>
                              {isTop && (
                                <span className="text-[10px] font-sans font-medium text-amber-300">
                                  ★ เด่น
                                </span>
                              )}
                              {isOutlier && (
                                <span className="text-[10px] font-sans font-medium text-emerald-400">
                                  Hot
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-300">
                        {top5Sum}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-sky-300">
                        {row.uniqueSourcesCount}/22 แหล่ง
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {consensusTab === 'sources' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('top5')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                    categoryFilter === 'top5'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-950 border border-slate-800 text-emerald-300 hover:text-white'
                  }`}
                >
                  <Filter className="w-3 h-3" />
                  <span>เฉพาะ 5 แหล่งเด่นล่าสุด</span>
                </button>
                {(['all', 'สถิติ & AI', 'โหราศาสตร์ & กำลังวัน', 'สูตรเฉพาะ 4 ประเทศ', 'สำนักเลขชน'] as CategoryFilter[]).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        categoryFilter === cat
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'bg-slate-950 border border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {cat === 'all' ? 'ทั้งหมด (22)' : cat}
                    </button>
                  )
                )}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={sourceQuery}
                  onChange={(e) => setSourceQuery(e.target.value)}
                  placeholder="ค้นหาชื่อแหล่งหรือเลข 4 ตัว..."
                  className="bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-[440px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead className="sticky top-0 bg-slate-950 text-slate-400 border-b border-slate-800 z-10">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">อันดับ 7 งวด</th>
                    <th className="py-2.5 px-3 font-medium">แหล่งข้อมูล (22 สาย)</th>
                    <th className="py-2.5 px-3 font-medium">สถานะ &amp; น้ำหนัก</th>
                    <th className="py-2.5 px-3 font-medium">ชุด 4D ที่ให้</th>
                    <th className="py-2.5 px-3 font-medium">2 ตัวท้าย</th>
                    <th className="py-2.5 px-3 font-medium">เหตุผลประกอบ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredSources.map((src) => {
                    const isTop5 = Boolean(src.isTop5Active);
                    return (
                      <tr
                        key={src.id}
                        className={`transition-colors ${
                          isTop5
                            ? 'bg-emerald-950/15 hover:bg-emerald-950/25'
                            : 'hover:bg-slate-950/60 opacity-65'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap">
                          {isTop5 ? (
                            <span className="text-amber-300">★ #{src.selectionRank7}</span>
                          ) : (
                            <span className="text-slate-500">#{src.selectionRank7 || '-'}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-100 whitespace-nowrap">
                          {src.sourceName}
                          <div className="text-[11px] font-normal text-slate-400">{src.category}</div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap font-mono">
                          {isTop5 ? (
                            <div className="text-emerald-400 font-semibold">
                              ใช้งาน · เข้า {src.hitsInLast7 ?? 0}/7 งวด ({(src.effectiveWeight || 0).toFixed(2)}x)
                            </div>
                          ) : (
                            <div className="text-slate-500">
                              ตัดออกชั่วคราว · เข้า {src.hitsInLast7 ?? 0}/7 (0.00x)
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-sm text-amber-300 tracking-wider">
                          {src.candidate4D}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-emerald-300 font-semibold">
                          {src.twoBack}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300 max-w-sm">
                          {src.rationale}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {consensusTab === 'deep_analysis' && (
          <div className="space-y-5 divide-y divide-slate-800/80">
            <div className="pt-1 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-amber-300">
                  01. กำลังวัน &amp; โหราศาสตร์ประจำงวด ({prediction.deepAnalysis.dayOfWeekTitle})
                </h3>
                <div className="font-mono text-xs text-slate-200 tabular-nums">
                  เลขกำลังวัน: {prediction.deepAnalysis.dayPlanetaryDigits.join(' · ')}
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {prediction.deepAnalysis.dayOfWeekSummary}
              </p>
            </div>

            <div className="pt-4 space-y-2">
              <h3 className="text-sm font-bold text-emerald-300">
                02. โครงสร้างสถิติ &amp; Markov คู่เลขต่อเนื่อง ({totalDrawsInDb} งวด)
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {prediction.deepAnalysis.regimeTrendSummary}
              </p>
              {prediction.deepAnalysis.markovTopPairs && prediction.deepAnalysis.markovTopPairs.length > 0 && (
                <div className="text-xs text-amber-200/90 font-mono tabular-nums">
                  คู่เลข Markov เด่นสุด: {prediction.deepAnalysis.markovTopPairs.join(' · ')}
                </div>
              )}
            </div>

            <div className="pt-4 space-y-2">
              <h3 className="text-sm font-bold text-sky-300">
                03. บทสรุป Dynamic Top 5 จาก 22 แหล่งข้อมูล (7 งวดล่าสุด)
              </h3>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {prediction.deepAnalysis.consensusVerdict}
              </p>
              {prediction.deepAnalysis.adaptiveSummary && (
                <p className="text-xs text-emerald-300/90 leading-relaxed">
                  {prediction.deepAnalysis.adaptiveSummary}
                </p>
              )}
              <div className="text-xs text-slate-400 pt-1">
                คำแนะนำพอร์ตงวดนี้: {cb.defensiveRecommendation}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 5. Secondary Supporting Section (Collapsible 4D / Win-4 Sniper Sets & Hedging Reference) */}
      <div className="rounded-2xl bg-slate-900/65 border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-400">
              ข้อมูลอ้างอิงเพิ่มเติม (Secondary Reference)
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>
                {isWin4Mode
                  ? `ชุดวิน 4 ตัวแตก 24 ชุด (${prediction.win4Breakdown.coreDigits4.join('-')}) & กันเบิ้ล`
                  : `ชุด 4 ตัวอ้างอิงกรองเลขดับแล้ว (Super ${prediction.superNumber4D} · แตกชุดกันทุน)`}
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowSecondary4D((prev) => !prev)}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            {showSecondary4D ? 'ซ่อนรายละเอียด 4 ตัวอ้างอิง' : 'เปิดดูชุด 4 ตัว & กันทุนอ้างอิง'}
          </button>
        </div>

        {showSecondary4D && (
          <div className="space-y-5 pt-3 border-t border-slate-800">
            {isWin4Mode ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-300">
                    4 ชุดเน้น: <strong className="font-mono text-amber-300">{prediction.win4Breakdown.threeDigitStraightSets.join(' · ')}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyGroup(
                        prediction.win4Breakdown.threeDigitStraight24Sets.join(' '),
                        setCopied24Sets
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-300 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied24Sets ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied24Sets ? 'คัดลอก 24 ชุดแล้ว' : 'คัดลอก 24 ชุด'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 font-mono tabular-nums">
                  {prediction.win4Breakdown.threeDigitStraight24Sets.map((num3) => (
                    <div
                      key={num3}
                      className="py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-center text-xs font-semibold text-slate-200"
                    >
                      {num3}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>กันเบิ้ล 3 ตัว: {prediction.win4Breakdown.threeDigitDoubleHedgeSets.join(' · ')}</span>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-400">จำนวนชุด 4 ตัวอ้างอิง:</span>
                  {BUDGET_MODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.count}
                      type="button"
                      onClick={() => setBudgetSetsCount(opt.count)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer tabular-nums ${
                        budgetSetsCount === opt.count
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono tabular-nums">
                  {activeSniperSets.map((setItem) => (
                    <div
                      key={setItem.rank}
                      className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs font-sans">
                        <span className="text-slate-400">ชุดที่ {setItem.rank}</span>
                        <span className="text-amber-300 font-mono font-bold">{setItem.confidence}%</span>
                      </div>
                      <div className="text-2xl font-extrabold text-white tracking-wider">
                        {setItem.number4D}
                      </div>
                      <div className="text-[11px] font-sans text-slate-400">{setItem.rationale}</div>
                    </div>
                  ))}
                </div>
                {activeHedging && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs font-mono text-slate-300">
                    <span>
                      3 หน้า: {activeHedging.threeDigitFront.join(' ')} · 3 ท้าย: {activeHedging.threeDigitBack.join(' ')} · 2 ท้าย: {activeHedging.twoDigitBack.join(' ')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyGroup(
                          `3 หน้า: ${activeHedging.threeDigitFront.join(' ')} | 3 ท้าย: ${activeHedging.threeDigitBack.join(' ')} | 2 ท้าย: ${activeHedging.twoDigitBack.join(' ')}`,
                          setCopiedHedge
                        )
                      }
                      className="text-amber-300 hover:text-amber-200 flex items-center gap-1 font-sans cursor-pointer"
                    >
                      {copiedHedge ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedHedge ? 'คัดลอกแล้ว' : 'คัดลอกชุดกันทุน'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
        </>
        )}
      </div>
      )}

      {/* Quick Navigation Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={onNavigateToStatistics}
          className="text-left rounded-xl bg-slate-900/70 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 p-4 transition-colors cursor-pointer space-y-1.5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
            <Sliders className="w-4 h-4" />
            <span>สถิติ 4 หลัก &amp; กรองเลขดับอัตโนมัติ</span>
          </div>
          <p className="text-xs text-slate-400">
            ดูความถี่แยก 4 หลัก แนะนำเลขควรเลี่ยงตามความน่าจะเป็นต่ำสุด และ Export CSV
          </p>
        </button>

        <button
          type="button"
          onClick={onNavigateToBacktest}
          className="text-left rounded-xl bg-slate-900/70 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 p-4 transition-colors cursor-pointer space-y-1.5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
            <BarChart2 className="w-4 h-4" />
            <span>ตรวจ Backtest 200 งวด &amp; สถานะพอร์ต</span>
          </div>
          <p className="text-xs text-slate-400">
            เทียบ Win Rate ชุดหลักจริง (2 ตัว 10 หาง / โต๊ด 20 ชุด) · เขียวแท้ ≥3/7 งวด &amp; แดงซ่อนตัวเลข
          </p>
        </button>

        <button
          type="button"
          onClick={onNavigateToTelegram}
          className="text-left rounded-xl bg-slate-900/70 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 p-4 transition-colors cursor-pointer space-y-1.5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
            <Send className="w-4 h-4" />
            <span>แจ้งเตือนเข้ากลุ่ม Telegram ครบทุกหวย</span>
          </div>
          <p className="text-xs text-slate-400">
            ส่งแนวทาง 2 ตัวเด่น &amp; วิน 6 หลัก พร้อมป้ายเตือนสถานะพอร์ตเข้ากลุ่มอัตโนมัติ
          </p>
        </button>
      </div>
    </div>
  );
};
