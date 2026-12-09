import React from 'react';
import { NFCCardRecord, CardSpecification } from '../types/nfc';
import { analyzeCardIdentifier } from '../utils/cardDetector';
import { encryptCardUid, getStoredEncryptionConfig } from '../utils/cardEncryption';
import { LicensePlateBadge } from './LicensePlateBadge';
import { 
  X, 
  Radio, 
  Cpu, 
  ShieldCheck, 
  ShieldAlert, 
  Lock, 
  Key, 
  Copy, 
  Check, 
  Info, 
  Layers, 
  Zap, 
  Car, 
  Smartphone,
  Sparkles
} from 'lucide-react';

interface CardDetailModalProps {
  card: NFCCardRecord | null;
  isOpen: boolean;
  onClose: () => void;
}

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  card,
  isOpen,
  onClose
}) => {
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  if (!isOpen || !card) return null;

  const spec: CardSpecification = analyzeCardIdentifier(card.cardUid, card.frequency);
  const encConfig = getStoredEncryptionConfig();
  const encryptedUid = card.encryptedUid || encryptCardUid(card.cardUid, encConfig);

  const handleCopy = (text: string, keyName: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(keyName);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const getFreqColor = () => {
    switch (spec.frequency) {
      case '13.56MHz':
        return {
          bg: 'from-emerald-600 via-teal-700 to-slate-900',
          border: 'border-emerald-500/40',
          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          accent: 'text-emerald-400',
          glow: 'rgba(16, 185, 129, 0.4)'
        };
      case '125KHz':
        return {
          bg: 'from-blue-600 via-indigo-800 to-slate-900',
          border: 'border-blue-500/40',
          badge: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
          accent: 'text-blue-400',
          glow: 'rgba(59, 130, 246, 0.4)'
        };
      case 'DUAL':
        return {
          bg: 'from-purple-600 via-indigo-800 to-slate-900',
          border: 'border-purple-500/40',
          badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
          accent: 'text-purple-400',
          glow: 'rgba(168, 85, 247, 0.4)'
        };
      case 'UHF':
        return {
          bg: 'from-amber-600 via-orange-800 to-slate-900',
          border: 'border-amber-500/40',
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
          accent: 'text-amber-400',
          glow: 'rgba(245, 158, 11, 0.4)'
        };
    }
  };

  const colors = getFreqColor();

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-5 sm:p-6 text-slate-100 shadow-2xl space-y-5 my-auto max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl bg-gradient-to-tr ${colors.bg} flex items-center justify-center text-white shadow-lg`}>
              <Cpu className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                <span>CHI TIẾT KỸ THUẬT THẺ TỪ</span>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${colors.badge}`}>
                  {spec.frequency}
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Nhận diện tự động cấu trúc chip, tần số, độ dài bit và mã hóa bảo mật
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3D Smart Card Mockup */}
        <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${colors.bg} p-6 text-white shadow-2xl border ${colors.border}`}>
          {/* Background Circuit pattern */}
          <div className="absolute -right-8 -bottom-8 w-44 h-44 rounded-full border-4 border-white/10 pointer-events-none" />
          <div className="absolute right-12 bottom-12 w-24 h-24 rounded-full border-2 border-white/15 pointer-events-none" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.15),transparent_70%)] pointer-events-none" />

          {/* Top card row */}
          <div className="flex items-start justify-between relative z-10">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30">
                <Radio className="w-4 h-4 text-white animate-pulse" />
              </div>
              <div>
                <div className="text-[10px] tracking-widest font-mono uppercase text-white/80">SMART ACCESS CARD</div>
                <div className="text-xs font-bold">{spec.standardName}</div>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] font-mono uppercase px-2 py-1 rounded bg-black/40 backdrop-blur-sm border border-white/20">
                {card.status === 'ACTIVE' ? 'ĐANG HIỆU LỰC' : 'ĐÃ BỊ KHÓA'}
              </span>
            </div>
          </div>

          {/* Chip illustration */}
          <div className="my-5 relative z-10 flex items-center gap-3">
            <div className="w-12 h-9 rounded-lg bg-amber-400/90 border-2 border-amber-300 shadow-md flex items-center justify-center relative overflow-hidden">
              <div className="w-full h-0.5 bg-amber-600/60 my-0.5" />
              <div className="w-0.5 h-full bg-amber-600/60 mx-1 absolute" />
            </div>
            <div className="text-xs font-mono text-white/90">
              <span className="opacity-75 block text-[10px]">CHIP UID (HARDWARE ID):</span>
              <span className="font-bold tracking-wider text-sm sm:text-base select-all">{card.cardUid}</span>
            </div>
          </div>

          {/* Card bottom info */}
          <div className="flex items-end justify-between relative z-10 text-xs pt-1 border-t border-white/15">
            <div>
              <div className="text-[10px] text-white/70">BIỂN SỐ XE QUẢN LÝ:</div>
              <div className="font-mono font-bold text-sm text-yellow-300 tracking-wider">{card.licensePlate}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-white/70">SỐ THẺ (NUMBER):</div>
              <div className="font-mono font-bold text-sm">{card.cardNumber}</div>
            </div>
          </div>
        </div>

        {/* Technical Specification Grid */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-emerald-400" />
            <span>Thông Số Kỹ Thuật Chip Thẻ Từ Chi Tiết</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
              <span className="text-slate-400 block text-[11px]">Chuẩn công nghệ:</span>
              <span className="font-semibold text-white block">{spec.standardName}</span>
              <span className="text-[11px] text-slate-400 block font-mono">{spec.protocol}</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
              <span className="text-slate-400 block text-[11px]">Tần số & Tầm hoạt động:</span>
              <span className="font-semibold text-white block">{spec.frequencyDisplay}</span>
              <span className="text-[11px] text-emerald-400 block font-medium">
                {spec.frequency === '13.56MHz' ? 'Tầm gần: 0 - 5cm (Chạm mặt lưng máy)' : spec.frequency === 'UHF' ? 'Tầm xa: 3m - 10m (Barrier tự động)' : 'Tầm vừa: 2 - 10cm (Đầu đọc USB)'}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
              <span className="text-slate-400 block text-[11px]">Độ dài mã thẻ (Bit length):</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-emerald-400 text-sm">{spec.bitLength} Bits</span>
                <span className="text-slate-500">({spec.byteLength} Bytes)</span>
              </div>
              <span className="text-[11px] text-slate-400 block">
                {spec.wiegandFormat || 'Chuẩn Wiegand tiêu chuẩn'}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
              <span className="text-slate-400 block text-[11px]">Cấp độ bảo mật & Chống làm giả:</span>
              <div className="flex items-center gap-1.5">
                {spec.securityLevel === 'HIGH' || spec.securityLevel === 'MAX' ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                )}
                <span className="font-semibold text-white">{spec.securityRating}</span>
              </div>
              <span className="text-[11px] text-slate-400 block">
                {spec.canClone ? '⚠️ Có thể copy bằng thẻ trắng T5577' : '🔒 Khó sao chép, chống clone UID'}
              </span>
            </div>
          </div>
        </div>

        {/* Decoded Formats Comparison */}
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300 flex items-center gap-1.5">
              <Key className="w-4 h-4 text-amber-400" />
              <span>Các Định Dạng Mã Thẻ Đọc Được (Phục Vụ Tích Hợp)</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
            <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80">
              <div className="text-[10px] text-slate-500">MÃ HEX RAW (CHUẨN):</div>
              <div className="text-emerald-400 font-bold truncate mt-0.5">{spec.rawHex}</div>
              <button 
                onClick={() => handleCopy(spec.rawHex, 'hex')}
                className="mt-1 text-[10px] text-slate-400 hover:text-white flex items-center gap-1"
              >
                {copiedKey === 'hex' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'hex' ? 'Đã sao chép' : 'Sao chép'}</span>
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80">
              <div className="text-[10px] text-slate-500">MÃ THẬP PHÂN (10-DIGIT):</div>
              <div className="text-white font-bold truncate mt-0.5">{spec.decimalCode}</div>
              <button 
                onClick={() => handleCopy(spec.decimalCode, 'dec')}
                className="mt-1 text-[10px] text-slate-400 hover:text-white flex items-center gap-1"
              >
                {copiedKey === 'dec' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'dec' ? 'Đã sao chép' : 'Sao chép'}</span>
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80">
              <div className="text-[10px] text-slate-500">REVERSE HEX (LITTLE-ENDIAN):</div>
              <div className="text-indigo-400 font-bold truncate mt-0.5">{spec.reverseHex}</div>
              <button 
                onClick={() => handleCopy(spec.reverseHex, 'rev')}
                className="mt-1 text-[10px] text-slate-400 hover:text-white flex items-center gap-1"
              >
                {copiedKey === 'rev' ? <Check className="w-3 h-3 text-indigo-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'rev' ? 'Đã sao chép' : 'Sao chép'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Custom Encryption Section */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-950 via-slate-950 to-emerald-950/30 border border-emerald-500/30 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-emerald-400" />
              <span>Mã Hóa Mã Thẻ Tùy Chỉnh (Custom Encryption Engine)</span>
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
              Thuật toán: {encConfig.algorithm}
            </span>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Mã thẻ được tự động mã hóa bằng khóa bảo mật riêng của bãi giữ xe trước khi lưu trữ hoặc truyền qua đám mây để ngăn chặn lộ số thẻ gốc.
          </p>

          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-500 uppercase block">TOKEN ĐÃ MÃ HÓA (ENCRYPTED UID):</span>
              <span className="font-mono text-emerald-400 font-bold text-xs select-all">{encryptedUid}</span>
            </div>
            <button
              onClick={() => handleCopy(encryptedUid, 'enc')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 transition"
            >
              {copiedKey === 'enc' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'enc' ? 'Đã chép' : 'Sao chép'}</span>
            </button>
          </div>
        </div>

        {/* Close button */}
        <div className="pt-2">
          <button
            onClick={onClose}
            className="w-full py-3 bg-slate-800 hover:bg-slate-750 text-white font-semibold text-xs sm:text-sm rounded-xl transition"
          >
            Đóng bảng thông số
          </button>
        </div>
      </div>
    </div>
  );
};
