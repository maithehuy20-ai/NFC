import React, { useState } from 'react';
import { feedback } from '../utils/feedback';
import { isWebNfcSupported, isAndroidDevice, getDevicePlatform } from '../utils/webNfc';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { 
  Volume2, 
  VolumeX, 
  Vibrate, 
  Smartphone, 
  Download, 
  Upload,
  RotateCcw, 
  HelpCircle,
  Radio,
  FileSpreadsheet,
  RefreshCw,
  Monitor,
  Package,
  Lock,
  Key,
  ShieldCheck,
  Cpu,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X
} from 'lucide-react';
import { downloadCardsCsvTemplate } from '../utils/csvHelper';
import { googleDriveSync, GoogleDriveSyncConfig } from '../services/googleDriveService';
import { CloudSyncStatus } from '../services/cloudSyncService';
import { getStoredEncryptionConfig } from '../utils/cardEncryption';

interface SettingsViewProps {
  onResetData: () => void;
  onDeleteAllCards?: () => Promise<number | void> | void;
  onOpenGuide: () => void;
  onExportCsv: () => void;
  onExportExcel?: () => void;
  onImportClick: () => void;
  syncStatus?: {
    isSynced: boolean;
    isSyncing: boolean;
    lastSyncTime: Date | null;
    error: string | null;
  };
  onForceSync?: () => Promise<void>;
  cardsCount?: number;
  onOpenDriveSync?: () => void;
  onOpenGooglePlay?: () => void;
  onOpenWindowsInstall?: () => void;
  onOpenEncryption?: () => void;
  cloudSyncStatus?: CloudSyncStatus;
  onForceCloudSync?: () => Promise<number | void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ 
  onResetData,
  onDeleteAllCards,
  onOpenGuide,
  onExportCsv,
  onExportExcel,
  onImportClick,
  syncStatus,
  onForceSync,
  cardsCount = 0,
  onOpenDriveSync,
  onOpenGooglePlay,
  onOpenWindowsInstall,
  onOpenEncryption,
  cloudSyncStatus,
  onForceCloudSync
}) => {
  const [sound, setSound] = useState(feedback.soundEnabled);
  const [vibration, setVibration] = useState(feedback.vibrationEnabled);
  const [isDriveSyncing, setIsDriveSyncing] = useState(false);
  const [driveConfig, setDriveConfig] = useState<GoogleDriveSyncConfig>(googleDriveSync.getConfig());
  const [encConfig, setEncConfig] = useState(getStoredEncryptionConfig());
  const [isDeleteAllModalOpen, setIsDeleteAllModalOpen] = useState(false);
  const [confirmDeleteChecked, setConfirmDeleteChecked] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [deleteAllError, setDeleteAllError] = useState<string | null>(null);
  const [dataBannerMsg, setDataBannerMsg] = useState<string | null>(null);
  const { isInstallable, isInstalled, isAndroid, install } = usePWAInstall();

  React.useEffect(() => {
    return googleDriveSync.subscribeConfig((cfg) => {
      setDriveConfig(cfg);
    });
  }, []);

  const nfcSupported = isWebNfcSupported();
  const isAndroidOs = isAndroidDevice();
  const platform = getDevicePlatform();

  const handleToggleSound = () => {
    const next = !sound;
    feedback.soundEnabled = next;
    setSound(next);
    if (next) feedback.playTapSound();
  };

  const handleToggleVibration = () => {
    const next = !vibration;
    feedback.vibrationEnabled = next;
    setVibration(next);
    if (next) feedback.vibrate([100, 50, 100]);
  };

  return (
    <div className="space-y-4 pb-20">
      <div>
        <h2 className="text-lg font-bold text-white">Cài Đặt &amp; Chẩn Đoán Thiết Bị (Android &amp; PC)</h2>
        <p className="text-xs text-slate-400">Tùy biến âm thanh, rung cảm ứng, phần cứng quét thẻ và đồng bộ đám mây đa thiết bị</p>
      </div>

      {/* Firestore Real-Time Cloud Sync Section (Cross-device Android & PC) */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 space-y-3 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
              <Radio className={`w-5 h-5 ${cloudSyncStatus?.isSyncing ? 'animate-pulse' : ''}`} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Đồng Bộ Đám Mây Đa Thiết Bị (Firebase Firestore)</span>
                <span className="flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Realtime Sync
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Tự động đồng bộ tức thời mọi thay đổi thẻ xe và nhật ký quẹt thẻ giữa điện thoại Android và máy tính PC trạm kiểm soát.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            {onForceCloudSync && (
              <button
                onClick={async () => {
                  feedback.playTapSound();
                  try {
                    await onForceCloudSync();
                  } catch (e: any) {
                    alert(e?.message || String(e));
                  }
                }}
                disabled={cloudSyncStatus?.isSyncing}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm active:scale-95 disabled:opacity-40"
                title="Cưỡng chế đồng bộ toàn bộ thẻ lên đám mây"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncStatus?.isSyncing ? 'animate-spin' : ''}`} />
                <span>{cloudSyncStatus?.isSyncing ? 'Đang đồng bộ...' : 'Đồng bộ đám mây ngay'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-slate-400 block text-[11px]">Trạng thái kết nối:</span>
            <span className="font-semibold text-emerald-400 flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Đang kết nối</span>
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-slate-400 block text-[11px]">Thẻ trên đám mây:</span>
            <span className="font-semibold font-mono text-emerald-400 text-sm mt-0.5 block">
              {cardsCount} xe
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-slate-400 block text-[11px]">Thiết bị hỗ trợ:</span>
            <span className="font-semibold text-slate-300 flex items-center gap-1 mt-0.5">
              <span>Android · Máy Tính PC</span>
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-slate-400 block text-[11px]">Cập nhật lần cuối:</span>
            <span className="font-semibold text-slate-300 font-mono text-xs mt-0.5 block truncate">
              {cloudSyncStatus?.lastSyncTime || 'Vừa xong'}
            </span>
          </div>
        </div>
      </div>

      {/* Google Drive & Google Sheets Unified Sync Section */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Đồng Bộ Bãi Xe (Google Drive &amp; Sheets)</span>
                <span className="flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Google Workspace
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Toàn bộ dữ liệu thẻ và xe được đồng bộ trực tiếp từ tệp Google Sheets trên Google Drive của bạn.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button
              onClick={async () => {
                setIsDriveSyncing(true);
                feedback.playTapSound();
                try {
                  await googleDriveSync.syncNow();
                  feedback.notifySuccess();
                } catch (e: any) {
                  alert(e?.message || String(e));
                } finally {
                  setIsDriveSyncing(false);
                }
              }}
              disabled={isDriveSyncing || (!driveConfig.fileId && !driveConfig.sheetUrl)}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition active:scale-95 disabled:opacity-40"
              title="Đồng bộ ngay từ Google Drive"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isDriveSyncing ? 'animate-spin text-emerald-400' : 'text-emerald-400'}`} />
              <span>{isDriveSyncing ? 'Đang tải...' : 'Đồng bộ ngay'}</span>
            </button>

            {onOpenDriveSync && (
              <button
                onClick={() => {
                  feedback.playTapSound();
                  onOpenDriveSync();
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm"
              >
                <span>Cấu hình Drive</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-slate-400 block text-[11px]">Tệp liên kết:</span>
            <span className="font-semibold text-slate-200 truncate block mt-0.5" title={driveConfig.fileName || driveConfig.sheetUrl}>
              {driveConfig.fileName || (driveConfig.sheetUrl ? 'Google Sheet' : 'Chưa liên kết')}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-slate-400 block text-[11px]">Số thẻ hiện tại:</span>
            <span className="font-semibold font-mono text-emerald-400 text-sm mt-0.5 block">
              {cardsCount} xe
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-slate-400 block text-[11px]">Tự động cập nhật:</span>
            <span className="font-semibold text-slate-300 flex items-center gap-1 mt-0.5">
              {driveConfig.autoSyncMinutes > 0 ? `Mỗi ${driveConfig.autoSyncMinutes} phút` : 'Chỉ thủ công'}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-slate-400 block text-[11px]">Cập nhật lần cuối:</span>
            <span className="font-semibold text-slate-300 font-mono text-xs mt-0.5 block truncate">
              {driveConfig.lastSyncTime || 'Chưa thực hiện'}
            </span>
          </div>
        </div>
      </div>

      {/* PWA Install Banner if available */}
      {!isInstalled && (
        <div className="p-5 rounded-3xl border text-white bg-gradient-to-r from-emerald-950/80 to-teal-950/80 border-emerald-500/30">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-emerald-500/20 text-emerald-400">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm">
                  Cài Đặt App Cho Điện Thoại Android &amp; Máy Tính
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Mở toàn màn hình, truy cập offline và quét thẻ NFC nhanh hơn qua icon màn hình chính.
                </p>
              </div>
            </div>
            {isInstallable ? (
              <button
                onClick={() => install()}
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shrink-0 shadow-lg shadow-emerald-500/20 active:scale-95 transition"
              >
                Cài đặt ngay
              </button>
            ) : (
              <button
                onClick={onOpenGuide}
                className="px-3 py-2 rounded-xl bg-slate-800 text-xs text-slate-300 hover:text-white shrink-0"
              >
                Xem cách cài
              </button>
            )}
          </div>
        </div>
      )}

      {/* Google Play Store Publishing Card */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 border border-emerald-500/30 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500/20 via-teal-500/20 to-sky-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Xuất File Cài Đặt AAB (Google Play Store)</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                  Android AAB / TWA
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Tạo gói Android App Bundle (.aab) đã ký chuẩn Google Play, tải mã nguồn Android Studio (.zip) và bộ ảnh 512x512, banner 1024x500.
              </p>
            </div>
          </div>

          {onOpenGooglePlay && (
            <button
              onClick={() => {
                feedback.playTapSound();
                onOpenGooglePlay();
              }}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-lg shadow-emerald-600/20 shrink-0 self-end sm:self-auto active:scale-95"
            >
              <Package className="w-4 h-4" />
              <span>Xuất Gói AAB Ngay</span>
            </button>
          )}
        </div>
      </div>

      {/* Windows Offline Setup Package Section (PC / Laptop bốt bảo vệ) */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-slate-900 via-sky-950/40 to-slate-900 border border-sky-500/30 space-y-3 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Xuất Gói Cài Đặt Offline Cho Windows</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 font-bold border border-sky-500/30">
                  PC / Laptop Kiosk
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Tải file .ZIP chứa script Kiosk Mode tự mở toàn màn hình, shortcut desktop PowerShell, hướng dẫn cắm đầu đọc USB RFID và chạy không cần Internet.
              </p>
            </div>
          </div>

          {onOpenWindowsInstall && (
            <button
              onClick={() => {
                feedback.playTapSound();
                onOpenWindowsInstall();
              }}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-lg shadow-sky-600/20 shrink-0 self-end sm:self-auto active:scale-95"
            >
              <Monitor className="w-4 h-4" />
              <span>Xuất Gói Windows (.zip)</span>
            </button>
          )}
        </div>
      </div>

      {/* Custom Card UID Encryption Section (AES-128 / HMAC / SHA-256 / Wiegand) */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-slate-900 via-emerald-950/30 to-slate-900 border border-emerald-500/30 space-y-3 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Mã Hóa Mã Thẻ Tùy Chỉnh (Custom UID Encryption)</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                  encConfig.enabled 
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' 
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}>
                  {encConfig.enabled ? `ĐANG BẬT: ${encConfig.algorithm}` : 'TẮT MÃ HÓA'}
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Bảo vệ mã UID chống làm giả hoặc sao chép thẻ với thuật toán chuẩn: AES-128 (khôi phục được), HMAC-SHA256, Wiegand Masking, Secret Key &amp; Salt riêng.
              </p>
            </div>
          </div>

          {onOpenEncryption && (
            <button
              onClick={() => {
                feedback.playTapSound();
                onOpenEncryption();
              }}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-emerald-300 border border-emerald-500/30 font-bold text-xs flex items-center justify-center gap-1.5 transition shrink-0 self-end sm:self-auto active:scale-95"
            >
              <Key className="w-4 h-4 text-emerald-400" />
              <span>Cấu Hình Mã Hóa Thẻ</span>
            </button>
          )}
        </div>
      </div>

      {/* Hardware Diagnostics */}
      <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Radio className="w-4 h-4 text-emerald-400" />
          <span>Kiểm Tra Phần Cứng &amp; Giao Thức Quét Thẻ</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800/80 flex items-center justify-between">
            <span className="text-slate-400">Nền tảng thiết bị:</span>
            <span className={`font-semibold ${isAndroidOs ? 'text-emerald-400' : 'text-indigo-400'}`}>
              {isAndroidOs ? 'Android OS' : 'Máy tính PC / Laptop'}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800/80 flex items-center justify-between">
            <span className="text-slate-400">Giao tiếp quét thẻ:</span>
            <span className={`font-semibold ${nfcSupported ? 'text-emerald-400' : 'text-amber-400'}`}>
              {nfcSupported ? 'Web NFC NDEF SẴN SÀNG' : 'Đầu đọc USB / Giả lập'}
            </span>
          </div>
        </div>

        <button
          onClick={onOpenGuide}
          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
        >
          <HelpCircle className="w-3.5 h-3.5 text-emerald-400" />
          <span>Xem cẩm nang hướng dẫn cho Android và Máy tính PC</span>
        </button>
      </div>

      {/* Preferences */}
      <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-white">Tùy Chọn Phản Hồi Khi Quét Thẻ</h3>

        {/* Sound toggle */}
        <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-slate-300">
              {sound ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </div>
            <div>
              <div className="text-xs font-semibold text-white">Âm thanh bíp xác nhận</div>
              <div className="text-[11px] text-slate-400">Phát âm thanh chuẩn bãi giữ xe khi quẹt thành công hoặc cảnh báo</div>
            </div>
          </div>
          <button
            onClick={handleToggleSound}
            className={`w-12 h-6 rounded-full transition-colors relative p-0.5 ${
              sound ? 'bg-emerald-600' : 'bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                sound ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Vibration toggle */}
        <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-slate-300">
              <Vibrate className="w-4 h-4 text-indigo-400" />
            </div>
            <div>
              <div className="text-xs font-semibold text-white">Rung phản hồi xúc giác (Haptic)</div>
              <div className="text-[11px] text-slate-400">Rung nhẹ điện thoại Android khi chip thẻ từ được đọc thành công</div>
            </div>
          </div>
          <button
            onClick={handleToggleVibration}
            className={`w-12 h-6 rounded-full transition-colors relative p-0.5 ${
              vibration ? 'bg-emerald-600' : 'bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                vibration ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Data Management & Backup */}
      <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
          <span>Sao Lưu &amp; Quản Trị Dữ Liệu</span>
        </h3>
        <p className="text-xs text-slate-400">
          Xuất và nhập dữ liệu danh sách xe trong kho thẻ ra file Excel hoặc CSV để quản lý bãi xe, lưu trữ hoặc sao lưu an toàn.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <button
            onClick={() => {
              feedback.playTapSound();
              if (onExportExcel) onExportExcel();
            }}
            className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600/30 to-teal-600/30 hover:from-emerald-600/40 hover:to-teal-600/40 text-emerald-300 border border-emerald-500/40 text-xs font-semibold active:scale-95 transition shadow-sm"
            title="Xuất 2 sheet: Danh sách thẻ xe & Nhật ký quẹt thẻ"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Xuất Excel (.xlsx)</span>
          </button>

          <button
            onClick={() => {
              feedback.playTapSound();
              onExportCsv();
            }}
            className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold active:scale-95 transition"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Xuất CSV (Sao lưu)</span>
          </button>

          <button
            onClick={() => {
              feedback.playTapSound();
              onImportClick();
            }}
            className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold active:scale-95 transition"
          >
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            <span>Nhập CSV (Phục hồi)</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-1 border-t border-slate-800/80 flex-wrap">
          <button
            onClick={() => {
              feedback.playTapSound();
              downloadCardsCsvTemplate();
            }}
            className="flex-1 py-2 px-3 rounded-xl bg-slate-950 border border-slate-800/80 hover:bg-slate-850 text-slate-400 hover:text-slate-200 text-xs transition"
          >
            Tải cấu trúc file CSV mẫu
          </button>

          <button
            onClick={() => {
              if (confirm('Khôi phục danh sách thẻ mẫu mặc định ban đầu?')) {
                feedback.playTapSound();
                onResetData();
                setDataBannerMsg('Đã khôi phục thành công dữ liệu thẻ mẫu!');
                setTimeout(() => setDataBannerMsg(null), 5000);
              }
            }}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-950 border border-slate-800/80 hover:bg-amber-950/30 text-slate-400 hover:text-amber-300 text-xs transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục mẫu gốc</span>
          </button>

          {onDeleteAllCards && (
            <button
              onClick={() => {
                feedback.playTapSound();
                setConfirmDeleteChecked(false);
                setDeleteAllError(null);
                setIsDeleteAllModalOpen(true);
              }}
              disabled={cardsCount === 0 || isDeletingAll}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-950/50 border border-rose-500/40 hover:bg-rose-900/60 disabled:opacity-40 disabled:cursor-not-allowed text-rose-300 text-xs font-semibold transition"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>Xóa toàn bộ kho thẻ</span>
            </button>
          )}
        </div>

        {dataBannerMsg && (
          <div className="p-3 rounded-2xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{dataBannerMsg}</span>
            </div>
            <button
              onClick={() => setDataBannerMsg(null)}
              className="p-1 rounded-lg hover:bg-emerald-900/50 text-emerald-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* App Info Footer */}
      <div className="text-center py-4 text-xs text-slate-500 space-y-1">
        <div className="font-semibold text-slate-400">NFC Parking Pro v3.0 (Android &amp; PC Edition)</div>
        <div>Hỗ trợ kiểm tra 5 nội dung: Mã thẻ, Number, Biển số xe, Loại xe &amp; Hình ảnh xe · Tương thích Android, Máy tính PC &amp; Đầu đọc USB</div>
      </div>

      {/* Delete All Cards Confirmation Modal */}
      {isDeleteAllModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-rose-500/40 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-3 bg-rose-950/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Xóa Toàn Bộ Dữ Liệu Kho Thẻ</h3>
                  <p className="text-[11px] text-rose-300">Hành động không thể hoàn tác</p>
                </div>
              </div>
              <button
                onClick={() => !isDeletingAll && setIsDeleteAllModalOpen(false)}
                disabled={isDeletingAll}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-500/30 text-slate-200 space-y-1.5">
                <p>
                  Bạn sắp xóa vĩnh viễn toàn bộ{' '}
                  <strong className="text-rose-300 font-mono">{cardsCount.toLocaleString('vi-VN')} thẻ xe</strong>{' '}
                  trong kho dữ liệu.
                </p>
                <p className="text-slate-400 text-[11px]">
                  Dữ liệu sẽ bị xóa khỏi bộ nhớ thiết bị này và đồng bộ xóa trên đám mây Firebase Firestore cho tất cả các máy Android &amp; PC đang kết nối.
                </p>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-950 border border-slate-800 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={confirmDeleteChecked}
                  onChange={(e) => setConfirmDeleteChecked(e.target.checked)}
                  disabled={isDeletingAll}
                  className="mt-0.5 rounded border-slate-700 bg-slate-900 text-rose-500 focus:ring-rose-500"
                />
                <span className="text-slate-300 leading-relaxed">
                  Tôi xác nhận đã sao lưu (nếu cần) và đồng ý xóa sạch toàn bộ dữ liệu kho thẻ.
                </span>
              </label>

              {deleteAllError && (
                <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-200 text-[11px]">
                  Lỗi khi xóa dữ liệu: {deleteAllError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsDeleteAllModalOpen(false)}
                  disabled={isDeletingAll}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition disabled:opacity-40"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={!confirmDeleteChecked || isDeletingAll}
                  onClick={async () => {
                    if (!onDeleteAllCards) return;
                    setIsDeletingAll(true);
                    setDeleteAllError(null);
                    try {
                      await onDeleteAllCards();
                      setIsDeleteAllModalOpen(false);
                      setDataBannerMsg('Đã xóa toàn bộ dữ liệu kho thẻ trên thiết bị và đám mây.');
                      setTimeout(() => setDataBannerMsg(null), 5000);
                    } catch (err) {
                      setDeleteAllError(err instanceof Error ? err.message : String(err));
                    } finally {
                      setIsDeletingAll(false);
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold flex items-center gap-1.5 transition active:scale-95"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isDeletingAll ? 'Đang xóa dữ liệu...' : 'Xác nhận xóa toàn bộ'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
