import { AIPrediction4DResult } from '../types/lottery';
import { isMain4SetLotteryNameOrId } from './main4SetEngine';

export function renderLotteryCardToCanvas(
  canvas: HTMLCanvasElement,
  prediction: AIPrediction4DResult,
  watermark: string = 'AI หวยชุด 4 ประเทศ & ธ.ก.ส. · ออมสิน'
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const width = 1080;
  const height = 1080;
  canvas.width = width;
  canvas.height = height;

  // Background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#020617');
  bgGrad.addColorStop(0.55, '#0f172a');
  bgGrad.addColorStop(1, '#064e3b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Outer frame
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 8;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  ctx.strokeStyle = 'rgba(202, 138, 4, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  const focusW6 = prediction.focus2DAndWin6;
  const lotteryLabel = prediction.lotteryName || 'AI หวยชุด 4 ประเทศ';
  const cb = prediction.circuitBreaker;

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 34px "Prompt", sans-serif';
  ctx.fillText(`แนวทาง ${lotteryLabel}`, width / 2, 102);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px "Prompt", sans-serif';
  ctx.fillText(`งวดวันที่ ${prediction.drawDate} (${prediction.dayOfWeek})`, width / 2, 158);

  // 1. ป้ายบอกสถานะพอร์ต (Portfolio Status Banner)
  const cbY = 190;
  const isRed = cb.status === 'red_pause';
  const isYellow = cb.status === 'yellow_nearmiss';
  const hideNumbers = isRed || isYellow || Boolean(cb.hideNumbers);
  const isMain4Set = prediction.systemMode === 'main4set' && Boolean(prediction.main4SetAnalysis);
  const isMain4SetMarket =
    prediction.systemMode === 'main4set' ||
    isMain4SetLotteryNameOrId(prediction.lotteryType, prediction.lotteryName);
  const cbThreshold = cb.circuitBreakerThreshold ?? (isMain4SetMarket ? 6 : 2);
  const greenMissShown = `${Math.max(cbThreshold, cb.greenConsecutiveMisses ?? cbThreshold)}/${cbThreshold}`;
  const m4Info = prediction.main4SetAnalysis;
  const confPct =
    cb.confidencePercent ??
    (isMain4Set ? m4Info?.confidencePercent : prediction.win7Analysis?.confidencePercent) ??
    0;

  ctx.fillStyle = isRed
    ? 'rgba(136, 19, 55, 0.92)'
    : isYellow
      ? 'rgba(120, 53, 15, 0.88)'
      : 'rgba(6, 78, 59, 0.85)';
  ctx.strokeStyle = isRed ? '#fb7185' : isYellow ? '#fbbf24' : '#34d399';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(74, cbY, width - 148, 86, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isRed ? '#ffe4e6' : isYellow ? '#fef3c7' : '#d1fae5';
  ctx.font = 'bold 26px "Prompt", sans-serif';
  const statusHeadline = isRed
    ? `🔴 แดง • CIRCUIT BREAKER ACTIVE (หลุดรอบเขียวครบ ${greenMissShown} งวด)`
    : isYellow
      ? `🟡 เหลือง • เฝ้าระวัง / ซ่อนตัวเลขทั้งหมด 100%`
      : isMain4Set
        ? `🟢 เขียวแท้ (มั่นใจสูง ${confPct}%) · หวยชุด 4 ตัว (4 ชุด)`
        : `🟢 เขียวแท้พร้อมลุย (ความมั่นใจ ${confPct}%) · วิน 8 หลัก 3 ตัวโต๊ด 56 ชุด`;
  ctx.fillText(statusHeadline, width / 2, cbY + 52);

  if (hideNumbers) {
    const alertBoxY = 324;
    ctx.fillStyle = isRed ? 'rgba(69, 10, 10, 0.86)' : 'rgba(69, 26, 3, 0.86)';
    ctx.strokeStyle = isRed ? '#fb7185' : '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(74, alertBoxY, width - 148, 560, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isRed ? '#fda4af' : '#fde68a';
    ctx.font = 'bold 46px "Prompt", sans-serif';
    ctx.fillText(
      isRed ? '⛔ แดง • ซ่อนตัวเลขทั้งหมด 100%' : '⚠️ เหลือง • ซ่อนตัวเลขทั้งหมด 100%',
      width / 2,
      alertBoxY + 185
    );

    ctx.fillStyle = isRed ? '#ffe4e6' : '#fef3c7';
    ctx.font = 'bold 28px "Prompt", sans-serif';
    ctx.fillText(
      isRed
        ? `CIRCUIT BREAKER ทำงาน (หลุดครบ ${greenMissShown} รอบ)`
        : 'เฝ้าระวังความผันผวนสูง — งดแสดงตัวเลขเพื่อลดความเสี่ยง',
      width / 2,
      alertBoxY + 260
    );

    ctx.fillStyle = isRed ? '#fecdd3' : '#fde68a';
    ctx.font = '23px "Prompt", sans-serif';
    const rawReason =
      cb.reason ||
      (isMain4Set
        ? 'ระบบงดแสดงเลขเด่น 4 หลักและหวยชุด 4 ชุดชั่วคราว'
        : 'ระบบงดแสดงเลข 8 หลักและชุด 56 ตัวโต๊ดชั่วคราว');
    const reasonLine1 = rawReason.slice(0, 48);
    const reasonLine2 = rawReason.slice(48, 96);
    ctx.fillText(reasonLine1, width / 2, alertBoxY + 325);
    if (reasonLine2) {
      ctx.fillText(reasonLine2, width / 2, alertBoxY + 365);
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '21px "Prompt", sans-serif';
    ctx.fillText(
      isRed
        ? isMain4Set
          ? 'ปลดล็อกเมื่อรอบจำลองเข้าเป้าหวยชุด (4/3/2 หน้า-หลัง) อย่างน้อย 1 รอบ'
          : 'ระบบจำลองผลเบื้องหลังทุกงวด และจะปลดล็อกเมื่อเข้าเป้าอย่างน้อย 1 รอบ'
        : isMain4Set
          ? 'งดแสดงเลขเด่น 4 หลักและหวยชุด 4 ชุด เพื่อป้องกันความเสี่ยงสูง'
          : 'งบแนะนำ 0 บาท · รอจนกว่าสัญญาณตลาดจะผ่านเกณฑ์เขียวแท้พร้อมลุย',
      width / 2,
      alertBoxY + 430
    );

    const footerY = 968;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '22px "Prompt", sans-serif';
    ctx.fillText(watermark, width / 2, footerY);

    ctx.fillStyle = '#64748b';
    ctx.font = '18px "Prompt", sans-serif';
    ctx.fillText('คำเตือน: ข้อมูลนี้เป็นการคำนวณความน่าจะเป็นทางสถิติย้อนหลังเท่านั้น โปรดใช้วิจารณญาณ', width / 2, footerY + 36);
    return;
  }

  // 2. Main 6 Lotteries: หวยชุด 4 ตัว (4 ชุด) — A,B,C,D -> ABCD, CDAB, ACBD, DBCA
  if (isMain4Set && m4Info) {
    const abcdY = 310;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(74, abcdY, width - 148, 224, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 28px "Prompt", sans-serif';
    ctx.fillText('คัดเลขเด่น 4 ตัวหลัก (เรียงความมั่นใจ A → B → C → D)', width / 2, abcdY + 46);

    const tileW = 180;
    const tileGap = 24;
    const totalW = tileW * 4 + tileGap * 3;
    const startX = (width - totalW) / 2;
    const labels = ['A (#1)', 'B (#2)', 'C (#3)', 'D (#4)'];

    for (let i = 0; i < 4; i++) {
      const tx = startX + i * (tileW + tileGap);
      const ty = abcdY + 68;
      const grad = ctx.createLinearGradient(tx, ty, tx + tileW, ty + 126);
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(1, '#eab308');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tileW, 126, 18);
      ctx.fill();

      ctx.fillStyle = '#422006';
      ctx.font = 'bold 20px "Prompt", sans-serif';
      ctx.fillText(labels[i], tx + tileW / 2, ty + 32);

      ctx.fillStyle = '#020617';
      ctx.font = 'bold 68px "JetBrains Mono", "Prompt", monospace';
      ctx.fillText(m4Info.top4DigitsRanked[i], tx + tileW / 2, ty + 98);
    }

    const setsY = 562;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(74, setsY, width - 148, 360, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 28px "Prompt", sans-serif';
    ctx.fillText('หวยชุด 4 ตัว (4 ชุด): ABCD · CDAB · ACBD · DBCA', width / 2, setsY + 50);

    const cardW = 400;
    const cardH = 114;
    const gapX = 36;
    const gapY = 24;
    const gridStartX = (width - (cardW * 2 + gapX)) / 2;
    const gridStartY = setsY + 84;

    m4Info.sets4.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = gridStartX + col * (cardW + gapX);
      const cy = gridStartY + row * (cardH + gapY);

      ctx.fillStyle = 'rgba(234, 179, 8, 0.14)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cardW, cardH, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 20px "Prompt", sans-serif';
      ctx.fillText(`ชุดที่ ${item.rank} (${item.pattern})`, cx + cardW / 2, cy + 34);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 54px "JetBrains Mono", "Prompt", monospace';
      ctx.fillText(item.number4D, cx + cardW / 2, cy + 92);
    });

    const footerY = 972;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '22px "Prompt", sans-serif';
    ctx.fillText(watermark, width / 2, footerY);

    ctx.fillStyle = '#64748b';
    ctx.font = '18px "Prompt", sans-serif';
    ctx.fillText('คำเตือน: ข้อมูลนี้เป็นการคำนวณความน่าจะเป็นทางสถิติย้อนหลังเท่านั้น โปรดใช้วิจารณญาณ', width / 2, footerY + 36);
    return;
  }

  // 2. กล่องเลขวิน 8 หลัก (Win-8 Core Block — Stock 15 Lotteries)
  const w6Y = 304;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(74, w6Y, width - 148, 228, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 28px "Prompt", sans-serif';
  ctx.fillText('เลขวิน 8 หลัก (3 ตัวโต๊ด 56 ชุด • คุ้มทุน 37.33%)', width / 2, w6Y + 46);

  const win8Digits =
    prediction.win7Analysis?.win7Ranked ||
    prediction.win7Analysis?.win7Digits ||
    focusW6?.win6CoreDigitsRanked ||
    focusW6?.win7CoreDigits ||
    focusW6?.win6CoreDigits ||
    [];
  const tileW = 96;
  const tileGap = 14;
  const totalWin8W = tileW * 8 + tileGap * 7;
  const startWin8X = (width - totalWin8W) / 2;

  for (let i = 0; i < 8; i++) {
    const dg = win8Digits[i] ?? '-';
    const tx = startWin8X + i * (tileW + tileGap);
    const ty = w6Y + 68;

    const tileGrad = ctx.createLinearGradient(tx, ty, tx + tileW, ty + 124);
    tileGrad.addColorStop(0, '#fef08a');
    tileGrad.addColorStop(1, '#eab308');

    ctx.fillStyle = tileGrad;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tileW, 124, 16);
    ctx.fill();

    ctx.fillStyle = '#020617';
    ctx.font = 'bold 54px "JetBrains Mono", "Prompt", monospace';
    ctx.fillText(dg, tx + tileW / 2, ty + 80);
  }

  // 3. กล่องตาราง 3 ตัวโต๊ด 56 ชุด (8×7 · เรียงเลข 0 ไว้ท้ายเสมอ)
  const p5Y = 556;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(74, p5Y, width - 148, 372, 22);
  ctx.fill();
  ctx.stroke();

  const w3Bt = prediction.wheeling3DBacktest;
  const toadPctText = w3Bt
    ? ` · สถิติ ${w3Bt.totalEvaluated} งวด: ${w3Bt.win7Toad35WinRatePercent ?? w3Bt.win6Toad20WinRatePercent ?? 0}%`
    : '';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 26px "Prompt", sans-serif';
  ctx.fillText(`3 ตัวโต๊ด 56 ชุด (เรียงเลข 0 ท้าย)${toadPctText}`, width / 2, p5Y + 42);

  const toad56 = focusW6?.win7Toad35Sets || focusW6?.win6Toad20Sets || [];
  const cols = 8;
  const rows = 7;
  const cellW = 100;
  const cellH = 34;
  const cellGapX = 10;
  const cellGapY = 8;
  const gridTotalW = cols * cellW + (cols - 1) * cellGapX;
  const startGridX = (width - gridTotalW) / 2;
  const startGridY = p5Y + 64;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const val = toad56[idx] || '---';
      const cx = startGridX + c * (cellW + cellGapX);
      const cy = startGridY + r * (cellH + cellGapY);

      ctx.fillStyle = r === 0 ? 'rgba(234, 179, 8, 0.16)' : '#1e293b';
      ctx.strokeStyle = r === 0 ? '#facc15' : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cellW, cellH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = r === 0 ? '#fef08a' : '#f8fafc';
      ctx.font = 'bold 21px "JetBrains Mono", "Prompt", monospace';
      ctx.fillText(val, cx + cellW / 2, cy + 24);
    }
  }

  // Footer
  const footerY = 972;
  ctx.fillStyle = '#94a3b8';
  ctx.font = '22px "Prompt", sans-serif';
  ctx.fillText(watermark, width / 2, footerY);

  ctx.fillStyle = '#64748b';
  ctx.font = '18px "Prompt", sans-serif';
  ctx.fillText('คำเตือน: ข้อมูลนี้เป็นการคำนวณความน่าจะเป็นทางสถิติย้อนหลังเท่านั้น โปรดใช้วิจารณญาณ', width / 2, footerY + 36);
}
