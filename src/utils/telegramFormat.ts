import { AIPrediction4DResult, Lottery4DMeta } from '../types/lottery.ts';

export const MAX_TELEGRAM_CHARS = 4096;

export function escapeTelegramHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function stripTelegramHtml(html: string): string {
  return String(html || '')
    .replace(/<\/?(b|strong|i|em|code|pre|u|s)>/gi, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/**
 * Sanitizes user-edited HTML for Telegram Bot API parse_mode='HTML'.
 * Preserves valid balanced <b>, <i>, <code>, <pre> tags while escaping any stray &, <, >
 * so Telegram never rejects the payload with 400 Bad Request: can't parse entities.
 */
export function sanitizeTelegramHtml(input: string): string {
  const raw = String(input || '');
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
  includeBackups?: boolean;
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
  const requestedBudgetCount = options.budgetSetsCount ?? 3;

  const cb = pred.circuitBreaker;
  const isWin4Mode = pred.strategyMode === 'win4_3d';
  const lotteryName = escapeTelegramHtml(pred.lotteryName || meta.name);
  const drawDateLabel = escapeTelegramHtml(`${pred.drawDate} (${pred.dayOfWeek})`);
  const cutoffTimeLabel = escapeTelegramHtml(meta.drawTimeLabel || '-');

  const trafficEmoji =
    cb.status === 'red_pause' ? '🔴' : cb.status === 'yellow_nearmiss' ? '🟡' : '🟢';
  const trafficShort =
    cb.status === 'red_pause'
      ? 'แดง · หยุดพัก 1 งวด'
      : cb.status === 'yellow_nearmiss'
        ? 'เหลือง · ลดงบ 1 ชุด'
        : 'เขียว · เดินหน้า';

  const w3 = pred.wheeling3D;
  const w3Bt = pred.wheeling3DBacktest;
  const hot6Text = w3?.hotDigits6?.length ? w3.hotDigits6.join(' - ') : '-';
  const coldReboundText = w3?.coldReboundDigit
    ? `${w3.coldReboundDigit} (ห่าง ${w3.coldReboundGapDraws} งวด)`
    : '-';
  const core7Text = w3 ? w3.coreDigits7.join(' - ') : '-';

  const dw = pred.dualWindowMomentum;
  const anchorUnique = dw
    ? Array.from(
        new Set([
          ...dw.anchorDigitsOverall,
          ...dw.perPositionSummary.flatMap((p) => p.anchorDigits)
        ])
      )
    : [];
  const anchorText =
    anchorUnique.length > 0
      ? anchorUnique.join(' - ')
      : w3?.top3Digits.join(' - ') || '-';

  const btWindow = w3Bt?.totalEvaluated || 200;
  const bt4DOrWinPct = isWin4Mode ? pred.nearMissOrWinRate200 : pred.winRate200;
  const btToad35Pct = w3Bt?.toad35WinRatePercent ?? 0;

  // 1. ส่วนหัว (Header)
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
  lines.push(
    `${trafficEmoji} สถานะสูตร: <b>${escapeTelegramHtml(trafficShort)}</b> · Backtest ${btWindow} งวด (4D: <b>${bt4DOrWinPct}%</b> | โต๊ด 35 ชุด: <b>${btToad35Pct}%</b>)`
  );
  lines.push(
    `🔢 เลขเด่น 7 หลัก (เรียง): <b>${escapeTelegramHtml(core7Text)}</b>`
  );
  lines.push(
    `🔥 <b>6 เลขร้อน:</b> ${escapeTelegramHtml(hot6Text)} | ❄️ <b>1 เลขเย็นกันน็อก:</b> ${escapeTelegramHtml(coldReboundText)}`
  );
  lines.push(`📍 เลขยืนพื้น (Anchor): <b>${escapeTelegramHtml(anchorText)}</b>`);

  // 2. โซนที่ 1 (หวยชุด 4 ตัวหัวกะทิ & กันทุน)
  const effectiveSetsCount =
    cb.status === 'red_pause'
      ? 0
      : cb.status === 'yellow_nearmiss'
        ? 1
        : Math.max(1, Math.min(12, requestedBudgetCount));
  const displaySlice = pred.sniperSets.slice(0, effectiveSetsCount > 0 ? effectiveSetsCount : requestedBudgetCount);
  const elite4DSets = displaySlice.map((s) => s.number4D);
  const elite3DSets = pred.win4Breakdown.threeDigitStraightSets.slice(
    0,
    effectiveSetsCount > 0 ? Math.min(4, effectiveSetsCount) : 3
  );

  lines.push('');
  lines.push(`<b>🎯 โซนที่ 1: หวยชุด 4 ตัวหัวกะทิ &amp; กันทุน</b>`);

  if (includeSniper) {
    if (isWin4Mode) {
      lines.push(`👑 แกนวิน 4 ตัว: <b>${escapeTelegramHtml(pred.win4Breakdown.coreDigits4.join(' - '))}</b>`);
      lines.push(
        cb.status === 'red_pause'
          ? `⏸️ ชุด 3 ตัวเน้น (พักสังเกตการณ์): ${escapeTelegramHtml(pred.win4Breakdown.threeDigitStraightSets.join(' | '))}`
          : `👑 ชุดเน้น (${elite3DSets.length} ชุด): <b>${escapeTelegramHtml(elite3DSets.join(' | '))}</b>`
      );
    } else {
      lines.push(
        cb.status === 'red_pause'
          ? `⏸️ ชุด 4 ตัวหัวกะทิ (พักสังเกตการณ์): ${escapeTelegramHtml(elite4DSets.join(' | '))}`
          : `👑 ชุด 4 ตัวหัวกะทิ (${elite4DSets.length} ชุด): <b>${escapeTelegramHtml(elite4DSets.join(' | '))}</b>`
      );
    }
  }

  if (includeBackups) {
    const twoFront = Array.from(new Set(elite4DSets.map((n) => n.slice(0, 2))));
    const twoBack = Array.from(new Set(elite4DSets.map((n) => n.slice(-2))));
    if (twoFront.length > 0 || twoBack.length > 0) {
      lines.push(
        `🛡️ 2 ตัวกันทุน หน้า: <b>${escapeTelegramHtml(twoFront.join(' · '))}</b> | ท้าย: <b>${escapeTelegramHtml(twoBack.join(' · '))}</b>`
      );
    }
  }

  if (includeScaling) {
    const effectiveCostBaht = effectiveSetsCount * (cb.recommendedUnitCostBaht || 120);
    const budgetText =
      cb.status === 'red_pause'
        ? `หยุดพัก 1 งวด (0 บ.)`
        : `${effectiveCostBaht.toLocaleString()} บ. (${effectiveSetsCount} ชุด)`;
    lines.push(`💰 งบแนะนำ: <b>${escapeTelegramHtml(budgetText)}</b>`);
  }

  // 3. โซนที่ 2 (ชุดวิน 7 หลัก -> 3 ตัว)
  if (w3) {
    const toadGrid = formatGridPreLines(w3.toad35Sets, 5); // 7 แถว x 5 คอลัมน์
    lines.push('');
    lines.push(`<b>🎲 โซนที่ 2: วิน 7 หลัก → 3 ตัว (ตัวทำกำไรหลักสำหรับเล่นจริง)</b>`);
    lines.push(
      `⭐ <b>ชุด 3 ตัวโต๊ด 35 ชุด</b> (เข้าเป้า ${btToad35Pct}% · มาครบ 3 ตัวในวง 7 หลักเข้าทันที ไม่สนตำแหน่ง):`
    );
    lines.push(`<pre>${escapeTelegramHtml(toadGrid)}</pre>`);
    lines.push(`📋 <b>คัดลอก 3 ตัวโต๊ด 35 ชุด (คั่นด้วย ,)</b>:`);
    lines.push(`<code>${escapeTelegramHtml(w3.toad35Sets.join(','))}</code>`);

    if (includeBackups && w3.double15Sets.length > 0) {
      lines.push(
        `⚡ กันเบิ้ล 15 ชุด (Top 3: ${escapeTelegramHtml(w3.top3Digits.join(','))}): <code>${escapeTelegramHtml(w3.double15Sets.join(' '))}</code>`
      );
    }

    if (w3.smartTrim60Sets.length > 0) {
      const smartRoiStr =
        w3Bt && Number.isFinite(w3Bt.smartTrim60RoiPercent)
          ? ` · ROI 200 งวด: ${w3Bt.smartTrim60RoiPercent >= 0 ? '+' : ''}${w3Bt.smartTrim60RoiPercent}% (เทียบ 210 ชุด ${w3Bt.full210RoiPercent >= 0 ? '+' : ''}${w3Bt.full210RoiPercent}%)`
          : '';
      lines.push('');
      lines.push(
        `🎯 <b>ตัวเลือก 3 ตัวตรง Smart Trim ${w3.smartTrim60Sets.length} ชุด</b> (ตัดเฉพาะผลรวม &lt;6/&gt;24 &amp; เลขตอง · คัด Dual-Window ไม่ล็อกหลัก${escapeTelegramHtml(smartRoiStr)}):`
      );
      lines.push(`<code>${escapeTelegramHtml(w3.smartTrim60Sets.join(','))}</code>`);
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
