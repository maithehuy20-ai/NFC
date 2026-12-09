import React, { useState, useEffect, useRef, useCallback } from 'react';
import { NFCCardRecord, VehicleType, CardFrequency } from '../types/nfc';
import { 
  X, 
  Camera, 
  Upload, 
  Check, 
  Radio, 
  Sparkles, 
  Cpu, 
  AlertTriangle, 
  CheckCircle2, 
  Scan, 
  Smartphone, 
  Monitor, 
  RotateCcw,
  ShieldCheck,
  CreditCard,
  Barcode
} from 'lucide-react';
import { CameraViewfinder } from './CameraViewfinder';
import { feedback } from '../utils/feedback';
import { webNfcScanner, isWebNfcSupported, isAndroidDevice } from '../utils/webNfc';
import { analyzeCardIdentifier, matchCardFlexible, cleanCardCode } from '../utils/cardDetector';

interface AddCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCard: (newCard: NFCCardRecord) => void;
  existingCardsCount: number;
  existingCards?: NFCCardRecord[];
  initialUid?: string;
}

const VEHICLE_TYPES: VehicleType[] = [
  'Xe tay ga',
  'Xe máy số',
  'Ô tô 4-7 chỗ',
  'Ô tô điện',
  'Xe phân khối lớn',
  'Xe bán tải / Tải nhẹ',
  'Xe đạp điện / Máy điện'
];

export const AddCardModal: React.FC<AddCardModalProps> = ({
  isOpen,
  onClose,
  onAddCard,
  existingCardsCount,
  existingCards = [],
  initialUid = '',
}) => {
  const defaultNum = `THE-${String(existingCardsCount + 101).padStart(4, '0')}`;
  
  const generateRandomUid = () => {
    const bytes = Array.from({ length: 7 }, () => 
      Math.floor(Math.random() * 256).toString(16).padStart(2, '0').toUpperCase()
    );
    return bytes.join(':');
  };

  const [cardUid, setCardUid] = useState<string>(initialUid || generateRandomUid());
  const [cardNumber, setCardNumber] = useState<string>(defaultNum);
  const [licensePlate, setLicensePlate] = useState<string>('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Xe tay ga');
  const [vehicleModel, setVehicleModel] = useState<string>('');
  const [vehicleImage, setVehicleImage] = useState<string>('/src/assets/images/scooter_honda_sh_1792137930479.jpg');
  const [ownerName, setOwnerName] = useState<string>('');
  const [ownerPhone, setOwnerPhone] = useState<string>('');
  const [unitLocation, setUnitLocation] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [frequency, setFrequency] = useState<CardFrequency>('13.56MHz');
  
  // Camera modes: 'vehicle_photo' or 'card_barcode'
  const [cameraMode, setCameraMode] = useState<'vehicle_photo' | 'card_barcode' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [scanSuccessMsg, setScanSuccessMsg] = useState<string | null>(null);
  
  // Trạng thái quét NFC trên Android trong modal
  const [isNfcScanning, setIsNfcScanning] = useState<boolean>(false);
  const nfcSupported = isWebNfcSupported();
  const isAndroid = isAndroidDevice();

  // Khởi tạo khi modal mở hoặc có initialUid truyền vào
  useEffect(() => {
    if (isOpen) {
      if (initialUid) {
        setCardUid(initialUid);
        const spec = analyzeCardIdentifier(initialUid);
        setFrequency(spec.frequency);
        if (spec.decimalCode && spec.decimalCode !== 'N/A' && !cardNumber) {
          setCardNumber(spec.decimalCode);
        }
      }
      setErrorMsg('');
      setScanSuccessMsg(null);
    }
  }, [isOpen, initialUid]);

  // Xử lý khi nhận diện được mã thẻ từ bất kỳ nguồn nào (NFC, USB Reader, Camera, Phím)
  const handleCardDetected = useCallback((detectedCode: string, source: 'NFC' | 'USB' | 'CAMERA') => {
    const raw = (detectedCode || '').trim();
    if (!raw) return;

    feedback.notifySuccess();
    setCardUid(raw);

    // Phân tích thông số chip thẻ
    const spec = analyzeCardIdentifier(raw);
    setFrequency(spec.frequency);

    // Nếu số thẻ đang là mặc định hoặc trống, tự động điền gợi ý thông minh từ số thẻ / decimal
    if (spec.decimalCode && spec.decimalCode !== 'N/A') {
      // Nếu mã là 10 số (RFID 125KHz)
      setCardNumber(spec.decimalCode);
    } else if (spec.rawHex && spec.rawHex.length <= 14) {
      setCardNumber(`THE-${spec.rawHex.slice(-6).toUpperCase()}`);
    }

    const sourceLabel = source === 'NFC' ? 'NFC Android' : source === 'USB' ? 'Đầu đọc USB RFID/NFC' : 'Camera QR/Barcode';
    setScanSuccessMsg(`Đã nhận diện từ ${sourceLabel}: [${spec.standardName}] ${raw}`);
    setErrorMsg('');

    // Tự tắt thông báo thành công sau 4 giây
    setTimeout(() => {
      setScanSuccessMsg(null);
    }, 4500);
  }, []);

  // 1. Kích hoạt Web NFC trên Android khi ở trong Modal
  const startModalNfcScan = useCallback(async () => {
    if (!nfcSupported) {
      setErrorMsg('Thiết bị không hỗ trợ Web NFC. Hãy sử dụng Chrome trên Android hoặc đầu đọc USB trên PC.');
      return;
    }

    setIsNfcScanning(true);
    setScanSuccessMsg('Đang kích hoạt NFC... Vui lòng áp thẻ vào mặt sau điện thoại!');
    feedback.playTapSound();

    try {
      webNfcScanner.unlock();
      const success = await webNfcScanner.startScan(
        ({ uid, payloadText }) => {
          let finalUid = uid;
          if (payloadText) {
            try {
              const parsed = JSON.parse(payloadText);
              if (parsed.cardNumber || parsed.cardUid) {
                finalUid = parsed.cardUid || parsed.cardNumber;
              }
            } catch {
              // Not JSON
            }
          }
          handleCardDetected(finalUid, 'NFC');
          setIsNfcScanning(false);
        },
        (err) => {
          setErrorMsg(`Lỗi quét NFC: ${err}`);
          setIsNfcScanning(false);
        }
      );

      if (!success) {
        setIsNfcScanning(false);
      }
    } catch (err: any) {
      setIsNfcScanning(false);
      setErrorMsg(`Không thể khởi động NFC: ${err?.message || err}`);
    }
  }, [nfcSupported, handleCardDetected]);

  // Dừng quét NFC khi đóng modal
  useEffect(() => {
    if (!isOpen && isNfcScanning) {
      webNfcScanner.stopScan();
      setIsNfcScanning(false);
    }
  }, [isOpen, isNfcScanning]);

  // 2. Lắng nghe đầu đọc thẻ cắm cổng USB HID trên PC & Android OTG khi modal mở
  useEffect(() => {
    if (!isOpen) return;

    let buffer = '';
    let lastKeyTime = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Tránh bắt phím khi đang nhập liệu bình thường trên các ô text khác
      const target = e.target as HTMLElement;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      
      const now = Date.now();
      const diff = now - lastKeyTime;
      lastKeyTime = now;

      // Đầu đọc thẻ USB gõ các ký tự với tốc độ cực nhanh (< 50ms giữa các phím)
      if (diff > 120) {
        buffer = '';
      }

      if (e.key === 'Enter') {
        const scanned = buffer.trim();
        if (scanned.length >= 3) {
          e.preventDefault();
          handleCardDetected(scanned, 'USB');
          buffer = '';
        }
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleCardDetected]);

  // 3. Phân tích chi tiết thẻ hiện tại
  const currentSpec = cardUid.trim() ? analyzeCardIdentifier(cardUid.trim(), frequency) : null;

  // 4. Kiểm tra trùng lặp thẻ trong kho thời gian thực
  const duplicateCard = existingCards.find((c) => {
    const cleanInputUid = cleanCardCode(cardUid);
    const cleanInputNum = cleanCardCode(cardNumber);
    const cleanCardUid = cleanCardCode(c.cardUid);
    const cleanCardNum = cleanCardCode(c.cardNumber);

    return (
      (cleanInputUid && cleanCardUid && cleanInputUid === cleanCardUid) ||
      (cleanInputNum && cleanCardNum && cleanInputNum === cleanCardNum)
    );
  });

  const duplicatePlate = licensePlate.trim()
    ? existingCards.find((c) => cleanCardCode(c.licensePlate) === cleanCardCode(licensePlate))
    : null;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setVehicleImage(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!licensePlate.trim()) {
      setErrorMsg('Vui lòng nhập Biển số xe');
      return;
    }
    if (!cardNumber.trim()) {
      setErrorMsg('Vui lòng nhập Số thẻ (Number)');
      return;
    }
    if (!cardUid.trim()) {
      setErrorMsg('Vui lòng nhập hoặc quẹt Mã số thẻ (Card UID)');
      return;
    }

    if (duplicateCard) {
      setErrorMsg(`Mã thẻ hoặc Số thẻ này đã thuộc về xe ${duplicateCard.licensePlate} (${duplicateCard.cardNumber}). Không thể đăng ký trùng!`);
      return;
    }

    const cleanNum = cardNumber.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
    const newCard: NFCCardRecord = {
      id: `card-${cleanNum || Date.now()}`,
      cardUid: cardUid.trim(),
      cardNumber: cardNumber.trim().toUpperCase(),
      licensePlate: licensePlate.trim().toUpperCase(),
      vehicleType,
      vehicleModel: vehicleModel.trim() || `${vehicleType} (${licensePlate.trim().toUpperCase()})`,
      vehicleImage,
      frequency,
      cardStandard: currentSpec?.standard,
      ownerName: ownerName.trim() || 'Cư dân / Khách hàng',
      ownerPhone: ownerPhone.trim() || '0901234567',
      unitLocation: unitLocation.trim() || 'Khu gửi xe',
      status: 'ACTIVE',
      registeredDate: new Date().toISOString().split('T')[0],
      notes: notes.trim()
    };

    feedback.notifySuccess();
    onAddCard(newCard);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-5 sm:p-6 text-slate-100 shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-emerald-500/20">
                <CreditCard className="w-5 h-5 text-slate-950" />
              </div>
              <div>
                <h3 className="font-bold text-base text-white">Đăng Ký Thẻ Từ NFC Mới</h3>
                <p className="text-xs text-slate-400">Tự động nhận diện mã thẻ và gán hồ sơ phương tiện</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Banner Thông báo Lỗi / Cảnh báo */}
          {errorMsg && (
            <div className="mt-3 p-3 rounded-2xl bg-rose-950/80 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2 animate-in fade-in">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
              <div className="flex-1">{errorMsg}</div>
              <button onClick={() => setErrorMsg('')} className="text-rose-400 hover:text-white text-xs">✕</button>
            </div>
          )}

          {/* Banner Nhận Diện Thành Công */}
          {scanSuccessMsg && (
            <div className="mt-3 p-3 rounded-2xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 animate-bounce" />
              <div className="flex-1 font-medium">{scanSuccessMsg}</div>
              <button onClick={() => setScanSuccessMsg(null)} className="text-emerald-400 hover:text-white text-xs">✕</button>
            </div>
          )}

          {/* Cảnh báo Trùng Thẻ Trong Kho */}
          {duplicateCard && (
            <div className="mt-3 p-3.5 rounded-2xl bg-amber-950/70 border border-amber-500/50 text-xs space-y-1 animate-in fade-in">
              <div className="flex items-center gap-2 font-bold text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>CẢNH BÁO: MÃ THẺ NÀY ĐÃ TỒN TẠI TRONG KHO!</span>
              </div>
              <p className="text-slate-300 leading-relaxed">
                Thẻ <strong className="text-white font-mono">{duplicateCard.cardNumber}</strong> (UID: <span className="font-mono">{duplicateCard.cardUid}</span>) 
                hiện đang được cấp cho xe <strong className="text-amber-300">{duplicateCard.licensePlate}</strong> - Chủ xe: <strong>{duplicateCard.ownerName}</strong>.
              </p>
              <p className="text-[11px] text-amber-200/90 font-medium pt-0.5">
                💡 Vui lòng quẹt phôi thẻ khác hoặc đổi số thẻ để tránh ghi đè dữ liệu quản lý.
              </p>
            </div>
          )}

          {/* Cảnh báo Trùng Biển Số */}
          {duplicatePlate && !duplicateCard && (
            <div className="mt-3 p-3 rounded-2xl bg-blue-950/70 border border-blue-500/40 text-xs text-blue-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-blue-400" />
              <span>
                Biển số <strong>{duplicatePlate.licensePlate}</strong> đã có trong hệ thống (Thẻ {duplicatePlate.cardNumber}). Bạn vẫn có thể đăng ký thẻ phụ cho xe này.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs sm:text-sm">
            {/* KHU VỰC NHẬN DIỆN MÃ THẺ TỰ ĐỘNG (NFC / USB / CAMERA / MẪU) */}
            <div className="p-4 rounded-2xl bg-slate-950 border-2 border-emerald-500/40 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs uppercase tracking-wide text-emerald-400 flex items-center gap-1.5">
                  <Radio className="w-4 h-4 animate-pulse text-emerald-400" />
                  <span>1. Nhận diện mã thẻ (NFC / RFID / USB Reader)</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  {isAndroid ? 'Android Web NFC' : 'Windows PC USB HID'}
                </span>
              </div>

              {/* Hàng nút bấm Nhận Diện Trực Tiếp */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {/* Nút Quét NFC Android */}
                <button
                  type="button"
                  onClick={startModalNfcScan}
                  disabled={isNfcScanning}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 shadow-sm ${
                    isNfcScanning
                      ? 'bg-amber-500 text-slate-950 animate-pulse'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                  title="Áp thẻ NFC vào mặt sau điện thoại Android"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{isNfcScanning ? 'Đang chờ áp thẻ...' : 'Áp thẻ NFC (Android)'}</span>
                </button>

                {/* Nút Quét mã vạch / QR trên phôi thẻ */}
                <button
                  type="button"
                  onClick={() => setCameraMode('card_barcode')}
                  className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition"
                  title="Dùng camera quét mã QR hoặc mã vạch in trên thẻ"
                >
                  <Barcode className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Quét Barcode / QR</span>
                </button>

                {/* Nút Hướng dẫn Đầu đọc USB PC */}
                <button
                  type="button"
                  onClick={() => {
                    feedback.playTapSound();
                    setScanSuccessMsg('Sẵn sàng nhận diện từ đầu đọc USB! Hãy quẹt thẻ qua đầu đọc cắm máy tính/OTG.');
                  }}
                  className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition"
                  title="Cắm đầu đọc USB RFID / NFC và quẹt thẻ trực tiếp"
                >
                  <Monitor className="w-3.5 h-3.5 text-sky-400" />
                  <span>Đầu đọc USB (Tự nhận)</span>
                </button>
              </div>

              {/* Ô Nhập Card UID (Hiển thị kết quả nhận diện hoặc cho phép sửa tay) */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[11px] font-semibold text-slate-300">
                    Mã số phần cứng thẻ (Card UID / Hardware Serial) <span className="text-rose-400">*</span>
                  </label>
                  <span className={`text-[10px] font-mono px-2 py-0.2 rounded ${
                    duplicateCard 
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' 
                      : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  }`}>
                    {duplicateCard ? 'ĐÃ TỒN TẠI' : 'HỢP LỆ'}
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    value={cardUid}
                    onChange={(e) => {
                      setCardUid(e.target.value);
                      const spec = analyzeCardIdentifier(e.target.value);
                      setFrequency(spec.frequency);
                    }}
                    required
                    placeholder="VD: 04:A2:3B:8C:99:11:80 hoặc 0013833910"
                    className="w-full pl-3.5 pr-20 py-2.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-emerald-500 font-mono text-emerald-400 text-sm font-bold focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const newUid = generateRandomUid();
                      setCardUid(newUid);
                      const spec = analyzeCardIdentifier(newUid);
                      setFrequency(spec.frequency);
                      feedback.playTapSound();
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 hover:text-emerald-400 px-2 py-1 rounded bg-slate-800 hover:bg-slate-750 flex items-center gap-1 transition"
                    title="Tạo mã UID ngẫu nhiên cho kiểm thử"
                  >
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    <span>UID mẫu</span>
                  </button>
                </div>
              </div>

              {/* Hiển thị phân tích chip thẻ tự động */}
              {currentSpec && (
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-400 flex items-center gap-1">
                      <Cpu className="w-3.5 h-3.5" />
                      <span>{currentSpec.standardName}</span>
                    </span>
                    <span className="font-mono text-slate-400 text-[10px]">
                      {currentSpec.frequencyDisplay}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-slate-400 pt-1 border-t border-slate-800/80">
                    <div>
                      <span>Độ dài: </span>
                      <strong className="text-white font-mono">{currentSpec.bitLength} Bits ({currentSpec.byteLength} Bytes)</strong>
                    </div>
                    <div>
                      <span>Số thập phân: </span>
                      <strong className="text-white font-mono">{currentSpec.decimalCode}</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Nút bấm chọn phôi thẻ mẫu nhanh cho kiểm tra */}
              <div className="pt-1">
                <span className="text-[10px] text-slate-400 block mb-1">Hoặc thử nhanh các chuẩn phôi thẻ:</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      handleCardDetected('04:7B:A2:91:F4:30:80', 'NFC');
                    }}
                    className="text-[10px] px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white font-mono"
                  >
                    NTAG215 (7-Byte)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleCardDetected('A3:B1:C9:82', 'NFC');
                    }}
                    className="text-[10px] px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white font-mono"
                  >
                    Mifare 1K (4-Byte)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleCardDetected('0013833910', 'USB');
                    }}
                    className="text-[10px] px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white font-mono"
                  >
                    EM4100 125KHz
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleCardDetected('COMBO-1356M-125K-01', 'NFC');
                      setFrequency('DUAL');
                    }}
                    className="text-[10px] px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white font-mono"
                  >
                    Thẻ Kép Combo
                  </button>
                </div>
              </div>
            </div>

            {/* 2: Number & Tần Số */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-200 block mb-1">
                  2. Number (Số thẻ định danh) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 text-white font-mono uppercase focus:outline-none"
                  placeholder="VD: THE-0106 hoặc 0013833910"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-200 block mb-1">
                  Tần số chip thẻ
                </label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as CardFrequency)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 text-white focus:outline-none"
                >
                  <option value="13.56MHz">13.56 MHz (NFC Mifare / NTAG / DESFire)</option>
                  <option value="125KHz">125 KHz (RFID EM4100 / HID Proximity)</option>
                  <option value="DUAL">DUAL (Thẻ kép 2 tần số 13.56M &amp; 125K)</option>
                  <option value="UHF">UHF (860-960 MHz Tầm xa ô tô)</option>
                </select>
              </div>
            </div>

            {/* 3: Biển số xe */}
            <div>
              <label className="font-semibold text-slate-200 block mb-1">
                3. Biển số xe phương tiện <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={licensePlate}
                onChange={(e) => setLicensePlate(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 text-white font-mono uppercase font-bold text-base tracking-wider focus:outline-none"
                placeholder="VD: 29A-999.99 hoặc 59-E1 123.45"
              />
            </div>

            {/* 4: Loại xe & Mẫu xe */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-200 block mb-1">
                  4. Loại xe <span className="text-rose-400">*</span>
                </label>
                <select
                  value={vehicleType}
                  onChange={(e) => {
                    const vt = e.target.value as VehicleType;
                    setVehicleType(vt);
                    if (vt.includes('Ô tô')) {
                      setVehicleImage('/src/assets/images/car_suv_white_1792137930641.jpg');
                    } else if (vt.includes('điện')) {
                      setVehicleImage('/src/assets/images/electric_car_vinfast_1792137930807.jpg');
                    } else {
                      setVehicleImage('/src/assets/images/scooter_honda_sh_1792137930479.jpg');
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 text-white focus:outline-none"
                >
                  {VEHICLE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-200 block mb-1">
                  Hiệu xe / Mẫu xe
                </label>
                <input
                  type="text"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 text-white focus:outline-none"
                  placeholder="VD: Honda SH 150i Trắng"
                />
              </div>
            </div>

            {/* 5: Hình ảnh xe đối soát */}
            <div>
              <label className="font-semibold text-slate-200 block mb-1">
                5. Hình ảnh xe đối soát
              </label>
              <div className="flex items-center gap-3">
                <div className="w-24 h-20 rounded-xl overflow-hidden bg-slate-950 border border-slate-800 shrink-0 relative">
                  <img
                    src={vehicleImage}
                    alt="Xem trước xe"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setCameraMode('vehicle_photo')}
                    className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold active:scale-95 transition"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Chụp từ Camera điện thoại / PC
                  </button>
                  <label className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer active:scale-95 transition">
                    <Upload className="w-3.5 h-3.5" />
                    Tải ảnh từ thư viện máy
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Thông tin chủ xe & Căn hộ */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
              <div>
                <label className="text-slate-300 block mb-1">Họ tên chủ xe</label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none"
                  placeholder="Nguyễn Văn A"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Số điện thoại</label>
                <input
                  type="tel"
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none"
                  placeholder="0912 345 678"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Căn hộ / Vị trí</label>
                <input
                  type="text"
                  value={unitLocation}
                  onChange={(e) => setUnitLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none"
                  placeholder="P.1204 - Tòa B"
                />
              </div>
            </div>

            {/* Ghi chú */}
            <div>
              <label className="text-slate-300 block mb-1">Ghi chú (Tùy chọn)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none"
                placeholder="Ghi chú vé tháng, xuất hóa đơn hoặc vị trí đỗ cố định..."
              />
            </div>

            {/* Submit & Cancel */}
            <div className="pt-3 flex gap-3 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 bg-slate-800 text-slate-300 hover:bg-slate-700 rounded-xl font-semibold transition"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={Boolean(duplicateCard)}
                className={`flex-1 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition shadow-lg ${
                  duplicateCard
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30'
                }`}
              >
                <Check className="w-4 h-4" />
                <span>Lưu Thẻ Xe Mới</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Camera Viewfinder cho Chụp ảnh xe HOẶC Quét mã thẻ */}
      {cameraMode && (
        <CameraViewfinder
          title={cameraMode === 'card_barcode' ? 'Quét mã vạch / QR trên phôi thẻ' : 'Chụp ảnh nhận diện xe'}
          mode={cameraMode === 'card_barcode' ? 'scan_code' : 'photo'}
          onCapture={(capturedUrl) => {
            setVehicleImage(capturedUrl);
            setCameraMode(null);
            feedback.notifySuccess();
          }}
          onScanCode={(code) => {
            handleCardDetected(code, 'CAMERA');
            setCameraMode(null);
          }}
          onClose={() => setCameraMode(null)}
        />
      )}
    </>
  );
};
