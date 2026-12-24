import React, { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert
} from 'lucide-react';
import { LOTTERY_4D_LIST } from '../data/lottery4DDatabase';
import { AIPrediction4DResult, Lottery4DType } from '../types/lottery';

interface AllLotteriesOverviewProps {
  allPredictions: Record<Lottery4DType, AIPrediction4DResult>;
  selectedLotteryType: Lottery4DType;
  onSelectLottery: (type: Lottery4DType) => void;
  onSyncAllLotteries?: () => Promise<void>;
}

export const AllLotteriesOverview: React.FC<AllLotteriesOverviewProps> = ({
  allPredictions,
  selectedLotteryType,
  onSelectLottery,
  onSyncAllLotteries
}) => {
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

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
      setSyncMessage('ซิงค์ผลรางวัลล่าสุดทั้ง 6 หวยและคำนวณสถานะใหม่แล้ว');
      setTimeout(() => setSyncMessage(null), 5000);
    } catch {
      setSyncMessage('ซิงค์ผลล่าสุดไม่สำเร็จบางรายการ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsSyncingAll(false);
    }
  };

  return (
    <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-white">
              สรุปสถานะรวมครบ 6 หวย (วิน 6 หลัก · 3 ตัวโต๊ด 20 ชุด)
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
            <span className="text-emerald-300 font-semibold">
              เขียวพร้อมลุย: {counts.green}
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
                  ข้อมูลค้าง {counts.stale} หวย (ล็อกไม่ให้ขึ้นเขียว)
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
              <span>{isSyncingAll ? 'กำลังซิงค์ทั้ง 6 หวย...' : 'ซิงค์ผลล่าสุดทั้ง 6 หวย'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 tabular-nums">
        {LOTTERY_4D_LIST.map((item) => {
          const pred = allPredictions[item.id];
          const cb = pred.circuitBreaker;
          const isSelected = selectedLotteryType === item.id;
          const isRed = cb.status === 'red_pause';
          const isGreen = cb.status === 'normal';
          const isStaleLocked = pred.isDataStale && cb.status === 'yellow_nearmiss' && cb.recommendedBudgetBaht === 0;
          const toadPct = pred.wheeling3DBacktest?.win6Toad20WinRatePercent ?? 0;

          const cardStyle = isRed
            ? 'bg-rose-950/35 border-rose-500/50 hover:border-rose-400'
            : isGreen
              ? 'bg-emerald-950/35 border-emerald-500/50 hover:border-emerald-400'
              : 'bg-amber-950/25 border-amber-500/45 hover:border-amber-400';

          const statusText = isRed
            ? 'แดง · ซ่อนเลข'
            : isGreen
              ? 'เขียว · พร้อมลุย'
              : isStaleLocked
                ? 'เหลือง · ข้อมูลค้าง'
                : 'เหลือง · เฝ้าระวัง';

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
              className={`text-left rounded-xl border p-3 space-y-2 transition-all cursor-pointer ${cardStyle} ${
                isSelected ? 'ring-2 ring-white/80' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {item.shortName}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    งวด {pred.drawDate}
                  </div>
                </div>
                <StatusIcon className={`w-4 h-4 shrink-0 mt-0.5 ${statusTextColor}`} />
              </div>

              <div className={`text-xs font-bold ${statusTextColor}`}>
                {statusText}
              </div>

              {isRed ? (
                <div className="text-[11px] text-rose-200/90 font-medium pt-1 border-t border-rose-500/25">
                  งดแสดงตัวเลข (0/3 งวด)
                </div>
              ) : (
                <div className="space-y-0.5 pt-1 border-t border-slate-800/80">
                  <div className="text-xs font-mono font-bold text-amber-300 tracking-wide">
                    {pred.focus2DAndWin6.win6CoreDigits.join('-')}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>โต๊ด 20 ชุด</span>
                    <span className="text-slate-200 font-semibold">{toadPct}%</span>
                  </div>
                </div>
              )}

              {pred.isDataStale && !isRed && (
                <div className="text-[10px] text-amber-300/90 truncate">
                  ค้าง: ล่าสุด {pred.latestDrawDateStr || '-'}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
