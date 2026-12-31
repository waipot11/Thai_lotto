import express, { NextFunction, Request, Response } from 'express';
import crypto from 'crypto';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  DEFAULT_DAYS_BEFORE_BY_LOTTERY,
  DEFAULT_MINUTES_BEFORE_BY_LOTTERY,
  DEFAULT_NOTIFY_TIME_BY_LOTTERY,
  DEFAULT_SCHEDULE_TYPE_BY_LOTTERY,
  LOTTERY_4D_LIST,
  LOTTERY_4D_META_MAP,
  build4DPredictionSummary,
  evaluateDrawsFreshness,
  getAllDefault4DStore,
  getDefault4DDraws,
  getEffectiveDaysBeforeDraw,
  getLatestCompletedDrawInfo4D,
  getNextDrawInfo4D,
  mergeAndSanitizeLotteryDraws,
  parseThaiOrIsoDate,
  validateStrict4DNumber
} from './src/data/lottery4DDatabase.ts';
import { fetchDirectOfficialDraws } from './server/directLotteryFetcher.ts';
import { THAI_DAY_NAMES, THAI_MONTH_NAMES } from './src/data/lotteryHistory.ts';
import {
  DrawImportSource,
  GroundingSourceLink,
  Lottery4DType,
  LotteryDraw4D,
  PostDrawScorecard,
  TelegramConfig
} from './src/types/lottery.ts';
import {
  formatFacebookCaptionText,
  formatTelegramSectionHtml,
  splitLongTelegramMessage,
  stripTelegramHtml
} from './src/utils/telegramFormat.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'thai-lotto-4d-data')
  : path.resolve(__dirname, '.data');
const STORE_FILE = path.join(DATA_DIR, 'app-4d-store.json');

export const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

// Initialize @google/genai server-side client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build'
    }
  }
});

function parseSafeLotteryType(raw?: unknown): Lottery4DType {
  if (typeof raw === 'string' && raw in LOTTERY_4D_META_MAP) {
    return raw as Lottery4DType;
  }
  return 'lao';
}

// Persistent 4D Draw Database Store
let drawsStore: Record<Lottery4DType, LotteryDraw4D[]> = getAllDefault4DStore();

// Persistent Telegram Group Alert Config & Logs
let telegramConfig: TelegramConfig = {
  isTelegramEnabled: true,
  scheduleMode: 'per_lottery_offset',
  minutesBeforeDraw: 60,
  minutesBeforeDrawByLottery: { ...DEFAULT_MINUTES_BEFORE_BY_LOTTERY },
  notifyTimeByLottery: { ...DEFAULT_NOTIFY_TIME_BY_LOTTERY },
  scheduleTypeByLottery: { ...DEFAULT_SCHEDULE_TYPE_BY_LOTTERY },
  daysBeforeDraw: 0,
  daysBeforeDrawByLottery: { ...DEFAULT_DAYS_BEFORE_BY_LOTTERY },
  notifyTime: '15:00',
  botToken: '',
  chatId: '',
  messageThreadId: '',
  pinMessage: false,
  disableNotification: false,
  includeSniperSets: true,
  includeDefensiveScaling: true,
  includeRedPauseAlert: true,
  includeBackups: true,
  telegramWinMode: 'win6_standard',
  budgetSetsCount: 3,
  lotteryTypes: LOTTERY_4D_LIST.map((m) => m.id),
  stockLotteriesAutoEnabledV1: true,
  sentLog: {},
  facebookConfig: {
    isEnabled: false,
    pageId: '',
    pageAccessToken: '',
    guardMode: 'post_hidden_card',
    includeCaption: true,
    lastPostedByLottery: {}
  },
  lastNotifiedDraw: '',
  lastNotifiedByLottery: {},
  lastAutoFetchedByLottery: {},
  lastAutoFetchErrorByLottery: {}
};

// In-memory cooldown to avoid hammering external sources when a draw hasn't posted yet
const lastAutoFetchAttemptMs: Partial<Record<Lottery4DType, number>> = {};
const AUTO_FETCH_COOLDOWN_MS = 10 * 60 * 1000;

interface TelegramLogItem {
  id: string;
  timestamp: string;
  drawDate: string;
  message: string;
  status: 'sent' | 'scheduled' | 'failed' | 'simulated';
  chatSummary?: string;
  telegramMessageId?: number;
  errorMessage?: string;
}

let telegramLogs: TelegramLogItem[] = [
  {
    id: 'tg-4d-init-1',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    drawDate: '25 พฤศจิกายน 2569',
    message:
      '📣 แจ้งเตือน Super Number 4 ตัว [หวยชุด 4 ประเทศ]\n🎯 ลาวพัฒนา: Super Number 4D [ 4286 ] · เต็มพอร์ต 4 ชุด',
    status: 'simulated',
    chatSummary: 'โหมดจำลอง (Telegram Group)'
  }
];

const KV_STORE_KEY = 'thai_lotto_4d_store_v1';

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) return null;
  return { url, key };
}

function getKvConfig(): { url: string; token: string } | null {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!url || !token) return null;
  return { url, token };
}

const ALL_STOCK_LOTTERY_IDS: Lottery4DType[] = LOTTERY_4D_LIST.filter((m) => m.category === 'stock').map((m) => m.id);
let needsPostHydrationSave = false;

function applyParsedStore(parsed: any) {
  if (!parsed || typeof parsed !== 'object') return;
  if (parsed.drawsStore && typeof parsed.drawsStore === 'object') {
    for (const meta of LOTTERY_4D_LIST) {
      const t = meta.id;
      if (Array.isArray(parsed.drawsStore[t]) && parsed.drawsStore[t].length > 0) {
        drawsStore[t] = parsed.drawsStore[t].filter((d: any) => /^\d{4}$/.test(d?.number4D));
      }
    }
  }
  if (parsed.telegramConfig && typeof parsed.telegramConfig === 'object') {
    const incomingCfg = parsed.telegramConfig;
    const rawTypes: Lottery4DType[] = Array.isArray(incomingCfg.lotteryTypes)
      ? incomingCfg.lotteryTypes
      : LOTTERY_4D_LIST.map((m) => m.id);
    const shouldMigrateStocks = !incomingCfg.stockLotteriesAutoEnabledV1;
    const nextLotteryTypes = shouldMigrateStocks
      ? Array.from(new Set<Lottery4DType>([...rawTypes, ...ALL_STOCK_LOTTERY_IDS]))
      : rawTypes;
    if (shouldMigrateStocks) {
      needsPostHydrationSave = true;
      console.log(
        `[Store] Auto-enabled stock lotteries in Telegram config (${rawTypes.length} -> ${nextLotteryTypes.length})`
      );
    }

    telegramConfig = {
      ...telegramConfig,
      ...incomingCfg,
      lotteryTypes: nextLotteryTypes,
      stockLotteriesAutoEnabledV1: true,
      daysBeforeDrawByLottery: {
        ...DEFAULT_DAYS_BEFORE_BY_LOTTERY,
        ...(incomingCfg.daysBeforeDrawByLottery || {})
      },
      minutesBeforeDrawByLottery: {
        ...DEFAULT_MINUTES_BEFORE_BY_LOTTERY,
        ...(incomingCfg.minutesBeforeDrawByLottery || {})
      },
      notifyTimeByLottery: {
        ...DEFAULT_NOTIFY_TIME_BY_LOTTERY,
        ...(incomingCfg.notifyTimeByLottery || {})
      },
      scheduleTypeByLottery: {
        ...DEFAULT_SCHEDULE_TYPE_BY_LOTTERY,
        ...(incomingCfg.scheduleTypeByLottery || {})
      }
    };
  }
  if (Array.isArray(parsed.telegramLogs)) {
    telegramLogs = parsed.telegramLogs;
  }
}

function loadPersistedStore() {
  try {
    if (!fs.existsSync(STORE_FILE)) return;
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    if (!raw.trim()) return;
    applyParsedStore(JSON.parse(raw));
    console.log(`[Store] Loaded persisted 4D store from ${STORE_FILE}`);
  } catch (err: any) {
    console.warn('[Store] Failed to load persisted 4D store:', err?.message);
  }
}

const CLOUD_FETCH_TIMEOUT_MS = 8000;
const CLOUD_FAILURE_COOLDOWN_MS = 5 * 60 * 1000;
let supabaseCooldownUntilMs = 0;
let kvCooldownUntilMs = 0;

function isAbortLikeError(err: any): boolean {
  const name = String(err?.name || '');
  const msg = String(err?.message || '').toLowerCase();
  return name === 'AbortError' || name === 'TimeoutError' || msg.includes('aborted') || msg.includes('timeout');
}

async function fetchSupabaseStorePayload(): Promise<any | null> {
  const sb = getSupabaseConfig();
  if (!sb) return null;
  if (Date.now() < supabaseCooldownUntilMs) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLOUD_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(
      `${sb.url}/rest/v1/app_kv_store?key=eq.${encodeURIComponent(KV_STORE_KEY)}&select=value`,
      {
        method: 'GET',
        headers: {
          apikey: sb.key,
          Authorization: `Bearer ${sb.key}`
        },
        signal: controller.signal
      }
    );
    if (!res.ok) {
      supabaseCooldownUntilMs = Date.now() + CLOUD_FAILURE_COOLDOWN_MS;
      console.log(`[Store] Supabase read unavailable (HTTP ${res.status}); using local store`);
      return null;
    }
    supabaseCooldownUntilMs = 0;
    const rows: any = await res.json().catch(() => null);
    if (!Array.isArray(rows) || rows.length === 0 || rows[0]?.value == null) return null;
    return typeof rows[0].value === 'string' ? JSON.parse(rows[0].value) : rows[0].value;
  } catch (err: any) {
    supabaseCooldownUntilMs = Date.now() + CLOUD_FAILURE_COOLDOWN_MS;
    if (isAbortLikeError(err)) {
      console.log('[Store] Supabase hydrate timed out; falling back to local store (cooldown 5m)');
    } else {
      console.log('[Store] Supabase hydrate unavailable; falling back to local store:', err?.message);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRemoteKvStorePayload(): Promise<any | null> {
  const kv = getKvConfig();
  if (!kv) return null;
  if (Date.now() < kvCooldownUntilMs) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLOUD_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${kv.url}/get/${encodeURIComponent(KV_STORE_KEY)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${kv.token}` },
      signal: controller.signal
    });
    if (!res.ok) {
      kvCooldownUntilMs = Date.now() + CLOUD_FAILURE_COOLDOWN_MS;
      return null;
    }
    kvCooldownUntilMs = 0;
    const data: any = await res.json().catch(() => null);
    if (!data || data.result == null) return null;
    return typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
  } catch (err: any) {
    kvCooldownUntilMs = Date.now() + CLOUD_FAILURE_COOLDOWN_MS;
    if (isAbortLikeError(err)) {
      console.log('[Store] Remote KV hydrate timed out; falling back to local store (cooldown 5m)');
    } else {
      console.log('[Store] Remote KV hydrate unavailable; falling back to local store:', err?.message);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function loadCloudPersistenceStores(): Promise<void> {
  const [sbPayload, kvPayload] = await Promise.all([
    fetchSupabaseStorePayload(),
    fetchRemoteKvStorePayload()
  ]);

  if (sbPayload && kvPayload) {
    const sbTime = Date.parse(String(sbPayload.updatedAt || '')) || 0;
    const kvTime = Date.parse(String(kvPayload.updatedAt || '')) || 0;
    if (sbTime >= kvTime) {
      applyParsedStore(sbPayload);
      console.log('[Store] Hydrated 4D store from Supabase');
    } else {
      applyParsedStore(kvPayload);
      console.log('[Store] Hydrated 4D store from Remote KV');
    }
  } else if (sbPayload) {
    applyParsedStore(sbPayload);
    console.log('[Store] Hydrated 4D store from Supabase');
  } else if (kvPayload) {
    applyParsedStore(kvPayload);
    console.log('[Store] Hydrated 4D store from Remote KV');
  }

  if (needsPostHydrationSave) {
    needsPostHydrationSave = false;
    await savePersistedStore();
  }
}

let storeHydratedPromise: Promise<void> | null = null;
let lastCloudHydratedMs = 0;
let lastStoreUpdatedAtIso = new Date().toISOString();

async function ensureStoreHydrated(forceRefresh = false): Promise<void> {
  if (!getSupabaseConfig() && !getKvConfig()) return;
  const isStale = Date.now() - lastCloudHydratedMs > 20000;
  if (forceRefresh || isStale || !storeHydratedPromise) {
    storeHydratedPromise = loadCloudPersistenceStores()
      .then(() => {
        lastCloudHydratedMs = Date.now();
      })
      .catch(() => {
        storeHydratedPromise = null;
      });
  }
  await storeHydratedPromise;
}

async function saveSupabaseStore(payloadObj: Record<string, any>): Promise<void> {
  const sb = getSupabaseConfig();
  if (!sb || Date.now() < supabaseCooldownUntilMs) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLOUD_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${sb.url}/rest/v1/app_kv_store?on_conflict=key`, {
      method: 'POST',
      headers: {
        apikey: sb.key,
        Authorization: `Bearer ${sb.key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify([
        {
          key: KV_STORE_KEY,
          value: payloadObj,
          updated_at: new Date().toISOString()
        }
      ]),
      signal: controller.signal
    });
    if (!res.ok) {
      supabaseCooldownUntilMs = Date.now() + CLOUD_FAILURE_COOLDOWN_MS;
      console.log(`[Store] Supabase save unavailable (HTTP ${res.status})`);
    } else {
      supabaseCooldownUntilMs = 0;
    }
  } catch (err: any) {
    supabaseCooldownUntilMs = Date.now() + CLOUD_FAILURE_COOLDOWN_MS;
    if (isAbortLikeError(err)) {
      console.log('[Store] Supabase save timed out; kept in local store (cooldown 5m)');
    } else {
      console.log('[Store] Supabase save unavailable; kept in local store:', err?.message);
    }
  } finally {
    clearTimeout(timer);
  }
}

async function saveRemoteKvStore(payloadStr: string): Promise<void> {
  const kv = getKvConfig();
  if (!kv || Date.now() < kvCooldownUntilMs) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLOUD_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(kv.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(['SET', KV_STORE_KEY, payloadStr]),
      signal: controller.signal
    });
    if (!res.ok) {
      kvCooldownUntilMs = Date.now() + CLOUD_FAILURE_COOLDOWN_MS;
      console.log(`[Store] Remote KV save unavailable (HTTP ${res.status})`);
    } else {
      kvCooldownUntilMs = 0;
    }
  } catch (err: any) {
    kvCooldownUntilMs = Date.now() + CLOUD_FAILURE_COOLDOWN_MS;
    if (isAbortLikeError(err)) {
      console.log('[Store] Remote KV save timed out; kept in local store (cooldown 5m)');
    } else {
      console.log('[Store] Remote KV save unavailable; kept in local store:', err?.message);
    }
  } finally {
    clearTimeout(timer);
  }
}

async function savePersistedStore(): Promise<void> {
  const payloadObj = {
    updatedAt: new Date().toISOString(),
    drawsStore,
    telegramConfig,
    telegramLogs: telegramLogs.slice(0, 100)
  };
  const payloadStr = JSON.stringify(payloadObj, null, 2);

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, payloadStr, 'utf-8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err: any) {
    console.warn('[Store] Failed to persist local 4D store:', err?.message);
  }

  lastStoreUpdatedAtIso = new Date().toISOString();
  await Promise.all([saveSupabaseStore(payloadObj), saveRemoteKvStore(payloadStr)]);
}

loadPersistedStore();

// Security: timing-safe secret comparison & header extraction
function timingSafeEqualStr(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const hashA = crypto.createHash('sha256').update(provided).digest();
  const hashB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function extractProvidedSecret(req: Request, headerNames: string[], allowQuery = false): string {
  const auth = req.get('authorization') || '';
  if (/^bearer\s+/i.test(auth)) {
    return auth.replace(/^bearer\s+/i, '').trim();
  }
  for (const h of headerNames) {
    const val = (req.get(h) || '').trim();
    if (val) return val;
  }
  if (allowQuery && typeof req.query.secret === 'string') {
    return req.query.secret.trim();
  }
  return '';
}

function requireCronSecret(req: Request, res: Response, next: NextFunction) {
  const expected = (process.env.CRON_SECRET || '').trim();
  if (!expected) return next();
  const provided = extractProvidedSecret(req, ['x-cron-secret'], true);
  if (!timingSafeEqualStr(provided, expected)) {
    return res.status(401).json({
      ok: false,
      error: 'Unauthorized cron request'
    });
  }
  next();
}

app.use('/api', async (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  if (req.path !== '/health') {
    await ensureStoreHydrated(req.path === '/4d/draws' || req.path === '/cron');
  }
  next();
});

function formatGeminiError(err: any): { status: number; message: string } {
  const msg = String(err?.message || err || 'Gemini API error');
  if (msg.includes('GEMINI_API_KEY') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 400,
      message:
        'ไม่พบหรือยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Settings > Secrets (หรือ Environment Variables บน Vercel) กรุณาตรวจสอบก่อนใช้งาน AI Smart Data Extractor'
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'โควตา Gemini API ชั่วคราวเต็ม (429) กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
    };
  }
  return { status: 500, message: `Gemini API Error: ${msg}` };
}

function stripJsonMarkdown(text: string): string {
  const trimmed = (text || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const arrStart = trimmed.indexOf('[');
  const arrEnd = trimmed.lastIndexOf(']');
  if (arrStart !== -1 && arrEnd > arrStart) {
    return trimmed.slice(arrStart, arrEnd + 1);
  }
  const objStart = trimmed.indexOf('{');
  const objEnd = trimmed.lastIndexOf('}');
  if (objStart !== -1 && objEnd > objStart) {
    return trimmed.slice(objStart, objEnd + 1);
  }
  return trimmed;
}

function normalizeDateFields(
  lotteryType: Lottery4DType,
  rawDate?: string,
  rawIso?: string,
  idxFallback = 0
) {
  return parseThaiOrIsoDate(lotteryType, rawDate, rawIso, idxFallback);
}

async function mergeDrawsIntoStore(
  lotteryType: Lottery4DType,
  incoming: Array<{ drawDate?: string; dateIso?: string; dayOfWeek?: string; number4D: string; rawPrize?: string }>,
  source: DrawImportSource
): Promise<{ addedCount: number; updatedDraws: LotteryDraw4D[] }> {
  const existing = [...(drawsStore[lotteryType] || getDefault4DDraws(lotteryType))];
  const { addedCount, updatedDraws } = mergeAndSanitizeLotteryDraws(existing, incoming, lotteryType, source);
  drawsStore[lotteryType] = updatedDraws;
  await savePersistedStore();
  return { addedCount, updatedDraws };
}

// ================= 4D DATABASE & GEMINI SMART DATA EXTRACTOR ROUTES =================

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// Get current 4D draws for a country (with bounded self-healing catch-up if stored data is behind latest completed draw)
app.get('/api/4d/draws', async (req: Request, res: Response) => {
  const lotteryType = parseSafeLotteryType(req.query.lotteryType);
  let draws = drawsStore[lotteryType] || getDefault4DDraws(lotteryType);

  const freshness = evaluateDrawsFreshness(draws, lotteryType);
  const nowMs = Date.now();
  const lastAttempt = lastAutoFetchAttemptMs[lotteryType] || 0;
  if (freshness.isDataStale && nowMs - lastAttempt > AUTO_FETCH_COOLDOWN_MS) {
    lastAutoFetchAttemptMs[lotteryType] = nowMs;
    try {
      const catchupPromise = verifyLatestDrawForLottery(lotteryType, 25);
      const result = await Promise.race([
        catchupPromise,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 5500))
      ]);
      if (result && Array.isArray(result.draws)) {
        draws = result.draws;
        telegramConfig.lastAutoFetchedByLottery = {
          ...(telegramConfig.lastAutoFetchedByLottery || {}),
          [lotteryType]: result.latestVerified.dateIso
        };
        if (telegramConfig.lastAutoFetchErrorByLottery?.[lotteryType]) {
          const nextErr = { ...(telegramConfig.lastAutoFetchErrorByLottery || {}) };
          delete nextErr[lotteryType];
          telegramConfig.lastAutoFetchErrorByLottery = nextErr;
        }
        await savePersistedStore();
      }
    } catch {
      // Keep returning available draws gracefully
    }
  }

  res.json({
    success: true,
    lotteryType,
    updatedAt: lastStoreUpdatedAtIso,
    freshness: evaluateDrawsFreshness(draws, lotteryType),
    draws
  });
});

// Import verified 4D draws (from Auto-Fetch 10-draw audit or Image OCR preview)
app.post('/api/4d/draws/import', async (req: Request, res: Response) => {
  try {
    const lotteryType = parseSafeLotteryType(req.body?.lotteryType);
    const source: DrawImportSource =
      req.body?.source === 'auto-feed' ||
      req.body?.source === 'gemini-search' ||
      req.body?.source === 'text-cleaner' ||
      req.body?.source === 'image-ocr' ||
      req.body?.source === 'manual'
        ? req.body.source
        : 'manual';

    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length === 0) {
      return res.status(400).json({ success: false, error: 'ไม่มีรายการตัวเลข 4 หลักสำหรับนำเข้า' });
    }

    const validItems = items.filter((item: any) => validateStrict4DNumber(item?.number4D, item?.rawPrize).valid);
    if (validItems.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'ไม่พบตัวเลข 4 หลักที่ถูกต้อง (ต้องเป็นตัวเลข 0000-9999 เท่านั้น)'
      });
    }

    const { addedCount, updatedDraws } = await mergeDrawsIntoStore(lotteryType, validItems, source);
    return res.json({
      success: true,
      lotteryType,
      addedCount,
      totalDraws: updatedDraws.length,
      draws: updatedDraws
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Import failed' });
  }
});

// Reset draws back to default 200-draw archive
app.post('/api/4d/draws/reset', async (req: Request, res: Response) => {
  const lotteryType = parseSafeLotteryType(req.body?.lotteryType);
  drawsStore[lotteryType] = [...getDefault4DDraws(lotteryType)];
  await savePersistedStore();
  return res.json({
    success: true,
    lotteryType,
    draws: drawsStore[lotteryType]
  });
});

// MODE 1: Auto-Fetch via Direct Official Sources + Optional Gemini Google Search Grounding Fallback
app.post('/api/4d/extract/auto-fetch', async (req: Request, res: Response) => {
  try {
    const lotteryType = parseSafeLotteryType(req.body?.lotteryType);
    const count = Math.min(50, Math.max(5, Number(req.body?.count) || 20));
    const meta = LOTTERY_4D_META_MAP[lotteryType];

    let directItems: Array<{
      drawDate: string;
      dateIso: string;
      dayOfWeek: string;
      rawPrize?: string;
      number4D: string;
    }> = [];
    let directSources: GroundingSourceLink[] = [];

    try {
      const directResult = await fetchDirectOfficialDraws(lotteryType, count);
      directItems = directResult.items;
      directSources = directResult.sources;
    } catch {
      // Fallback cleanly to Gemini Grounding if available
    }

    const minDirectNeeded = Math.min(count, lotteryType === 'baac' || lotteryType === 'gsb' ? 3 : 7);
    let geminiItems: typeof directItems = [];
    let geminiSources: GroundingSourceLink[] = [];

    if (directItems.length < minDirectNeeded && process.env.GEMINI_API_KEY) {
      const gsbExtraRule =
        lotteryType === 'gsb'
          ? '\n- คำสั่งเฉพาะสลากออมสิน: ให้ใช้คำค้นหา "ผลสลากออมสินพิเศษ" (ออกเวลา 10:30 น. ประกาศผลครบ 11:10 น.) เท่านั้น ห้ามดึงผลสลากกินแบ่งรัฐบาลไทยภาคบ่าย (16:00 น.) มาปนเด็ดขาด!'
          : '';

      const prompt = `ค้นหาผลรางวัลงวดย้อนหลังจริงของ "${meta.name}" (${meta.countryName}) จำนวน ${count} งวดล่าสุด เรียงลำดับจากงวดล่าสุดไปเก่าสุด
คำค้นแนะนำ: ${meta.searchQueryHint}

กฎ Strict 4D Parsing Validation (ห้ามผิดพลาดเด็ดขาด):
- ${meta.strictParsingRule}${gsbExtraRule}
- ห้ามดึงเลข 4 ตัวหน้า, ห้ามดึงเลข 3 ตัวหน้า/ท้าย, และห้ามดึงรางวัลข้างเคียง
- ตัวเลข 4 หลัก (number4D) ต้องเป็นตัวเลข 0000-9999 จำนวน 4 ตัวตรงเป๊ะเท่านั้น

กรุณาส่งผลลัพธ์เป็น JSON Array เท่านั้น (ไม่ต้องมีข้อความอธิบายอื่น) โดยแต่ละ element มีรูปแบบ:
{
  "drawDate": "วันที่งวด เช่น 25 พฤศจิกายน 2569",
  "dateIso": "YYYY-MM-DD (ค.ศ.)",
  "rawPrize": "เลขรางวัลหลักเต็ม (เช่น 6 หลักสำหรับไทย หรือ 7 หลักสำหรับออมสิน/ธ.ก.ส.)",
  "number4D": "เลขท้าย 4 ตัวของรางวัลหลักเท่านั้น เช่น 5654"
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a strict lottery data extractor. Use Google Search to verify actual recent draws. Return ONLY a valid JSON array with exact 4-digit strings in number4D taken strictly from the LAST 4 digits of the primary prize.',
          tools: [{ googleSearch: {} }]
        }
      });

      const rawText = stripJsonMarkdown(response.text || '[]');
      let parsedList: any[] = [];
      try {
        const parsed = JSON.parse(rawText);
        parsedList = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.draws) ? parsed.draws : [];
      } catch {
        parsedList = [];
      }

      geminiItems = parsedList
        .map((item, idx) => {
          const validation = validateStrict4DNumber(String(item?.number4D || ''), String(item?.rawPrize || ''));
          if (!validation.valid) return null;
          const { dateIso, drawDate, dayOfWeek } = normalizeDateFields(lotteryType, item?.drawDate, item?.dateIso, idx);
          return {
            drawDate,
            dateIso,
            dayOfWeek,
            rawPrize: item?.rawPrize ? String(item.rawPrize).replace(/\D/g, '') : undefined,
            number4D: validation.number4D
          };
        })
        .filter(Boolean) as typeof directItems;

      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      geminiSources = groundingChunks
        .map((c: any) => c?.web)
        .filter((w: any) => w?.uri)
        .map((w: any) => ({
          title: String(w.title || w.uri),
          uri: String(w.uri)
        }))
        .slice(0, 6);
    }

    const mergedByIso = new Map<string, (typeof directItems)[number]>();
    for (const item of [...directItems, ...geminiItems]) {
      if (!mergedByIso.has(item.dateIso)) {
        mergedByIso.set(item.dateIso, item);
      }
    }
    const mergedList = Array.from(mergedByIso.values())
      .sort((a, b) => b.dateIso.localeCompare(a.dateIso))
      .slice(0, count);

    if (mergedList.length === 0) {
      return res.status(502).json({
        success: false,
        error: process.env.GEMINI_API_KEY
          ? 'ไม่พบผลรางวัลงวดล่าสุดจากแหล่งข้อมูลสาธารณะและ Google Search กรุณาลองอีกครั้ง'
          : 'ไม่สามารถดึงผลรางวัลจากแหล่งข้อมูลสาธารณะได้ในขณะนี้ (ตั้งค่า GEMINI_API_KEY เป็นแหล่งสำรองเพิ่มเติมได้)'
      });
    }

    const candidates = mergedList.map((item, idx) => {
      const validation = validateStrict4DNumber(item.number4D, item.rawPrize || '');
      return {
        id: `fetch-${lotteryType}-${item.dateIso}-${idx}`,
        drawDate: item.drawDate,
        dateIso: item.dateIso,
        dayOfWeek: item.dayOfWeek,
        rawPrize: item.rawPrize,
        number4D: validation.number4D,
        isValid4D: validation.valid,
        validationNote: validation.note,
        selected: validation.valid
      };
    });

    const groundingSources = [...directSources, ...geminiSources].slice(0, 6);

    return res.json({
      success: true,
      lotteryType,
      candidates,
      groundingSources
    });
  } catch (err: any) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ success: false, error: formatted.message });
  }
});

class VerifyDrawError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

async function verifyLatestDrawForLottery(lotteryType: Lottery4DType, backfillCount = 20) {
  const meta = LOTTERY_4D_META_MAP[lotteryType];
  const expectedCompleted = getLatestCompletedDrawInfo4D(lotteryType, new Date());

  type VerifiedDrawCandidate = {
    drawDate: string;
    dateIso: string;
    dayOfWeek: string;
    rawPrize?: string;
    number4D: string;
  };

  let directItems: VerifiedDrawCandidate[] = [];
  let directSources: GroundingSourceLink[] = [];
  try {
    const directRes = await fetchDirectOfficialDraws(lotteryType, backfillCount);
    directItems = directRes.items;
    directSources = directRes.sources;
  } catch {
    // Allow fallback to Gemini Search Grounding below
  }

  let geminiItems: VerifiedDrawCandidate[] = [];
  let geminiSources: GroundingSourceLink[] = [];

  const needsGeminiFallback =
    (directItems.length === 0 || directItems[0].dateIso < expectedCompleted.drawDateIso) &&
    Boolean(process.env.GEMINI_API_KEY);

  if (needsGeminiFallback) {
    const gsbVerifyGuard =
      lotteryType === 'gsb'
        ? '\n- คำสั่งบังคับสำหรับสลากออมสิน: ค้นหาเฉพาะ "ผลสลากออมสินพิเศษ" ที่ออกเวลา 10:30 น. (ประกาศผลครบ 11:10 น.) เท่านั้น ห้ามดึงผลหวยรัฐบาลไทยรอบบ่าย 16:00 น. มาใส่แทนเด็ดขาด หากผลสลากออมสินพิเศษยังไม่ประกาศ ให้ส่ง []'
        : '';

    const prompt = `ค้นหาผลรางวัล "งวดล่าสุดที่ออกแล้ว" ของ "${meta.name}" (${meta.countryName}) จำนวน ${Math.min(15, backfillCount)} งวดล่าสุด เรียงจากงวดล่าสุดไปเก่าสุด
คำค้นแนะนำ: ${meta.searchQueryHint}
กฎ Strict 4D Parsing Validation:
- ${meta.strictParsingRule}${gsbVerifyGuard}
- ส่งกลับเป็น JSON Array ที่มี object รูปแบบ: {"drawDate": "วันที่งวด", "dateIso": "YYYY-MM-DD", "rawPrize": "เลขรางวัลหลักเต็ม", "number4D": "เลข 4 ตัวท้ายตรงเป๊ะ (0000-9999)"} เท่านั้น`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a strict lottery result verifier. Use Google Search to get the latest official draw result. Return ONLY a JSON array.',
        tools: [{ googleSearch: {} }]
      }
    });

    const rawText = stripJsonMarkdown(response.text || '[]');
    let parsedList: any[] = [];
    try {
      const parsed = JSON.parse(rawText);
      parsedList = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.draws) ? parsed.draws : [];
    } catch {
      parsedList = [];
    }

    geminiItems = parsedList
      .map((item: any, idx: number) => {
        const check = validateStrict4DNumber(String(item?.number4D || ''), String(item?.rawPrize || ''));
        if (!check.valid) return null;
        const { dateIso, drawDate, dayOfWeek } = normalizeDateFields(lotteryType, item?.drawDate, item?.dateIso, idx);
        return {
          drawDate,
          dateIso,
          dayOfWeek,
          rawPrize: item?.rawPrize ? String(item.rawPrize).replace(/\D/g, '') : undefined,
          number4D: check.number4D
        };
      })
      .filter(Boolean) as VerifiedDrawCandidate[];

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    geminiSources = groundingChunks
      .map((c: any) => c?.web)
      .filter((w: any) => w?.uri)
      .map((w: any) => ({
        title: String(w.title || w.uri),
        uri: String(w.uri)
      }))
      .slice(0, 4);
  }

  // Merge verified items (Direct Official Feed takes precedence over Gemini on same date)
  const mergedMap = new Map<string, VerifiedDrawCandidate>();
  for (const item of [...directItems, ...geminiItems]) {
    if (!mergedMap.has(item.dateIso)) mergedMap.set(item.dateIso, item);
  }
  const validItems = Array.from(mergedMap.values()).sort((a, b) => b.dateIso.localeCompare(a.dateIso));

  if (validItems.length === 0) {
    throw new VerifyDrawError(
      502,
      `ไม่พบผลรางวัล 4 หลักล่าสุดของ ${meta.shortName} จากแหล่งข้อมูลทางการ (ลองใหม่อีกครั้งภายหลัง)`
    );
  }

  const importSource: DrawImportSource = directItems.length > 0 ? 'auto-feed' : 'gemini-search';
  const groundingSources = [...directSources, ...geminiSources].slice(0, 4);

  // Build honest pre-draw prediction scorecard BEFORE merging the new result
  const latest = validItems[0];
  const priorDraws = [...(drawsStore[lotteryType] || getDefault4DDraws(lotteryType))];
  const priorHistory = priorDraws.filter((d) => d.dateIso !== latest.dateIso);
  const priorPred = build4DPredictionSummary(
    priorHistory.length >= 10 ? priorHistory : priorDraws,
    lotteryType
  );

  const actual4D = latest.number4D;
  const actual3D = actual4D.slice(-3);
  const actual2D = actual4D.slice(-2);

  const digitOverlap = (a: string, b: string) => {
    const counts: Record<string, number> = {};
    for (const ch of b) counts[ch] = (counts[ch] || 0) + 1;
    let hit = 0;
    for (const ch of a) {
      if (counts[ch] && counts[ch] > 0) {
        hit++;
        counts[ch]--;
      }
    }
    return hit;
  };

  const matchedSources = priorPred.sources22.filter((s) => {
    let posMatch = 0;
    for (let i = 0; i < 4; i++) {
      if (s.candidate4D[i] === actual4D[i]) posMatch++;
    }
    return posMatch >= 2 || digitOverlap(s.candidate4D, actual4D) >= 3;
  });
  const top5MatchedFirst = [...matchedSources].sort(
    (a, b) => Number(Boolean(b.isTop5Active)) - Number(Boolean(a.isTop5Active))
  );

  const actualFront2D = actual4D.slice(0, 2);
  const actual3DSorted = actual3D.split('').sort().join('');
  const focusW6 = priorPred.focus2DAndWin6;
  const hitFocus2D = Boolean(
    focusW6?.focus2DExpandedNumbers.includes(actual2D) ||
      focusW6?.focus2DExpandedNumbers.includes(actualFront2D)
  );
  const hitWin6Toad20 = Boolean(
    focusW6?.win6Toad20Sets.some((t) => t.split('').sort().join('') === actual3DSorted)
  );
  const hitWin6Two30 = Boolean(
    focusW6?.win6TwoDigit30Perms.includes(actual2D) ||
      focusW6?.win6TwoDigit30Perms.includes(actualFront2D) ||
      focusW6?.win6Doubles6Sets.includes(actual2D) ||
      focusW6?.win6Doubles6Sets.includes(actualFront2D)
  );
  const focusPrimaryLabels = (focusW6?.focus2DPairs || []).slice(0, 4).map((p) =>
    p.straightPair === p.reversePair ? p.straightPair : `${p.straightPair}/${p.reversePair}`
  );
  const winCount = focusW6?.win6CoreDigits.length || 8;
  const toadCount = focusW6?.win6Toad20Sets.length || 56;
  const win6Label = focusW6 ? focusW6.win6CoreDigits.join('-') : '-';

  let scorecard: PostDrawScorecard;
  if (priorPred.strategyMode === 'win4_3d') {
    const focusSets = priorPred.win4Breakdown.threeDigitStraightSets;
    const all24 = priorPred.win4Breakdown.threeDigitStraight24Sets;
    const dblHedge = priorPred.win4Breakdown.threeDigitDoubleHedgeSets;
    const inFocus = focusSets.includes(actual3D);
    const in24 = all24.includes(actual3D);
    const inHedge = dblHedge.includes(actual3D);
    const in2D =
      priorPred.win4Breakdown.twoDigitNoDouble12.includes(actual2D) ||
      priorPred.win4Breakdown.twoDigitDoubles4.includes(actual2D);
    const bestOverlap = Math.max(...focusSets.map((f) => digitOverlap(f, actual3D)), 0);

    let hitStatus: PostDrawScorecard['hitStatus'] = 'miss';
    let hitMessage = `งวดนี้ยังไม่เข้าชุด 2 ตัวเด่น & วิน ${winCount} หลัก [${win6Label}] (ระบบบันทึกผล ${actual4D} และอัปเดต Dynamic Top 5 แล้ว)`;

    if (inFocus) {
      hitStatus = 'exact_focus';
      hitMessage = `เข้าเป้าเต็ม! 3 ตัวท้าย ${actual3D} ตรงกับชุดเน้น & วิน ${winCount} หลัก [${win6Label}]`;
    } else if (hitWin6Toad20 && hitFocus2D) {
      hitStatus = 'exact_focus';
      hitMessage = `เข้าเป้าคู่! 3 ตัวโต๊ด ${actual3D} ในวิน ${winCount} หลัก [${win6Label}] + ชุดเลขเด่น 2 ตัว ${actual2D}`;
    } else if (hitWin6Toad20 || in24 || inHedge) {
      hitStatus = 'hit_24';
      hitMessage = hitWin6Toad20
        ? `เข้าวิน ${winCount} หลัก 3 ตัวโต๊ด! ท้าย ${actual3D} อยู่ในโต๊ด ${toadCount} ชุด [${win6Label}]`
        : `เข้าวิน 24 ชุด/กันเบิ้ล! ท้าย ${actual3D} ตรงกรอบแกนวิน [${priorPred.win4Breakdown.coreDigits4.join('-')}]`;
    } else if (hitFocus2D || hitWin6Two30 || in2D) {
      hitStatus = 'hit_2d';
      hitMessage = hitFocus2D
        ? `เข้าชุดเลขเด่น 2 ตัว! ท้าย ${actual2D} ตรงกับชุดเด่น (${focusPrimaryLabels.join(' · ')})`
        : `เข้าวิน ${winCount} หลัก 2 ตัวท้าย ${actual2D}`;
    } else if (bestOverlap >= 2) {
      hitStatus = 'near_miss';
      hitMessage = `เฉียดเข้าใกล้ (Near-Miss): ติดตัวเลข 2 ใน 3 หลักของ ${actual3D}`;
    }

    scorecard = {
      drawDate: latest.drawDate,
      actual4D,
      actual3D,
      predictedHeadline: `เด่น 2 ตัว [${focusPrimaryLabels.slice(0, 2).join(' · ')}] · วิน ${winCount} [${win6Label}]`,
      predictedSets: focusPrimaryLabels,
      hitStatus,
      hitMessage,
      matchedSourcesCount22: matchedSources.length,
      topMatchedSources: top5MatchedFirst
        .slice(0, 4)
        .map((s) => `${s.isTop5Active ? '★ ' : ''}${s.sourceName} (${s.candidate4D})`)
    };
  } else {
    const sniperNums = priorPred.sniperSets.map((s) => s.number4D);
    const exact4D = sniperNums.includes(actual4D) || priorPred.superNumber4D === actual4D;
    const toad4D = sniperNums.some((s) => s.split('').sort().join('') === actual4D.split('').sort().join(''));
    const hit3Back = sniperNums.some((s) => s.slice(-3) === actual3D);
    const hit2Back = priorPred.backupTwoBack.includes(actual2D) || sniperNums.some((s) => s.slice(-2) === actual2D);
    const bestOverlap = Math.max(...sniperNums.map((s) => digitOverlap(s, actual4D)), 0);

    let hitStatus: PostDrawScorecard['hitStatus'] = 'miss';
    let hitMessage = `งวดนี้ยังไม่เข้าชุด 2 ตัวเด่น & วิน ${winCount} หลัก [${win6Label}] (ระบบบันทึกผล ${actual4D} และอัปเดต Dynamic Top 5 แล้ว)`;

    if (exact4D) {
      hitStatus = 'hit_4d';
      hitMessage = `เข้า 4 ตัวตรง! ผลจริง ${actual4D} ตรงกับชุด 4D อ้างอิง`;
    } else if (hitWin6Toad20 && hitFocus2D) {
      hitStatus = 'exact_focus';
      hitMessage = `เข้าเป้าคู่! วิน ${winCount} หลัก 3 ตัวโต๊ด (${actual3D}) + ชุดเลขเด่น 2 ตัว (${actual2D})`;
    } else if (hitWin6Toad20 || toad4D || hit3Back) {
      hitStatus = 'exact_focus';
      hitMessage = hitWin6Toad20
        ? `เข้าวิน ${winCount} หลัก 3 ตัวโต๊ด ${toadCount} ชุด! ท้าย ${actual3D} จากแกน [${win6Label}]`
        : `เข้า 3/4 ตัวท้าย ${actual3D} (${actual4D})`;
    } else if (hitFocus2D || hitWin6Two30 || hit2Back) {
      hitStatus = 'hit_2d';
      hitMessage = hitFocus2D
        ? `เข้าชุดเลขเด่น 2 ตัว! ท้าย ${actual2D} ตรงกับชุดเด่น (${focusPrimaryLabels.join(' · ')})`
        : `เข้าวิน ${winCount} หลัก 2 ตัวท้าย ${actual2D}`;
    } else if (bestOverlap >= 3) {
      hitStatus = 'near_miss';
      hitMessage = `เฉียดเข้าใกล้ (Near-Miss 3/4 หลัก): ติดตัวเลขหลักของ ${actual4D} ถึง 3 ตัว`;
    }

    scorecard = {
      drawDate: latest.drawDate,
      actual4D,
      actual3D,
      predictedHeadline: `เด่น 2 ตัว [${focusPrimaryLabels.slice(0, 2).join(' · ')}] · วิน ${winCount} [${win6Label}]`,
      predictedSets: focusPrimaryLabels,
      hitStatus,
      hitMessage,
      matchedSourcesCount22: matchedSources.length,
      topMatchedSources: top5MatchedFirst
        .slice(0, 4)
        .map((s) => `${s.isTop5Active ? '★ ' : ''}${s.sourceName} (${s.candidate4D})`)
    };
  }

  const { addedCount, updatedDraws } = await mergeDrawsIntoStore(lotteryType, validItems, importSource);

  return {
    lotteryType,
    addedCount,
    latestVerified: validItems[0],
    scorecard,
    draws: updatedDraws,
    groundingSources
  };
}

// AUTO-VERIFY LATEST DRAW: Fetch latest draws (Direct Official Feed + Gemini fallback) & auto-merge into store
app.post('/api/4d/verify-latest', async (req: Request, res: Response) => {
  try {
    const lotteryType = parseSafeLotteryType(req.body?.lotteryType);
    const count = Math.min(40, Math.max(5, Number(req.body?.count) || 25));
    const result = await verifyLatestDrawForLottery(lotteryType, count);
    if (result?.latestVerified?.dateIso) {
      telegramConfig.lastAutoFetchedByLottery = {
        ...(telegramConfig.lastAutoFetchedByLottery || {}),
        [lotteryType]: result.latestVerified.dateIso
      };
      await savePersistedStore();
    }
    return res.json({
      success: true,
      ...result
    });
  } catch (err: any) {
    if (err instanceof VerifyDrawError) {
      return res.status(err.statusCode).json({ success: false, error: err.message });
    }
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ success: false, error: formatted.message });
  }
});

// MODE 2: Smart Text Cleaner (Gemini Structured Output JSON Schema -> auto validate & save immediately)
app.post('/api/4d/extract/text', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(400).json({
        success: false,
        error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Settings > Secrets สำหรับใช้ AI กลั่นกรองข้อความ'
      });
    }

    const lotteryType = parseSafeLotteryType(req.body?.lotteryType);
    const rawText = String(req.body?.rawText || '').trim();
    if (!rawText) {
      return res.status(400).json({ success: false, error: 'กรุณาวางข้อความดิบก่อนกดให้ AI กลั่นกรองตัวเลข' });
    }

    const meta = LOTTERY_4D_META_MAP[lotteryType];

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `จงสกัดเอาเฉพาะชุดตัวเลข 4 หลักของรางวัลหลักสำหรับ "${meta.name}" จากข้อความด้านล่างนี้ (เรียงจากงวดล่าสุดไปเก่าสุด):
กฎ: ${meta.strictParsingRule}
ตัดข้อความขยะ วันที่ เวลา ราคา และรางวัล 2-3 ตัวที่ไม่เกี่ยวข้องทิ้งทั้งหมด หากรางวัลหลักมี 5-6 หลัก ให้เก็บ rawPrize เต็มไว้และตัดเอาเฉพาะ 4 หลักท้ายใส่ใน number4D

ข้อความดิบ:
${rawText}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            extractedDraws: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  drawDate: { type: Type.STRING, description: 'วันที่งวดถ้ามีในข้อความ เช่น 16 พฤศจิกายน 2569' },
                  dateIso: { type: Type.STRING, description: 'YYYY-MM-DD ถ้ามีในข้อความ' },
                  rawPrize: { type: Type.STRING, description: 'ตัวเลขรางวัลหลักเต็ม (ถ้ามี)' },
                  number4D: { type: Type.STRING, description: 'ตัวเลข 4 หลักท้ายของรางวัลหลักเท่านั้น (0000-9999)' }
                },
                required: ['number4D']
              }
            }
          },
          required: ['extractedDraws']
        }
      }
    });

    const parsed = JSON.parse(response.text || '{"extractedDraws":[]}');
    const rawList = Array.isArray(parsed?.extractedDraws) ? parsed.extractedDraws : [];

    const validatedDraws = rawList
      .map((item: any, idx: number) => {
        const check = validateStrict4DNumber(String(item?.number4D || ''), String(item?.rawPrize || ''));
        if (!check.valid) return null;
        const { dateIso, drawDate, dayOfWeek } = normalizeDateFields(lotteryType, item?.drawDate, item?.dateIso, idx);
        return {
          drawDate,
          dateIso,
          dayOfWeek,
          rawPrize: item?.rawPrize ? String(item.rawPrize).replace(/\D/g, '') : undefined,
          number4D: check.number4D
        };
      })
      .filter(Boolean) as Array<{
      drawDate: string;
      dateIso: string;
      dayOfWeek: string;
      rawPrize?: string;
      number4D: string;
    }>;

    if (validatedDraws.length === 0) {
      return res.status(422).json({
        success: false,
        error: 'ไม่พบชุดตัวเลข 4 หลัก (0000-9999) ที่ถูกต้องในข้อความที่วาง'
      });
    }

    const { addedCount, updatedDraws } = await mergeDrawsIntoStore(lotteryType, validatedDraws, 'text-cleaner');

    return res.json({
      success: true,
      lotteryType,
      extractedCount: validatedDraws.length,
      addedCount,
      extractedItems: validatedDraws,
      draws: updatedDraws
    });
  } catch (err: any) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ success: false, error: formatted.message });
  }
});

// MODE 3: Image/Screenshot OCR (Gemini Multimodal -> returns Preview candidates before saving)
app.post('/api/4d/extract/image', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(400).json({
        success: false,
        error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Settings > Secrets สำหรับสแกนรูปภาพ OCR'
      });
    }

    const lotteryType = parseSafeLotteryType(req.body?.lotteryType);
    const imageBase64 = String(req.body?.imageBase64 || '').trim();
    const mimeType = String(req.body?.mimeType || 'image/png').trim();

    if (!imageBase64) {
      return res.status(400).json({ success: false, error: 'กรุณาอัปโหลดรูปภาพตารางสถิติหวย (JPG/PNG)' });
    }

    const meta = LOTTERY_4D_META_MAP[lotteryType];

    const imagePart = {
      inlineData: {
        mimeType,
        data: imageBase64.replace(/^data:image\/\w+;base64,/, '')
      }
    };
    const textPart = {
      text: `อ่านตัวเลขรางวัลหลักจากรูปภาพตารางสถิติ "${meta.name}" นี้ทั้งหมด (เรียงจากงวดบน/ล่าสุดลงล่าง)
กฎ: ${meta.strictParsingRule}
ให้สกัดเฉพาะเลขท้าย 4 ตัวของรางวัลหลัก (number4D ต้องเป็นเลข 4 หลัก 0000-9999 เท่านั้น) ห้ามเอาวันที่หรือเลข 2-3 ตัวปนเข้ามา`
    };

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts: [imagePart, textPart] },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            extractedDraws: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  drawDate: { type: Type.STRING },
                  dateIso: { type: Type.STRING },
                  rawPrize: { type: Type.STRING },
                  number4D: { type: Type.STRING }
                },
                required: ['number4D']
              }
            }
          },
          required: ['extractedDraws']
        }
      }
    });

    const parsed = JSON.parse(response.text || '{"extractedDraws":[]}');
    const rawList = Array.isArray(parsed?.extractedDraws) ? parsed.extractedDraws : [];

    const candidates = rawList
      .map((item: any, idx: number) => {
        const check = validateStrict4DNumber(String(item?.number4D || ''), String(item?.rawPrize || ''));
        const { dateIso, drawDate, dayOfWeek } = normalizeDateFields(lotteryType, item?.drawDate, item?.dateIso, idx);
        return {
          id: `ocr-${lotteryType}-${idx}`,
          drawDate,
          dateIso,
          dayOfWeek,
          rawPrize: item?.rawPrize ? String(item.rawPrize).replace(/\D/g, '') : undefined,
          number4D: check.number4D,
          isValid4D: check.valid,
          validationNote: check.note,
          selected: check.valid
        };
      })
      .filter((c: any) => c.number4D.length > 0);

    return res.json({
      success: true,
      lotteryType,
      candidates
    });
  } catch (err: any) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ success: false, error: formatted.message });
  }
});

// ================= TELEGRAM GROUP BOT API (Super Number 4D + Defensive Scaling) =================

function maskSecretValue(val?: string, head = 4, tail = 4): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return '';
  if (trimmed.length <= head + tail) return '••••••••';
  return `${trimmed.slice(0, head)}••••••••${trimmed.slice(-tail)}`;
}

function getTelegramEnvSecrets() {
  return {
    botToken: (process.env.TELEGRAM_BOT_TOKEN || '').trim(),
    chatId: (process.env.TELEGRAM_CHAT_ID || '').trim(),
    fbPageId: (process.env.FB_PAGE_ID || '').trim(),
    fbPageAccessToken: (process.env.FB_PAGE_ACCESS_TOKEN || '').trim()
  };
}

async function dispatchFacebookPagePost(params: {
  pageId: string;
  accessToken: string;
  message: string;
  isHiddenGuard: boolean;
  guardMode: 'post_hidden_card' | 'skip_post';
}): Promise<{ ok: boolean; skipped?: boolean; reason?: string; postId?: string }> {
  if (params.isHiddenGuard && params.guardMode === 'skip_post') {
    return {
      ok: true,
      skipped: true,
      reason: 'facebook_guard_skip_on_yellow_red'
    };
  }
  const pageId = params.pageId.trim();
  const token = params.accessToken.trim();
  if (!pageId || !token) {
    return { ok: false, reason: 'missing_facebook_credentials' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(pageId)}/feed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: params.message,
        access_token: token
      }),
      signal: controller.signal
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `Facebook Graph HTTP ${res.status}`);
    }
    return { ok: true, postId: data?.id };
  } finally {
    clearTimeout(timer);
  }
}

function getTelegramEnvStatus() {
  const env = getTelegramEnvSecrets();
  const latestDrawsByLottery: Partial<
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
  > = {};

  for (const meta of LOTTERY_4D_LIST) {
    const f = evaluateDrawsFreshness(drawsStore[meta.id] || getDefault4DDraws(meta.id), meta.id);
    latestDrawsByLottery[meta.id] = {
      dateIso: f.latestDrawDateIso,
      drawDate: f.latestDrawDateStr,
      number4D: f.latestDrawNumber4D,
      source: f.latestDrawSource,
      expectedCompletedDateIso: f.expectedCompletedDateIso,
      isStale: f.isDataStale
    };
  }

  return {
    hasBotToken: Boolean(env.botToken),
    botTokenPreview: maskSecretValue(env.botToken, 6, 4),
    hasChatId: Boolean(env.chatId),
    chatIdPreview: maskSecretValue(env.chatId, 4, 4),
    hasFacebookPageId: Boolean(env.fbPageId),
    hasFacebookToken: Boolean(env.fbPageAccessToken),
    hasGeminiKey: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    hasSupabasePersistence: Boolean(getSupabaseConfig()),
    hasKvPersistence: Boolean(getKvConfig()),
    hasCronSecret: Boolean((process.env.CRON_SECRET || '').trim()),
    latestDrawsByLottery
  };
}

async function sendSingleTelegramChunk(params: {
  botToken: string;
  chatId: string;
  messageThreadId?: string;
  text: string;
  parseMode?: 'HTML' | '';
  disableNotification?: boolean;
}) {
  const { botToken, chatId, messageThreadId, text, parseMode, disableNotification } = params;
  const buildPayload = (chunkText: string, mode?: 'HTML' | '') => {
    const payload: Record<string, any> = {
      chat_id: chatId,
      text: chunkText,
      disable_notification: Boolean(disableNotification)
    };
    if (mode === 'HTML') {
      payload.parse_mode = 'HTML';
    }
    if (messageThreadId && /^\d+$/.test(messageThreadId.trim())) {
      payload.message_thread_id = Number(messageThreadId.trim());
    }
    return payload;
  };

  const doSend = async (chunkText: string, mode?: 'HTML' | '') => {
    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildPayload(chunkText, mode))
    });
    const tgData: any = await tgRes.json().catch(() => ({}));
    return { tgRes, tgData };
  };

  let attempt = await doSend(text, parseMode);
  if (
    (!attempt.tgRes.ok || !attempt.tgData.ok) &&
    parseMode === 'HTML' &&
    /parse entities|find end of the entity|unsupported start tag/i.test(String(attempt.tgData?.description || ''))
  ) {
    // Auto-retry cleanly as plain text if manually edited HTML tags are malformed
    attempt = await doSend(stripTelegramHtml(text).slice(0, 4096), '');
  }

  if (!attempt.tgRes.ok || !attempt.tgData.ok) {
    throw new Error(attempt.tgData?.description || `Telegram Bot API HTTP ${attempt.tgRes.status}`);
  }
  return attempt.tgData;
}

async function dispatchTelegramMessage(params: {
  botToken?: string;
  chatId?: string;
  messageThreadId?: string;
  message: string;
  messages?: string[];
  parseMode?: 'HTML' | '';
  drawDate: string;
  pinMessage?: boolean;
  disableNotification?: boolean;
  isSimulated?: boolean;
}) {
  const {
    botToken,
    chatId,
    messageThreadId,
    message,
    messages,
    parseMode = 'HTML',
    drawDate,
    pinMessage,
    disableNotification,
    isSimulated
  } = params;

  const normalizePlain = (txt: string) =>
    String(txt || '').replace(/\r\n/g, '\n').replace(/<br\s*\/?>/gi, '\n').slice(0, 4096);

  const chunks =
    Array.isArray(messages) && messages.length > 0
      ? messages.flatMap((m) => (parseMode === 'HTML' ? splitLongTelegramMessage(m) : [normalizePlain(m)]))
      : parseMode === 'HTML'
        ? splitLongTelegramMessage(message)
        : [normalizePlain(message)];

  const cleanPreviewText = stripTelegramHtml(chunks.join('\n\n'));

  if (!isSimulated) {
    if (!botToken || !chatId) {
      throw new Error('กรุณาระบุ Telegram Bot Token และ Group Chat ID ให้ครบถ้วนก่อนส่งจริง');
    }

    // Anti-duplicate guard: skip sending identical message text to the same chat within 15 minutes
    const dedupWindowMs = 15 * 60 * 1000;
    const nowMs = Date.now();
    const dedupKey = buildTelegramMessageDedupKey(chatId, messageThreadId, cleanPreviewText);
    for (const [k, exp] of recentTelegramSendHashes.entries()) {
      if (exp <= nowMs) recentTelegramSendHashes.delete(k);
    }
    const existingInMemExpiry = recentTelegramSendHashes.get(dedupKey);
    const recentlySentInLogs = telegramLogs.some((item) => {
      if (item.status !== 'sent') return false;
      const sentAt = Date.parse(item.timestamp);
      if (!Number.isFinite(sentAt) || nowMs - sentAt > dedupWindowMs) return false;
      return item.message.trim() === cleanPreviewText.trim();
    });
    if ((existingInMemExpiry && existingInMemExpiry > nowMs) || recentlySentInLogs) {
      return {
        mode: 'deduplicated-skipped',
        deduplicated: true,
        log: telegramLogs.find((item) => item.status === 'sent' && item.message.trim() === cleanPreviewText.trim()),
        chunkCount: 0
      };
    }
    // Claim in-memory immediately before calling Telegram API to block concurrent double-sends
    recentTelegramSendHashes.set(dedupKey, nowMs + dedupWindowMs);

    let firstSentMsgId: number | undefined;
    let chatTitle = chatId;

    try {
      for (let i = 0; i < chunks.length; i++) {
        const tgData = await sendSingleTelegramChunk({
          botToken,
          chatId,
          messageThreadId,
          text: chunks[i],
          parseMode,
          disableNotification
        });
        if (i === 0) {
          firstSentMsgId = tgData?.result?.message_id as number | undefined;
          chatTitle = tgData?.result?.chat?.title || tgData?.result?.chat?.username || chatId;
        }
      }

      if (pinMessage && firstSentMsgId) {
        await fetch(`https://api.telegram.org/bot${botToken}/pinChatMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            message_id: firstSentMsgId,
            disable_notification: Boolean(disableNotification)
          })
        }).catch(() => {});
      }
    } catch (sendErr) {
      // Release dedup claim if Telegram API failed so a genuine retry can succeed
      recentTelegramSendHashes.delete(dedupKey);
      throw sendErr;
    }

    const log: TelegramLogItem = {
      id: `tg-${Date.now()}`,
      timestamp: new Date().toISOString(),
      drawDate,
      message: cleanPreviewText,
      status: 'sent',
      telegramMessageId: firstSentMsgId,
      chatSummary:
        chunks.length > 1 ? `Telegram (${chatTitle} · ${chunks.length} ข้อความ)` : `Telegram (${chatTitle})`
    };
    telegramLogs.unshift(log);
    await savePersistedStore();
    return { mode: 'live-telegram-group', log, chunkCount: chunks.length };
  }

  const simLog: TelegramLogItem = {
    id: `tg-sim-${Date.now()}`,
    timestamp: new Date().toISOString(),
    drawDate,
    message: cleanPreviewText,
    status: 'simulated',
    chatSummary:
      chunks.length > 1
        ? `โหมดจำลอง (Telegram Group · ${chunks.length} ข้อความ)`
        : 'โหมดจำลอง (Telegram Group)'
  };
  telegramLogs.unshift(simLog);
  await savePersistedStore();
  return { mode: 'simulated-successful', log: simLog, chunkCount: chunks.length };
}

app.get('/api/telegram/config', async (req: Request, res: Response) => {
  if (req.query.ping === '1') {
    return res.json({ ok: true });
  }
  if (needsPostHydrationSave) {
    needsPostHydrationSave = false;
    await savePersistedStore();
  }
  res.json({
    success: true,
    config: telegramConfig,
    envStatus: getTelegramEnvStatus(),
    logs: telegramLogs.slice(0, 25)
  });
});

app.post('/api/telegram/config', async (req: Request, res: Response) => {
  const newConfig = req.body || {};
  telegramConfig = {
    ...telegramConfig,
    ...newConfig,
    daysBeforeDrawByLottery: {
      ...DEFAULT_DAYS_BEFORE_BY_LOTTERY,
      ...(telegramConfig.daysBeforeDrawByLottery || {}),
      ...(newConfig.daysBeforeDrawByLottery || {})
    },
    minutesBeforeDrawByLottery: {
      ...(telegramConfig.minutesBeforeDrawByLottery || {}),
      ...(newConfig.minutesBeforeDrawByLottery || {})
    },
    notifyTimeByLottery: {
      ...(telegramConfig.notifyTimeByLottery || {}),
      ...(newConfig.notifyTimeByLottery || {})
    },
    scheduleTypeByLottery: {
      ...(telegramConfig.scheduleTypeByLottery || {}),
      ...(newConfig.scheduleTypeByLottery || {})
    }
  };
  await savePersistedStore();
  res.json({
    success: true,
    savedAt: new Date().toISOString(),
    config: telegramConfig,
    envStatus: getTelegramEnvStatus()
  });
});

app.post('/api/facebook/post', async (req: Request, res: Response) => {
  try {
    const lotteryType = (req.body?.lotteryType || 'lao') as Lottery4DType;
    const meta = LOTTERY_4D_META_MAP[lotteryType];
    if (!meta) {
      return res.status(400).json({ success: false, error: 'ไม่พบประเภทหวยที่ระบุ' });
    }
    const envSecrets = getTelegramEnvSecrets();
    const fbCfg = telegramConfig.facebookConfig;
    const pageId = (req.body?.pageId || fbCfg?.pageId || envSecrets.fbPageId || '').trim();
    const accessToken = (req.body?.pageAccessToken || fbCfg?.pageAccessToken || envSecrets.fbPageAccessToken || '').trim();
    const guardMode: 'post_hidden_card' | 'skip_post' =
      (req.body?.guardMode || fbCfg?.guardMode) === 'skip_post' ? 'skip_post' : 'post_hidden_card';

    const draws = drawsStore[lotteryType] || getDefault4DDraws(lotteryType);
    const nextInfo = getNextDrawInfo4D(lotteryType);
    const pred = build4DPredictionSummary(draws, lotteryType, nextInfo);
    const isHiddenGuard = Boolean(pred.circuitBreaker.hideNumbers || pred.circuitBreaker.status !== 'normal');
    const message = formatFacebookCaptionText(pred, meta);

    const postRes = await dispatchFacebookPagePost({
      pageId,
      accessToken,
      message,
      isHiddenGuard,
      guardMode
    });
    if (postRes.skipped) {
      return res.json({
        success: true,
        skipped: true,
        message: 'Facebook Auto-Post Guard: หยุดโพสต์อัตโนมัติเนื่องจากตลาดอยู่ในโซนเหลือง/แดง',
        preview: message
      });
    }
    if (!postRes.ok) {
      return res.status(400).json({
        success: false,
        error: 'กรุณาตั้งค่า FB_PAGE_ID และ FB_PAGE_ACCESS_TOKEN ก่อนโพสต์จริง',
        preview: message
      });
    }
    telegramConfig.facebookConfig = {
      isEnabled: Boolean(fbCfg?.isEnabled),
      pageId: fbCfg?.pageId || '',
      pageAccessToken: fbCfg?.pageAccessToken || '',
      guardMode,
      includeCaption: fbCfg?.includeCaption !== false,
      lastPostedByLottery: {
        ...(fbCfg?.lastPostedByLottery || {}),
        [lotteryType]: nextInfo.drawDateIso
      }
    };
    await savePersistedStore();
    res.json({
      success: true,
      postId: postRes.postId,
      isHiddenGuard,
      message: isHiddenGuard
        ? 'โพสต์การ์ดแจ้งเตือนซ่อนตัวเลข 100% ลง Facebook เรียบร้อยแล้ว'
        : 'โพสต์แนวทาง (โซนเขียว) ลง Facebook เรียบร้อยแล้ว'
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'โพสต์ลง Facebook ไม่สำเร็จ' });
  }
});

app.post('/api/telegram/verify', async (req: Request, res: Response) => {
  try {
    const envSecrets = getTelegramEnvSecrets();
    const tokenToCheck =
      (req.body?.botToken || '').trim() ||
      (telegramConfig.botToken || '').trim() ||
      envSecrets.botToken;

    if (!tokenToCheck) {
      return res.status(400).json({
        success: false,
        error: 'กรุณากรอก Telegram Bot Token (จาก @BotFather) หรือตั้งค่า TELEGRAM_BOT_TOKEN ใน Secrets ก่อนตรวจสอบ'
      });
    }

    const meRes = await fetch(`https://api.telegram.org/bot${tokenToCheck}/getMe`);
    const meData: any = await meRes.json().catch(() => ({}));
    if (!meRes.ok || !meData.ok) {
      return res.status(400).json({
        success: false,
        error: meData?.description || `Telegram API HTTP ${meRes.status}: Bot Token ไม่ถูกต้อง`
      });
    }

    const updatesRes = await fetch(`https://api.telegram.org/bot${tokenToCheck}/getUpdates?limit=30`);
    const updatesData: any = await updatesRes.json().catch(() => ({}));
    const chatMap = new Map<string, { chatId: string; title: string; type: string; username?: string }>();

    if (updatesRes.ok && updatesData.ok && Array.isArray(updatesData.result)) {
      for (const upd of updatesData.result) {
        const chat =
          upd.message?.chat ||
          upd.edited_message?.chat ||
          upd.channel_post?.chat ||
          upd.my_chat_member?.chat ||
          upd.chat_member?.chat;
        if (!chat || chat.id === undefined) continue;
        const cid = String(chat.id);
        const title =
          chat.title ||
          [chat.first_name, chat.last_name].filter(Boolean).join(' ') ||
          chat.username ||
          cid;
        chatMap.set(cid, {
          chatId: cid,
          title,
          type: chat.type || 'group',
          username: chat.username
        });
      }
    }

    return res.json({
      success: true,
      bot: {
        id: meData.result?.id,
        firstName: meData.result?.first_name || 'Telegram Bot',
        username: meData.result?.username || ''
      },
      discoveredChats: Array.from(chatMap.values())
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: `ไม่สามารถเชื่อมต่อ Telegram Bot API: ${err?.message || 'Network error'}`
    });
  }
});

app.post('/api/telegram/send', async (req: Request, res: Response) => {
  try {
    const {
      botToken,
      chatId,
      messageThreadId,
      message,
      parseMode,
      drawDate,
      pinMessage,
      disableNotification,
      isSimulated
    } = req.body;

    if (!message) {
      return res.status(400).json({ success: false, error: 'กรุณาระบุข้อความที่จะส่งเข้ากลุ่ม Telegram' });
    }

    const envSecrets = getTelegramEnvSecrets();
    const tokenToUse =
      (botToken || '').trim() ||
      (telegramConfig.botToken || '').trim() ||
      envSecrets.botToken;
    const chatToUse =
      (chatId || '').trim() ||
      (telegramConfig.chatId || '').trim() ||
      envSecrets.chatId;
    const threadToUse =
      (messageThreadId ?? telegramConfig.messageThreadId ?? '').toString().trim();

    try {
      const result = await dispatchTelegramMessage({
        botToken: tokenToUse,
        chatId: chatToUse,
        messageThreadId: threadToUse,
        message,
        parseMode: parseMode === '' ? '' : 'HTML',
        drawDate: drawDate || 'งวดปัจจุบัน',
        pinMessage: pinMessage ?? telegramConfig.pinMessage,
        disableNotification: disableNotification ?? telegramConfig.disableNotification,
        isSimulated: Boolean(isSimulated)
      });

      return res.json({ success: true, data: result });
    } catch (sendErr: any) {
      const failLog: TelegramLogItem = {
        id: `tg-err-${Date.now()}`,
        timestamp: new Date().toISOString(),
        drawDate: drawDate || 'งวดปัจจุบัน',
        message: stripTelegramHtml(message),
        status: 'failed',
        errorMessage: sendErr.message
      };
      telegramLogs.unshift(failLog);
      await savePersistedStore();
      return res.status(400).json({
        success: false,
        error: `Telegram API Error: ${sendErr.message}`
      });
    }
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

function getBangkokDateAndMinutes(referenceDate = new Date()): {
  dateIso: string;
  minutesOfDay: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(referenceDate);

  const pick = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const dateIso = `${pick('year')}-${pick('month')}-${pick('day')}`;
  const hour = Number(pick('hour')) || 0;
  const minute = Number(pick('minute')) || 0;
  return {
    dateIso,
    minutesOfDay: hour * 60 + minute
  };
}

let cronInFlightPromise: Promise<{
  ok: boolean;
  status: string;
  bangkokDate: string;
  bangkokTimeMinutes: number;
  drawDate: string;
  scheduleMode?: string;
  autoFetchedLotteries?: Lottery4DType[];
  autoFetchErrors?: Partial<Record<Lottery4DType, string>>;
  sentLotteries?: Lottery4DType[];
}> | null = null;

const inMemorySendLocks = new Map<string, number>();
const recentTelegramSendHashes = new Map<string, number>();

function buildTelegramMessageDedupKey(chatId: string, threadId: string | undefined, cleanText: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${chatId}|${(threadId || '').trim()}|${cleanText.trim()}`)
    .digest('hex');
  return `tg_dedup:${hash}`;
}

async function acquireDistributedSendLock(lockKey: string, ttlSeconds = 43200): Promise<'acquired' | 'already_locked' | 'unavailable'> {
  const nowMs = Date.now();
  for (const [k, exp] of inMemorySendLocks.entries()) {
    if (exp <= nowMs) inMemorySendLocks.delete(k);
  }
  const existingMemExp = inMemorySendLocks.get(lockKey);
  if (existingMemExp && existingMemExp > nowMs) {
    return 'already_locked';
  }
  inMemorySendLocks.set(lockKey, nowMs + ttlSeconds * 1000);

  const kv = getKvConfig();
  if (!kv) return 'unavailable';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const claimVal = `${process.pid}-${Date.now()}`;
    const res = await fetch(kv.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(['SET', lockKey, claimVal, 'NX', 'EX', String(ttlSeconds)]),
      signal: controller.signal
    });
    if (!res.ok) return 'unavailable';
    const data: any = await res.json().catch(() => null);
    if (data?.result === 'OK') return 'acquired';
    if (data?.result === null) return 'already_locked';
    return 'unavailable';
  } catch {
    return 'unavailable';
  } finally {
    clearTimeout(timer);
  }
}

async function releaseDistributedSendLock(lockKey: string): Promise<void> {
  inMemorySendLocks.delete(lockKey);
  const kv = getKvConfig();
  if (!kv) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    await fetch(kv.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(['DEL', lockKey]),
      signal: controller.signal
    });
  } catch {
    // Ignore cleanup errors
  } finally {
    clearTimeout(timer);
  }
}

async function runUnifiedCronTickInternal(): Promise<{
  ok: boolean;
  status: string;
  bangkokDate: string;
  bangkokTimeMinutes: number;
  drawDate: string;
  scheduleMode?: string;
  autoFetchedLotteries?: Lottery4DType[];
  autoFetchErrors?: Partial<Record<Lottery4DType, string>>;
  sentLotteries?: Lottery4DType[];
}> {
  await ensureStoreHydrated(true);
  const now = new Date();
  const bangkok = getBangkokDateAndMinutes(now);
  const nextLao = getNextDrawInfo4D('lao', now);
  const scheduleMode = telegramConfig.scheduleMode || 'per_lottery_offset';

  // Stage 1: Automatic Post-Draw & Missed-Draw Backfill Catch-Up
  // Runs without requiring GEMINI_API_KEY (uses Direct Official Feeds + optional Gemini Search fallback).
  // Automatically catches up ANY lottery whose stored real draw is older than its latest completed draw.
  const autoFetchedLotteries: Lottery4DType[] = [];
  const autoFetchErrors: Partial<Record<Lottery4DType, string>> = {};
  const autoFetchedMap: Partial<Record<Lottery4DType, string>> = {
    ...(telegramConfig.lastAutoFetchedByLottery || {})
  };
  const nextErrorMap: Partial<Record<Lottery4DType, string>> = {
    ...(telegramConfig.lastAutoFetchErrorByLottery || {})
  };

  const nowMs = Date.now();
  const staleLotteries = LOTTERY_4D_LIST.filter((meta) => {
    const f = evaluateDrawsFreshness(drawsStore[meta.id] || getDefault4DDraws(meta.id), meta.id, now);
    if (!f.isDataStale) return false;
    const lastAttempt = lastAutoFetchAttemptMs[meta.id] || 0;
    return nowMs - lastAttempt >= AUTO_FETCH_COOLDOWN_MS;
  });

  if (staleLotteries.length > 0) {
    const results = await Promise.allSettled(
      staleLotteries.map(async (meta) => {
        lastAutoFetchAttemptMs[meta.id] = nowMs;
        const verified = await verifyLatestDrawForLottery(meta.id, 25);
        return { meta, verified };
      })
    );

    let configChanged = false;
    results.forEach((r, idx) => {
      const meta = staleLotteries[idx];
      if (r.status === 'fulfilled') {
        const latestIso = r.value.verified.latestVerified.dateIso;
        autoFetchedMap[meta.id] = latestIso;
        delete nextErrorMap[meta.id];
        autoFetchedLotteries.push(meta.id);
        configChanged = true;
      } else {
        const msg = r.reason?.message || 'auto_fetch_failed';
        autoFetchErrors[meta.id] = msg;
        nextErrorMap[meta.id] = msg;
        configChanged = true;
      }
    });

    if (configChanged) {
      telegramConfig.lastAutoFetchedByLottery = autoFetchedMap;
      telegramConfig.lastAutoFetchErrorByLottery = nextErrorMap;
      await savePersistedStore();
    }
  }

  // Stage 2: Pre-draw Telegram Alert (default 60 minutes before draw)
  if (!telegramConfig.isTelegramEnabled) {
    return {
      ok: true,
      status: 'disabled',
      bangkokDate: bangkok.dateIso,
      bangkokTimeMinutes: bangkok.minutesOfDay,
      drawDate: nextLao.drawDateIso,
      scheduleMode,
      autoFetchedLotteries,
      autoFetchErrors: Object.keys(autoFetchErrors).length > 0 ? autoFetchErrors : undefined
    };
  }

  const targetTypes: Lottery4DType[] =
    Array.isArray(telegramConfig.lotteryTypes) && telegramConfig.lotteryTypes.length > 0
      ? telegramConfig.lotteryTypes
      : LOTTERY_4D_LIST.map((m) => m.id);

  const dueDraws = targetTypes
    .map((t) => ({
      type: t,
      info: getNextDrawInfo4D(t, now),
      meta: LOTTERY_4D_META_MAP[t],
      daysBefore: getEffectiveDaysBeforeDraw(t, telegramConfig.daysBeforeDrawByLottery)
    }))
    .filter(({ info, daysBefore }) => info.daysUntilDraw - daysBefore <= 0);

  if (dueDraws.length === 0) {
    return {
      ok: true,
      status: 'not_due_yet',
      bangkokDate: bangkok.dateIso,
      bangkokTimeMinutes: bangkok.minutesOfDay,
      drawDate: nextLao.drawDateIso,
      scheduleMode,
      autoFetchedLotteries,
      autoFetchErrors: Object.keys(autoFetchErrors).length > 0 ? autoFetchErrors : undefined
    };
  }

  const notifiedMap: Partial<Record<Lottery4DType, string>> = {
    ...(telegramConfig.lastNotifiedByLottery || {})
  };
  const sentLogMap: Record<string, string> = {
    ...(telegramConfig.sentLog || {})
  };
  const currentMinutes = bangkok.minutesOfDay;

  let readyToSend = dueDraws.filter(({ type, info }) => {
    const sentLogKey = `${type}_${info.drawDateIso}`;
    return notifiedMap[type] !== info.drawDateIso && !sentLogMap[sentLogKey];
  });
  if (readyToSend.length === 0) {
    return {
      ok: true,
      status: 'already_sent',
      bangkokDate: bangkok.dateIso,
      bangkokTimeMinutes: bangkok.minutesOfDay,
      drawDate: dueDraws[0].info.drawDateIso,
      scheduleMode,
      autoFetchedLotteries,
      autoFetchErrors: Object.keys(autoFetchErrors).length > 0 ? autoFetchErrors : undefined
    };
  }

  const leadMinutes = Math.min(240, Math.max(15, Number(telegramConfig.minutesBeforeDraw) || 60));

  if (scheduleMode === 'per_lottery_offset') {
    readyToSend = readyToSend.filter(({ type, info, meta }) => {
      const lotSchedType = telegramConfig.scheduleTypeByLottery?.[type] || 'offset';
      const customTimeStr = telegramConfig.notifyTimeByLottery?.[type];
      let alertMin = Math.max(0, meta.drawTimeMinutes - leadMinutes);
      if (lotSchedType === 'custom_time' && customTimeStr && /^\d{1,2}:\d{2}$/.test(customTimeStr)) {
        const [ch, cm] = customTimeStr.split(':').map(Number);
        alertMin = (Number.isFinite(ch) ? ch : 15) * 60 + (Number.isFinite(cm) ? cm : 0);
      } else {
        const lotLead = Math.min(
          240,
          Math.max(15, Number(telegramConfig.minutesBeforeDrawByLottery?.[type] ?? leadMinutes))
        );
        alertMin = Math.max(0, meta.drawTimeMinutes - lotLead);
      }
      if (info.daysUntilDraw === 0) {
        return currentMinutes >= alertMin && currentMinutes < meta.drawTimeMinutes;
      }
      return currentMinutes >= alertMin;
    });
  } else {
    const [targetHour, targetMin] = (telegramConfig.notifyTime || '15:00').split(':').map(Number);
    const scheduledMinutes =
      (Number.isFinite(targetHour) ? targetHour : 15) * 60 + (Number.isFinite(targetMin) ? targetMin : 0);
    if (currentMinutes < scheduledMinutes) {
      return {
        ok: true,
        status: 'waiting_notify_time',
        bangkokDate: bangkok.dateIso,
        bangkokTimeMinutes: bangkok.minutesOfDay,
        drawDate: readyToSend[0].info.drawDateIso,
        scheduleMode,
        autoFetchedLotteries,
        autoFetchErrors: Object.keys(autoFetchErrors).length > 0 ? autoFetchErrors : undefined
      };
    }
  }

  if (readyToSend.length === 0) {
    return {
      ok: true,
      status: 'waiting_per_lottery_window',
      bangkokDate: bangkok.dateIso,
      bangkokTimeMinutes: bangkok.minutesOfDay,
      drawDate: dueDraws[0].info.drawDateIso,
      scheduleMode,
      autoFetchedLotteries,
      autoFetchErrors: Object.keys(autoFetchErrors).length > 0 ? autoFetchErrors : undefined
    };
  }

  const envSecrets = getTelegramEnvSecrets();
  const effectiveToken = (telegramConfig.botToken || '').trim() || envSecrets.botToken;
  const effectiveChatId = (telegramConfig.chatId || '').trim() || envSecrets.chatId;

  if (!effectiveToken || !effectiveChatId) {
    return {
      ok: true,
      status: 'missing_credentials',
      bangkokDate: bangkok.dateIso,
      bangkokTimeMinutes: bangkok.minutesOfDay,
      drawDate: readyToSend[0].info.drawDateIso,
      scheduleMode,
      autoFetchedLotteries,
      autoFetchErrors: Object.keys(autoFetchErrors).length > 0 ? autoFetchErrors : undefined
    };
  }

  // Acquire atomic distributed locks BEFORE dispatching so concurrent servers/crons never double-send
  const claimedEntries: Array<{ item: (typeof readyToSend)[number]; lockKey: string; lockState: 'acquired' | 'unavailable' }> = [];
  for (const item of readyToSend) {
    const lockKey = `tg_notify_claim:${item.type}:${item.info.drawDateIso}`;
    const lockState = await acquireDistributedSendLock(lockKey);
    if (lockState !== 'already_locked') {
      claimedEntries.push({ item, lockKey, lockState });
    }
  }

  if (claimedEntries.length === 0) {
    return {
      ok: true,
      status: 'already_sent',
      bangkokDate: bangkok.dateIso,
      bangkokTimeMinutes: bangkok.minutesOfDay,
      drawDate: readyToSend[0].info.drawDateIso,
      scheduleMode,
      autoFetchedLotteries,
      autoFetchErrors: Object.keys(autoFetchErrors).length > 0 ? autoFetchErrors : undefined
    };
  }

  // Re-check fresh cloud state once after claiming locks (guards fallback when KV is unavailable)
  await ensureStoreHydrated(true);
  const latestNotifiedMap: Partial<Record<Lottery4DType, string>> = {
    ...(telegramConfig.lastNotifiedByLottery || {})
  };
  const latestSentLogMap: Record<string, string> = {
    ...(telegramConfig.sentLog || {})
  };
  const finalToSend = claimedEntries.filter(({ item }) => {
    const sentLogKey = `${item.type}_${item.info.drawDateIso}`;
    return latestNotifiedMap[item.type] !== item.info.drawDateIso && !latestSentLogMap[sentLogKey];
  });

  if (finalToSend.length === 0) {
    return {
      ok: true,
      status: 'already_sent',
      bangkokDate: bangkok.dateIso,
      bangkokTimeMinutes: bangkok.minutesOfDay,
      drawDate: readyToSend[0].info.drawDateIso,
      scheduleMode,
      autoFetchedLotteries,
      autoFetchErrors: Object.keys(autoFetchErrors).length > 0 ? autoFetchErrors : undefined
    };
  }

  // Optimistically persist claimed draw markers & sentLog (marketId_YYYY-MM-DD) BEFORE sending
  const previousNotifiedSnapshot = { ...latestNotifiedMap };
  const previousSentLogSnapshot = { ...latestSentLogMap };
  const previousLastNotifiedDraw = telegramConfig.lastNotifiedDraw;
  const sentLotteries: Lottery4DType[] = [];
  const claimedAtIso = new Date().toISOString();
  for (const { item } of finalToSend) {
    const sentLogKey = `${item.type}_${item.info.drawDateIso}`;
    latestNotifiedMap[item.type] = item.info.drawDateIso;
    latestSentLogMap[sentLogKey] = claimedAtIso;
    sentLotteries.push(item.type);
  }
  // Keep sentLog bounded to newest ~400 keys so persistence payload stays lightweight
  const sentLogEntries = Object.entries(latestSentLogMap);
  if (sentLogEntries.length > 400) {
    sentLogEntries.sort((a, b) => a[1].localeCompare(b[1]));
    const trimmed = sentLogEntries.slice(sentLogEntries.length - 400);
    telegramConfig.sentLog = Object.fromEntries(trimmed);
  } else {
    telegramConfig.sentLog = latestSentLogMap;
  }
  telegramConfig.lastNotifiedByLottery = latestNotifiedMap;
  telegramConfig.lastNotifiedDraw = finalToSend.map(({ item }) => `${item.type}:${item.info.drawDateIso}`).join('|');
  await savePersistedStore();

  const budgetSetsCount = telegramConfig.budgetSetsCount ?? 3;
  const winMode = telegramConfig.telegramWinMode === 'win5_budget' ? 'win5_budget' : 'win6_standard';
  const builtPreds = finalToSend.map(({ item }) => {
    const draws = drawsStore[item.type] || getDefault4DDraws(item.type);
    const pred = build4DPredictionSummary(draws, item.type, item.info);
    return { item, pred };
  });

  const perCountryMessages = builtPreds.map(({ item, pred }) =>
    formatTelegramSectionHtml(pred, item.meta, {
      includeSniperSets: telegramConfig.includeSniperSets !== false,
      includeDefensiveScaling: telegramConfig.includeDefensiveScaling !== false,
      includeRedPauseAlert: telegramConfig.includeRedPauseAlert !== false,
      includeBackups: telegramConfig.includeBackups !== false,
      winMode,
      budgetSetsCount
    })
  );

  try {
    await dispatchTelegramMessage({
      botToken: effectiveToken,
      chatId: effectiveChatId,
      messageThreadId: telegramConfig.messageThreadId,
      message: perCountryMessages[0] || '',
      messages: perCountryMessages,
      parseMode: 'HTML',
      drawDate: finalToSend.map(({ item }) => `${item.meta.shortName} ${item.info.drawDateStr}`).join(' / '),
      pinMessage: telegramConfig.pinMessage,
      disableNotification: telegramConfig.disableNotification,
      isSimulated: false
    });
  } catch (err) {
    // Roll back pre-send claim & sentLog only if dispatch failed so a retry can succeed later
    telegramConfig.lastNotifiedByLottery = previousNotifiedSnapshot;
    telegramConfig.sentLog = previousSentLogSnapshot;
    telegramConfig.lastNotifiedDraw = previousLastNotifiedDraw;
    await savePersistedStore();
    await Promise.all(
      finalToSend
        .filter((e) => e.lockState === 'acquired')
        .map((e) => releaseDistributedSendLock(e.lockKey))
    );
    throw err;
  }

  // Optional Facebook Auto-Post Guard (strictly hides numbers or skips post on Yellow/Red)
  const fbCfg = telegramConfig.facebookConfig;
  const fbPageId = (fbCfg?.pageId || envSecrets.fbPageId || '').trim();
  const fbToken = (fbCfg?.pageAccessToken || envSecrets.fbPageAccessToken || '').trim();
  if (fbCfg?.isEnabled && fbPageId && fbToken) {
    const fbGuardMode: 'post_hidden_card' | 'skip_post' =
      fbCfg.guardMode === 'skip_post' ? 'skip_post' : 'post_hidden_card';
    for (const { item, pred } of builtPreds) {
      const lastFb = fbCfg.lastPostedByLottery?.[item.type];
      if (lastFb === item.info.drawDateIso) continue;
      const isHidden = Boolean(pred.circuitBreaker.hideNumbers || pred.circuitBreaker.status !== 'normal');
      try {
        const fbRes = await dispatchFacebookPagePost({
          pageId: fbPageId,
          accessToken: fbToken,
          message: formatFacebookCaptionText(pred, item.meta),
          isHiddenGuard: isHidden,
          guardMode: fbGuardMode
        });
        if (fbRes.ok && !fbRes.skipped) {
          fbCfg.lastPostedByLottery = {
            ...(fbCfg.lastPostedByLottery || {}),
            [item.type]: item.info.drawDateIso
          };
        }
      } catch (fbErr: any) {
        console.warn(`[Facebook] Auto-post failed for ${item.type}:`, fbErr?.message);
      }
    }
    await savePersistedStore();
  }

  return {
    ok: true,
    status: 'sent',
    bangkokDate: bangkok.dateIso,
    bangkokTimeMinutes: bangkok.minutesOfDay,
    drawDate: finalToSend[0].item.info.drawDateIso,
    scheduleMode,
    autoFetchedLotteries,
    autoFetchErrors: Object.keys(autoFetchErrors).length > 0 ? autoFetchErrors : undefined,
    sentLotteries
  };
}

async function runUnifiedCronTick() {
  if (!cronInFlightPromise) {
    cronInFlightPromise = runUnifiedCronTickInternal().finally(() => {
      cronInFlightPromise = null;
    });
  }
  return cronInFlightPromise;
}

const handleUnifiedCronTick = async (_req: Request, res: Response) => {
  try {
    const result = await runUnifiedCronTick();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'cron_error' });
  }
};

app.all('/api/cron', requireCronSecret, handleUnifiedCronTick);
app.all('/api/telegram/cron-tick', requireCronSecret, handleUnifiedCronTick);
app.all('/api/telegram/cron-trigger', requireCronSecret, handleUnifiedCronTick);
app.all('/api/telegram/cron', requireCronSecret, handleUnifiedCronTick);

function startTelegramPreDrawScheduler() {
  setInterval(async () => {
    try {
      await runUnifiedCronTick();
    } catch (err: any) {
      console.warn('[Cron Scheduler] Error:', err?.message);
    }
  }, 60 * 1000);
}

app.all('/api/*', (req: Request, res: Response) => {
  res.status(404).json({ ok: false, error: `Unknown API route: ${req.path}` });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = await import(vitePkg);
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  startTelegramPreDrawScheduler();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
