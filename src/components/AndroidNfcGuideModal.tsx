import React, { useState } from 'react';
import { 
  Smartphone, 
  Radio, 
  X, 
  CheckCircle2, 
  Monitor, 
  Zap, 
  Cpu
} from 'lucide-react';
import { isAndroidDevice } from '../utils/webNfc';

interface AndroidNfcGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  isNfcSupported: boolean;
}

export const AndroidNfcGuideModal: React.FC<AndroidNfcGuideModalProps> = ({
  isOpen,
  onClose,
  isNfcSupported
}) => {
  const isAndroid = isAndroidDevice();

  const [activeTab, setActiveTab] = useState<'android' | 'pc'>(() => {
    if (isAndroid) return 'android';
    return 'pc';
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-5 sm:p-6 text-slate-100 shadow-2xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Radio className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-white">Hướng Dẫn Quét Thẻ & Cài Đặt</h3>
              <p className="text-xs text-slate-400">Tối ưu cho Điện thoại Android và Máy tính PC Trạm Kiểm Soát</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Platform Selector Tabs */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950/60 rounded-2xl border border-slate-800 mt-3 sm:mt-4 shrink-0">
          <button
            onClick={() => setActiveTab('android')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition ${
              activeTab === 'android'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>Điện Thoại Android</span>
            {isAndroid && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
          </button>

          <button
            onClick={() => setActiveTab('pc')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition ${
              activeTab === 'pc'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Monitor className="w-4 h-4" />
            <span>Máy Tính PC & Đầu Đọc USB</span>
            {!isAndroid && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
          </button>
        </div>

        {/* Tab Contents (Scrollable) */}
        <div className="mt-4 space-y-4 text-sm overflow-y-auto pr-1 flex-1">
          {/* TAB 1: Android */}
          {activeTab === 'android' && (
            <div className="space-y-3.5">
              <div className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                isNfcSupported 
                  ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-950/40 border-amber-500/30 text-amber-200'
              }`}>
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-xs tracking-wide uppercase">
                    {isNfcSupported ? 'Thiết Bị Hỗ Trợ Web NFC API Chuẩn Android' : 'Cần Trình Duyệt Chrome Trên Android'}
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    {isNfcSupported
                      ? 'Trình duyệt Chrome trên điện thoại Android này đã kích hoạt Web NFC sẵn sàng nhận tín hiệu thẻ từ!'
                      : 'Hãy mở app bằng Google Chrome trên thiết bị Android có chip NFC để quét thẻ vật lý không chạm.'}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/50 flex gap-3">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 font-bold text-xs flex items-center justify-center shrink-0">
                    1
                  </div>
                  <div>
                    <div className="font-semibold text-white text-xs">Bật NFC trên thiết bị Android</div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Vào <strong className="text-slate-200">Cài đặt (Settings)</strong> &gt; <strong className="text-slate-200">Kết nối</strong> &gt; Bật <strong className="text-emerald-400">NFC và thanh toán không tiếp xúc</strong>.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/50 flex gap-3">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 font-bold text-xs flex items-center justify-center shrink-0">
                    2
                  </div>
                  <div>
                    <div className="font-semibold text-white text-xs">Vị trí chạm thẻ từ</div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Áp thẻ phẳng vào giữa mặt lưng hoặc gần cụm camera sau của điện thoại trong 1-2 giây để máy nhận diện.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/50 flex gap-3">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 font-bold text-xs flex items-center justify-center shrink-0">
                    3
                  </div>
                  <div>
                    <div className="font-semibold text-white text-xs">Hỗ trợ 2 tần số: 13.56 MHz &amp; 125 KHz</div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      • <strong>13.56MHz (NFC Mifare):</strong> Quét trực tiếp bằng chip NFC Android.<br />
                      • <strong>125KHz (RFID EM4100):</strong> Nhận diện qua thẻ kép hoặc đầu đọc cắm cổng Type-C OTG.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/50 flex gap-3">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 font-bold text-xs flex items-center justify-center shrink-0">
                    4
                  </div>
                  <div>
                    <div className="font-semibold text-white text-xs">Cài đặt App APK / AAB hoặc PWA</div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Có thể cài đặt trực tiếp dạng PWA qua Chrome hoặc xuất gói cài đặt <strong>AAB</strong> trong Cài Đặt để phân phối lên Google Play Store.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Web PC & USB */}
          {activeTab === 'pc' && (
            <div className="space-y-3.5">
              <div className="p-3.5 rounded-2xl bg-indigo-950/30 border border-indigo-500/30 text-indigo-200">
                <div className="font-semibold text-xs tracking-wide uppercase flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-indigo-400" />
                  <span>Giải Pháp Cho Máy Tính Trạm Bốt Bảo Vệ (Web PC)</span>
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Trên máy tính PC/Laptop, bạn có thể cắm đầu đọc thẻ RFID 125KHz hoặc 13.56MHz qua cổng USB. Ứng dụng tự động bắt phím khi quẹt thẻ (Keyboard Wedge HID)!
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/50 flex gap-3">
                  <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 font-bold text-xs flex items-center justify-center shrink-0">
                    1
                  </div>
                  <div>
                    <div className="font-semibold text-white text-xs">Cắm đầu đọc USB (Không cần driver)</div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Đầu đọc thẻ RFID 125KHz (chuẩn EM4100 / TK4100) hoặc 13.56MHz USB cắm vào máy tính sẽ nhận dạng như bàn phím số.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/50 flex gap-3">
                  <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 font-bold text-xs flex items-center justify-center shrink-0">
                    2
                  </div>
                  <div>
                    <div className="font-semibold text-white text-xs">Tự động nhận diện khi quẹt thẻ</div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Chỉ cần quẹt thẻ trên đầu đọc, hệ thống tự động kiểm tra số thẻ, biển số và ảnh xe mà không cần nhấn chuột hay chọn ô nhập liệu.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/50 flex gap-3">
                  <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 font-bold text-xs flex items-center justify-center shrink-0">
                    3
                  </div>
                  <div>
                    <div className="font-semibold text-white text-xs">Đồng bộ Cloud thời gian thực qua Firestore</div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Dữ liệu quẹt thẻ và nhật ký ra/vào sẽ lập tức đồng bộ thời gian thực giữa máy tính trạm bốt và điện thoại di động Android qua Firestore.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-slate-800 shrink-0">
          <button
            onClick={onClose}
            className="w-full py-2.5 sm:py-3 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs sm:text-sm rounded-xl transition"
          >
            Đã hiểu, tiếp tục
          </button>
        </div>
      </div>
    </div>
  );
};
