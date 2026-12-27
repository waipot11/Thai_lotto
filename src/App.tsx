import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header, AppTab } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { DataInputView } from './components/DataInputView';
import { StatisticsView } from './components/StatisticsView';
import { BacktestingView } from './components/BacktestingView';
import { TelegramGroupView } from './components/TelegramGroupView';
import { LotteryCardModal } from './components/LotteryCardModal';
import { AllLotteriesOverview } from './components/AllLotteriesOverview';
import {
  LOTTERY_4D_LIST,
  LOTTERY_4D_META_MAP,
  build4DPredictionSummary,
  getAllDefault4DStore,
  getDefault4DDraws,
  getNextDrawInfo4D,
  mergeAndSanitizeLotteryDraws
} from './data/lottery4DDatabase';
import { AIPrediction4DResult, Lottery4DType, LotteryDraw4D, Win7EngineOptions } from './types/lottery';

const LOCAL_DRAWS_STORAGE_KEY = 'ai_4d_draws_store_v2';
const LOCAL_WIN7_OPTS_KEY = 'ai_win7_engine_options_v1';
const ALL_LOTTERY_KEYS: Lottery4DType[] = LOTTERY_4D_LIST.map((m) => m.id);

function readLocalWin7Options(): Partial<Record<Lottery4DType, Win7EngineOptions>> {
  try {
    const raw = localStorage.getItem(LOCAL_WIN7_OPTS_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function writeLocalWin7Options(opts: Partial<Record<Lottery4DType, Win7EngineOptions>>) {
  try {
    localStorage.setItem(LOCAL_WIN7_OPTS_KEY, JSON.stringify(opts));
  } catch {
    // Ignore quota errors cleanly
  }
}

function readLocalDrawsBackup(): Partial<Record<Lottery4DType, LotteryDraw4D[]>> {
  try {
    const raw = localStorage.getItem(LOCAL_DRAWS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function writeLocalDrawsBackup(store: Record<Lottery4DType, LotteryDraw4D[]>) {
  try {
    localStorage.setItem(LOCAL_DRAWS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors cleanly
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [lotteryType, setLotteryType] = useState<Lottery4DType>('lao');
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [clockMinuteTick, setClockMinuteTick] = useState(0);
  const [recalcVersion, setRecalcVersion] = useState(0);
  const [win7OptionsByMarket, setWin7OptionsByMarket] = useState<
    Partial<Record<Lottery4DType, Win7EngineOptions>>
  >(() => readLocalWin7Options());

  const currentWin7Options = useMemo<Win7EngineOptions>(
    () => win7OptionsByMarket[lotteryType] || {},
    [win7OptionsByMarket, lotteryType]
  );

  const handleUpdateWin7Options = useCallback(
    (targetMarket: Lottery4DType, nextOpts: Win7EngineOptions) => {
      setWin7OptionsByMarket((prev) => {
        const merged = {
          ...prev,
          [targetMarket]: {
            ...(prev[targetMarket] || {}),
            ...nextOpts
          }
        };
        writeLocalWin7Options(merged);
        return merged;
      });
    },
    []
  );

  const [drawsStore, setDrawsStore] = useState<Record<Lottery4DType, LotteryDraw4D[]>>(() => {
    const defaults = getAllDefault4DStore();
    const localBackup = readLocalDrawsBackup();
    ALL_LOTTERY_KEYS.forEach((t) => {
      if (Array.isArray(localBackup[t]) && localBackup[t]!.length >= 10) {
        defaults[t] = localBackup[t]!;
      }
    });
    return defaults;
  });

  // Live no-store revalidation from server (syncs newly auto-fetched /api/cron draws immediately without losing local data)
  const syncLotteryFromServer = useCallback(async (targetType: Lottery4DType) => {
    try {
      const res = await fetch(`/api/4d/draws?lotteryType=${targetType}&_ts=${Date.now()}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (!data?.success || !Array.isArray(data.draws) || data.draws.length === 0) return;

      const serverDraws: LotteryDraw4D[] = data.draws;
      const localBackup = readLocalDrawsBackup();
      const localDraws: LotteryDraw4D[] = Array.isArray(localBackup[targetType])
        ? localBackup[targetType]!
        : [];

      const localRealDraws = localDraws.filter((d) => d.source !== 'database');
      const serverRealKeys = new Set(
        serverDraws
          .filter((d) => d.source !== 'database')
          .map((d) => `${d.dateIso}:${d.number4D}`)
      );
      const missingOnServer = localRealDraws.filter(
        (d) => !serverRealKeys.has(`${d.dateIso}:${d.number4D}`)
      );

      const { updatedDraws: merged } = mergeAndSanitizeLotteryDraws(
        serverDraws,
        localRealDraws,
        targetType,
        'manual'
      );

      if (missingOnServer.length > 0) {
        fetch('/api/4d/draws/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lotteryType: targetType,
            source: missingOnServer[0].source || 'manual',
            items: missingOnServer
          })
        }).catch(() => {});
      }

      setDrawsStore((prev) => {
        const next = { ...prev, [targetType]: merged };
        writeLocalDrawsBackup(next);
        return next;
      });
    } catch {
      // Fallback smoothly to initialized default + localStorage draws
    }
  }, []);

  const syncAllLotteriesFromServer = useCallback(async () => {
    await Promise.allSettled(ALL_LOTTERY_KEYS.map((t) => syncLotteryFromServer(t)));
  }, [syncLotteryFromServer]);

  useEffect(() => {
    syncAllLotteriesFromServer();
  }, [syncAllLotteriesFromServer]);

  useEffect(() => {
    if (activeTab === 'telegram') {
      syncAllLotteriesFromServer();
    }
  }, [activeTab, syncAllLotteriesFromServer]);

  useEffect(() => {
    syncLotteryFromServer(lotteryType);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'hidden') {
        setClockMinuteTick((t) => t + 1);
        syncLotteryFromServer(lotteryType);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    const intervalId = window.setInterval(() => {
      setClockMinuteTick((t) => t + 1);
      if (document.visibilityState !== 'hidden') {
        syncLotteryFromServer(lotteryType);
      }
    }, 60 * 1000);

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [lotteryType, syncLotteryFromServer]);

  const currentDraws = useMemo(
    () => drawsStore[lotteryType] || getDefault4DDraws(lotteryType),
    [drawsStore, lotteryType]
  );

  const nextDraw = useMemo(
    () => getNextDrawInfo4D(lotteryType),
    [lotteryType, clockMinuteTick]
  );

  const prediction = useMemo<AIPrediction4DResult>(
    () => build4DPredictionSummary(currentDraws, lotteryType, nextDraw, currentWin7Options),
    [currentDraws, lotteryType, nextDraw, currentWin7Options, recalcVersion]
  );

  const handleRecalculateAllStats = useCallback(async () => {
    await syncAllLotteriesFromServer();
    setClockMinuteTick((t) => t + 1);
    setRecalcVersion((v) => v + 1);
  }, [syncAllLotteriesFromServer]);

  const handleSyncAllLatestDraws = useCallback(async () => {
    await Promise.allSettled(
      ALL_LOTTERY_KEYS.map((targetType) =>
        fetch('/api/4d/verify-latest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lotteryType: targetType, count: 25 })
        }).catch(() => {})
      )
    );
    await syncAllLotteriesFromServer();
    setClockMinuteTick((t) => t + 1);
    setRecalcVersion((v) => v + 1);
  }, [syncAllLotteriesFromServer]);

  const predCacheRef = useRef<
    Partial<
      Record<
        Lottery4DType,
        {
          drawsRef: LotteryDraw4D[];
          optsRef: Win7EngineOptions | undefined;
          recalc: number;
          tick: number;
          pred: AIPrediction4DResult;
        }
      >
    >
  >({});

  const allPredictions = useMemo<Record<Lottery4DType, AIPrediction4DResult>>(() => {
    const out = {} as Record<Lottery4DType, AIPrediction4DResult>;
    for (const key of ALL_LOTTERY_KEYS) {
      const marketOpts = win7OptionsByMarket[key];
      if (key === lotteryType) {
        out[key] = prediction;
        predCacheRef.current[key] = {
          drawsRef: drawsStore[key],
          optsRef: marketOpts,
          recalc: recalcVersion,
          tick: clockMinuteTick,
          pred: prediction
        };
        continue;
      }
      const cached = predCacheRef.current[key];
      const draws = drawsStore[key];
      if (
        cached &&
        cached.drawsRef === draws &&
        cached.optsRef === marketOpts &&
        cached.recalc === recalcVersion &&
        cached.tick === clockMinuteTick
      ) {
        out[key] = cached.pred;
      } else {
        const computed = build4DPredictionSummary(draws, key, getNextDrawInfo4D(key), marketOpts);
        predCacheRef.current[key] = {
          drawsRef: draws,
          optsRef: marketOpts,
          recalc: recalcVersion,
          tick: clockMinuteTick,
          pred: computed
        };
        out[key] = computed;
      }
    }
    return out;
  }, [lotteryType, prediction, drawsStore, win7OptionsByMarket, recalcVersion, clockMinuteTick]);

  const handleDrawsUpdated = (nextDraws: LotteryDraw4D[]) => {
    setDrawsStore((prev) => {
      const next = { ...prev, [lotteryType]: nextDraws };
      writeLocalDrawsBackup(next);
      return next;
    });
  };

  const handleResetDraws = async () => {
    try {
      const res = await fetch('/api/4d/draws/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lotteryType })
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.draws)) {
        handleDrawsUpdated(data.draws);
        return;
      }
    } catch {
      // Fallback reset locally
    }
    handleDrawsUpdated(getDefault4DDraws(lotteryType));
  };

  const activeMeta = LOTTERY_4D_META_MAP[lotteryType];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Header
        nextDraw={nextDraw}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onQuickIngest={() => setActiveTab('ingest')}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Global Lottery Switcher Bar (4 Countries 4D + ธ.ก.ส. & ออมสิน Win-4 -> 3D) */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span className="font-semibold text-white">{activeMeta.name}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">{activeMeta.scheduleLabel}</span>
            <span aria-hidden="true" className="text-slate-600 hidden md:inline">·</span>
            <span className="text-amber-300/90 hidden md:inline">{activeMeta.strictParsingRule}</span>
          </div>

          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 overflow-x-auto max-w-full shrink-0">
            {LOTTERY_4D_LIST.map((item) => {
              const isSelected = lotteryType === item.id;
              const activeClass =
                item.accentColor === 'emerald'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : item.accentColor === 'sky'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                  : item.accentColor === 'rose'
                    ? 'bg-rose-500 text-white font-semibold'
                    : item.accentColor === 'teal'
                      ? 'bg-teal-400 text-slate-950 font-semibold'
                      : item.accentColor === 'pink'
                        ? 'bg-pink-400 text-slate-950 font-semibold'
                        : item.accentColor === 'indigo'
                          ? 'bg-indigo-500 text-white font-semibold'
                          : item.accentColor === 'cyan'
                            ? 'bg-cyan-400 text-slate-950 font-semibold'
                            : item.accentColor === 'violet'
                              ? 'bg-violet-500 text-white font-semibold'
                              : item.accentColor === 'orange'
                                ? 'bg-orange-500 text-slate-950 font-semibold'
                                : item.accentColor === 'lime'
                                  ? 'bg-lime-400 text-slate-950 font-semibold'
                                  : 'bg-amber-500 text-slate-950 font-semibold';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLotteryType(item.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? activeClass
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70 font-medium'
                  }`}
                >
                  {item.shortName}
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <AllLotteriesOverview
              allPredictions={allPredictions}
              selectedLotteryType={lotteryType}
              onSelectLottery={setLotteryType}
              onSyncAllLotteries={handleSyncAllLatestDraws}
            />
            <DashboardView
              prediction={prediction}
              nextDraw={nextDraw}
              totalDrawsInDb={currentDraws.length}
              win7Options={currentWin7Options}
              onUpdateWin7Options={(opts) => handleUpdateWin7Options(lotteryType, opts)}
              onDrawsUpdated={handleDrawsUpdated}
              onRecalculateStats={handleRecalculateAllStats}
              onNavigateToIngest={() => setActiveTab('ingest')}
              onNavigateToStatistics={() => setActiveTab('statistics')}
              onNavigateToBacktest={() => setActiveTab('backtest')}
              onNavigateToTelegram={() => setActiveTab('telegram')}
              onOpenCardModal={() => setIsCardModalOpen(true)}
            />
          </div>
        )}

        {activeTab === 'ingest' && (
          <DataInputView
            lotteryType={lotteryType}
            draws={currentDraws}
            onDrawsUpdated={handleDrawsUpdated}
            onResetDraws={handleResetDraws}
            onNavigateToStatistics={() => setActiveTab('statistics')}
          />
        )}

        {activeTab === 'statistics' && (
          <StatisticsView
            draws={currentDraws}
            lotteryType={lotteryType}
          />
        )}

        {activeTab === 'backtest' && (
          <BacktestingView
            draws={currentDraws}
            lotteryType={lotteryType}
            recalcVersion={recalcVersion}
            win7Options={currentWin7Options}
            onUpdateWin7Options={(opts) => handleUpdateWin7Options(lotteryType, opts)}
            onRecalculateAll={handleRecalculateAllStats}
            onNavigateToIngest={() => setActiveTab('ingest')}
          />
        )}

        {activeTab === 'telegram' && (
          <TelegramGroupView
            prediction={prediction}
            nextDraw={nextDraw}
            allPredictions={allPredictions}
          />
        )}
      </main>

      <footer className="border-t border-slate-900 bg-slate-950 py-8 px-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto space-y-2">
          <p className="text-slate-400">
            ระบบวิเคราะห์สถิติและคัดกรองหวยชุด 4 ตัว &amp; วินเลข 7 หลักเป็น 3 ตัว (Pure Math Quant System · ลาวพัฒนา · มาเลย์ 4D · ฮานอย/เวียดนาม · รัฐบาลไทย · ธ.ก.ส. · ออมสิน)
          </p>
          <p className="text-slate-500">
            แอปพลิเคชันนี้จัดทำขึ้นเพื่อการวิเคราะห์ข้อมูลทางสถิติและความบันเทิงเท่านั้น ไม่สนับสนุนการพนันและไม่สามารถรับประกันผลรางวัลในอนาคตได้
          </p>
        </div>
      </footer>

      <LotteryCardModal
        isOpen={isCardModalOpen}
        onClose={() => setIsCardModalOpen(false)}
        prediction={prediction}
      />
    </div>
  );
}
