import { NFCCardRecord } from '../types/nfc';
import { RAW_VEHICLE_CSV_PART1, RAW_VEHICLE_CSV_PART2 } from './rawVehicleData';
import { parseCardsFromCsv } from '../utils/csvHelper';

export const INITIAL_PRESET_CARDS: NFCCardRecord[] = [
  {
    id: 'card-1',
    cardUid: '04:7B:A2:91:80:64:80',
    cardNumber: 'THE-0101',
    licensePlate: '29A-888.88',
    vehicleType: 'Ô tô 4-7 chỗ',
    vehicleModel: 'Volkswagen T-Cross White SUV',
    vehicleImage: '/src/assets/images/car_suv_white_1792137930641.jpg',
    frequency: '13.56MHz',
    ownerName: 'Nguyễn Văn Hùng',
    ownerPhone: '0912 345 678',
    unitLocation: 'Căn hộ P.1802 - Tháp Landmark',
    status: 'ACTIVE',
    registeredDate: '2025-01-15',
    notes: 'Thẻ gửi xe ô tô tháng VIP (Tần số 13.56MHz NFC)'
  },
  {
    id: 'card-2',
    cardUid: 'C4:63:1A:61',
    cardNumber: '13833',
    licensePlate: 'A3A02-13833',
    vehicleType: 'Xe tay ga',
    vehicleModel: 'Honda SH 150i ABS Đỏ Mận',
    vehicleImage: '/src/assets/images/scooter_honda_sh_1792137930479.jpg',
    frequency: 'DUAL',
    ownerName: 'NGUYỄN THỊ NGỌC TRÂM',
    ownerPhone: '0902 580 666',
    unitLocation: 'C22-10',
    status: 'ACTIVE',
    registeredDate: '2025-01-15',
    notes: 'Thẻ kép 2 tần số: 125KHz RFID & 13.56MHz NFC'
  },
  {
    id: 'card-3',
    cardUid: '7D:5E:C8:FD',
    cardNumber: '14843',
    licensePlate: 'D2710-14843',
    vehicleType: 'Xe tay ga',
    vehicleModel: 'Honda SH 150i Đen Nhám',
    vehicleImage: '/src/assets/images/scooter_honda_sh_1792137930479.jpg',
    frequency: 'DUAL',
    ownerName: 'LÊ GIA HẢO',
    ownerPhone: '0902 581 666',
    unitLocation: 'C20-21 ƯU TIÊN',
    status: 'ACTIVE',
    registeredDate: '2025-01-16',
    notes: 'Thẻ kép 2 tần số: 125KHz RFID & 13.56MHz NFC'
  },
  {
    id: 'card-4',
    cardUid: '44:57:6C:BA',
    cardNumber: '450',
    licensePlate: '36B6-46053',
    vehicleType: 'Xe tay ga',
    vehicleModel: 'Honda Lead 125cc Bạc',
    vehicleImage: '/src/assets/images/scooter_honda_sh_1792137930479.jpg',
    frequency: '125KHz',
    ownerName: 'TRỊNH THỊ CÚC',
    ownerPhone: '0902 590 666',
    unitLocation: 'B12-20',
    status: 'ACTIVE',
    registeredDate: '2025-01-25',
    notes: 'Thẻ bãi xe 125KHz (Số thẻ 450)'
  },
  {
    id: 'card-5',
    cardUid: 'E4:0F:2C:3B',
    cardNumber: '2088',
    licensePlate: '59M2-28611',
    vehicleType: 'Xe tay ga',
    vehicleModel: 'Honda Vision Trắng',
    vehicleImage: '/src/assets/images/scooter_honda_sh_1792137930479.jpg',
    frequency: 'DUAL',
    ownerName: 'BÀNH GIA MẪN B20.12',
    ownerPhone: '0902 592 666',
    unitLocation: 'D12-03',
    status: 'ACTIVE',
    registeredDate: '2025-01-27',
    notes: 'Thẻ kép 125KHz & 13.56MHz'
  },
  {
    id: 'card-6',
    cardUid: '04:45:9D:E1:8B:3C:80',
    cardNumber: 'THE-0104',
    licensePlate: '51K-231.08',
    vehicleType: 'Ô tô điện',
    vehicleModel: 'VinFast VF8 Xanh Biển',
    vehicleImage: '/src/assets/images/electric_car_vinfast_1792137930807.jpg',
    frequency: '13.56MHz',
    ownerName: 'Phạm Minh Đức',
    ownerPhone: '0934 112 233',
    unitLocation: 'Căn hộ P.0908 - Tháp B',
    status: 'ACTIVE',
    registeredDate: '2025-03-01',
    notes: 'Đăng ký kèm gói sạc trụ sạc tầng hầm B2'
  }
];

// Nạp tự động toàn bộ dữ liệu xe thực tế từ CSV
function loadAllCards(): NFCCardRecord[] {
  const map = new Map<string, NFCCardRecord>();

  // Ưu tiên các thẻ preset mẫu
  INITIAL_PRESET_CARDS.forEach((c) => map.set(c.cardNumber.toUpperCase(), c));

  try {
    const parsed1 = parseCardsFromCsv(RAW_VEHICLE_CSV_PART1).cards;
    parsed1.forEach((c) => {
      if (!map.has(c.cardNumber.toUpperCase())) {
        map.set(c.cardNumber.toUpperCase(), {
          ...c,
          frequency: 'DUAL'
        });
      }
    });

    const parsed2 = parseCardsFromCsv(
      `Mã số thẻ (UID),Number (Số thẻ),Biển số xe,Loại xe,Mẫu xe,Hình ảnh xe,Chủ sở hữu,Số điện thoại,Vị trí căn hộ,Trạng thái,Ngày đăng ký,Ghi chú\n` +
      RAW_VEHICLE_CSV_PART2
    ).cards;
    parsed2.forEach((c) => {
      if (!map.has(c.cardNumber.toUpperCase())) {
        map.set(c.cardNumber.toUpperCase(), {
          ...c,
          frequency: 'DUAL'
        });
      }
    });
  } catch {
    // Best effort parse
  }

  return Array.from(map.values());
}

export const INITIAL_CARDS: NFCCardRecord[] = loadAllCards();
