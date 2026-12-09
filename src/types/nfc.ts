export type VehicleType = 
  | 'Xe máy số'
  | 'Xe tay ga'
  | 'Xe phân khối lớn'
  | 'Ô tô 4-7 chỗ'
  | 'Ô tô điện'
  | 'Xe bán tải / Tải nhẹ'
  | 'Xe đạp điện / Máy điện';

export type CardStatus = 'ACTIVE' | 'LOCKED' | 'EXPIRED';
export type CardFrequency = '13.56MHz' | '125KHz' | 'DUAL' | 'UHF';

// Các chuẩn chip thẻ từ phổ biến nhất trên thị trường
export type CardStandardType = 
  | 'MIFARE_CLASSIC_1K'    // Mifare Classic 1K / 4K (13.56MHz S50/S70, 4-byte/7-byte UID)
  | 'MIFARE_ULTRALIGHT'    // NTAG213 / NTAG215 / NTAG216 / Ultralight EV1 (13.56MHz, 7-byte UID)
  | 'MIFARE_DESFIRE'       // Mifare DESFire EV1/EV2/EV3 (13.56MHz, AES/3DES High Security)
  | 'ISO15693_ICODE'       // ICODE SLIX / SLIX2 (13.56MHz Vicinity RFID, 8-byte UID)
  | 'FELICA_SONY'          // Sony FeliCa IDm (13.56MHz RC-S, Nhật Bản / Thẻ xe cao cấp)
  | 'EM4100_PROX'          // EM4100 / EM4200 / TK4100 (125KHz Low Frequency phổ biến nhất VN)
  | 'HID_PROX_26'          // HID ProxCard II / DuoProx (125KHz Wiegand 26-bit / 37-bit)
  | 'T5577_REWRITABLE'     // Atmel T5577 / EM4305 (125KHz ghi chép / sao chép mã)
  | 'DUAL_COMBO_CHIP'      // Thẻ kép tích hợp cả 125KHz + 13.56MHz chung cư
  | 'UHF_EPC_GEN2'         // UHF RFID 860-960MHz (Thẻ dán tầm xa barrier ô tô)
  | 'GENERIC_NFC'          // Thẻ NFC tiêu chuẩn ISO/IEC 14443-A
  | 'GENERIC_RFID_125K';   // Thẻ RFID 125KHz tiêu chuẩn khác

export interface CardSpecification {
  standard: CardStandardType;
  standardName: string;
  frequency: CardFrequency;
  frequencyDisplay: string;
  protocol: string;
  bitLength: number;
  byteLength: number;
  wiegandFormat?: string;
  facilityCode?: number;
  cardIdDec?: number;
  securityRating: 'Cơ bản (Không mã hóa)' | 'Mã hóa Crypto-1' | 'Mã hóa 3DES/AES-128' | 'Phần cứng EAL5+';
  securityLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'MAX';
  canClone: boolean;
  recommendedUse: string;
  rawHex: string;
  decimalCode: string;
  reverseHex: string;
}

// Cấu hình mã hóa mã thẻ tùy chỉnh
export type EncryptionAlgorithm = 
  | 'AES_128'        // Mã hóa 2 chiều AES với Secret Key
  | 'HMAC_SHA256'    // Băm có khóa bí mật (Salted Hash)
  | 'SHA256'         // Băm 1 chiều an toàn
  | 'XOR_SCRAMBLE'   // Xáo trộn Bit Mask bãi xe (Đảo ngược được)
  | 'WIEGAND_MASK';  // Ẩn số thẻ bảo mật (VD: E280****91)

export interface CardEncryptionConfig {
  enabled: boolean;
  algorithm: EncryptionAlgorithm;
  secretKey: string;
  salt: string;
  customPrefix: string;
  maskDisplay: boolean;
}

export interface NFCCardRecord {
  id: string;
  // 1: Mã số thẻ (NFC Hardware UID / Serial)
  cardUid: string;
  // 2: Number (Số thứ tự / Số thẻ định danh)
  cardNumber: string;
  // 3: Biển số xe
  licensePlate: string;
  // 4: Loại xe
  vehicleType: VehicleType;
  vehicleModel: string;
  // 5: Hình ảnh xe
  vehicleImage: string;
  
  // Tần số thẻ: 13.56MHz (NFC / Mifare) hoặc 125KHz (RFID Proximity) hoặc Thẻ kép
  frequency?: CardFrequency;
  cardStandard?: CardStandardType;
  encryptedUid?: string;

  // Thông tin mở rộng quản lý kiểm soát ra vào
  ownerName: string;
  ownerPhone: string;
  unitLocation: string; // Căn hộ, cơ quan, phòng ban
  status: CardStatus;
  registeredDate: string;
  notes?: string;
}

export type ScanAction = 'INSPECT' | 'CHECK_IN' | 'CHECK_OUT';
export type ScanResult = 'VALID' | 'WARNING_MISMATCH' | 'UNREGISTERED' | 'LOCKED';

export interface ScanLog {
  id: string;
  timestamp: string;
  cardUid: string;
  encryptedUid?: string;
  cardNumber: string;
  cardStandard?: string;
  licensePlate: string;
  vehicleType: string;
  vehicleModel: string;
  vehicleImage: string;
  snapshotImage?: string; // Ảnh camera chụp thực tế lúc quét
  action: ScanAction;
  result: ScanResult;
  notes?: string;
  operator: string;
}
