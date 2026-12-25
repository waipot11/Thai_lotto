import {
  LOTTERY_4D_META_MAP,
  getLatestCompletedDrawInfo4D,
  getScheduledDrawDateStepBack,
  parseThaiOrIsoDate,
  validateStrict4DNumber
} from '../src/data/lottery4DDatabase.ts';
import { GroundingSourceLink, Lottery4DType } from '../src/types/lottery.ts';

export interface DirectFetchedDrawItem {
  drawDate: string;
  dateIso: string;
  dayOfWeek: string;
  rawPrize?: string;
  number4D: string;
}

export interface DirectLotteryFetchResult {
  items: DirectFetchedDrawItem[];
  sources: GroundingSourceLink[];
}

const DEFAULT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/json;q=0.9,*/*;q=0.8'
};

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 7000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      headers: {
        ...DEFAULT_HEADERS,
        ...(init.headers || {})
      },
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

function stripHtmlTags(html: string): string {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function dedupeAndSortDesc(items: DirectFetchedDrawItem[]): DirectFetchedDrawItem[] {
  const byIso = new Map<string, DirectFetchedDrawItem>();
  for (const item of items) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.dateIso) || !/^\d{4}$/.test(item.number4D)) continue;
    if (!byIso.has(item.dateIso)) {
      byIso.set(item.dateIso, item);
    }
  }
  return Array.from(byIso.values()).sort((a, b) => b.dateIso.localeCompare(a.dateIso));
}

async function fetchLaoDirectDraws(count: number): Promise<DirectLotteryFetchResult> {
  const perPage = Math.min(40, Math.max(10, count + 5));
  const url = `https://lotto.mthai.com/wp-json/wp/v2/posts?categories=837&per_page=${perPage}`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`MThai Lao API HTTP ${res.status}`);
  const posts: any = await res.json();
  if (!Array.isArray(posts)) return { items: [], sources: [] };

  const items: DirectFetchedDrawItem[] = [];
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    const titleText = stripHtmlTags(p?.title?.rendered || '');
    const bodyText = stripHtmlTags(p?.content?.rendered || '');
    const combined = `${titleText} ${bodyText}`;

    const m6 =
      combined.match(/เลข\s*6\s*ตัว\D{0,10}(\d{6})/) ||
      bodyText.match(/รางวัลที่\s*1\D{0,10}(\d{6})/);
    if (!m6) continue;

    const rawPrize = m6[1];
    const check = validateStrict4DNumber(rawPrize.slice(-4), rawPrize);
    if (!check.valid) continue;

    const norm = parseThaiOrIsoDate('lao', titleText, String(p?.date || '').slice(0, 10), i);
    items.push({
      drawDate: norm.drawDate,
      dateIso: norm.dateIso,
      dayOfWeek: norm.dayOfWeek,
      rawPrize,
      number4D: check.number4D
    });
  }

  return {
    items: dedupeAndSortDesc(items).slice(0, count),
    sources: [{ title: 'MThai หวยลาวพัฒนา', uri: 'https://lotto.mthai.com/lottery/lao' }]
  };
}

async function fetchVietnamDirectDraws(count: number): Promise<DirectLotteryFetchResult> {
  const items: DirectFetchedDrawItem[] = [];
  const sources: GroundingSourceLink[] = [];

  // Primary: xskt.com.vn 30-day archive (gives up to ~30 daily XSMB draws in 1 fast request)
  try {
    const res = await fetchWithTimeout('https://xskt.com.vn/xsmb/30-ngay');
    if (res.ok) {
      const html = await res.text();
      const dateMatches = [...html.matchAll(/data-url="[^"]*\/(\d{1,2}-\d{1,2}-\d{4})"/gi)];
      for (const m of dateMatches) {
        const start = m.index ?? 0;
        const block = html.slice(start, start + 1400);
        const dbMatch =
          block.match(/Giải\s*ĐB[^>]*>\s*ĐB\s*<\/td>\s*<td>\s*(?:<em>)?(\d{5,6})/i) ||
          block.match(/ĐB<\/td>\s*<td>\s*(?:<em>)?(\d{5,6})/i);
        if (!dbMatch) continue;
        const [dd, mm, yyyy] = m[1].split('-').map((s) => s.padStart(2, '0'));
        const iso = `${yyyy}-${mm}-${dd}`;
        const rawPrize = dbMatch[1];
        const check = validateStrict4DNumber(rawPrize.slice(-4), rawPrize);
        if (!check.valid) continue;
        const norm = parseThaiOrIsoDate('vietnam', undefined, iso, 0);
        items.push({
          drawDate: norm.drawDate,
          dateIso: norm.dateIso,
          dayOfWeek: norm.dayOfWeek,
          rawPrize,
          number4D: check.number4D
        });
      }
      if (items.length > 0) {
        sources.push({ title: 'XSKT.com.vn (XSMB 30 Ngày)', uri: 'https://xskt.com.vn/xsmb/30-ngay' });
      }
    }
  } catch {
    // Fall through to MinhNgoc backup
  }

  // Fallback / cross-check: MinhNgoc latest 7 days
  if (items.length < 7) {
    try {
      const res = await fetchWithTimeout('https://www.minhngoc.net.vn/ket-qua-xo-so/mien-bac.html');
      if (res.ok) {
        const html = await res.text();
        const sections = html.split(/class="box_kqxs"/);
        for (const sec of sections.slice(1)) {
          const dm = sec.match(/Ngày:\s*(\d{2}\/\d{2}\/\d{4})|(\d{2}\/\d{2}\/\d{4})/);
          const gm = sec.match(/class="giaidb"[^>]*>([\s\S]*?)<\/td>/i);
          if (!dm || !gm) continue;
          const dateStr = dm[1] || dm[2];
          const [dd, mm, yyyy] = dateStr.split('/');
          const iso = `${yyyy}-${mm}-${dd}`;
          const rawPrize = gm[1].replace(/\D/g, '');
          const check = validateStrict4DNumber(rawPrize.slice(-4), rawPrize);
          if (!check.valid) continue;
          const norm = parseThaiOrIsoDate('vietnam', undefined, iso, 0);
          items.push({
            drawDate: norm.drawDate,
            dateIso: norm.dateIso,
            dayOfWeek: norm.dayOfWeek,
            rawPrize,
            number4D: check.number4D
          });
        }
        sources.push({
          title: 'Minh Ngọc XSMB',
          uri: 'https://www.minhngoc.net.vn/ket-qua-xo-so/mien-bac.html'
        });
      }
    } catch {
      // Ignore fallback error if primary worked
    }
  }

  return {
    items: dedupeAndSortDesc(items).slice(0, count),
    sources
  };
}

function parseCheck4dMagnumBlock(html: string): DirectFetchedDrawItem | null {
  const bodyStart = html.indexOf('<body');
  const bodyHtml = bodyStart >= 0 ? html.slice(bodyStart) : html;
  const mIdx = bodyHtml.indexOf('Magnum 4D');
  if (mIdx < 0) return null;
  const snippet = stripHtmlTags(bodyHtml.slice(mIdx, mIdx + 2200));
  const dateMatch = snippet.match(/Date:\s*(\d{2}-\d{2}-\d{4})/i);
  const prizeMatch = snippet.match(/1st\s*Prize\D{0,30}(\d{4})\b/i);
  if (!dateMatch || !prizeMatch) return null;

  const [dd, mm, yyyy] = dateMatch[1].split('-');
  const iso = `${yyyy}-${mm}-${dd}`;
  const num4 = prizeMatch[1];
  const check = validateStrict4DNumber(num4, num4);
  if (!check.valid) return null;

  const norm = parseThaiOrIsoDate('malay', undefined, iso, 0);
  return {
    drawDate: norm.drawDate,
    dateIso: norm.dateIso,
    dayOfWeek: norm.dayOfWeek,
    rawPrize: check.number4D,
    number4D: check.number4D
  };
}

async function fetchMalayDirectDraws(count: number): Promise<DirectLotteryFetchResult> {
  const items: DirectFetchedDrawItem[] = [];
  const sources: GroundingSourceLink[] = [
    { title: 'Check4D Magnum 4D', uri: 'https://www.check4d.org/' }
  ];

  // 1. Fetch live latest draw on homepage
  try {
    const res = await fetchWithTimeout('https://www.check4d.org/');
    if (res.ok) {
      const html = await res.text();
      const latest = parseCheck4dMagnumBlock(html);
      if (latest) items.push(latest);
    }
  } catch {
    // Continue to past-results lookup
  }

  // 2. Backfill scheduled Wed/Sat/Sun dates via /past-results when catching up
  const pastSteps = Math.min(18, Math.max(4, count));
  const latestCompletedIso = getLatestCompletedDrawInfo4D('malay', new Date()).drawDateIso;
  const targetIsos = new Set<string>();
  for (let step = 0; step < pastSteps; step++) {
    const iso = getScheduledDrawDateStepBack('malay', step, new Date());
    if (iso <= latestCompletedIso && !items.some((x) => x.dateIso === iso)) {
      targetIsos.add(iso);
    }
  }

  const pastFetches = Array.from(targetIsos)
    .slice(0, 16)
    .map(async (iso) => {
      try {
        const fd = new FormData();
        fd.append('datepicker', iso);
        const res = await fetchWithTimeout(
          'https://www.check4d.org/past-results',
          { method: 'POST', body: fd },
          6000
        );
        if (!res.ok) return null;
        const html = await res.text();
        return parseCheck4dMagnumBlock(html);
      } catch {
        return null;
      }
    });

  const pastResults = await Promise.all(pastFetches);
  for (const r of pastResults) {
    if (r) items.push(r);
  }

  return {
    items: dedupeAndSortDesc(items).slice(0, count),
    sources
  };
}

function parseSanookThaiFirstPrize(html: string): string | null {
  const bodyNormalized = html
    .replace(/\\r|\\n/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ');
  const m =
    bodyNormalized.match(/รางวัลที่\s*1[\s\S]{0,60}?6,000,000\s*บาท\s*(\d{6})\b/) ||
    bodyNormalized.match(/รางวัลที่\s*1\D{0,35}(\d{6})\b/);
  if (m) return m[1];
  const rawMatch = html
    .replace(/\\r|\\n/g, ' ')
    .match(/รางวัลที่\s*1[\s\S]{0,120}?6,000,000\s*บาท[\s\S]{0,40}?(\d{6})/);
  return rawMatch ? rawMatch[1] : null;
}

async function fetchThaiDirectDraws(count: number): Promise<DirectLotteryFetchResult> {
  const items: DirectFetchedDrawItem[] = [];
  const sources: GroundingSourceLink[] = [
    { title: 'Sanook ตรวจหวย', uri: 'https://news.sanook.com/lotto/' }
  ];

  const archiveRes = await fetchWithTimeout('https://news.sanook.com/lotto/archive/');
  const drawUrls: string[] = [];
  if (archiveRes.ok) {
    const html = await archiveRes.text();
    const matches = [...html.matchAll(/https:\/\/news\.sanook\.com\/lotto\/check\/(\d{8})\/?/g)];
    for (const m of matches) {
      if (!drawUrls.includes(m[0])) drawUrls.push(m[0]);
    }
  }

  const maxFetch = Math.min(10, Math.max(2, count));
  const detailFetches = drawUrls.slice(0, maxFetch).map(async (u) => {
    try {
      const mDate = u.match(/\/check\/(\d{2})(\d{2})(\d{4})/);
      if (!mDate) return null;
      const dd = mDate[1];
      const mm = mDate[2];
      const yyyyRaw = Number(mDate[3]);
      const yyyy = yyyyRaw > 2400 ? yyyyRaw - 543 : yyyyRaw;
      const iso = `${yyyy}-${mm}-${dd}`;
      const res = await fetchWithTimeout(u, {}, 6000);
      if (!res.ok) return null;
      const html = await res.text();
      const firstPrize = parseSanookThaiFirstPrize(html);
      if (!firstPrize) return null;
      const check = validateStrict4DNumber(firstPrize.slice(-4), firstPrize);
      if (!check.valid) return null;
      const norm = parseThaiOrIsoDate('thai', undefined, iso, 0);
      return {
        drawDate: norm.drawDate,
        dateIso: norm.dateIso,
        dayOfWeek: norm.dayOfWeek,
        rawPrize: firstPrize,
        number4D: check.number4D
      };
    } catch {
      return null;
    }
  });

  const resolved = await Promise.all(detailFetches);
  for (const item of resolved) {
    if (item) items.push(item);
  }

  return {
    items: dedupeAndSortDesc(items).slice(0, count),
    sources
  };
}

async function fetchThaigerSavingsLotteryDraws(
  lotteryType: 'gsb' | 'baac',
  count: number
): Promise<DirectLotteryFetchResult> {
  const query = lotteryType === 'gsb' ? 'ตรวจหวยออมสิน' : 'ตรวจหวย ธ.ก.ส.';
  const url = `https://thethaiger.com/th/wp-json/wp/v2/posts?search=${encodeURIComponent(query)}&orderby=date&order=desc&per_page=10`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`Thaiger ${lotteryType} API HTTP ${res.status}`);
  const posts: any = await res.json();
  if (!Array.isArray(posts)) return { items: [], sources: [] };

  const items: DirectFetchedDrawItem[] = [];
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    const title = stripHtmlTags(p?.title?.rendered || '');
    if (lotteryType === 'gsb' && !title.includes('ออมสิน')) continue;
    if (lotteryType === 'baac' && !title.includes('ธ.ก.ส.')) continue;

    const body = stripHtmlTags(p?.content?.rendered || '');
    const prizeMatch =
      lotteryType === 'gsb'
        ? body.match(/อันดับที่\s*1[\s\S]{0,70}?\b(\d{7})\b/) ||
          body.match(/รางวัลที่\s*1[\s\S]{0,110}?\b(\d{7})\b/)
        : body.match(/รางวัลที่\s*1[\s\S]{0,110}?\b(\d{7})\b/);

    if (!prizeMatch) continue;
    const rawPrize = prizeMatch[1];
    const check = validateStrict4DNumber(rawPrize.slice(-4), rawPrize);
    if (!check.valid) continue;

    const norm = parseThaiOrIsoDate(lotteryType, title, String(p?.date || '').slice(0, 10), i);
    items.push({
      drawDate: norm.drawDate,
      dateIso: norm.dateIso,
      dayOfWeek: norm.dayOfWeek,
      rawPrize,
      number4D: check.number4D
    });
  }

  return {
    items: dedupeAndSortDesc(items).slice(0, count),
    sources: [
      {
        title: `The Thaiger ${LOTTERY_4D_META_MAP[lotteryType].shortName}`,
        uri: 'https://thethaiger.com/th'
      }
    ]
  };
}

function extractStock4DFromPrice(price: number): { number4D: string; rawPrize: string } | null {
  if (!Number.isFinite(price) || price <= 0) return null;
  const fixed = price.toFixed(2);
  const digitsOnly = fixed.replace(/\./g, '');
  if (digitsOnly.length < 4) return null;
  const num4 = digitsOnly.slice(-4).padStart(4, '0');
  if (!/^\d{4}$/.test(num4)) return null;
  return { number4D: num4, rawPrize: fixed };
}

function getDateIsoAndMinutesInTz(unixSeconds: number, timeZone: string): { dateIso: string; minutesOfDay: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date(unixSeconds * 1000));
  const pick = (t: string) => parts.find((p) => p.type === t)?.value || '00';
  const dateIso = `${pick('year')}-${pick('month')}-${pick('day')}`;
  const minutesOfDay = (Number(pick('hour')) || 0) * 60 + (Number(pick('minute')) || 0);
  return { dateIso, minutesOfDay };
}

async function fetchStockDirectDraws(
  lotteryType: Lottery4DType,
  count: number
): Promise<DirectLotteryFetchResult> {
  const meta = LOTTERY_4D_META_MAP[lotteryType];
  const symbol = meta?.stockSymbol;
  if (!symbol) return { items: [], sources: [] };

  const items: DirectFetchedDrawItem[] = [];
  const sources: GroundingSourceLink[] = [
    {
      title: `Yahoo Finance (${symbol})`,
      uri: `https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}/`
    }
  ];

  // For intraday AM/PM split markets (Tokyo, Shenzhen, Hong Kong), fetch 30m bars first
  if (meta.stockSession === 'morning' || meta.stockSession === 'afternoon') {
    const lunchCutoffMin =
      symbol === '^N225' ? 12 * 60 : symbol === '399001.SZ' ? 12 * 60 : 12 * 60 + 30;
    const marketTz =
      symbol === '^N225' ? 'Asia/Tokyo' : symbol === '399001.SZ' ? 'Asia/Shanghai' : 'Asia/Hong_Kong';

    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1mo&interval=30m`;
      const res = await fetchWithTimeout(url, {}, 7000);
      if (res.ok) {
        const json: any = await res.json();
        const result = json?.chart?.result?.[0];
        const ts: number[] = Array.isArray(result?.timestamp) ? result.timestamp : [];
        const closes: (number | null)[] = result?.indicators?.quote?.[0]?.close || [];
        const byDay = new Map<string, { morning?: { min: number; price: number }; afternoon?: { min: number; price: number } }>();

        for (let i = 0; i < ts.length; i++) {
          const price = closes[i];
          if (typeof price !== 'number' || !Number.isFinite(price)) continue;
          const { dateIso, minutesOfDay } = getDateIsoAndMinutesInTz(ts[i], marketTz);
          const entry = byDay.get(dateIso) || {};
          if (minutesOfDay <= lunchCutoffMin) {
            if (!entry.morning || minutesOfDay >= entry.morning.min) {
              entry.morning = { min: minutesOfDay, price };
            }
          } else {
            if (!entry.afternoon || minutesOfDay >= entry.afternoon.min) {
              entry.afternoon = { min: minutesOfDay, price };
            }
          }
          byDay.set(dateIso, entry);
        }

        const nowBangkok = getDateIsoAndMinutesInTz(Math.floor(Date.now() / 1000), 'Asia/Bangkok');
        for (const [dateIso, sess] of byDay.entries()) {
          // Avoid treating an incomplete live session today as completed close
          if (dateIso === nowBangkok.dateIso && nowBangkok.minutesOfDay < meta.drawTimeMinutes + 10) {
            continue;
          }
          const picked = meta.stockSession === 'morning' ? sess.morning : sess.afternoon;
          if (!picked) continue;
          const parsed = extractStock4DFromPrice(picked.price);
          if (!parsed) continue;
          const norm = parseThaiOrIsoDate(lotteryType, undefined, dateIso, 0);
          items.push({
            drawDate: norm.drawDate,
            dateIso: norm.dateIso,
            dayOfWeek: norm.dayOfWeek,
            rawPrize: parsed.rawPrize,
            number4D: parsed.number4D
          });
        }
      }
    } catch {
      // Fall through to 1d close backfill below
    }
  }

  // Fetch daily closing bars (up to 1 year / ~250 real trading days) for close markets & PM historical depth
  if (meta.stockSession !== 'morning' || items.length < 5) {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1y&interval=1d`;
      const res = await fetchWithTimeout(url, {}, 7000);
      if (res.ok) {
        const json: any = await res.json();
        const result = json?.chart?.result?.[0];
        const ts: number[] = Array.isArray(result?.timestamp) ? result.timestamp : [];
        const closes: (number | null)[] = result?.indicators?.quote?.[0]?.close || [];
        const tzForDate =
          lotteryType === 'stock_dowjones'
            ? 'Asia/Bangkok'
            : result?.meta?.exchangeTimezoneName || 'Asia/Bangkok';
        const nowBangkok = getDateIsoAndMinutesInTz(Math.floor(Date.now() / 1000), 'Asia/Bangkok');

        for (let i = 0; i < ts.length; i++) {
          const price = closes[i];
          if (typeof price !== 'number' || !Number.isFinite(price)) continue;
          const { dateIso } = getDateIsoAndMinutesInTz(ts[i], tzForDate);
          if (dateIso === nowBangkok.dateIso && nowBangkok.minutesOfDay < meta.drawTimeMinutes + 10) {
            continue;
          }
          // Skip dates already filled with accurate intraday bar
          if (items.some((x) => x.dateIso === dateIso)) continue;
          const parsed = extractStock4DFromPrice(price);
          if (!parsed) continue;
          const norm = parseThaiOrIsoDate(lotteryType, undefined, dateIso, 0);
          items.push({
            drawDate: norm.drawDate,
            dateIso: norm.dateIso,
            dayOfWeek: norm.dayOfWeek,
            rawPrize: parsed.rawPrize,
            number4D: parsed.number4D
          });
        }
      }
    } catch {
      // Return whatever bars succeeded
    }
  }

  return {
    items: dedupeAndSortDesc(items).slice(0, count),
    sources
  };
}

export async function fetchDirectOfficialDraws(
  lotteryType: Lottery4DType,
  count = 20
): Promise<DirectLotteryFetchResult> {
  if (LOTTERY_4D_META_MAP[lotteryType]?.category === 'stock') {
    return fetchStockDirectDraws(lotteryType, Math.max(count, 60));
  }
  switch (lotteryType) {
    case 'lao':
      return fetchLaoDirectDraws(count);
    case 'vietnam':
      return fetchVietnamDirectDraws(count);
    case 'malay':
      return fetchMalayDirectDraws(count);
    case 'thai':
      return fetchThaiDirectDraws(count);
    case 'gsb':
      return fetchThaigerSavingsLotteryDraws('gsb', count);
    case 'baac':
      return fetchThaigerSavingsLotteryDraws('baac', count);
    default:
      return { items: [], sources: [] };
  }
}
