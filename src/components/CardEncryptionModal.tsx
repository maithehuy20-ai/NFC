import React, { useState } from 'react';
import { CardEncryptionConfig, EncryptionAlgorithm } from '../types/nfc';
import { 
  getStoredEncryptionConfig, 
  saveStoredEncryptionConfig, 
  encryptCardUid, 
  decryptCardUid 
} from '../utils/cardEncryption';
import { feedback } from '../utils/feedback';
import { 
  ShieldCheck, 
  Lock, 
  Key, 
  Eye, 
  EyeOff, 
  Check, 
  Copy, 
  RefreshCw, 
  X, 
  Sparkles,
  Zap
} from 'lucide-react';

interface CardEncryptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigSaved?: (cfg: CardEncryptionConfig) => void;
}

export const CardEncryptionModal: React.FC<CardEncryptionModalProps> = ({
  isOpen,
  onClose,
  onConfigSaved
}) => {
  const [config, setConfig] = useState<CardEncryptionConfig>(() => getStoredEncryptionConfig());
  const [showKey, setShowKey] = useState(false);
  const [testInput, setTestInput] = useState('E2801191');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const testEncrypted = encryptCardUid(testInput, config);
  const testDecrypted = decryptCardUid(testEncrypted, config);

  const handleSave = () => {
    feedback.playTapSound();
    saveStoredEncryptionConfig(config);
    if (onConfigSaved) {
      onConfigSaved(config);
    }
    setSavedSuccess(true);
    feedback.notifySuccess();
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1200);
  };

  const handleCopy = (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-5 sm:p-6 text-slate-100 shadow-2xl space-y-5 my-auto max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white">Cấu Hình Mã Hóa Mã Thẻ Tùy Chỉnh</h3>
              <p className="text-xs text-slate-400">Thiết lập thuật toán, khóa bảo mật bí mật (Secret Key) và Salt riêng của bãi xe</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Master Switch */}
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="font-bold text-xs sm:text-sm text-white flex items-center gap-2">
              <span>Kích hoạt mã hóa bảo mật mã thẻ từ</span>
              {config.enabled && (
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/30">
                  Đang bật
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400">
              Tự động mã hóa UID thô trước khi lưu trữ đám mây và xuất báo cáo
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConfig({ ...config, enabled: !config.enabled })}
            className={`w-12 h-6 rounded-full transition-colors relative p-0.5 ${
              config.enabled ? 'bg-emerald-600' : 'bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                config.enabled ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Form Controls */}
        <div className="space-y-4">
          {/* Algorithm selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 block">
              1. Lựa chọn thuật toán mã hóa (Encryption Algorithm):
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {[
                {
                  id: 'AES_128',
                  name: 'AES-128 Block Cipher',
                  badge: '2 Chiều (Khuyên Dùng)',
                  desc: 'Mã hóa có khóa bí mật, có thể giải mã lại khi cần đối soát.'
                },
                {
                  id: 'HMAC_SHA256',
                  name: 'HMAC-SHA256 Token',
                  badge: 'Chống Giả Mạo',
                  desc: 'Tạo chữ ký số băm kèm Salt bãi xe không thể làm giả.'
                },
                {
                  id: 'SHA256',
                  name: 'SHA-256 One-Way Hash',
                  badge: '1 Chiều An Toàn',
                  desc: 'Băm tuyệt đối, không thể truy ngược lại số thẻ gốc.'
                },
                {
                  id: 'WIEGAND_MASK',
                  name: 'Wiegand Privacy Masking',
                  badge: 'Ẩn Số Giữa',
                  desc: 'Ẩn ký tự ở giữa (VD: E280****91) phục vụ hiển thị màn hình.'
                }
              ].map((algo) => (
                <button
                  key={algo.id}
                  type="button"
                  onClick={() => setConfig({ ...config, algorithm: algo.id as EncryptionAlgorithm })}
                  className={`p-3 rounded-2xl border text-left transition ${
                    config.algorithm === algo.id
                      ? 'bg-emerald-950/50 border-emerald-500 text-white shadow-md shadow-emerald-950/50'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-xs">
                    <span>{algo.name}</span>
                    <span className="text-[9px] bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded text-emerald-400">
                      {algo.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-snug">{algo.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Secret Key input */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
              <span>2. Khóa bảo mật bí mật (Secret Encryption Key):</span>
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="text-[11px] text-emerald-400 hover:underline flex items-center gap-1"
              >
                {showKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showKey ? 'Ẩn khóa' : 'Xem khóa'}</span>
              </button>
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={config.secretKey}
                onChange={(e) => setConfig({ ...config, secretKey: e.target.value })}
                placeholder="Nhập chuỗi khóa bí mật của bãi xe..."
                className="w-full pl-3.5 pr-20 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs sm:text-sm text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setConfig({ ...config, secretKey: 'PARKING-' + Math.random().toString(36).substring(2, 10).toUpperCase() })}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold flex items-center gap-1"
                title="Tạo khóa ngẫu nhiên an toàn"
              >
                <RefreshCw className="w-3 h-3 text-emerald-400" />
                <span>Sinh khóa</span>
              </button>
            </div>
          </div>

          {/* Salt & Prefix in 2 columns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">
                3. Muối bảo mật (Custom Salt):
              </label>
              <input
                type="text"
                value={config.salt}
                onChange={(e) => setConfig({ ...config, salt: e.target.value })}
                placeholder="VD: BXP_SALT_998"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">
                4. Tiền tố Token (Prefix):
              </label>
              <input
                type="text"
                value={config.customPrefix}
                onChange={(e) => setConfig({ ...config, customPrefix: e.target.value })}
                placeholder="VD: ENC_ hoặc PARK_"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Live Test Sandbox */}
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Kiểm Tra Thử Nghiệm Trực Tiếp (Live Sandbox)</span>
            </span>
            <span className="text-[10px] text-slate-500">Xem trước kết quả tức thì</span>
          </div>

          <div className="space-y-2">
            <div>
              <span className="text-[10px] text-slate-400 block mb-1">Nhập mã thẻ từ thử nghiệm:</span>
              <input
                type="text"
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                placeholder="Nhập mã UID..."
                className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 font-mono text-white text-xs"
              />
            </div>

            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-400">KẾT QUẢ MÃ HÓA TOKEN:</span>
                <button
                  type="button"
                  onClick={() => handleCopy(testEncrypted)}
                  className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Đã sao chép' : 'Sao chép'}</span>
                </button>
              </div>
              <div className="font-mono text-emerald-400 font-bold text-xs select-all break-all">
                {testEncrypted}
              </div>

              {testDecrypted && (
                <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800 flex items-center justify-between">
                  <span>Khả năng giải mã về UID gốc:</span>
                  <span className="text-emerald-400 font-mono font-bold">Thành công ({testDecrypted})</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 active:scale-95 transition flex items-center gap-1.5"
          >
            {savedSuccess ? <Check className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            <span>{savedSuccess ? 'Đã Lưu Cấu Hình!' : 'Lưu & Áp Dụng Ngay'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
