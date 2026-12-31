import React, { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  TrendingUp
} from 'lucide-react';
import { LOTTERY_4D_LIST, isMain4SetLotteryNameOrId } from '../data/lottery4DDatabase';
import { AIPrediction4DResult, Lottery4DType } from '../types/lottery';

interface AllLotteriesOverviewProps {
  allPredictions: Record<Lottery4DType, AIPrediction4DResult>;
  selectedLotteryType: Lottery4DType;
  onSelectLottery: (type: Lottery4DType) => void;
  onSyncAllLotteries?: () => Promise<void>;
}

type OverviewFilter = 'all' | 'lottery' | 'stock';

export const AllLotteriesOverview: React.FC<AllLotteriesOverviewProps> = ({
  allPredictions,
  selectedLotteryType,
  onSelectLottery,
  onSyncAllLotteries
}) => {
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [filter, setFilter] = useState<OverviewFilter>('all');

  const mainCount = LOTTERY_4D_LIST.filter((m) => m.category !== 'stock').length;
  const stockCount = LOTTERY_4D_LIST.filter((m) => m.category === 'stock').length;

  const visibleList = LOTTERY_4D_LIST.filter((item) => {
    if (filter === 'lottery') return item.category !== 'stock';
    if (filter === 'stock') return item.category === 'stock';
    return true;
  });

  const counts = LOTTERY_4D_LIST.reduce(
    (acc, item) => {
      const pred = allPredictions[item.id];
      const status = pred?.circuitBreaker?.status;
      if (status === 'normal') acc.green += 1;
      else if (status === 'red_pause') acc.red += 1;
      else acc.yellow += 1;
      if (pred?.isDataStale) acc.stale += 1;
      return acc;
    },
    { green: 0, yellow: 0, red: 0, stale: 0 }
  );

  const handleSyncAll = async () => {
    if (!onSyncAllLotteries) return;
    setIsSyncingAll(true);
    setSyncMessage(null);
    try {
      await onSyncAllLotteries();
      setSyncMessage(`ซิงค์ผลรางวัลล่าสุดทั้ง ${LOTTERY_4D_LIST.length} รายการและคำนวณสถานะใหม่แล้ว`);
      setTimeout(() => setSyncMessage(null), 5000);
    } catch {
      setSyncMessage('ซิงค์ผลล่าสุดไม่สำเร็จบางรายการ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsSyncingAll(false);
    }
  };

  return (
    <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-white">
              สรุปสถานะรวมครบ {LOTTERY_4D_LIST.length} หวย (หวยหลัก 4 ชุด / หวยหุ้นวิน 8 หลัก)
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
            <span className="text-emerald-300 font-semibold">
              เขียวแท้พร้อมลุย: {counts.green}
            </span>
            <span aria-hidden="true" className="text-slate-700">·</span>
            <span className="text-amber-300 font-semibold">
              เหลือง/ล็อกข้อมูลค้าง: {counts.yellow}
            </span>
            <span aria-hidden="true" className="text-slate-700">·</span>
            <span className="text-rose-300 font-semibold">
              แดงงดแสดงเลข: {counts.red}
            </span>
            {counts.stale > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-700">·</span>
                <span className="text-amber-400 font-medium inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  ข้อมูลค้าง {counts.stale} รายการ (ล็อกไม่ให้ขึ้นเขียว)
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                filter === 'all' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              ทั้งหมด ({LOTTERY_4D_LIST.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('lottery')}
              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                filter === 'lottery' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              หวยหลัก ({mainCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('stock')}
              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 ${
                filter === 'stock' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <TrendingUp className="w-3 h-3" />
              หวยหุ้น ({stockCount})
            </button>
          </div>

          {syncMessage && (
            <span className="text-xs text-emerald-300 font-medium">{syncMessage}</span>
          )}
          {onSyncAllLotteries && (
            <button
              type="button"
              onClick={handleSyncAll}
              disabled={isSyncingAll}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingAll ? 'animate-spin' : ''}`} />
              <span>{isSyncingAll ? `กำลังซิงค์ทั้ง ${LOTTERY_4D_LIST.length} หวย...` : `ซิงค์ผลล่าสุดทั้ง ${LOTTERY_4D_LIST.length} หวย`}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-2.5 tabular-nums">
        {visibleList.map((item) => {
          const pred = allPredictions[item.id];
          const cb = pred.circuitBreaker;
          const isSelected = selectedLotteryType === item.id;
          const isRed = cb.status === 'red_pause';
          const isGreen = cb.status === 'normal';
          const isYellow = !isRed && !isGreen;
          const hideNumbers = isRed || isYellow || Boolean(cb.hideNumbers);
          const isStaleLocked = Boolean(pred.isDataStale && isYellow);
          const isDoubleGuard = Boolean(cb.isDoubleGuardActive && isYellow);
          const isMain4Set =
            item.category !== 'stock' ||
            pred.systemMode === 'main4set' ||
            isMain4SetLotteryNameOrId(item.id, pred.lotteryName || item.name);
          const m4Info = pred.main4SetAnalysis;
          const m4Bt = pred.main4SetBacktest;
          const confPct =
            cb.confidencePercent ??
            (isMain4Set ? m4Info?.confidencePercent : pred.win7Analysis?.confidencePercent) ??
            0;
          const cbThreshold = cb.circuitBreakerThreshold ?? (isMain4Set ? 6 : 2);
          const greenMissShown = `${Math.max(cbThreshold, cb.greenConsecutiveMisses ?? cbThreshold)}/${cbThreshold}`;
          const coreDigits =
            pred.win7Analysis?.win7Ranked ||
            pred.win7Analysis?.win7Digits ||
            pred.focus2DAndWin6.win6CoreDigitsRanked ||
            pred.focus2DAndWin6.win7CoreDigits ||
            pred.focus2DAndWin6.win6CoreDigits;

          const cardStyle = isRed
            ? 'bg-rose-950/35 border-rose-500/50 hover:border-rose-400'
            : isGreen
              ? 'bg-emerald-950/35 border-emerald-500/50 hover:border-emerald-400'
              : 'bg-amber-950/25 border-amber-500/45 hover:border-amber-400';

          const statusText = isRed
            ? `แดง · ซ่อนเลข (${greenMissShown})`
            : isGreen
              ? `เขียวแท้ · มั่นใจ ${confPct}%`
              : isStaleLocked
                ? 'เหลือง · ข้อมูลค้าง'
                : isDoubleGuard
                  ? `เหลือง · เบิ้ล ${cb.doubleCountLast10}/10`
                  : 'เหลือง · ซ่อนเลข';

          const statusTextColor = isRed
            ? 'text-rose-300'
            : isGreen
              ? 'text-emerald-300'
              : 'text-amber-300';

          const StatusIcon = isRed
            ? Ban
            : isGreen
              ? CheckCircle2
              : isStaleLocked
                ? ShieldAlert
                : AlertTriangle;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectLottery(item.id)}
              className={`text-left rounded-xl border p-2.5 space-y-1.5 transition-all cursor-pointer ${cardStyle} ${
                isSelected ? 'ring-2 ring-white/80' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-1">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-white truncate">
                    {item.shortName}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {item.drawTimeLabel} · {pred.drawDate.split(' ').slice(0, 2).join(' ')}
                  </div>
                </div>
                <StatusIcon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${statusTextColor}`} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className={`text-[11px] font-bold ${statusTextColor}`}>
                  {statusText}
                </span>
              </div>

              <div
                className={`text-[9px] font-semibold px-1.5 py-0.5 rounded w-fit border ${
                  isMain4Set
                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                    : 'bg-indigo-500/15 border-indigo-500/35 text-indigo-200'
                }`}
              >
                {isMain4Set ? 'หวยชุด 4 ตัว (4 ชุด)' : 'วิน 8 หลัก • โต๊ด 56'}
              </div>

              {hideNumbers ? (
                <div
                  className={`text-[10px] font-medium pt-1 border-t ${
                    isRed
                      ? 'text-rose-200/90 border-rose-500/25'
                      : 'text-amber-200/90 border-amber-500/25'
                  }`}
                >
                  {isRed
                    ? `ซ่อนเลข 100% · งดเล่น (${greenMissShown})`
                    : isDoubleGuard
                      ? 'ซ่อนเลข 100% · เบิ้ล/หามสูง'
                      : isStaleLocked
                        ? 'ซ่อนเลข 100% · รอซิงค์ผล'
                        : isMain4Set
                          ? 'ซ่อนเลข 100% · งดเล่นรอบนี้'
                          : 'ซ่อนเลข 100% · เฝ้าระวัง'}
                </div>
              ) : isMain4Set && m4Info ? (
                <div className="space-y-1 pt-1 border-t border-slate-800/80">
                  <div className="grid grid-cols-2 gap-1 font-mono text-[11px] font-bold text-amber-200">
                    {m4Info.sets4.map((s) => (
                      <span
                        key={`${item.id}-${s.pattern}`}
                        className="rounded bg-amber-500/10 border border-amber-500/30 px-1 py-0.5 text-center"
                      >
                        {s.number4D}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span>เด่น {m4Info.top4DigitsRanked.join('-')}</span>
                    <span className="text-emerald-300 font-semibold">
                      เข้า {m4Bt?.greenHitRatePercent ?? 0}%
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-0.5 pt-1 border-t border-slate-800/80">
                  <div className="text-[11px] font-mono font-bold text-amber-300 tracking-tight">
                    {coreDigits.join('-')}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span>โต๊ด 56</span>
                    <span className="text-emerald-300 font-semibold">
                      {pred.win7Backtest?.greenHitRatePercent ?? 0}%
                    </span>
                  </div>
                </div>
              )}

              {pred.isDataStale && !isRed && (
                <div className="text-[9px] text-amber-300/90 truncate">
                  ค้าง: {pred.latestDrawDateStr || '-'}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
