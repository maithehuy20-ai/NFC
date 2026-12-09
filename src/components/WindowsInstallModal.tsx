import React, { useState } from 'react';
import { NFCCardRecord } from '../types/nfc';
import { 
  downloadWindowsOfflineZip, 
  downloadDataCsv, 
  downloadDataSql 
} from '../utils/windowsExporter';
import { feedback } from '../utils/feedback';
import { 
  Monitor, 
  Download, 
  CheckCircle2, 
  X, 
  Terminal, 
  Usb, 
  FolderArchive, 
  FileSpreadsheet,
  Database,
  Code2,
  WifiOff,
  ExternalLink,
  Info,
  Cpu
} from 'lucide-react';

interface WindowsInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  cards?: NFCCardRecord[];
}

export const WindowsInstallModal: React.FC<WindowsInstallModalProps> = ({
  isOpen,
  onClose,
  cards = []
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  if (!isOpen) return null;

  const handleDownloadZip = async () => {
    setIsExporting(true);
    feedback.playTapSound();
    try {
      await downloadWindowsOfflineZip(cards);
      setDownloadSuccess(true);
      feedback.notifySuccess();
      setTimeout(() => setDownloadSuccess(false), 4000);
    } catch (err: any) {
      alert('Lỗi tạo gói cài đặt Windows: ' + (err?.message || String(err)));
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadCsv = () => {
    feedback.playTapSound();
    downloadDataCsv(cards);
  };

  const handleDownloadSql = () => {
    feedback.playTapSound();
    downloadDataSql(cards);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-5 sm:p-6 text-slate-100 shadow-2xl space-y-5 my-auto max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-500/20 via-sky-500/20 to-blue-500/20 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                <span>Xuất Gói Ứng Dụng Windows 100% Offline</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                  Không cần Internet
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Kèm thư mục Data/ chứa CSV và SQL để lập trình viên sửa dữ liệu trực tiếp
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

        {/* Primary Download Card */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-indigo-950/70 via-slate-900 to-sky-950/70 border border-indigo-500/40 space-y-4 shadow-xl">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <FolderArchive className="w-5 h-5 text-indigo-400 shrink-0" />
              <span className="font-bold text-sm sm:text-base text-white">
                Trọn Bộ Gói Cài Đặt Windows Offline + Thư Mục Data (.ZIP)
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Giải nén và chạy trực tiếp bằng <strong>Chay-NFC-Parking-Offline.bat</strong>. Ứng dụng hoạt động 100% offline không cần mạng, tự động nhận đầu đọc thẻ USB RFID/NFC, kèm thư mục <strong>Data/</strong> chứa sẵn <strong>{cards.length} thẻ xe</strong> dạng CSV và SQL.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={isExporting}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-sky-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 active:scale-95 transition disabled:opacity-50"
          >
            {isExporting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Đang nén trọn bộ gói Windows + Data...</span>
              </>
            ) : downloadSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>Đã Tải Thành Công Gói Cài Đặt (.ZIP)!</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>TẢI TRỌN BỘ GÓI CÀI ĐẶT WINDOWS (.ZIP)</span>
              </>
            )}
          </button>
        </div>

        {/* Dedicated DATA/ Directory Section for Developers & Technical Operators */}
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2 font-bold text-xs uppercase text-amber-400">
              <Code2 className="w-4 h-4" />
              <span>Thư Mục Dữ Liệu "Data/" Dành Cho Lập Trình Viên &amp; Kỹ Thuật</span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">{cards.length} thẻ xe</span>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Trong gói cài đặt có sẵn thư mục <strong>Data/</strong>. Bạn có thể mở chỉnh sửa trực tiếp bằng Microsoft Excel hoặc nạp file SQL vào cơ sở dữ liệu:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Download CSV button */}
            <button
              onClick={handleDownloadCsv}
              className="p-3 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-emerald-500/50 text-left transition active:scale-95 flex items-start gap-2.5 group"
            >
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-xs text-white group-hover:text-emerald-400 transition truncate">
                  Tải Data/Danh_Sach_The_Xe.csv
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Định dạng UTF-8 có BOM, mở trực tiếp bằng Microsoft Excel
                </div>
              </div>
            </button>

            {/* Download SQL button */}
            <button
              onClick={handleDownloadSql}
              className="p-3 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-sky-500/50 text-left transition active:scale-95 flex items-start gap-2.5 group"
            >
              <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 border border-sky-500/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                <Database className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-xs text-white group-hover:text-sky-400 transition truncate">
                  Tải Data/Du_Lieu_The_Xe.sql
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Chứa lệnh CREATE TABLE, INDEX và INSERT cho SQLite / MySQL
                </div>
              </div>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px] text-slate-300 space-y-1">
            <div className="font-semibold text-amber-300 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5" />
              <span>Cách sửa dữ liệu và cập nhật ngay vào phần mềm Windows:</span>
            </div>
            <ol className="list-decimal pl-5 space-y-0.5 text-slate-400">
              <li>Mở file <code>Data/Danh_Sach_The_Xe.csv</code> bằng Excel, thêm bớt xe rồi bấm <strong>Ctrl+S</strong> để lưu.</li>
              <li>Mở phần mềm bằng <code>Chay-NFC-Parking-Offline.bat</code>, bấm nút <strong>"📂 Nạp File Data CSV"</strong> ở góc trên bên phải.</li>
              <li>Hệ thống sẽ cập nhật ngay lập tức vào bộ nhớ Offline của máy mà không cần cài đặt lại!</li>
            </ol>
          </div>
        </div>

        {/* 3 Ways to Run & USB Reader Guide */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Terminal className="w-4 h-4 text-emerald-400" />
            <span>Hướng Dẫn Chạy &amp; Kết Nối Mọi Đầu Đọc Thẻ NFC / RFID USB</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
              <div className="font-bold text-white flex items-center gap-1.5">
                <WifiOff className="w-3.5 h-3.5 text-sky-400" />
                <span>1. Khởi chạy 100% Offline (Localhost :8088):</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Nhấp đúp chuột vào <code className="text-emerald-400">Chay-NFC-Parking-Offline.bat</code>. Phần mềm tự động khởi động máy chủ an toàn cục bộ, mở Edge/Chrome ở chế độ App Kiosk và kích hoạt toàn bộ WebHID / WebNFC.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
              <div className="font-bold text-white flex items-center gap-1.5">
                <Usb className="w-3.5 h-3.5 text-emerald-400" />
                <span>2. Đầu đọc USB Giả Lập Bàn Phím (Wedge):</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Các đầu đọc Sycreader, R60D, R20C, EM4100 125KHz/13.56MHz cắm vào là chạy. Hệ thống tích hợp bộ tự động chuyển đổi mã 10 số sang Hex UID và khớp biển số ngay lập tức!
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 sm:col-span-2">
              <div className="font-bold text-white flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                <span>3. Đầu đọc thông minh ACS ACR122U / ACR1252U (PC/SC &amp; WebHID):</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Có sẵn 2 cách kết nối trong bộ cài:
                <br />• <strong>Cách 1:</strong> Bấm nút <code>🔌 Kết Nối</code> ở mục ACR122U ngay trên giao diện web (chuẩn WebHID).
                <br />• <strong>Cách 2 (Khuyên dùng):</strong> Nhấp đúp chuột vào file <code className="text-sky-300">Ket-Noi-Dau-Doc-ACR122U.bat</code>. Windows sẽ tự động kết nối qua <code>winscard.dll</code>, phát tiếng bíp và tự động truyền mã UID vào phần mềm khi quẹt thẻ!
              </p>
            </div>
          </div>
        </div>

        {/* Close Button */}
        <div className="pt-1">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-white font-semibold text-xs transition"
          >
            Đóng cửa sổ
          </button>
        </div>
      </div>
    </div>
  );
};
