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
  const includeSniper = options.includeSniperSets !== false;
  const includeScaling = options.includeDefensiveScaling !== false;
  const includeBackups = options.includeBackups !== false;
  const winMode = options.winMode === 'win5_budget' ? 'win5_budget' : 'win6_standard';

  const cb = pred.circuitBreaker;
  const lotteryName = escapeTelegramHtml(pred.lotteryName || meta.name);
  const drawDateLabel = escapeTelegramHtml(`${pred.drawDate} (${pred.dayOfWeek})`);
  const cutoffTimeLabel = escapeTelegramHtml(meta.drawTimeLabel || '-');

  const trafficEmoji =
    cb.status === 'red_pause' ? '🔴' : cb.status === 'yellow_nearmiss' ? '🟡' : '🟢';
  const trafficText =
    cb.status === 'red_pause'
      ? 'งดลงทุนชั่วคราว (สูตรกำลังปรับฐาน)'
      : cb.status === 'yellow_nearmiss'
        ? 'เหลือง · ลดทุน 50% (เฝ้าระวัง)'
        : 'เขียว · เดินหน้าตามแผน 100%';

  const focusW6 = pred.focus2DAndWin6;
  const dynTop5 = pred.dynamicTop5Sources;
  const avoidPos = pred.avoidDigitsByPosition;
  const w3Bt = pred.wheeling3DBacktest;

  const btWindow = w3Bt?.totalEvaluated || 200;
  const btFocus2DPct = w3Bt?.focus2DWinRatePercent ?? 0;
  const btToad20Pct = w3Bt?.win6Toad20WinRatePercent ?? 0;
  const btCombinedPct = w3Bt?.primaryCombinedWinRatePercent ?? 0;

  const top5Names = (dynTop5?.activeTop5Names || []).slice(0, 5);
  const activeCount = dynTop5?.activeTop5Ids?.length || 5;

  // 1. ส่วนหัว (Header) — ใช้ \n เท่านั้น ไม่ใช้ <br>
  const lines: string[] = [];
  if (options.customHeaderLine) {
    lines.push(options.customHeaderLine);
  }
  lines.push(`<b>📌 ${lotteryName}</b>`);
  lines.push(`🗓️ งวด: <b>${drawDateLabel}</b> · ปิดรับ: <b>${cutoffTimeLabel}</b>`);
  if (pred.isDataStale) {
    lines.push(
      `⚠️ <b>ข้อมูลอ้างอิงค้าง:</b> ล่าสุด ${escapeTelegramHtml(pred.latestDrawDateStr || '-')} (${escapeTelegramHtml(pred.latestDrawNumber4D || '----')}) · ขาดผลงวด ${escapeTelegramHtml(pred.expectedCompletedDateStr || '-')}`
    );
  } else if (pred.latestDrawDateStr) {
    lines.push(
      `📊 อ้างอิงผลจริงล่าสุด: <b>${escapeTelegramHtml(pred.latestDrawDateStr)}</b> (<b>${escapeTelegramHtml(pred.latestDrawNumber4D || '----')}</b>)`
    );
  }

  const isRedPause = cb.status === 'red_pause';

  if (isRedPause) {
    lines.push(
      `🔴 <b>สถานะพอร์ต: งดลงทุนชั่วคราว</b> (สูตรกำลังปรับฐาน · หลุดครบ 3/3 งวดล่าสุด)`
    );
    lines.push(
      `📈 Backtest ${btWindow} งวด: เด่น 2 ตัว 10 หาง <b>${btFocus2DPct}%</b> | โต๊ด 20 ชุด <b>${btToad20Pct}%</b> | รวมเข้าเป้า <b>${btCombinedPct}%</b>`
    );
    lines.push('');
    lines.push(
      `⛔ <b>งดแสดงแนวทางตัวเลขสำหรับงวดนี้</b> (งบแนะนำ <b>0 บาท</b>)`
    );
    lines.push(
      `ระบบตรวจพบชุดหลักหลุดครบทั้ง 3 งวดล่าสุด จึงแจ้งเตือนอย่างเดียวและซ่อนตัวเลขทั้งหมดไว้ชั่วคราว เพื่อรอจังหวะสูตรปรับฐานรอบใหม่ครับ`
    );
    return lines.join('\n');
  }

  const redModeSuffix = '';

  lines.push(
    `${trafficEmoji} <b>สถานะพอร์ต (เช็ก 3 &amp; 7 งวดล่าสุด):</b> <b>${escapeTelegramHtml(trafficText)}</b>`
  );

  lines.push(
    `📈 Backtest ${btWindow} งวด: เด่น 2 ตัว 10 หาง <b>${btFocus2DPct}%</b> | โต๊ด 20 ชุด <b>${btToad20Pct}%</b> | รวมเข้าเป้า <b>${btCombinedPct}%</b>`
  );
  lines.push(
    `⚡ Dynamic Top <b>${activeCount}/22</b> แหล่ง (7 งวดล่าสุด): ${escapeTelegramHtml(top5Names.join(', ') || '-')}`
  );

  // 2. โซนที่ 1 (ชุดเลขเด่น 2 ตัว & เลขดับประจำหลัก)
  lines.push('');
  lines.push(`<b>🎯 โซนที่ 1: ชุดเลขเด่น 2 ตัว (เน้นกลับหน้า-หลัง · ไม่ปักหลัก)${redModeSuffix}</b>`);

  if (includeSniper && focusW6) {
    const pairLabels = focusW6.focus2DPairs.slice(0, 5).map((p) =>
      p.straightPair === p.reversePair ? p.straightPair : `${p.straightPair}/${p.reversePair}`
    );
    const expanded2D = Array.from(new Set(focusW6.focus2DExpandedNumbers));
    lines.push(
      isRedPause
        ? `⏸️ ชุดเน้นติดดาว 5 คู่ (ดูสถิติระหว่างปรับฐาน): ${escapeTelegramHtml(pairLabels.join(' · '))}`
        : `⭐ <b>ชุดเน้นติดดาว 5 คู่ (ไป-กลับ):</b> <b>${escapeTelegramHtml(pairLabels.join('  ·  '))}</b>`
    );
    lines.push(
      `📋 คัดลอก 2 ตัวเด่น (${expanded2D.length} หาง): <code>${escapeTelegramHtml(expanded2D.join(','))}</code>`
    );
  }

  if (avoidPos && avoidPos.length === 4) {
    const avoidStr = avoidPos
      .map((p) => `${p.positionLabel.replace('หลัก', '')}: ${p.avoidDigits.join('/')}`)
      .join(' | ');
    lines.push(`🚫 <b>เลขดับ/ควรเลี่ยง 4 หลัก (นอกชุดวิน 6):</b> ${escapeTelegramHtml(avoidStr)}`);
  }

  if (includeScaling) {
    const modeLabel =
      winMode === 'win5_budget'
        ? 'โหมดประหยัดทุน: วิน 5 หลัก (16 หาง / โต๊ด 10 ชุด)'
        : 'โหมดมาตรฐาน: วิน 6 หลัก (30 หาง / โต๊ด 20 ชุด)';
    const statusNote =
      isRedPause
        ? 'งดลงทุนชั่วคราว (สูตรกำลังปรับฐาน)'
        : cb.status === 'yellow_nearmiss'
          ? `ลดทุน 50% เฝ้าระวัง (${cb.recommendedBudgetBaht} บ.)`
          : modeLabel;
    lines.push(`💰 แผนการเดินเงิน: <b>${escapeTelegramHtml(statusNote)}</b>`);
  }

  // 3. โซนที่ 2 (วิน 5 หลัก ประหยัดทุน หรือ วิน 6 หลัก มาตรฐาน)
  if (focusW6) {
    const isWin5 = winMode === 'win5_budget';
    const coreDigits = isWin5 ? focusW6.win5CoreDigits : focusW6.win6CoreDigits;
    const toadSets = isWin5 ? focusW6.win5Toad10Sets : focusW6.win6Toad20Sets;
    const twoDigitPerms = Array.from(
      new Set(
        isWin5 ? focusW6.win5TwoDigit20Perms.slice(0, 16) : focusW6.win6TwoDigit30Perms
      )
    );
    const budget2DUnique = Array.from(new Set(focusW6.win6Budget2DPerms || []));
    const doubleSets = isWin5 ? focusW6.win5Doubles5Sets : focusW6.win6Doubles6Sets;

    const toadGrid = formatGridPreLines(toadSets, 5);
    lines.push('');
    lines.push(
      isWin5
        ? `<b>✂️ โซนที่ 2 (โหมดประหยัดทุน): วิน 5 หลัก [${escapeTelegramHtml(coreDigits.join(' - '))}] (ตัดเลข ${escapeTelegramHtml(focusW6.win6LowestStatDigit)} สถิติต่ำสุด)${redModeSuffix}</b>`
        : `<b>🎲 โซนที่ 2 (โหมดมาตรฐาน): วิน 6 หลัก [${escapeTelegramHtml(coreDigits.join(' - '))}] (เน้นโต๊ด/ไม่ปักหลัก)${redModeSuffix}</b>`
    );
    lines.push(
      `⭐ <b>3 ตัวโต๊ด ${toadSets.length} ชุด (เรียง 0 ท้าย)${redModeSuffix}</b> (ไม่สนตำแหน่ง):`
    );
    lines.push(`<pre>${escapeTelegramHtml(toadGrid)}</pre>`);
    lines.push(`📋 <b>คัดลอกโต๊ด ${toadSets.length} ชุด</b>:`);
    lines.push(`<code>${escapeTelegramHtml(toadSets.join(','))}</code>`);

    if (includeBackups) {
      lines.push(
        `🛡️ <b>2 ตัววิน (${twoDigitPerms.length} หาง)${redModeSuffix}</b>: <code>${escapeTelegramHtml(twoDigitPerms.join(','))}</code>`
      );
      if (!isWin5 && budget2DUnique.length > 0) {
        lines.push(
          `✂️ <b>2 ตัวคัดเน้นประหยัดทุน (${budget2DUnique.length} หาง · คัดสถิติสูงสุด)${redModeSuffix}</b>: <code>${escapeTelegramHtml(budget2DUnique.join(','))}</code>`
        );
      }
      if (focusW6.win6Top3DoubleHedge) {
        const hedgeDoubles = isWin5 ? doubleSets.slice(0, 3) : focusW6.win6Top3DoubleHedge.doubles2D;
        lines.push(
          `⚡ <b>ชุดกันเบิ้ล/กันหาม</b> (3 เด่น ${escapeTelegramHtml(focusW6.win6Top3DoubleHedge.top3Digits.join('-'))}): <code>${escapeTelegramHtml(hedgeDoubles.join(' '))}</code>`
        );
      } else {
        lines.push(`⚡ <b>ชุดกันเบิ้ล</b>: <code>${escapeTelegramHtml(doubleSets.join(' '))}</code>`);
      }
    }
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
