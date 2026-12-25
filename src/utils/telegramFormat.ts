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

export function formatTelegramSectionHtml(
  pred: AIPrediction4DResult,
  meta: Lottery4DMeta,
  options: TelegramSectionFormatOptions = {}
): string {
  const includeScaling = options.includeDefensiveScaling !== false;

  const cb = pred.circuitBreaker;
  const lotteryName = escapeTelegramHtml(pred.lotteryName || meta.name);
  const drawDateLabel = escapeTelegramHtml(`${pred.drawDate} (${pred.dayOfWeek})`);
  const cutoffTimeLabel = escapeTelegramHtml(meta.drawTimeLabel || '-');

  const trafficEmoji =
    cb.status === 'red_pause' ? '🔴' : cb.status === 'yellow_nearmiss' ? '🟡' : '🟢';
  const trafficText =
    cb.status === 'red_pause'
      ? 'งดลงทุนชั่วคราว (หลุดครบ 3/3 งวดล่าสุด)'
      : cb.status === 'yellow_nearmiss'
        ? pred.isDataStale && cb.recommendedBudgetBaht === 0
          ? 'เหลือง · ล็อกสีเขียว (รอซิงค์ผลล่าสุด · 0 บ.)'
          : `เหลือง · ลดทุน 50% (${cb.recommendedBudgetBaht} บ.)`
        : `เขียว · เดินหน้าตามแผน 100% (${cb.recommendedBudgetBaht} บ.)`;

  const focusW6 = pred.focus2DAndWin6;
  const w3Bt = pred.wheeling3DBacktest;
  const btWindow = w3Bt?.totalEvaluated || 200;
  const btToad35Pct = w3Bt?.win7Toad35WinRatePercent ?? w3Bt?.win6Toad20WinRatePercent ?? 0;

  // ส่วนหัวกระชับ อ่านง่าย (ใช้ \n เท่านั้น ไม่ใช้ <br>)
  const lines: string[] = [];
  if (options.customHeaderLine) {
    lines.push(options.customHeaderLine);
  }
  lines.push(`<b>📌 ${lotteryName}</b>`);
  lines.push(`🗓️ งวด: <b>${drawDateLabel}</b> · ปิดรับ: <b>${cutoffTimeLabel}</b>`);
  if (pred.isDataStale) {
    lines.push(
      `⚠️ <b>ข้อมูลค้าง:</b> ล่าสุด ${escapeTelegramHtml(pred.latestDrawDateStr || '-')} (${escapeTelegramHtml(pred.latestDrawNumber4D || '----')}) · ขาดผล ${escapeTelegramHtml(pred.expectedCompletedDateStr || '-')}`
    );
  } else if (pred.latestDrawDateStr) {
    lines.push(
      `📊 ผลจริงล่าสุด: <b>${escapeTelegramHtml(pred.latestDrawDateStr)}</b> (<b>${escapeTelegramHtml(pred.latestDrawNumber4D || '----')}</b>)`
    );
  }

  // กรณีติดสีแดง: แจ้งเตือนอย่างเดียว ไม่แสดงตัวเลขใดๆ
  if (cb.status === 'red_pause') {
    lines.push(`🔴 <b>สถานะพอร์ต: งดลงทุนชั่วคราว</b> (หลุดครบ 3/3 งวดล่าสุด)`);
    lines.push('');
    lines.push(`⛔ <b>งดแสดงแนวทางตัวเลขสำหรับงวดนี้</b> (งบ <b>0 บาท</b>)`);
    lines.push(`ระบบซ่อนตัวเลขทั้งหมดไว้ชั่วคราว เพื่อรอจังหวะสูตรปรับฐานรอบใหม่ครับ`);
    return lines.join('\n');
  }

  if (includeScaling) {
    lines.push(`${trafficEmoji} <b>สถานะ:</b> <b>${escapeTelegramHtml(trafficText)}</b>`);
  }
  lines.push(`📈 สถิติโต๊ด 35 ชุด (${btWindow} งวด): <b>${btToad35Pct}%</b>`);

  // วิน 7 หลัก · 3 ตัวโต๊ด 35 ชุด เพียวๆ (เรียงเลข 0 ไว้ท้ายเสมอ)
  if (focusW6) {
    const coreDigits = focusW6.win7CoreDigits || focusW6.win6CoreDigits;
    const toadSets = focusW6.win7Toad35Sets || focusW6.win6Toad20Sets;
    const toadGrid = formatGridPreLines(toadSets, 5);

    lines.push('');
    lines.push(`🎲 <b>วิน 7 หลัก:</b> <b>${escapeTelegramHtml(coreDigits.join(' - '))}</b>`);
    lines.push(`⭐ <b>3 ตัวโต๊ด ${toadSets.length} ชุด (เรียง 0 ท้าย):</b>`);
    lines.push(`<pre>${escapeTelegramHtml(toadGrid)}</pre>`);
    lines.push(`📋 <b>คัดลอก ${toadSets.length} ชุด:</b>`);
    lines.push(`<code>${escapeTelegramHtml(toadSets.join(','))}</code>`);
  }

  return lines.join('\n');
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
