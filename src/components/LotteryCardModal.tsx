import React, { useEffect, useRef, useState } from 'react';
import { AIPrediction4DResult } from '../types/lottery';
import { renderLotteryCardToCanvas } from '../utils/canvasCard';
import { Download, X, Image as ImageIcon } from 'lucide-react';

interface LotteryCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  prediction: AIPrediction4DResult;
}

export const LotteryCardModal: React.FC<LotteryCardModalProps> = ({
  isOpen,
  onClose,
  prediction
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [watermark, setWatermark] = useState('AI หวยชุด 4 ประเทศ • Quantitative 4D Suite');
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  useEffect(() => {
    if (isOpen && canvasRef.current && prediction) {
      renderLotteryCardToCanvas(canvasRef.current, prediction, watermark);
    }
  }, [isOpen, prediction, watermark]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `fb-card-${prediction.lotteryType}-${prediction.drawDateIso}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();

    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center">
              <ImageIcon className="w-4 h-4" />
            </div>
            <h3 className="text-lg font-bold text-white">
              {prediction.circuitBreaker.status === 'red_pause'
                ? `🔴 การ์ดแจ้งเตือนสีแดง · ซ่อนตัวเลขทั้งหมด (${prediction.lotteryName})`
                : prediction.circuitBreaker.status === 'yellow_nearmiss' || prediction.circuitBreaker.hideNumbers
                  ? `🟡 การ์ดแจ้งเตือนสีเหลือง · ซ่อนตัวเลขทั้งหมด (${prediction.lotteryName})`
                  : prediction.systemMode === 'main4set'
                    ? `🟢 การ์ดหวยชุด 4 ตัว (4 ชุด) · (${prediction.lotteryName})`
                    : `🟢 การ์ดรูปภาพแชร์ Facebook · วิน 7 หลัก 3 ตัวโต๊ด 35 ชุด (${prediction.lotteryName})`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800 flex justify-center">
          <canvas
            ref={canvasRef}
            className="w-full max-w-sm h-auto rounded-xl shadow-lg border border-slate-800"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            ข้อความลายน้ำด้านล่างรูป (Watermark)
          </label>
          <input
            type="text"
            value={watermark}
            onChange={(e) => setWatermark(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-sm font-semibold hover:bg-slate-700 cursor-pointer"
          >
            ปิด
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold shadow-lg shadow-amber-500/20 flex items-center gap-2 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {downloadSuccess
                ? 'ดาวน์โหลดการ์ดรูปภาพแล้ว!'
                : 'ดาวน์โหลดการ์ดรูปภาพ (แชร์ Facebook)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
