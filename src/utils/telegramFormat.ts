import { AIPrediction4DResult, Lottery4DMeta } from '../types/lottery.ts';

export const MAX_TELEGRAM_CHARS = 4096;

export function escapeTelegramHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizeHtmlLineBreaks(text: string): string {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div)>/gi, '\n')
    .replace(/<(p|div)(?:\s+[^>]*)?>/gi, '');
}

export function stripTelegramHtml(html: string): string {
  return normalizeHtmlLineBreaks(html)
    .replace(/<\/?(b|strong|i|em|code|pre|u|s)>/gi, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/**
 * Sanitizes user-edited HTML for Telegram Bot API parse_mode='HTML'.
 * Converts any <br> tags to '\n' (since Telegram does not support <br>),
 * preserves valid balanced <b>, <i>, <code>, <pre> tags while escaping stray &, <, >.
 */
export function sanitizeTelegramHtml(input: string): string {
  const raw = normalizeHtmlLineBreaks(input)
    .replace(/<(\/?)strong>/gi, '<$1b>')
    .replace(/<(\/?)em>/gi, '<$1i>');
  const tagPattern = /<\/?(b|i|code|pre)>/gi;
  const openStack: string[] = [];
  let out = '';
  let cursor = 0;
  let match: RegExpExecArray | null;

  const escapePlainSegment = (seg: string) =>
    seg
      .replace(/&(?!amp;|lt;|gt;)/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  // First pass: tokenize tags and escape plain text
  const tokens: Array<{ type: 'text' | 'open' | 'close'; value: string; tag?: string }> = [];
  while ((match = tagPattern.exec(raw)) !== null) {
    if (match.index > cursor) {
      tokens.push({ type: 'text', value: raw.slice(cursor, match.index) });
    }
    const full = match[0];
    const tag = match[1].toLowerCase();
    const isClose = full.startsWith('</');
    tokens.push({ type: isClose ? 'close' : 'open', value: `<${isClose ? '/' : ''}${tag}>`, tag });
    cursor = match.index + full.length;
  }
  if (cursor < raw.length) {
    tokens.push({ type: 'text', value: raw.slice(cursor) });
  }

  // Second pass: ensure tags are strictly balanced; convert unmatched tags to escaped text
  const accepted: typeof tokens = [];
  for (const tok of tokens) {
    if (tok.type === 'text') {
      accepted.push(tok);
    } else if (tok.type === 'open' && tok.tag) {
      openStack.push(tok.tag);
      accepted.push(tok);
    } else if (tok.type === 'close' && tok.tag) {
      if (openStack.length > 0 && openStack[openStack.length - 1] === tok.tag) {
        openStack.pop();
        accepted.push(tok);
      } else {
        accepted.push({ type: 'text', value: tok.value });
      }
    }
  }

  // Close any unclosed open tags cleanly at the end in LIFO order
  for (const tok of accepted) {
    if (tok.type === 'text') {
      out += escapePlainSegment(tok.value);
    } else {
      out += tok.value;
    }
  }
  while (openStack.length > 0) {
    const unclosed = openStack.pop();
    if (unclosed) out += `</${unclosed}>`;
  }

  return out;
}

export function formatGridPreLines(items: string[], cols: number): string {
  const safeCols = Math.max(1, cols);
  const rows: string[] = [];
  for (let i = 0; i < items.length; i += safeCols) {
    rows.push(items.slice(i, i + safeCols).join('  '));
  }
  return rows.join('\n');
}

export interface TelegramSectionFormatOptions {
  includeSniperSets?: boolean;
  includeDefensiveScaling?: boolean;
  includeRedPauseAlert?: boolean;
  includeBackups?: boolean;
  winMode?: 'win5_budget' | 'win6_standard';
  budgetSetsCount?: 1 | 3 | 4 | 5 | 12;
  customHeaderLine?: string;
}

export function stripAngleBrackets(text: string): string {
  return String(text || '').replace(/[<>]/g, '');
}

export function formatTelegramSectionHtml(
  pred: AIPrediction4DResult,
  meta: Lottery4DMeta,
  options: TelegramSectionFormatOptions = {}
): string {
  const cb = pred.circuitBreaker;
  const lotteryName = escapeTelegramHtml(stripAngleBrackets(pred.lotteryName || meta.name));
  const drawDateLabel = escapeTelegramHtml(stripAngleBrackets(`${pred.drawDate} (${pred.dayOfWeek})`));
  const cutoffTimeLabel = escapeTelegramHtml(stripAngleBrackets(meta.drawTimeLabel || '-'));
  const cleanReason = escapeTelegramHtml(stripAngleBrackets(cb.reason || ''));
  const confidencePct = cb.confidencePercent ?? pred.win7Analysis?.confidencePercent ?? 0;
  const greenMissShown = `${Math.max(2, cb.greenConsecutiveMisses ?? 2)}/2`;

  const w3Bt = pred.win7Backtest;
  const btWindow = w3Bt?.totalEvaluated || pred.wheeling3DBacktest?.totalEvaluated || 200;
  const btGreenPct = w3Bt?.greenHitRatePercent ?? pred.wheeling3DBacktest?.win7Toad35WinRatePercent ?? 0;

  const lines: string[] = [];
  if (options.customHeaderLine) {
    lines.push(escapeTelegramHtml(stripAngleBrackets(options.customHeaderLine)));
  }
  lines.push(`<b>🏆 ${lotteryName}</b>`);
  lines.push(`📅 งวด: <b>${drawDateLabel}</b> · ปิดรับ: <b>${cutoffTimeLabel}</b>`);

  if (pred.isDataStale) {
    lines.push(
      `⚠️ <b>ข้อมูลค้าง:</b> ล่าสุด ${escapeTelegramHtml(stripAngleBrackets(pred.latestDrawDateStr || '-'))} (${escapeTelegramHtml(stripAngleBrackets(pred.latestDrawNumber4D || '----'))}) · ขาดผล ${escapeTelegramHtml(stripAngleBrackets(pred.expectedCompletedDateStr || '-'))}`
    );
  } else if (pred.latestDrawDateStr) {
    lines.push(
      `📊 ผลจริงล่าสุด: <b>${escapeTelegramHtml(stripAngleBrackets(pred.latestDrawDateStr))}</b> (<b>${escapeTelegramHtml(stripAngleBrackets(pred.latestDrawNumber4D || '----'))}</b>)`
    );
  }

  // 🔴 Priority 1: RED — Circuit Breaker Active (Hide 100% of numbers!)
  if (cb.status === 'red_pause') {
    lines.push(`🔴 <b>แดง • CIRCUIT BREAKER ACTIVE (หลุดครบ ${greenMissShown} รอบ งดแสดงตัวเลขเพื่อรักษาหน้าตัก)</b>`);
    lines.push('');
    lines.push(`⛔ <b>ซ่อนตัวเลขทั้งหมด 100% สำหรับรอบนี้</b> (งบแนะนำ <b>0 บาท</b>)`);
    lines.push(`ระบบจำลองผลเบื้องหลังทุกงวด และจะปลดล็อกอัตโนมัติเมื่อรอบจำลองกลับมาเข้าเป้า 3 ตัวโต๊ดอย่างน้อย 1 รอบ`);
    return lines.join('\n');
  }

  // 🟡 Priority 2: YELLOW — Watchlist / Double Guard / Stale Lock (Hide 100% of numbers!)
  if (cb.status === 'yellow_nearmiss' || cb.hideNumbers) {
    const shortReason = cleanReason || 'พบสัญญาณความผันผวนสูงกว่าเกณฑ์มาตรฐาน';
    lines.push(`🟡 <b>เหลือง • เฝ้าระวัง (${shortReason} งดแสดงตัวเลข)</b>`);
    lines.push('');
    lines.push(`⛔ <b>ซ่อนตัวเลขทั้งหมด 100% สำหรับรอบนี้</b> (งบแนะนำ <b>0 บาท</b>)`);
    lines.push(`ระบบงดแสดงเลข 7 หลักและชุด 35 ตัวโต๊ด เพื่อป้องกันการลงทุนในรอบที่มีความเสี่ยงสูง`);
    return lines.join('\n');
  }

  // 🟢 Priority 3: GREEN — Dual System Output
  if (pred.systemMode === 'main4set' && pred.main4SetAnalysis) {
    const m4 = pred.main4SetAnalysis;
    const m4Bt = pred.main4SetBacktest;
    const m4HitPct = m4Bt?.greenHitRatePercent ?? 0;
    const m4Window = m4Bt?.totalEvaluated ?? 200;
    lines.push(`🟢 <b>เขียวแท้ (มั่นใจสูง ${m4.confidencePercent}%) · หวยชุด 4 ตัว (4 ชุด)</b>`);
    lines.push(`📈 สถิติรอบเขียว (${m4Window} งวด): เข้า <b>${m4HitPct}%</b> · 4 ชุด (480 บ./รอบ)`);
    lines.push('');
    lines.push(`🏆 <b>เลขเด่น 4 ตัว (A-B-C-D):</b> <b>${escapeTelegramHtml(m4.top4DigitsRanked.join(' - '))}</b>`);
    m4.sets4.forEach((s) => {
      lines.push(`🎯 ชุดที่ ${s.rank} (${s.pattern}): <b>${escapeTelegramHtml(s.number4D)}</b>`);
    });
    lines.push(`📋 <b>คัดลอก 4 ชุด:</b>`);
    lines.push(`<code>${escapeTelegramHtml(m4.sets4.map((s) => s.number4D).join(','))}</code>`);
    return lines.join('\n');
  }

  lines.push(`🟢 <b>เขียวแท้พร้อมลุย (ความมั่นใจ ${confidencePct}%)</b>`);
  lines.push(`📈 สถิติรอบเขียว (${btWindow} งวด): <b>${btGreenPct}%</b> · ทุน 35 บ./รอบ`);

  const focusW6 = pred.focus2DAndWin6;
  const coreDigits = pred.win7Analysis?.win7Digits || focusW6?.win7CoreDigits || focusW6?.win6CoreDigits || [];
  const elimDigits = pred.win7Analysis?.eliminated3Digits || [];
  const toadSets = pred.win7Analysis?.toad35Sets || focusW6?.win7Toad35Sets || focusW6?.win6Toad20Sets || [];

  if (coreDigits.length > 0 && toadSets.length > 0) {
    const toadGrid = formatGridPreLines(toadSets, 5);
    lines.push('');
    lines.push(`🏆 <b>วิน 7 หลัก:</b> <b>${escapeTelegramHtml(coreDigits.join(' - '))}</b>`);
    if (elimDigits.length > 0) {
      lines.push(`🚫 ตัด 3 ตัวดับ: ${escapeTelegramHtml(elimDigits.join(' · '))}`);
    }
    lines.push(`📊 <b>3 ตัวโต๊ด ${toadSets.length} ชุด (เรียง 0 ท้าย):</b>`);
    lines.push(`<pre>${escapeTelegramHtml(toadGrid)}</pre>`);
    lines.push(`📋 <b>คัดลอก ${toadSets.length} ชุด:</b>`);
    lines.push(`<code>${escapeTelegramHtml(toadSets.join(','))}</code>`);
  }

  return lines.join('\n');
}

/**
 * Shared plain-text caption formatter for Facebook Auto-Post & Manual Copy.
 * Strips angle brackets and strictly hides 100% of numbers on BOTH Yellow & Red.
 */
export function formatFacebookCaptionText(
  pred: AIPrediction4DResult,
  meta?: Lottery4DMeta
): string {
  const cb = pred.circuitBreaker;
  const name = stripAngleBrackets(pred.lotteryName || meta?.name || '');
  const drawDate = stripAngleBrackets(`${pred.drawDate} (${pred.dayOfWeek})`);
  const cutoff = stripAngleBrackets(meta?.drawTimeLabel || '');
  const greenMissShown = `${Math.max(2, cb.greenConsecutiveMisses ?? 2)}/2`;
  const confidencePct = cb.confidencePercent ?? pred.win7Analysis?.confidencePercent ?? 0;

  if (cb.status === 'red_pause') {
    return [
      `🔴 ${name} · งวด ${drawDate}${cutoff ? ` (ปิดรับ ${cutoff})` : ''}`,
      '━━━━━━━━━━━━━━',
      `🔴 แดง • CIRCUIT BREAKER ACTIVE (หลุดครบ ${greenMissShown} รอบ งดแสดงตัวเลขเพื่อรักษาหน้าตัก)`,
      '⛔ ซ่อนตัวเลขทั้งหมด 100% เพื่อรอระบบจำลองเบื้องหลังกลับมาเข้าเป้าอย่างน้อย 1 รอบ',
      '━━━━━━━━━━━━━━',
      '📊 วิเคราะห์เชิงสถิติย้อนหลังเท่านั้น โปรดใช้วิจารณญาณ'
    ].join('\n');
  }

  if (cb.status === 'yellow_nearmiss' || cb.hideNumbers) {
    return [
      `🟡 ${name} · งวด ${drawDate}${cutoff ? ` (ปิดรับ ${cutoff})` : ''}`,
      '━━━━━━━━━━━━━━',
      `🟡 เหลือง • เฝ้าระวัง (${stripAngleBrackets(cb.reason || 'ความผันผวนสูง')} · งดแสดงตัวเลข)`,
      '⛔ ซ่อนตัวเลขทั้งหมด 100% เพื่อป้องกันการลงทุนในรอบความเสี่ยงสูง',
      '━━━━━━━━━━━━━━',
      '📊 วิเคราะห์เชิงสถิติย้อนหลังเท่านั้น โปรดใช้วิจารณญาณ'
    ].join('\n');
  }

  if (pred.systemMode === 'main4set' && pred.main4SetAnalysis) {
    const m4 = pred.main4SetAnalysis;
    return [
      `🏆 ${name} · งวด ${drawDate}${cutoff ? ` (ปิดรับ ${cutoff})` : ''}`,
      `🟢 เขียวแท้ (มั่นใจสูง ${m4.confidencePercent}%) · หวยชุด 4 ตัว (4 ชุด)`,
      '━━━━━━━━━━━━━━',
      `🏆 เลขเด่น A-B-C-D: ${m4.top4DigitsRanked.join(' - ')}`,
      ...m4.sets4.map((s) => `🎯 ชุดที่ ${s.rank} (${s.pattern}): ${s.number4D}`),
      '━━━━━━━━━━━━━━',
      `📋 คัดลอก 4 ชุด: ${m4.sets4.map((s) => s.number4D).join(',')}`
    ].join('\n');
  }

  const coreDigits = pred.win7Analysis?.win7Digits || pred.focus2DAndWin6.win7CoreDigits || pred.focus2DAndWin6.win6CoreDigits;
  const toadSets = pred.win7Analysis?.toad35Sets || pred.focus2DAndWin6.win7Toad35Sets || pred.focus2DAndWin6.win6Toad20Sets;
  const toadLines: string[] = [];
  for (let i = 0; i < toadSets.length; i += 7) {
    toadLines.push(toadSets.slice(i, i + 7).join('  '));
  }

  return [
    `🏆 ${name} · งวด ${drawDate}${cutoff ? ` (ปิดรับ ${cutoff})` : ''}`,
    `🟢 เขียวแท้พร้อมลุย (ความมั่นใจ ${confidencePct}%)`,
    '━━━━━━━━━━━━━━',
    `🏆 วิน 7 หลัก: ${coreDigits.join(' - ')}`,
    `📊 3 ตัวโต๊ด ${toadSets.length} ชุด (เรียง 0 ท้าย):`,
    ...toadLines,
    '━━━━━━━━━━━━━━',
    `📋 คัดลอก ${toadSets.length} ชุด: ${toadSets.join(',')}`
  ].join('\n');
}

export function chunkTelegramHtmlSections(
  bannerHeader: string,
  sections: string[],
  footer: string,
  maxLen = MAX_TELEGRAM_CHARS
): string[] {
  const cleanSections = sections.filter((s) => s.trim().length > 0);
  if (cleanSections.length === 0) return [];

  const divider = '\n\n────────────────\n\n';
  const chunks: string[] = [];

  let current = bannerHeader ? `${bannerHeader}\n\n` : '';
  for (let i = 0; i < cleanSections.length; i++) {
    const sec = cleanSections[i];
    const isLast = i === cleanSections.length - 1;
    const footerPart = isLast && footer ? `\n\n${footer}` : '';
    const candidate =
      current.endsWith('\n\n') || current === ''
        ? `${current}${sec}`
        : `${current}${divider}${sec}`;

    if (candidate.length + footerPart.length <= maxLen) {
      current = candidate;
    } else {
      if (current.trim().length > 0) {
        chunks.push(sanitizeTelegramHtml(current.trim()).slice(0, maxLen));
      }
      current = sec;
    }
  }

  if (current.trim().length > 0) {
    const withFooter = footer ? `${current}\n\n${footer}` : current;
    if (withFooter.length <= maxLen) {
      chunks.push(sanitizeTelegramHtml(withFooter.trim()));
    } else {
      chunks.push(sanitizeTelegramHtml(current.trim()).slice(0, maxLen));
      if (footer.trim().length > 0) {
        chunks.push(sanitizeTelegramHtml(footer.trim()).slice(0, maxLen));
      }
    }
  }

  return chunks;
}

export function splitLongTelegramMessage(message: string, maxLen = MAX_TELEGRAM_CHARS): string[] {
  const sanitized = sanitizeTelegramHtml(message);
  if (sanitized.length <= maxLen) return [sanitized];

  // Split safely by section divider or double newline so we never break inside <pre>...</pre>
  const divider = '\n\n────────────────\n\n';
  const parts = sanitized.includes(divider)
    ? sanitized.split(divider)
    : sanitized.split(/\n{2,}/);

  const chunks: string[] = [];
  let buf = '';
  for (const part of parts) {
    const next = buf ? `${buf}${divider}${part}` : part;
    if (next.length <= maxLen) {
      buf = next;
    } else {
      if (buf) chunks.push(sanitizeTelegramHtml(buf));
      if (part.length <= maxLen) {
        buf = part;
      } else {
        // Fallback line-by-line split if a single block somehow exceeds 4096
        const lines = part.split('\n');
        let lineBuf = '';
        for (const line of lines) {
          const nextLine = lineBuf ? `${lineBuf}\n${line}` : line;
          if (nextLine.length <= maxLen) {
            lineBuf = nextLine;
          } else {
            if (lineBuf) chunks.push(sanitizeTelegramHtml(lineBuf));
            lineBuf = line.slice(0, maxLen);
          }
        }
        buf = lineBuf;
      }
    }
  }
  if (buf) chunks.push(sanitizeTelegramHtml(buf));
  return chunks.map((c) => c.slice(0, maxLen));
}
