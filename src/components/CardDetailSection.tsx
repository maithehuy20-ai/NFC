import React, { useState } from 'react';
import { NFCCardRecord, CardSpecification, ScanLog } from '../types/nfc';
import { analyzeCardIdentifier } from '../utils/cardDetector';
import { encryptCardUid, getStoredEncryptionConfig } from '../utils/cardEncryption';
import { feedback } from '../utils/feedback';
import { 
  Cpu, 
  Radio, 
  ShieldCheck, 
  ShieldAlert, 
  Copy, 
  Check, 
  Lock, 
  Key, 
  Smartphone, 
  Tablet, 
  Zap, 
  Layers, 
  Info,
  ChevronDown,
  ChevronUp,
  Sparkles,
  History,
  Clock
} from 'lucide-react';

interface CardDetailSectionProps {
  card: NFCCardRecord;
  scannedUid?: string | null;
  onOpenEncryptionSettings?: () => void;
  cardLogs?: ScanLog[];
  className?: string;
  collapsible?: boolean;
  defaultExpanded?: boolean;
}

export const CardDetailSection: React.FC<CardDetailSectionProps> = ({
  card,
  scannedUid,
  onOpenEncryptionSettings,
  cardLogs = [],
  className = '',
  collapsible = true,
  defaultExpanded = true
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const effectiveUid = scannedUid || card.cardUid;
  const spec: CardSpecification = analyzeCardIdentifier(effectiveUid, card.frequency);
  const encConfig = getStoredEncryptionConfig();
  const encryptedUid = card.encryptedUid || encryptCardUid(effectiveUid, encConfig);

  const thisCardLogs = cardLogs.filter(
    (l) =>
      l.cardUid.toLowerCase() === effectiveUid.toLowerCase() ||
      l.cardNumber.toLowerCase() === card.cardNumber.toLowerCase() ||
      l.licensePlate.toLowerCase() === card.licensePlate.toLowerCase()
  );

  const handleCopy = (text: string, keyName: string) => {
    feedback.playTapSound();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(keyName);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const getFreqTheme = () => {
    switch (spec.frequency) {
      case '13.56MHz':
        return {
          gradient: 'from-emerald-500/20 via-teal-950/40 to-slate-900',
          border: 'border-emerald-500/30',
          badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
          accent: 'text-emerald-400',
          chipBg: 'from-emerald-600 via-teal-700 to-slate-950',
          chipGlow: 'shadow-emerald-500/20',
          tag: '13.56 MHz (NFC)'
        };
      case '125KHz':
        return {
          gradient: 'from-sky-500/20 via-blue-950/40 to-slate-900',
          border: 'border-sky-500/30',
          badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
          accent: 'text-sky-400',
          chipBg: 'from-blue-600 via-indigo-800 to-slate-950',
          chipGlow: 'shadow-sky-500/20',
          tag: '125 KHz (RFID)'
        };
      case 'DUAL':
        return {
          gradient: 'from-purple-500/20 via-indigo-950/40 to-slate-900',
          border: 'border-purple-500/30',
          badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
          accent: 'text-purple-400',
          chipBg: 'from-purple-600 via-indigo-800 to-slate-950',
          chipGlow: 'shadow-purple-500/20',
          tag: 'KÉP (13.56M + 125K)'
        };
      case 'UHF':
        return {
          gradient: 'from-amber-500/20 via-orange-950/40 to-slate-900',
          border: 'border-amber-500/30',
          badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
          accent: 'text-amber-400',
          chipBg: 'from-amber-600 via-orange-800 to-slate-950',
          chipGlow: 'shadow-amber-500/20',
          tag: 'UHF 860-960 MHz'
        };
      default:
        return {
          gradient: 'from-emerald-500/20 via-teal-950/40 to-slate-900',
          border: 'border-emerald-500/30',
          badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
          accent: 'text-emerald-400',
          chipBg: 'from-emerald-600 via-teal-700 to-slate-950',
          chipGlow: 'shadow-emerald-500/20',
          tag: 'NFC TIÊU CHUẨN'
        };
    }
  };

  const theme = getFreqTheme();

  return (
    <div className={`rounded-3xl bg-slate-900 border ${theme.border} p-4 sm:p-5 shadow-xl transition-all ${className}`}>
      {/* Header bar with touch device badges */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
            <Cpu className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <span>Chi Tiết Kỹ Thuật Thẻ Từ</span>
              </h4>
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${theme.badge}`}>
                {theme.tag}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
              <Smartphone className="w-3 h-3 text-emerald-400" />
              <span>Điện thoại</span>
              <span>&amp;</span>
              <Tablet className="w-3 h-3 text-sky-400" />
              <span>Máy tính bảng</span>
              <span>· Nhận diện cấu trúc chip &amp; thông số</span>
            </p>
          </div>
        </div>

        {collapsible && (
          <button
            onClick={() => {
              feedback.playTapSound();
              setIsExpanded(!isExpanded);
            }}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-white transition flex items-center gap-1 text-xs"
            title={isExpanded ? 'Thu gọn chi tiết' : 'Mở rộng chi tiết thẻ từ'}
          >
            <span className="hidden sm:inline text-[11px]">{isExpanded ? 'Thu gọn' : 'Chi tiết'}</span>
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        )}
      </div>

      {isExpanded && (
        <div className="pt-4 space-y-4 animate-in fade-in duration-200">
          {/* Visual Mini 3D Card Simulation for Mobile & Tablet */}
          <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${theme.chipBg} p-4 sm:p-5 text-white shadow-xl border ${theme.border}`}>
            {/* Background radio wave aesthetics */}
            <div className="absolute -right-6 -bottom-6 w-36 h-36 rounded-full border-2 border-white/10 pointer-events-none" />
            <div className="absolute right-8 bottom-8 w-20 h-20 rounded-full border border-white/15 pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.12),transparent_70%)] pointer-events-none" />

            {/* Top row */}
            <div className="flex items-center justify-between relative z-10">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30">
                  <Radio className="w-3.5 h-3.5 text-white animate-pulse" />
                </div>
                <div>
                  <div className="text-[9px] font-mono tracking-widest uppercase text-white/75">SMART NFC / RFID CHIP</div>
                  <div className="text-xs sm:text-sm font-extrabold">{spec.standardName}</div>
                </div>
              </div>

              <div className="text-right">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  card.status === 'ACTIVE' 
                    ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/40' 
                    : 'bg-rose-500/30 text-rose-200 border border-rose-400/40'
                }`}>
                  {card.status === 'ACTIVE' ? 'HIỆU LỰC' : 'KHÓA'}
                </span>
              </div>
            </div>

            {/* Middle: Golden chip contact & UID */}
            <div className="my-3.5 relative z-10 flex items-center gap-3">
              <div className="w-10 h-7 rounded-md bg-amber-400 border border-amber-300 shadow-md flex items-center justify-center relative overflow-hidden shrink-0">
                <div className="w-full h-0.5 bg-amber-600/70 my-0.5" />
                <div className="w-0.5 h-full bg-amber-600/70 mx-1 absolute" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-mono text-white/75 uppercase">MÃ SỐ THẺ TỪ (HARDWARE UID):</div>
                <div className="text-base sm:text-lg font-mono font-black text-white tracking-wider select-all truncate">
                  {effectiveUid}
                </div>
              </div>
            </div>

            {/* Bottom info row */}
            <div className="pt-2 border-t border-white/15 flex items-center justify-between text-[11px] relative z-10 text-white/90">
              <div>
                <span className="text-white/70">Biển số: </span>
                <strong className="font-mono text-white">{card.licensePlate}</strong>
              </div>
              <div>
                <span className="text-white/70">Số thẻ: </span>
                <strong className="font-mono text-white">{card.cardNumber}</strong>
              </div>
              <div className="hidden sm:block">
                <span className="text-white/70">Giao thức: </span>
                <span className="font-mono">{spec.protocol}</span>
              </div>
            </div>
          </div>

          {/* Technical Specifications Grid (Touch-friendly 2 or 4 cols) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {/* Chuẩn chip */}
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Chuẩn Loại Thẻ:</span>
              <div className="font-bold text-white mt-1 truncate" title={spec.standardName}>
                {spec.standardName.split('(')[0]}
              </div>
              <span className="text-[10px] text-emerald-400 font-mono mt-0.5 block truncate">
                {spec.standard}
              </span>
            </div>

            {/* Tần số sóng */}
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Tần Số Hoạt Động:</span>
              <div className="font-bold font-mono text-white mt-1">
                {spec.frequency}
              </div>
              <span className="text-[10px] text-slate-400 truncate block mt-0.5">
                {spec.frequencyDisplay.split('(')[1]?.replace(')', '') || spec.frequencyDisplay}
              </span>
            </div>

            {/* Độ dài mã */}
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Độ Dài Bit / Byte:</span>
              <div className="font-bold font-mono text-emerald-400 mt-1">
                {spec.bitLength} Bits
              </div>
              <span className="text-[10px] text-slate-400 font-mono mt-0.5 block">
                {spec.byteLength} Bytes ({spec.byteLength * 2} Hex chars)
              </span>
            </div>

            {/* Mức bảo mật */}
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Mức Bảo Mật:</span>
              <div className="flex items-center gap-1 font-bold text-white mt-1">
                {spec.securityLevel === 'MAX' || spec.securityLevel === 'HIGH' ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span>{spec.securityLevel}</span>
              </div>
              <span className="text-[10px] text-slate-400 truncate block mt-0.5">
                {spec.securityRating}
              </span>
            </div>
          </div>

          {/* Wiegand, Anti-cloning & Application note */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {/* Wiegand calculation */}
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 text-[10px] uppercase font-semibold flex items-center gap-1">
                  <Layers className="w-3 h-3 text-indigo-400" />
                  <span>Mã Wiegand 26 / 34 Đầu Đọc Bãi Xe:</span>
                </span>
                <span className="text-[10px] text-indigo-300 font-mono">
                  {spec.wiegandFormat ? 'Khớp Wiegand' : 'Tiêu chuẩn'}
                </span>
              </div>
              <div className="font-mono text-white font-medium text-[11px] truncate select-all">
                {spec.wiegandFormat || `Wiegand-26 [Trạm: ${spec.facilityCode ?? 'N/A'}, Mã: ${spec.cardIdDec ?? 'N/A'}]`}
              </div>
              {spec.facilityCode !== undefined && spec.cardIdDec !== undefined && (
                <div className="text-[10px] text-slate-400">
                  Mã trạm (Facility): <strong className="text-slate-200">{spec.facilityCode}</strong> · Số thẻ (Card ID): <strong className="text-slate-200">{spec.cardIdDec}</strong>
                </div>
              )}
            </div>

            {/* Anti-cloning & Usage */}
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 text-[10px] uppercase font-semibold flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-400" />
                  <span>Khả Năng Chống Sao Chép Thẻ:</span>
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  spec.canClone ? 'bg-amber-500/10 text-amber-400' : 'bg-emerald-500/10 text-emerald-400'
                }`}>
                  {spec.canClone ? 'Có thể nhân bản' : 'Chống sao chép tốt'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {spec.recommendedUse}
              </p>
            </div>
          </div>

          {/* Hardware Decoded Formats (Hex, Decimal, Reverse-Hex, Encrypted Token) */}
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                <span>Giải Mã Đa Định Dạng Đầu Đọc (Mobile &amp; PC)</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">Bấm sao chép</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {/* Raw Hex */}
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80 flex items-center justify-between">
                <div className="min-w-0 pr-2">
                  <span className="text-slate-500 text-[9px] uppercase font-mono block">MÃ HEX CHUẨN (BIG-ENDIAN):</span>
                  <span className="font-mono font-bold text-emerald-400 truncate block select-all">
                    {spec.rawHex || effectiveUid}
                  </span>
                </div>
                <button
                  onClick={() => handleCopy(spec.rawHex || effectiveUid, 'rawHex')}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition active:scale-95 shrink-0"
                  title="Sao chép mã Hex"
                >
                  {copiedKey === 'rawHex' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Decimal 10-digit */}
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80 flex items-center justify-between">
                <div className="min-w-0 pr-2">
                  <span className="text-slate-500 text-[9px] uppercase font-mono block">MÃ THẬP PHÂN 10 SỐ (USB 8H10D):</span>
                  <span className="font-mono font-bold text-sky-400 truncate block select-all">
                    {spec.decimalCode}
                  </span>
                </div>
                <button
                  onClick={() => handleCopy(spec.decimalCode, 'dec')}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition active:scale-95 shrink-0"
                  title="Sao chép số thập phân"
                >
                  {copiedKey === 'dec' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Reverse Hex */}
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80 flex items-center justify-between">
                <div className="min-w-0 pr-2">
                  <span className="text-slate-500 text-[9px] uppercase font-mono block">MÃ ĐẢO BYTE (LITTLE-ENDIAN):</span>
                  <span className="font-mono font-bold text-purple-300 truncate block select-all">
                    {spec.reverseHex}
                  </span>
                </div>
                <button
                  onClick={() => handleCopy(spec.reverseHex, 'revHex')}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition active:scale-95 shrink-0"
                  title="Sao chép mã Little-Endian"
                >
                  {copiedKey === 'revHex' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Encrypted Token */}
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80 flex items-center justify-between">
                <div className="min-w-0 pr-2">
                  <span className="text-slate-500 text-[9px] uppercase font-mono block flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5 text-emerald-400" />
                    <span>MÃ HÓA BẢO MẬT ({encConfig.algorithm}):</span>
                  </span>
                  <span className="font-mono font-bold text-teal-300 truncate block select-all">
                    {encryptedUid}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleCopy(encryptedUid, 'encUid')}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition active:scale-95"
                    title="Sao chép mã đã mã hóa"
                  >
                    {copiedKey === 'encUid' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  {onOpenEncryptionSettings && (
                    <button
                      onClick={onOpenEncryptionSettings}
                      className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-emerald-400 transition active:scale-95"
                      title="Cấu hình thuật toán mã hóa"
                    >
                      <Key className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Lịch sử đã kiểm tra của riêng thẻ này */}
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-indigo-400" />
                <span>Lịch Sử Kiểm Tra Của Thẻ Này ({thisCardLogs.length} lượt)</span>
              </span>
              {thisCardLogs.length > 0 && (
                <span className="text-[10px] text-slate-400 font-mono">
                  Gần nhất: {new Date(thisCardLogs[0].timestamp).toLocaleTimeString('vi-VN')}
                </span>
              )}
            </div>

            {thisCardLogs.length === 0 ? (
              <div className="text-[11px] text-slate-500 py-1 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-600" />
                <span>Thẻ này chưa có lượt kiểm tra nào được ghi nhận trong phiên làm việc.</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                {thisCardLogs.slice(0, 4).map((l) => (
                  <div
                    key={l.id}
                    className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          l.action === 'INSPECT'
                            ? 'bg-purple-500/20 text-purple-300'
                            : l.action === 'CHECK_IN'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-blue-500/20 text-blue-300'
                        }`}
                      >
                        {l.action === 'INSPECT' ? 'KIỂM TRA' : l.action === 'CHECK_IN' ? 'VÀO BÃI' : 'RA BÃI'}
                      </span>
                      <span className="font-mono text-white text-[11px] truncate font-bold">
                        {l.licensePlate}
                      </span>
                      {l.vehicleModel && (
                        <span className="text-slate-400 text-[10px] truncate hidden sm:inline">
                          ({l.vehicleModel})
                        </span>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-mono text-[10px] text-slate-300 block">
                        {new Date(l.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                      <span className="text-[9px] text-slate-500 block">
                        {new Date(l.timestamp).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
