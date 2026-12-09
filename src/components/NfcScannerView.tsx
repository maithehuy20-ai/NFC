import React, { useState, useEffect, useCallback, useRef } from 'react';
import { NFCCardRecord, ScanLog } from '../types/nfc';
import { LicensePlateBadge } from './LicensePlateBadge';
import { CameraViewfinder } from './CameraViewfinder';
import { CardDetailModal } from './CardDetailModal';
import { CardEncryptionModal } from './CardEncryptionModal';
import { CardDetailSection } from './CardDetailSection';
import { RecentInspectionHistory } from './RecentInspectionHistory';
import { feedback } from '../utils/feedback';
import { webNfcScanner, isWebNfcSupported, isAndroidDevice, getDevicePlatform } from '../utils/webNfc';
import { analyzeCardIdentifier, matchCardFlexible } from '../utils/cardDetector';
import { encryptCardUid, getStoredEncryptionConfig } from '../utils/cardEncryption';
import { downloadExcelFile } from '../utils/excelExporter';
import { 
  Radio, 
  Tablet, 
  CheckCircle2, 
  AlertTriangle, 
  Camera, 
  LogIn, 
  LogOut, 
  Sparkles, 
  Search, 
  ArrowRight,
  ShieldCheck, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  HelpCircle,
  Smartphone, 
  Eye, 
  Monitor, 
  Zap,
  Cpu,
  Lock,
  Unlock,
  Key,
  FileSpreadsheet,
  Layers,
  Info,
  Clock,
  History
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface NfcScannerViewProps {
  cards: NFCCardRecord[];
  initialCard?: NFCCardRecord | null;
  logs?: ScanLog[];
  onRecordScan: (log: ScanLog) => void;
  onOpenGuide: () => void;
  onAddNewCardWithUid?: (uid: string) => void;
  onOpenWindowsSetup?: () => void;
  onNavigateToLogs?: () => void;
}

export const NfcScannerView: React.FC<NfcScannerViewProps> = ({
  cards,
  initialCard = null,
  logs = [],
  onRecordScan,
  onOpenGuide,
  onAddNewCardWithUid,
  onOpenWindowsSetup,
  onNavigateToLogs
}) => {
  const [activeCard, setActiveCard] = useState<NFCCardRecord | null>(initialCard || cards[0] || null);
  const [scannedUid, setScannedUid] = useState<string | null>(initialCard?.cardUid || cards[0]?.cardUid || null);
  const [frequencyMode, setFrequencyMode] = useState<'ALL' | '13.56MHz' | '125KHz'>('ALL');
  const [isNfcActive, setIsNfcActive] = useState<boolean>(false);
  const [nfcError, setNfcError] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState<boolean>(feedback.soundEnabled);
  const [snapshotImage, setSnapshotImage] = useState<string | null>(null);
  const [showCamera, setShowCamera] = useState<boolean>(false);
  const [showDetailModal, setShowDetailModal] = useState<boolean>(false);
  const [showEncryptionModal, setShowEncryptionModal] = useState<boolean>(false);
  const [manualQuery, setManualQuery] = useState<string>('');
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'warn' | 'info' } | null>(null);
  const [encConfig, setEncConfig] = useState(getStoredEncryptionConfig());

  // Trạng thái "ĐÃ KHÓA" của máy quét (Scanner Locked State):
  // Kích hoạt khi việc nhận diện thành công để ngăn chặn các tín hiệu kích hoạt tiếp theo trên Android
  // cho đến khi người dùng tự đặt lại máy quét hoặc nhận được tín hiệu "thẻ khác" cụ thể.
  const [scannerLocked, setScannerLocked] = useState<boolean>(false);
  const [lockedTarget, setLockedTarget] = useState<{
    uid: string;
    cardNumber: string;
    licensePlate: string;
    timestamp: number;
  } | null>(null);

  const scannerLockedRef = useRef<boolean>(false);
  const lockedTargetRef = useRef<{
    uid: string;
    cardNumber: string;
    licensePlate: string;
    timestamp: number;
  } | null>(null);

  // Đồng bộ tức thời ref để các listener async / sự kiện Web NFC kiểm tra đồng bộ
  useEffect(() => {
    scannerLockedRef.current = scannerLocked;
  }, [scannerLocked]);

  useEffect(() => {
    lockedTargetRef.current = lockedTarget;
  }, [lockedTarget]);

  // Xóa thẻ đang hiển thị nếu toàn bộ kho thẻ bị xóa rỗng
  useEffect(() => {
    if (cards.length === 0 && activeCard !== null) {
      setActiveCard(null);
      setScannedUid(null);
      setScannerLocked(false);
      setLockedTarget(null);
    }
  }, [cards.length, activeCard]);

  // Cơ chế Khóa quét trùng cùng một thời điểm & Cooldown
  const lastProcessedRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const scanLockRef = useRef<boolean>(false);
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);

  const nfcSupported = isWebNfcSupported();
  const isAndroid = isAndroidDevice();
  const platform = getDevicePlatform();

  const showToast = (message: string, type: 'success' | 'warn' | 'info') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  // Chuẩn hóa mã số (bỏ dấu :, -, ., khoảng trắng, viết thường)
  const cleanCode = (str: string) => (str || '').toLowerCase().replace(/[\s.:\-_]/g, '');

  // Kiểm tra mã quét đến có phải là CÙNG 1 THẺ đang bị khóa hay không
  const isSameAsLocked = useCallback((codeOrUid: string): boolean => {
    if (!scannerLockedRef.current || !lockedTargetRef.current) return false;
    const clean = cleanCode(codeOrUid);
    if (!clean) return false;
    const target = lockedTargetRef.current;
    return (
      (Boolean(target.uid) && cleanCode(target.uid) === clean) ||
      (Boolean(target.cardNumber) && cleanCode(target.cardNumber) === clean) ||
      (Boolean(target.licensePlate) && cleanCode(target.licensePlate) === clean)
    );
  }, []);

  // Kiểm tra thẻ record đến có phải là CÙNG 1 THẺ đang bị khóa hay không
  const isCardSameAsLocked = useCallback((card: NFCCardRecord, rawUid?: string): boolean => {
    if (!scannerLockedRef.current || !lockedTargetRef.current) return false;
    const target = lockedTargetRef.current;
    const cleanIncomingUid = rawUid ? cleanCode(rawUid) : '';
    const cleanCardUid = card.cardUid ? cleanCode(card.cardUid) : '';
    const cleanCardNumber = card.cardNumber ? cleanCode(card.cardNumber) : '';
    const cleanPlate = card.licensePlate ? cleanCode(card.licensePlate) : '';

    if (cleanIncomingUid && target.uid && cleanIncomingUid === cleanCode(target.uid)) return true;
    if (cleanCardUid && target.uid && cleanCardUid === cleanCode(target.uid)) return true;
    if (cleanCardNumber && target.cardNumber && cleanCardNumber === cleanCode(target.cardNumber)) return true;
    if (cleanPlate && target.licensePlate && cleanPlate === cleanCode(target.licensePlate)) return true;
    return false;
  }, []);

  // Đặt lại máy quét thủ công (Mở khóa máy quét về trạng thái sẵn sàng)
  const handleManualResetScanner = useCallback(() => {
    scanLockRef.current = false;
    lastProcessedRef.current = { code: '', time: 0 };
    setScannerLocked(false);
    scannerLockedRef.current = false;
    setLockedTarget(null);
    lockedTargetRef.current = null;
    webNfcScanner.unlock();
    setCooldownRemaining(0);
    feedback.playTapSound();
    showToast('Máy quét đã được đặt lại - Sẵn sàng nhận diện thẻ tiếp theo!', 'info');
  }, []);

  // Lắng nghe sự kiện toàn cục đặt lại máy quét (từ nút trên Header hoặc phím tắt)
  useEffect(() => {
    const handleGlobalReset = () => {
      handleManualResetScanner();
    };
    window.addEventListener('nfc-reset-scanner', handleGlobalReset);
    return () => window.removeEventListener('nfc-reset-scanner', handleGlobalReset);
  }, [handleManualResetScanner]);

  // Tương thích ngược với nút reset cooldown cũ
  const handleResetCooldown = useCallback(() => {
    handleManualResetScanner();
  }, [handleManualResetScanner]);

  // Đếm ngược thời gian cooldown chống quét lặp
  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const timer = setInterval(() => {
      setCooldownRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownRemaining]);

  const handleCardIdentified = useCallback((card: NFCCardRecord, rawUid?: string, force = false) => {
    // 1. KIỂM TRA TRẠNG THÁI "ĐÃ KHÓA" CỦA MÁY QUÉT:
    // Nếu máy quét đang ở trạng thái này:
    // - Nếu tín hiệu quét đến là CÙNG 1 THẺ: NGĂN CHẶN HOÀN TOÀN TÍN HIỆU KÍCH HOẠT TIẾP THEO!
    // - Nếu nhận được tín hiệu "THẺ KHÁC" cụ thể: tự động mở khóa thẻ cũ và tiếp tục nhận diện thẻ mới.
    if (!force && scannerLockedRef.current) {
      const isSameCard = isCardSameAsLocked(card, rawUid);
      if (isSameCard) {
        // CÙNG THẺ: Chặn tuyệt đối! Không phát ra tiếng bíp, không ghi log trùng, không bung hiệu ứng
        return;
      }
      // THẺ KHÁC: Người dùng quẹt thẻ khác -> Tự động giải phóng khóa cũ để nhận diện thẻ mới
      webNfcScanner.unlock();
      setScannerLocked(false);
      scannerLockedRef.current = false;
      setLockedTarget(null);
      lockedTargetRef.current = null;
    }

    // 2. Khóa quét trùng cùng một thời điểm (Concurrency Mutex Lock)
    if (!force && scanLockRef.current) {
      return;
    }

    const cardIdCode = cleanCode(card.cardNumber || card.cardUid || card.licensePlate);
    const incomingUid = rawUid ? cleanCode(rawUid) : cardIdCode;
    const now = Date.now();

    // 3. Cơ chế chống dội xung sóng vật lý siêu ngắn (< 1000ms)
    if (!force) {
      const elapsed = now - lastProcessedRef.current.time;
      if (elapsed < 1000) {
        return;
      }
    }

    // Kích hoạt Mutex chống xung quét đồng thời
    scanLockRef.current = true;
    setTimeout(() => {
      scanLockRef.current = false;
    }, 1200);

    lastProcessedRef.current = { code: cardIdCode, time: now };
    setCooldownRemaining(4);

    // KÍCH HOẠT TRẠNG THÁI "ĐÃ KHÓA" CHO MÁY QUÉT KHI NHẬN DIỆN THÀNH CÔNG:
    const effectiveUid = rawUid || card.cardUid;
    const targetData = {
      uid: effectiveUid,
      cardNumber: card.cardNumber,
      licensePlate: card.licensePlate,
      timestamp: now
    };
    setScannerLocked(true);
    scannerLockedRef.current = true;
    setLockedTarget(targetData);
    lockedTargetRef.current = targetData;

    // Khóa phần cứng Web NFC cấp thấp trên Android:
    webNfcScanner.lock(effectiveUid);

    setActiveCard(card);
    setScannedUid(effectiveUid);
    setSnapshotImage(null);

    const spec = analyzeCardIdentifier(effectiveUid, card.frequency);
    const effectiveEncrypted = card.encryptedUid || (encConfig.enabled ? encryptCardUid(card.cardUid, encConfig) : undefined);

    // Ghi nhận tự động vào Lịch Sử Thẻ Đã Kiểm Tra (chỉ 1 lần duy nhất cho mỗi lượt quẹt)
    const inspectLog: ScanLog = {
      id: `inspect-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      cardUid: effectiveUid,
      encryptedUid: effectiveEncrypted,
      cardNumber: card.cardNumber,
      cardStandard: spec.standardName,
      licensePlate: card.licensePlate,
      vehicleType: card.vehicleType,
      vehicleModel: card.vehicleModel,
      vehicleImage: card.vehicleImage,
      action: 'INSPECT',
      result: card.status === 'LOCKED' ? 'LOCKED' : 'VALID',
      operator: 'Cổng An Ninh 01'
    };
    onRecordScan(inspectLog);

    if (card.status === 'LOCKED') {
      feedback.notifyWarning();
      showToast(`CẢNH BÁO: Thẻ ${card.cardNumber} đang bị KHÓA! Máy quét đã chốt khóa an toàn.`, 'warn');
    } else {
      feedback.notifySuccess();
      showToast(`ĐÃ NHẬN DIỆN [${spec.standardName}]: ${card.cardNumber} - ${card.licensePlate}. Máy quét đã chuyển trạng thái ĐÃ KHÓA.`, 'success');
      try {
        confetti({
          particleCount: 25,
          spread: 60,
          origin: { y: 0.7 }
        });
      } catch {
        // Safe fallback
      }
    }
  }, [encConfig, isCardSameAsLocked, onRecordScan]);

  const handleUnknownUid = useCallback((uid: string, force = false) => {
    // 1. KIỂM TRA TRẠNG THÁI "ĐÃ KHÓA" CỦA MÁY QUÉT:
    if (!force && scannerLockedRef.current) {
      if (isSameAsLocked(uid)) {
        // Cùng thẻ chưa đăng ký đang bị khóa -> Chặn lặp
        return;
      }
      // Thẻ khác -> Mở khóa và nhận diện thẻ mới
      webNfcScanner.unlock();
      setScannerLocked(false);
      scannerLockedRef.current = false;
      setLockedTarget(null);
      lockedTargetRef.current = null;
    }

    if (!force && scanLockRef.current) {
      return;
    }

    const cleanKey = cleanCode(uid);
    const now = Date.now();
    const elapsed = now - lastProcessedRef.current.time;

    if (!force && elapsed < 1000) {
      return;
    }

    scanLockRef.current = true;
    setTimeout(() => {
      scanLockRef.current = false;
    }, 1200);

    lastProcessedRef.current = { code: cleanKey, time: now };
    setCooldownRemaining(4);

    // Kích hoạt trạng thái "ĐÃ KHÓA" cho máy quét
    const targetData = {
      uid,
      cardNumber: 'CHƯA ĐĂNG KÝ',
      licensePlate: 'CHƯA CÓ',
      timestamp: now
    };
    setScannerLocked(true);
    scannerLockedRef.current = true;
    setLockedTarget(targetData);
    lockedTargetRef.current = targetData;

    webNfcScanner.lock(uid);

    setScannedUid(uid);
    setActiveCard(null);
    feedback.notifyWarning();
    const spec = analyzeCardIdentifier(uid);

    // Ghi nhận lượt kiểm tra thẻ chưa đăng ký (1 lần duy nhất)
    const unknownLog: ScanLog = {
      id: `unreg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      cardUid: uid,
      cardNumber: 'CHƯA ĐĂNG KÝ',
      cardStandard: spec.standardName,
      licensePlate: 'CHƯA CÓ',
      vehicleType: 'Chưa xác định',
      vehicleModel: 'Thẻ mới chưa lưu',
      vehicleImage: '',
      action: 'INSPECT',
      result: 'UNREGISTERED',
      operator: 'Cổng An Ninh 01'
    };
    onRecordScan(unknownLog);

    showToast(`Phát hiện thẻ mới chuẩn [${spec.standardName}]: ${uid}. Máy quét đã chốt khóa để tránh đọc lặp.`, 'warn');
  }, [isSameAsLocked, onRecordScan]);

  // Tìm thẻ thông minh đa năng hỗ trợ cả 13.56MHz Hex UID, 125kHz Number, Decimal 10 số và Wiegand
  const findCardByCode = useCallback((code: string): NFCCardRecord | undefined => {
    return matchCardFlexible(code, cards);
  }, [cards]);

  // Lưu các hàm vào Ref để Web NFC Scanner và Keyboard Listener luôn dùng bản mới nhất mà không gây loop unmount/remount
  const findCardByCodeRef = useRef(findCardByCode);
  findCardByCodeRef.current = findCardByCode;

  const handleCardIdentifiedRef = useRef(handleCardIdentified);
  handleCardIdentifiedRef.current = handleCardIdentified;

  const handleUnknownUidRef = useRef(handleUnknownUid);
  handleUnknownUidRef.current = handleUnknownUid;

  // Bộ lắng nghe đầu đọc thẻ cắm cổng USB / Bluetooth HID trên Windows & Android
  useEffect(() => {
    let keyBuffer = '';
    let lastKeyTime = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
        return;
      }

      const now = Date.now();
      if (now - lastKeyTime > 120) {
        keyBuffer = '';
      }
      lastKeyTime = now;

      if (e.key === 'Enter') {
        const scanned = keyBuffer.trim();
        if (scanned.length >= 2) {
          const matched = findCardByCodeRef.current(scanned);
          if (matched) {
            handleCardIdentifiedRef.current(matched, scanned);
          } else {
            handleUnknownUidRef.current(scanned);
          }
        }
        keyBuffer = '';
      } else if (e.key.length === 1) {
        keyBuffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Kích hoạt Web NFC thật trên Android (13.56 MHz) - Giữ session ổn định không bị ngắt/kết nối lại liên tục
  const startRealWebNfc = useCallback(async () => {
    setNfcError(null);
    const success = await webNfcScanner.startScan(
      ({ uid, payloadText }) => {
        let matched = findCardByCodeRef.current(uid);

        if (!matched && payloadText) {
          try {
            const parsed = JSON.parse(payloadText);
            if (parsed.cardNumber || parsed.licensePlate) {
              matched = findCardByCodeRef.current(parsed.cardNumber || parsed.licensePlate);
            }
          } catch {
            // Not JSON
          }
        }

        if (matched) {
          handleCardIdentifiedRef.current(matched, uid);
        } else {
          handleUnknownUidRef.current(uid);
        }
      },
      (err) => {
        setNfcError(err);
        showToast(err, 'warn');
      }
    );

    setIsNfcActive(success);
  }, []);

  useEffect(() => {
    if (nfcSupported && (frequencyMode === 'ALL' || frequencyMode === '13.56MHz')) {
      startRealWebNfc();
    } else {
      webNfcScanner.stopScan();
      setIsNfcActive(false);
    }
    return () => {
      webNfcScanner.stopScan();
    };
  }, [nfcSupported, frequencyMode, startRealWebNfc]);

  const toggleSound = () => {
    const next = !soundOn;
    feedback.soundEnabled = next;
    setSoundOn(next);
    if (next) feedback.playTapSound();
  };

  const handleTriggerDirectNfc = () => {
    feedback.playTapSound();
    // Nếu máy quét đang ở trạng thái ĐÃ KHÓA, chạm vào đây sẽ mở khóa máy quét ngay lập tức
    if (scannerLocked) {
      handleManualResetScanner();
      return;
    }
    if (isWebNfcSupported()) {
      startRealWebNfc();
      showToast('Đang quét NFC trực tiếp... Hãy áp thẻ vào mặt sau điện thoại', 'info');
    } else {
      setShowCamera(true);
    }
  };

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const query = manualQuery.trim();
    if (!query) return;

    const matched = findCardByCode(query);
    if (matched) {
      handleCardIdentified(matched);
      setManualQuery('');
    } else {
      handleUnknownUid(query);
    }
  };

  const handleAction = (action: 'CHECK_IN' | 'CHECK_OUT' | 'INSPECT') => {
    if (!activeCard) return;

    feedback.playTapSound();
    const effectiveEncrypted = activeCard.encryptedUid || (encConfig.enabled ? encryptCardUid(activeCard.cardUid, encConfig) : undefined);
    const spec = analyzeCardIdentifier(activeCard.cardUid, activeCard.frequency);

    const newLog: ScanLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      cardUid: activeCard.cardUid || '',
      encryptedUid: effectiveEncrypted,
      cardNumber: activeCard.cardNumber || '',
      cardStandard: spec.standardName,
      licensePlate: activeCard.licensePlate || '',
      vehicleType: activeCard.vehicleType || 'Xe tay ga',
      vehicleModel: activeCard.vehicleModel || '',
      vehicleImage: activeCard.vehicleImage || '',
      ...(snapshotImage ? { snapshotImage } : {}),
      action,
      result: activeCard.status === 'LOCKED' ? 'LOCKED' : 'VALID',
      operator: 'Cổng An Ninh 01'
    };

    onRecordScan(newLog);

    const actionText = action === 'CHECK_IN' ? 'VÀO BÃI' : action === 'CHECK_OUT' ? 'RA BÃI' : 'KIỂM TRA';
    showToast(`Đã lưu lượt ${actionText} thành công cho xe ${activeCard.licensePlate}! Máy quét sẵn sàng cho xe tiếp theo.`, 'success');

    // Tự động mở khóa máy quét sẵn sàng cho lượt quẹt xe tiếp theo
    handleManualResetScanner();
  };

  // Phân tích chi tiết thẻ hiện tại
  const activeSpec = activeCard ? analyzeCardIdentifier(scannedUid || activeCard.cardUid, activeCard.frequency) : null;
  const unknownSpec = !activeCard && scannedUid ? analyzeCardIdentifier(scannedUid) : null;

  return (
    <div className="space-y-4 pb-20">
      {/* Floating Toast Notification */}
      {notification && (
        <div
          className={`p-3 rounded-2xl text-xs font-semibold flex items-center justify-between border shadow-xl transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40'
              : notification.type === 'warn'
              ? 'bg-rose-950/90 text-rose-300 border-rose-500/40'
              : 'bg-slate-800/90 text-white border-slate-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="opacity-70 hover:opacity-100 text-xs">
            ✕
          </button>
        </div>
      )}



      {/* CORE RESULT CARD: 5 Explicit Contents + Detailed Card Specs */}
      {activeCard ? (
        <>
          <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 sm:p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
          {/* Card Top Title & Status */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="font-bold text-sm sm:text-base text-white">
                KẾT QUẢ KIỂM TRA THÔNG TIN THẺ TỪ
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {/* Detailed Card Spec Button */}
              <button
                onClick={() => setShowDetailModal(true)}
                className="text-xs font-semibold px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-750 text-emerald-400 border border-slate-700 flex items-center gap-1.5 transition active:scale-95"
                title="Bấm để xem mô phỏng chip thẻ 3D và thông số chi tiết"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Chi tiết chip thẻ</span>
              </button>

              <span
                className={`text-xs font-bold px-3 py-1 rounded-full ${
                  activeCard.status === 'ACTIVE'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                }`}
              >
                {activeCard.status === 'ACTIVE' ? 'ĐANG HIỆU LỰC' : 'BỊ KHÓA'}
              </span>
            </div>
          </div>

          {/* Grid with the 5 Explicit Contents */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Left Column: Data points 2, 3, 4, 1 */}
            <div className="space-y-4">
              {/* 2: Number */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  2. Number (Số thẻ định danh / ID số)
                </span>
                <div className="text-xl sm:text-2xl font-mono font-extrabold text-white mt-0.5">
                  {activeCard.cardNumber}
                </div>
              </div>

              {/* 3: Biển số xe */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                  3. Biển số xe
                </span>
                <div>
                  <LicensePlateBadge plate={activeCard.licensePlate} size="lg" />
                </div>
              </div>

              {/* 4: Loại xe */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  4. Loại xe &amp; Kiểu dáng
                </span>
                <div className="text-base sm:text-lg font-bold text-white mt-1">
                  {activeCard.vehicleType}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {activeCard.vehicleModel}
                </div>
              </div>

              {/* 1: Mã số thẻ (Card UID) + Card Standard Identification Badge */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                    1. Mã số thẻ (Card UID / Hardware Serial)
                  </span>
                  <span className="text-[10px] text-emerald-400/90 font-mono font-medium border border-emerald-500/30 bg-emerald-500/10 rounded px-2 py-0.5">
                    {activeSpec?.frequencyDisplay.split(' ')[0]} {activeSpec?.frequency}
                  </span>
                </div>

                <div className="text-base sm:text-lg font-mono font-bold text-emerald-400 select-all flex items-center justify-between">
                  <span>{scannedUid || activeCard.cardUid}</span>
                  <button
                    onClick={() => setShowDetailModal(true)}
                    className="text-[11px] text-slate-400 hover:text-emerald-400 underline font-sans font-normal"
                  >
                    Xem chuẩn chip
                  </button>
                </div>

                {/* Card Standard Detected Tag */}
                {activeSpec && (
                  <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400 flex items-center gap-1 font-medium">
                      <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{activeSpec.standardName}</span>
                    </span>
                    <span className="text-slate-500 font-mono">{activeSpec.bitLength} Bits</span>
                  </div>
                )}

                {/* Encrypted UID if enabled */}
                {encConfig.enabled && (
                  <div className="p-2 rounded-xl bg-slate-900 border border-slate-800/80 flex items-center justify-between text-[11px]">
                    <div className="truncate pr-2">
                      <span className="text-slate-500 block text-[9px] uppercase font-mono">MÃ THẺ ĐÃ MÃ HÓA (TOKEN):</span>
                      <span className="text-emerald-300 font-mono font-bold truncate block">
                        {activeCard.encryptedUid || encryptCardUid(activeCard.cardUid, encConfig)}
                      </span>
                    </div>
                    <button
                      onClick={() => setShowEncryptionModal(true)}
                      className="text-[10px] px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white shrink-0"
                    >
                      Tùy chỉnh
                    </button>
                  </div>
                )}
              </div>

              {/* Thông tin bổ sung: Chủ xe, Căn hộ */}
              <div className="p-3 rounded-2xl bg-slate-800/40 text-xs text-slate-300 space-y-1">
                <div>
                  <span className="text-slate-400">Chủ xe: </span>
                  <span className="font-semibold text-white">{activeCard.ownerName}</span>
                  <span className="text-slate-400"> · SĐT: </span>
                  <span>{activeCard.ownerPhone}</span>
                </div>
                <div>
                  <span className="text-slate-400">Vị trí: </span>
                  <span>{activeCard.unitLocation}</span>
                </div>
                {activeCard.notes && (
                  <div className="text-[11px] text-amber-300/90 pt-1">
                    Ghi chú: {activeCard.notes}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Thông tin định danh chủ thẻ & Xác nhận ghi nhận lịch sử */}
            <div className="flex flex-col space-y-3">
              {/* Auto Recorded Confirmation Badge */}
              <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span className="font-bold text-xs sm:text-sm uppercase tracking-wide">
                    Đã Ghi Nhận Vào Lịch Sử Kiểm Tra
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Thông tin thẻ đã được hệ thống tự động lưu vào nhật ký và đồng bộ tức thì lên đám mây.
                </p>
                <div className="pt-2 border-t border-emerald-900/40 flex items-center justify-between text-[11px] text-emerald-300/80 font-mono">
                  <span>Trạng thái: HỢP LỆ</span>
                  <span>Vừa quét xong</span>
                </div>
              </div>

              {/* Owner and Registration Profile */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 flex-1">
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span>Thông Tin Chủ Phương Tiện</span>
                  <span className="text-emerald-400 font-mono text-[10px]">HỒ SƠ GỐC</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Họ và tên chủ xe:</span>
                    <span className="font-bold text-white text-sm">{activeCard.ownerName}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Số điện thoại:</span>
                    <span className="font-mono text-slate-200">{activeCard.ownerPhone}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Căn hộ / Khu vực:</span>
                    <span className="text-slate-200 font-medium">{activeCard.unitLocation}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Ngày đăng ký thẻ:</span>
                    <span className="font-mono text-slate-400 text-[11px]">
                      {activeCard.registeredDate ? new Date(activeCard.registeredDate).toLocaleDateString('vi-VN') : 'Mặc định'}
                    </span>
                  </div>
                  {activeCard.notes && (
                    <div className="pt-2 border-t border-slate-800/80 text-[11px] text-amber-300/90">
                      Ghi chú: {activeCard.notes}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons for Card Management */}
              <div className="pt-1 grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => setShowDetailModal(true)}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-750 text-emerald-400 border border-slate-700 font-semibold text-xs active:scale-95 transition"
                >
                  <Cpu className="w-4 h-4" />
                  <span>Xem chip 3D</span>
                </button>
                <button
                  onClick={() => onNavigateToLogs && onNavigateToLogs()}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/40 font-semibold text-xs active:scale-95 transition"
                >
                  <Clock className="w-4 h-4" />
                  <span>Xem nhật ký</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Phân hệ chi tiết thẻ từ hiển thị trực tiếp trên trang sử dụng của điện thoại & máy tính bảng */}
        <CardDetailSection
          card={activeCard}
          scannedUid={scannedUid}
          cardLogs={logs}
          onOpenEncryptionSettings={() => setShowEncryptionModal(true)}
          collapsible={true}
          defaultExpanded={true}
        />
      </>
      ) : scannedUid && unknownSpec ? (
        /* Rich Unregistered Card Identification Card */
        <div className="p-6 rounded-3xl bg-slate-900 border border-amber-500/40 space-y-4">
          <div className="text-center space-y-2">
            <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
            <h3 className="text-base font-bold text-white">PHÁT HIỆN THẺ MỚI TRÊN ĐẦU ĐỌC</h3>
            <p className="text-xs text-slate-300">
              Mã thẻ quét được: <span className="font-mono text-amber-300 font-bold select-all">{scannedUid}</span>
            </p>
          </div>

          {/* Deep Chip Specification Card */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                <Cpu className="w-4 h-4" />
                <span>Chuẩn Chip: {unknownSpec.standardName}</span>
              </span>
              <span className="font-mono text-slate-400">{unknownSpec.frequencyDisplay}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
              <div>
                <span className="text-slate-500">Giao thức: </span>
                <span className="font-mono">{unknownSpec.protocol}</span>
              </div>
              <div>
                <span className="text-slate-500">Độ dài mã: </span>
                <span className="font-mono font-bold text-emerald-400">{unknownSpec.bitLength} Bits ({unknownSpec.byteLength} Bytes)</span>
              </div>
              <div>
                <span className="text-slate-500">Mã Wiegand: </span>
                <span className="font-mono">{unknownSpec.wiegandFormat || 'Standard'}</span>
              </div>
              <div>
                <span className="text-slate-500">Số thập phân: </span>
                <span className="font-mono text-white">{unknownSpec.decimalCode}</span>
              </div>
            </div>
          </div>

          <div className="pt-1 flex flex-col sm:flex-row items-center justify-center gap-2">
            {onAddNewCardWithUid && (
              <button
                onClick={() => onAddNewCardWithUid(scannedUid)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 active:scale-95 transition"
              >
                + Đăng ký xe mới với mã thẻ này
              </button>
            )}
            <button
              onClick={() => {
                setScannedUid(null);
              }}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold"
            >
              Quét thẻ khác
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl bg-slate-900/60 border border-dashed border-slate-800 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto">
            <Radio className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">CHƯA QUẸT THẺ - SẴN SÀNG KIỂM TRA</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              Áp thẻ từ NFC vào mặt sau điện thoại, quẹt qua đầu đọc thẻ USB trên máy tính Windows, hoặc chọn thẻ mẫu bên dưới.
            </p>
          </div>
        </div>
      )}

      {/* Phân Hệ Lịch Sử Thẻ Đã Kiểm Tra Gần Đây */}
      <RecentInspectionHistory
        logs={logs}
        cards={cards}
        onSelectCardForInspection={(c) => handleCardIdentified(c, undefined, true)}
        onNavigateToLogs={onNavigateToLogs}
      />

      {/* Main Touch NFC Sensor Radar Box & Controls */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 p-6 text-center shadow-xl">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.08)_0,transparent_70%)] pointer-events-none" />

        {/* Frequency selector: 13.56 MHz vs 125 KHz */}
        <div className="flex items-center justify-center gap-1.5 p-1 bg-slate-950/80 border border-slate-800 rounded-2xl max-w-sm mx-auto mb-3 text-xs">
          <button
            type="button"
            onClick={() => setFrequencyMode('ALL')}
            className={`flex-1 py-1.5 px-2 rounded-xl font-semibold transition ${
              frequencyMode === 'ALL'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Đa tần số (Tự động)
          </button>
          <button
            type="button"
            onClick={() => setFrequencyMode('13.56MHz')}
            className={`flex-1 py-1.5 px-2 rounded-xl font-semibold transition ${
              frequencyMode === '13.56MHz'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            13.56 MHz (NFC)
          </button>
          <button
            type="button"
            onClick={() => setFrequencyMode('125KHz')}
            className={`flex-1 py-1.5 px-2 rounded-xl font-semibold transition ${
              frequencyMode === '125KHz'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            125 KHz (RFID)
          </button>
        </div>

        {/* Interactive Pulsing Concentric Radar Button */}
        <button
          type="button"
          onClick={handleTriggerDirectNfc}
          className="relative mx-auto my-3 w-36 h-36 flex items-center justify-center group active:scale-95 transition focus:outline-none"
          title={scannerLocked ? 'Máy quét đang ĐÃ KHÓA. Chạm để mở khóa ngay' : 'Chạm để kích hoạt quét thẻ NFC'}
        >
          <div className={`absolute inset-0 rounded-full border animate-radar ${
            scannerLocked ? 'border-amber-500/50' : 'border-emerald-500/20 group-hover:border-emerald-500/60'
          }`} />
          <div className={`absolute inset-2 rounded-full border animate-pulse ${
            scannerLocked ? 'border-amber-500/60' : 'border-emerald-500/30 group-hover:border-emerald-500/70'
          }`} />
          <div className={`absolute inset-6 rounded-full border ${
            scannerLocked ? 'border-amber-500/70' : 'border-emerald-500/40'
          }`} />
          <div className={`w-20 h-20 rounded-full flex flex-col items-center justify-center transition shadow-lg ${
            scannerLocked
              ? 'bg-gradient-to-tr from-amber-600 to-amber-500 text-slate-950 shadow-amber-500/40 border border-amber-300'
              : 'bg-gradient-to-tr from-emerald-600 via-teal-600 to-emerald-500 text-white shadow-emerald-500/30 group-hover:shadow-emerald-500/60'
          }`}>
            {scannerLocked ? (
              <>
                <Lock className="w-7 h-7 animate-pulse text-slate-950" />
                <span className="text-[8px] font-black uppercase tracking-tighter mt-0.5 text-slate-950">
                  ĐÃ KHÓA
                </span>
                <span className="text-[7px] font-bold uppercase tracking-tighter text-slate-900/90">
                  CHẠM MỞ
                </span>
              </>
            ) : (
              <>
                <Radio className="w-8 h-8 animate-pulse" />
                <span className="text-[9px] font-extrabold uppercase tracking-tighter mt-0.5">
                  QUÉT NFC
                </span>
              </>
            )}
          </div>
        </button>

        <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
          {scannerLocked
            ? 'TRẠNG THÁI MÁY QUÉT: ĐÃ KHÓA (CHỐNG LẶP SÓNG)'
            : frequencyMode === '125KHz'
            ? 'QUÉT THẺ TỪ 125 KHZ (RFID PROXIMITY)'
            : frequencyMode === '13.56MHz'
            ? 'ÁP THẺ TỪ 13.56 MHZ (NFC MIFARE)'
            : 'QUÉT THẺ TỪ 125 KHZ & 13.56 MHZ'}
        </h2>
        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
          {scannerLocked
            ? 'Đã nhận diện xong thẻ. Tín hiệu tiếp theo từ thẻ này đang bị chặn hoàn toàn. Quẹt thẻ khác hoặc chạm nút để mở khóa.'
            : frequencyMode === '125KHz'
            ? 'Tự động nhận diện từ đầu đọc 125KHz USB OTG, Bluetooth hoặc thẻ kép 2 tần số'
            : 'Áp thẻ từ vào ăng-ten NFC mặt sau điện thoại hoặc cắm đầu đọc USB trên Windows'}
        </p>

        {/* Primary Direct Scan Call-to-Action Buttons */}
        <div className="mt-4 flex flex-col sm:flex-row items-center justify-center gap-2 max-w-md mx-auto">
          {scannerLocked ? (
            <button
              type="button"
              onClick={handleManualResetScanner}
              className="w-full sm:w-auto flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/30 active:scale-95 transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>MỞ KHÓA MÁY QUÉT (SẴN SÀNG)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleTriggerDirectNfc}
              className="w-full sm:w-auto flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 active:scale-95 transition"
            >
              <Radio className="w-4 h-4" />
              <span>QUÉT THẺ NFC TRỰC TIẾP</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCamera(true)}
            className="w-full sm:w-auto py-3 px-4 rounded-2xl bg-slate-800 hover:bg-slate-750 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 active:scale-95 transition border border-slate-700/60"
          >
            <Camera className="w-4 h-4 text-emerald-400" />
            <span>Bật Camera Quét Mã</span>
          </button>
        </div>

        {/* Quick Simulator Bar for instant testing */}
        <div className="mt-5 pt-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2.5">
            <span className="flex items-center gap-1 font-semibold text-slate-300">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Chạm quẹt thẻ mẫu (Thử nghiệm 1 chạm):
            </span>
            <span className="text-[11px] text-slate-500">{cards.length} thẻ xe có sẵn</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {cards.slice(0, 5).map((card) => {
              const isSelected = activeCard?.id === card.id;
              const cardSpec = analyzeCardIdentifier(card.cardUid, card.frequency);
              return (
                <button
                  key={card.id}
                  onClick={() => {
                    if (scannerLocked && isCardSameAsLocked(card)) {
                      showToast(`Máy quét đang ĐÃ KHÓA với thẻ ${card.cardNumber}. Quẹt THẺ KHÁC hoặc bấm Đặt lại máy quét để mở khóa.`, 'warn');
                      return;
                    }
                    handleCardIdentified(card, undefined, false);
                  }}
                  className={`p-2.5 rounded-xl border text-left transition active:scale-95 flex flex-col justify-between ${
                    isSelected
                      ? 'bg-emerald-950/70 border-emerald-500 text-white shadow-md shadow-emerald-950/40'
                      : 'bg-slate-900 hover:bg-slate-850 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="font-bold text-emerald-400">{card.cardNumber}</span>
                    <span className="text-[9px] text-slate-400 bg-slate-950 px-1 py-0.2 rounded border border-slate-800">
                      {cardSpec.frequency}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-white mt-1 truncate">
                    {card.licensePlate}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">
                    {card.vehicleType}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Manual search input for quick lookup if card is damaged */}
        <form onSubmit={handleManualSearch} className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              placeholder="Nhập Biển số, Số thẻ (VD: 29A-888.88 hoặc THE-0101)..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 focus:border-emerald-500 text-xs sm:text-sm text-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-750 text-white text-xs font-semibold rounded-xl flex items-center gap-1 active:scale-95 transition"
          >
            <span>Tra cứu</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* PHẦN TRẠNG THÁI MÁY QUÉT (ĐƯA XUỐNG CUỐI TRANG THEO YÊU CẦU) */}
      <section className="space-y-3 pt-2">
        {/* Chi tiết trạng thái khi máy quét ĐÃ KHÓA */}
        {scannerLocked ? (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-950/90 via-slate-900 to-slate-950 border-2 border-amber-500/60 text-xs shadow-2xl animate-in fade-in duration-200">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/50 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/20">
                <Lock className="w-5 h-5 animate-pulse text-amber-300" />
              </div>
              <div>
                <div className="font-extrabold text-amber-300 text-sm flex flex-wrap items-center gap-2">
                  <span>TRẠNG THÁI MÁY QUÉT: ĐÃ KHÓA</span>
                  <span className="text-[10px] bg-amber-500/20 text-amber-200 border border-amber-500/50 px-2.5 py-0.5 rounded-full font-mono font-bold tracking-wider">
                    CHỐNG LẶP SÓNG ANDROID
                  </span>
                  {cooldownRemaining > 0 && (
                    <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full font-mono">
                      {cooldownRemaining}s
                    </span>
                  )}
                </div>
                <p className="text-[12px] text-slate-200 mt-1 leading-relaxed">
                  Đã nhận diện xong: <strong className="text-white font-mono">{lockedTarget?.cardNumber || 'Thẻ'}</strong>
                  {lockedTarget?.licensePlate && lockedTarget.licensePlate !== 'CHƯA CÓ' && (
                    <> · Biển số: <strong className="text-amber-200">{lockedTarget.licensePlate}</strong></>
                  )}. Máy quét đang ngăn chặn mọi tín hiệu kích hoạt tiếp theo khi giữ thẻ gần máy.
                </p>
                <div className="text-[11px] text-amber-300/90 mt-1 flex items-center gap-1.5 font-medium">
                  <span>💡 Quẹt <strong>THẺ KHÁC</strong> để tự động mở khóa, hoặc bấm <strong>Đặt lại máy quét</strong> bên cạnh.</span>
                </div>
              </div>
            </div>
            <button
              onClick={handleManualResetScanner}
              className="w-full sm:w-auto shrink-0 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/30 active:scale-95 transition"
              title="Bấm để đặt lại máy quét về trạng thái sẵn sàng"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ĐẶT LẠI MÁY QUÉT</span>
            </button>
          </div>
        ) : (
          /* Card trạng thái chi tiết khi máy quét SẴN SÀNG / ĐANG LẮNG NGHE */
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-3xl bg-slate-900/90 border border-slate-800 text-xs shadow-xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Radio className={`w-5 h-5 ${isNfcActive ? 'animate-pulse text-emerald-400' : 'text-slate-400'}`} />
              </div>
              <div>
                <div className="font-extrabold text-white text-sm flex items-center gap-2">
                  <span>TRẠNG THÁI MÁY QUÉT:</span>
                  <span className={isNfcActive ? 'text-emerald-400' : 'text-emerald-300'}>
                    {isNfcActive ? 'ĐANG LẮNG NGHE THẺ NFC' : 'CHẾ ĐỘ SẴN SÀNG'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {nfcSupported
                    ? 'Ăng-ten Web NFC Android sẵn sàng nhận diện thẻ Mifare / NTAG / DESFire'
                    : 'Hệ thống tự động tiếp nhận dữ liệu từ mọi đầu đọc USB RFID / NFC & Quét 1 chạm'}
                </p>
              </div>
            </div>
            <button
              onClick={handleManualResetScanner}
              className="w-full sm:w-auto shrink-0 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
              title="Đặt lại máy quét"
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
              <span>Đặt lại máy quét</span>
            </button>
          </div>
        )}

        {/* Device Status Bar & Quick Actions (Android / Windows PC) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-900/90 border border-slate-800 rounded-2xl p-3 px-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <div className="relative flex items-center justify-center">
              <span className={`w-3 h-3 rounded-full ${scannerLocked ? 'bg-amber-400' : isNfcActive ? 'bg-emerald-400' : 'bg-emerald-400'} animate-pulse`} />
              <span className={`absolute w-5 h-5 rounded-full ${scannerLocked ? 'bg-amber-400/30' : isNfcActive ? 'bg-emerald-400/30' : 'bg-emerald-400/30'} animate-ping`} />
            </div>
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <span>{isAndroid ? 'THIẾT BỊ ANDROID (NFC CHÍNH HÃNG):' : 'MÁY TÍNH WINDOWS (USB HID READER):'}</span>
                <span className="text-[10px] px-2 py-0.2 rounded font-mono bg-slate-800 text-slate-300 border border-slate-700">
                  {frequencyMode}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                {scannerLocked
                  ? 'Đã chốt khóa bảo vệ thẻ. Quẹt thẻ khác để tự mở khóa hoặc bấm Đặt lại máy quét.'
                  : isAndroid
                  ? 'Chạm thẻ vào mặt lưng điện thoại để nhận diện tức thì.'
                  : 'Cắm đầu đọc thẻ qua cổng USB hoặc Bluetooth, quẹt thẻ không cần chuột.'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 self-end sm:self-auto flex-wrap">
            {/* Quick Encryption Settings */}
            <button
              onClick={() => setShowEncryptionModal(true)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white transition active:scale-95 flex items-center gap-1 text-xs"
              title="Cấu hình mã hóa mã thẻ tùy chỉnh (AES-128, HMAC, Wiegand)"
            >
              <Lock className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline text-[11px] font-medium">Mã Hóa</span>
            </button>

            {/* Quick Excel Export */}
            <button
              onClick={() => downloadExcelFile(cards)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white transition active:scale-95 flex items-center gap-1 text-xs"
              title="Xuất danh sách thẻ ra file Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline text-[11px] font-medium">Xuất Excel</span>
            </button>

            {/* Quick Camera Launcher */}
            <button
              onClick={() => setShowCamera(true)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white transition active:scale-95 flex items-center gap-1 text-xs"
              title="Mở Camera quét thẻ hoặc chụp ảnh xe đối soát"
            >
              <Camera className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline text-[11px] font-medium">Camera</span>
            </button>

            <button
              onClick={toggleSound}
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white transition active:scale-95"
              title={soundOn ? 'Tắt âm thanh bíp' : 'Bật âm thanh bíp'}
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            <button
              onClick={onOpenGuide}
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white transition active:scale-95 flex items-center gap-1 text-xs"
              title="Hướng dẫn quét thẻ trên Android & PC"
            >
              <HelpCircle className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline text-[11px] font-medium">Hướng dẫn</span>
            </button>
          </div>
        </div>
      </section>

      {/* Camera Viewfinder Modal */}
      {showCamera && (
        <CameraViewfinder
          title="Chụp ảnh đối soát xe & Quét mã thẻ"
          onCapture={(img) => {
            setSnapshotImage(img);
            feedback.notifySuccess();
            showToast('Đã lưu ảnh xe chụp thực tế', 'success');
          }}
          onScanCode={(code) => {
            const matched = findCardByCode(code);
            if (matched) {
              handleCardIdentified(matched, code);
              showToast(`Đã nhận diện từ Camera: ${matched.cardNumber} - ${matched.licensePlate}`, 'success');
            } else {
              handleUnknownUid(code);
            }
          }}
          onClose={() => setShowCamera(false)}
        />
      )}

      {/* Technical Card Detail Modal */}
      {showDetailModal && activeCard && (
        <CardDetailModal
          card={activeCard}
          isOpen={showDetailModal}
          onClose={() => setShowDetailModal(false)}
        />
      )}

      {/* Custom Encryption Modal */}
      {showEncryptionModal && (
        <CardEncryptionModal
          isOpen={showEncryptionModal}
          onClose={() => setShowEncryptionModal(false)}
          onConfigSaved={(cfg) => {
            setEncConfig(cfg);
            showToast('Đã cập nhật cấu hình mã hóa thẻ!', 'success');
          }}
        />
      )}
    </div>
  );
};
