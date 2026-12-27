import { AIPrediction4DResult } from '../types/lottery';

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
  const greenMissShown = `${Math.max(2, cb.greenConsecutiveMisses ?? 2)}/2`;
  const confPct = cb.confidencePercent ?? prediction.win7Analysis?.confidencePercent ?? 0;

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
      : `🟢 เขียวพร้อมลุย (ความมั่นใจ ${confPct}%) · วิน 7 หลัก 3 ตัวโต๊ด 35 ชุด`;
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
    const rawReason = cb.reason || 'ระบบซ่อนเลข 7 หลักและชุด 35 ตัวโต๊ดชั่วคราว';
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
        ? 'ระบบจำลองผลเบื้องหลังทุกงวด และจะปลดล็อกเมื่อเข้าเป้าอย่างน้อย 1 รอบ'
        : 'งบแนะนำ 0 บาท · รอจนกว่าสัญญาณตลาดจะกลับมาอยู่ในโซนเขียวพร้อมลุย',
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

  // 2. กล่องเลขวิน 6 หลัก (Win-6 Core Block)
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
  ctx.fillText('เลขวิน 7 หลัก (3 ตัวโต๊ด 35 ชุด เพียวๆ)', width / 2, w6Y + 46);

  const win7Digits = focusW6?.win7CoreDigits || focusW6?.win6CoreDigits || [];
  const tileW = 112;
  const tileGap = 14;
  const totalWin7W = tileW * 7 + tileGap * 6;
  const startWin7X = (width - totalWin7W) / 2;

  for (let i = 0; i < 7; i++) {
    const dg = win7Digits[i] ?? '-';
    const tx = startWin7X + i * (tileW + tileGap);
    const ty = w6Y + 68;

    const tileGrad = ctx.createLinearGradient(tx, ty, tx + tileW, ty + 124);
    tileGrad.addColorStop(0, '#fef08a');
    tileGrad.addColorStop(1, '#eab308');

    ctx.fillStyle = tileGrad;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tileW, 124, 16);
    ctx.fill();

    ctx.fillStyle = '#020617';
    ctx.font = 'bold 60px "JetBrains Mono", "Prompt", monospace';
    ctx.fillText(dg, tx + tileW / 2, ty + 82);
  }

  // 3. กล่องตาราง 3 ตัวโต๊ด 35 ชุด (7×5 · เรียงเลข 0 ไว้ท้ายเสมอ)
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
  ctx.fillText(`3 ตัวโต๊ด 35 ชุด (เรียงเลข 0 ท้าย)${toadPctText}`, width / 2, p5Y + 46);

  const toad35 = focusW6?.win7Toad35Sets || focusW6?.win6Toad20Sets || [];
  const cols = 7;
  const rows = 5;
  const cellW = 114;
  const cellH = 48;
  const cellGapX = 12;
  const cellGapY = 12;
  const gridTotalW = cols * cellW + (cols - 1) * cellGapX;
  const startGridX = (width - gridTotalW) / 2;
  const startGridY = p5Y + 68;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const val = toad35[idx] || '---';
      const cx = startGridX + c * (cellW + cellGapX);
      const cy = startGridY + r * (cellH + cellGapY);

      ctx.fillStyle = r === 0 ? 'rgba(234, 179, 8, 0.16)' : '#1e293b';
      ctx.strokeStyle = r === 0 ? '#facc15' : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cellW, cellH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = r === 0 ? '#fef08a' : '#f8fafc';
      ctx.font = 'bold 27px "JetBrains Mono", "Prompt", monospace';
      ctx.fillText(val, cx + cellW / 2, cy + 33);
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
