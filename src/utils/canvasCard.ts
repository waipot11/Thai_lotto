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
  ctx.fillStyle = isRed
    ? 'rgba(136, 19, 55, 0.92)'
    : isYellow
      ? 'rgba(120, 53, 15, 0.85)'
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
    ? `ป้ายเตือนพอร์ต: งดลงทุนชั่วคราว (สูตรกำลังปรับฐาน) · หลุดครบ 3/3 งวดล่าสุด`
    : isYellow
      ? `สถานะพอร์ต: สีเหลือง เฝ้าระวัง (ลดทุน 50% · งบ ${cb.recommendedBudgetBaht} บ.)`
      : `สถานะพอร์ต: สีเขียว ปกติ — เดินหน้าตามแผน 100% (งบ ${cb.recommendedBudgetBaht} บ.)`;
  ctx.fillText(statusHeadline, width / 2, cbY + 52);

  if (isRed) {
    const alertBoxY = 324;
    ctx.fillStyle = 'rgba(69, 10, 10, 0.82)';
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(74, alertBoxY, width - 148, 560, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fda4af';
    ctx.font = 'bold 46px "Prompt", sans-serif';
    ctx.fillText('⛔ งดแสดงแนวทางตัวเลขงวดนี้', width / 2, alertBoxY + 185);

    ctx.fillStyle = '#ffe4e6';
    ctx.font = 'bold 30px "Prompt", sans-serif';
    ctx.fillText('ระบบตรวจพบชุดหลักหลุดครบ 3/3 งวดล่าสุด', width / 2, alertBoxY + 265);

    ctx.fillStyle = '#fecdd3';
    ctx.font = '26px "Prompt", sans-serif';
    ctx.fillText('แจ้งเตือนเพื่อหยุดพักชั่วคราว (งบแนะนำ 0 บาท)', width / 2, alertBoxY + 325);
    ctx.fillText('และซ่อนตัวเลขทั้งหมดจนกว่าสูตรจะปรับฐานกลับมา', width / 2, alertBoxY + 370);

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
  ctx.roundRect(74, w6Y, width - 148, 252, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 28px "Prompt", sans-serif';
  ctx.fillText('เลขวิน 6 หลัก (เน้นโต๊ด / ไม่ปักหลัก)', width / 2, w6Y + 48);

  const win6Digits = focusW6?.win6CoreDigits || [];
  const lowestDigit = focusW6?.win6LowestStatDigit;
  const tileW = 128;
  const tileGap = 18;
  const totalWin6W = tileW * 6 + tileGap * 5;
  const startWin6X = (width - totalWin6W) / 2;

  for (let i = 0; i < 6; i++) {
    const dg = win6Digits[i] ?? '-';
    const isLowest = dg === lowestDigit;
    const tx = startWin6X + i * (tileW + tileGap);
    const ty = w6Y + 76;

    const tileGrad = ctx.createLinearGradient(tx, ty, tx + tileW, ty + 124);
    if (isLowest) {
      tileGrad.addColorStop(0, '#334155');
      tileGrad.addColorStop(1, '#1e293b');
    } else {
      tileGrad.addColorStop(0, '#fef08a');
      tileGrad.addColorStop(1, '#eab308');
    }

    ctx.fillStyle = tileGrad;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tileW, 124, 18);
    ctx.fill();

    if (isLowest) {
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.fillStyle = isLowest ? '#fda4af' : '#020617';
    ctx.font = 'bold 64px "JetBrains Mono", "Prompt", monospace';
    ctx.fillText(dg, tx + tileW / 2, ty + 84);

    if (isLowest) {
      ctx.fillStyle = '#fda4af';
      ctx.font = 'bold 15px "Prompt", sans-serif';
      ctx.fillText('สถิติต่ำสุด', tx + tileW / 2, ty + 114);
    }
  }

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '20px "Prompt", sans-serif';
  ctx.fillText(
    lowestDigit
      ? `3 ตัวโต๊ด 20 ชุด (เรียง 0 ท้าย) · หรือตัดเลข ${lowestDigit} เหลือวิน 5 หลัก (10 โต๊ด)`
      : '3 ตัวโต๊ด 20 ชุด (เรียง 0 ท้าย)',
    width / 2,
    w6Y + 232
  );

  // 3. กล่องชุดเน้น 5 คู่ติดดาว (5 Starred Focus Pairs)
  const p5Y = 584;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(74, p5Y, width - 148, 336, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 28px "Prompt", sans-serif';
  ctx.fillText('ชุดเน้นติดดาว 5 คู่ (ไป-กลับ บน-ล่าง)', width / 2, p5Y + 48);

  const pairs5 = (focusW6?.focus2DPairs || []).slice(0, 5);
  // Top row: 2 large primary starred pairs | Bottom row: 3 starred pairs
  const topCardW = 420;
  const topGap = 28;
  const topStartX = (width - (topCardW * 2 + topGap)) / 2;

  for (let i = 0; i < 2; i++) {
    const item = pairs5[i];
    const px = topStartX + i * (topCardW + topGap);
    const py = p5Y + 72;
    const label = item
      ? item.straightPair === item.reversePair
        ? item.straightPair
        : `${item.straightPair} - ${item.reversePair}`
      : '--';

    const grad = ctx.createLinearGradient(px, py, px + topCardW, py + 106);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(1, '#ca8a04');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(px, py, topCardW, 106, 16);
    ctx.fill();

    ctx.fillStyle = '#422006';
    ctx.font = 'bold 18px "Prompt", sans-serif';
    ctx.fillText(`★ เด่นติดดาว #${i + 1}`, px + topCardW / 2, py + 30);

    ctx.fillStyle = '#020617';
    ctx.font = 'bold 46px "JetBrains Mono", "Prompt", monospace';
    ctx.fillText(label, px + topCardW / 2, py + 84);
  }

  const botCardW = 276;
  const botGap = 20;
  const botStartX = (width - (botCardW * 3 + botGap * 2)) / 2;

  for (let i = 0; i < 3; i++) {
    const item = pairs5[i + 2];
    const px = botStartX + i * (botCardW + botGap);
    const py = p5Y + 196;
    const label = item
      ? item.straightPair === item.reversePair
        ? item.straightPair
        : `${item.straightPair} - ${item.reversePair}`
      : '--';

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px, py, botCardW, 108, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 17px "Prompt", sans-serif';
    ctx.fillText(`★ ติดดาว #${i + 3}`, px + botCardW / 2, py + 30);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 40px "JetBrains Mono", "Prompt", monospace';
    ctx.fillText(label, px + botCardW / 2, py + 84);
  }

  // Footer
  const footerY = 968;
  ctx.fillStyle = '#94a3b8';
  ctx.font = '22px "Prompt", sans-serif';
  ctx.fillText(watermark, width / 2, footerY);

  ctx.fillStyle = '#64748b';
  ctx.font = '18px "Prompt", sans-serif';
  ctx.fillText('คำเตือน: ข้อมูลนี้เป็นการคำนวณความน่าจะเป็นทางสถิติย้อนหลังเท่านั้น โปรดใช้วิจารณญาณ', width / 2, footerY + 36);
}
