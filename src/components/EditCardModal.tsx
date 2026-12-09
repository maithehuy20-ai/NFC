import React, { useState, useEffect } from 'react';
import { NFCCardRecord, VehicleType, CardStatus, CardFrequency } from '../types/nfc';
import { X, Camera, Upload, Check, Radio, Sparkles, Cpu, CreditCard, User, Phone, MapPin, FileText, AlertCircle } from 'lucide-react';
import { CameraViewfinder } from './CameraViewfinder';
import { feedback } from '../utils/feedback';

interface EditCardModalProps {
  isOpen: boolean;
  card: NFCCardRecord | null;
  onClose: () => void;
  onSaveCard: (updatedCard: NFCCardRecord) => void;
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

export const EditCardModal: React.FC<EditCardModalProps> = ({
  isOpen,
  card,
  onClose,
  onSaveCard,
}) => {
  const [cardUid, setCardUid] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Xe tay ga');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleImage, setVehicleImage] = useState<string>('');
  const [frequency, setFrequency] = useState<CardFrequency>('DUAL');
  const [status, setStatus] = useState<CardStatus>('ACTIVE');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [unitLocation, setUnitLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [showCamera, setShowCamera] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (card) {
      setCardUid(card.cardUid || '');
      setCardNumber(card.cardNumber || '');
      setLicensePlate(card.licensePlate || '');
      setVehicleType(card.vehicleType || 'Xe tay ga');
      setVehicleModel(card.vehicleModel || '');
      setVehicleImage(card.vehicleImage || '');
      setFrequency(card.frequency || 'DUAL');
      setStatus(card.status || 'ACTIVE');
      setOwnerName(card.ownerName || '');
      setOwnerPhone(card.ownerPhone || '');
      setUnitLocation(card.unitLocation || '');
      setNotes(card.notes || '');
      setErrorMsg('');
    }
  }, [card, isOpen]);

  if (!isOpen || !card) return null;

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

    const updatedCard: NFCCardRecord = {
      ...card,
      cardUid: cardUid.trim(),
      cardNumber: cardNumber.trim().toUpperCase(),
      licensePlate: licensePlate.trim().toUpperCase(),
      vehicleType,
      vehicleModel: vehicleModel.trim() || `${vehicleType} (${licensePlate.trim().toUpperCase()})`,
      vehicleImage: vehicleImage || card.vehicleImage || '/src/assets/images/scooter_honda_sh_1792137930479.jpg',
      frequency,
      status,
      ownerName: ownerName.trim() || 'Cư dân / Khách hàng',
      ownerPhone: ownerPhone.trim() || 'Chưa cập nhật',
      unitLocation: unitLocation.trim() || 'Khu gửi xe',
      notes: notes.trim(),
    };

    feedback.notifySuccess();
    onSaveCard(updatedCard);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/90 sticky top-0 z-10 backdrop-blur">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white">Chỉnh Sửa Thông Tin Thẻ Xe</h3>
              <p className="text-xs text-slate-400">Cập nhật chính xác thông tin biển số, chủ xe và mã thẻ trong kho</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {errorMsg && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Biển số xe & Số thẻ định danh */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Biển số xe kiểm soát <span className="text-rose-400">*</span>:
              </label>
              <input
                type="text"
                required
                value={licensePlate}
                onChange={(e) => setLicensePlate(e.target.value.toUpperCase())}
                placeholder="VD: 29A-888.88 hoặc 59M2-28611"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-bold text-emerald-400 uppercase tracking-wider font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Số thẻ / Number dập trên phôi <span className="text-rose-400">*</span>:
              </label>
              <input
                type="text"
                required
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value.toUpperCase())}
                placeholder="VD: 13833 hoặc THE-0101"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-bold text-white uppercase font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Mã chip UID & Tần số */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1 flex items-center justify-between">
                <span>Mã số thẻ (UID phần cứng):</span>
                <span className="text-[10px] text-slate-500">Hex 4-byte / 7-byte</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={cardUid}
                  onChange={(e) => setCardUid(e.target.value.toUpperCase())}
                  placeholder="VD: C4:63:1A:61 hoặc 04:7B:A2:91"
                  className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-teal-300 uppercase focus:outline-none focus:border-teal-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Tần số &amp; Công nghệ chip:
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as CardFrequency)}
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="DUAL">DUAL (Thẻ kép 13.56MHz + 125KHz)</option>
                <option value="13.56MHz">13.56MHz (NFC / Mifare Classic)</option>
                <option value="125KHz">125KHz (RFID EM4100 / TK4100)</option>
                <option value="UHF">UHF (Tầm xa 860-960MHz)</option>
              </select>
            </div>
          </div>

          {/* Loại xe & Mẫu xe */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Phân loại phương tiện:
              </label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                {VEHICLE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Mẫu xe &amp; Màu sơn chi tiết:
              </label>
              <input
                type="text"
                value={vehicleModel}
                onChange={(e) => setVehicleModel(e.target.value)}
                placeholder="VD: Honda SH 150i ABS Đỏ Mận"
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Chủ xe & Số điện thoại */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1 flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>Họ tên chủ xe / Cư dân:</span>
              </label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="VD: Nguyễn Thị Ngọc Trâm"
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>Số điện thoại liên hệ:</span>
              </label>
              <input
                type="tel"
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                placeholder="VD: 0902 580 666"
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Căn hộ & Trạng thái thẻ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>Vị trí căn hộ / Phòng / BQL:</span>
              </label>
              <input
                type="text"
                value={unitLocation}
                onChange={(e) => setUnitLocation(e.target.value)}
                placeholder="VD: Căn hộ C22-10 Tòa Tháp C"
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Trạng thái hiệu lực thẻ:
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CardStatus)}
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500 font-semibold"
              >
                <option value="ACTIVE" className="text-emerald-400">HOẠT ĐỘNG (Cho phép ra vào bình thường)</option>
                <option value="LOCKED" className="text-rose-400">BỊ KHÓA (Tạm dừng hoặc nợ phí)</option>
                <option value="EXPIRED" className="text-amber-400">HẾT HẠN (Hết hạn hợp đồng gửi xe)</option>
              </select>
            </div>
          </div>

          {/* Ảnh xe đăng ký */}
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1.5 flex items-center justify-between">
              <span>Hình ảnh xe đối soát:</span>
              <span className="text-[10px] text-slate-400">Chụp thực tế hoặc tải ảnh lên</span>
            </label>
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center shrink-0">
                {vehicleImage ? (
                  <img src={vehicleImage} alt="Vehicle Preview" className="w-full h-full object-cover" />
                ) : (
                  <CreditCard className="w-6 h-6 text-slate-600" />
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowCamera(true)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition"
                >
                  <Camera className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Chụp ảnh mới</span>
                </button>

                <label className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5 text-sky-400" />
                  <span>Tải ảnh lên</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          {/* Ghi chú */}
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <span>Ghi chú quản lý bãi xe:</span>
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="VD: Thẻ xe cư dân tháng, có đăng ký gói sạc xe điện tầng hầm..."
              className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Modal Actions */}
          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition active:scale-95 shadow-md shadow-emerald-500/20"
            >
              <Check className="w-4 h-4" />
              <span>Lưu Cập Nhật Thẻ</span>
            </button>
          </div>
        </form>

      </div>

      {showCamera && (
        <CameraViewfinder
          onClose={() => setShowCamera(false)}
          onCapture={(dataUrl) => {
            setVehicleImage(dataUrl);
            setShowCamera(false);
          }}
        />
      )}
    </div>
  );
};
