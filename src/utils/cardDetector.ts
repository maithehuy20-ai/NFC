import { CardSpecification, CardStandardType, CardFrequency } from '../types/nfc';

/**
 * Bộ nhận diện và giải mã chuyên sâu tất cả các chuẩn thẻ từ trên thị trường
 * Hỗ trợ: Mifare Classic, NTAG, DESFire, ICODE, FeliCa, EM4100, HID Prox, T5577, Dual Chip, UHF EPC
 */
export function analyzeCardIdentifier(rawInput: string, explicitFrequencyHint?: CardFrequency): CardSpecification {
  const cleaned = rawInput.trim();
  const hexOnly = cleaned.replace(/[^0-9a-fA-F]/g, '');
  const digitsOnly = cleaned.replace(/[^0-9]/g, '');
  const isPureDigits = digitsOnly.length === cleaned.length && cleaned.length > 0;
  const isHex = hexOnly.length > 0 && hexOnly.length % 2 === 0;

  // 1. Phân tích độ dài Hex và Decimal
  let standard: CardStandardType = 'GENERIC_NFC';
  let standardName = 'Thẻ NFC Tiêu Chuẩn';
  let frequency: CardFrequency = '13.56MHz';
  let frequencyDisplay = '13.56 MHz (High Frequency / NFC)';
  let protocol = 'ISO/IEC 14443 Type A';
  let bitLength = 32;
  let byteLength = 4;
  let securityRating: CardSpecification['securityRating'] = 'Cơ bản (Không mã hóa)';
  let securityLevel: CardSpecification['securityLevel'] = 'LOW';
  let canClone = true;
  let recommendedUse = 'Quản lý xe máy cư dân, kiểm soát ra vào tòa nhà';
  let wiegandFormat: string | undefined = undefined;
  let facilityCode: number | undefined = undefined;
  let cardIdDec: number | undefined = undefined;

  // Tính Wiegand 26 / 34 nếu có giá trị số
  let decValue = 0;
  try {
    if (isPureDigits && digitsOnly.length >= 5) {
      decValue = parseInt(digitsOnly.slice(-10), 10);
    } else if (hexOnly.length >= 6) {
      decValue = parseInt(hexOnly.slice(-8), 16);
    }
    if (!isNaN(decValue) && decValue > 0) {
      facilityCode = (decValue >> 16) & 0xff;
      cardIdDec = decValue & 0xffff;
      wiegandFormat = `Wiegand-26 [Mã trạm: ${facilityCode}, Số thẻ: ${cardIdDec}]`;
    }
  } catch {
    // Ignore parse error
  }

  // --- QUY TẮC NHẬN DIỆN CHUẨN THẺ ---
  // A. Thẻ UHF EPC Gen2 (860-960MHz) - Thường là 24 ký tự Hex (96-bit EPC)
  if (hexOnly.length === 24 || (cleaned.length === 24 && !isPureDigits)) {
    standard = 'UHF_EPC_GEN2';
    standardName = 'UHF RFID Tầm Xa (EPC Gen2 / ISO 18000-6C)';
    frequency = 'UHF';
    frequencyDisplay = '860 - 960 MHz (Ultra High Frequency)';
    protocol = 'ISO/IEC 18000-6C / EPC Class 1 Gen 2';
    bitLength = 96;
    byteLength = 12;
    securityRating = 'Mã hóa 3DES/AES-128';
    securityLevel = 'HIGH';
    canClone = false;
    recommendedUse = 'Barrier tự động ô tô tầm xa (3m - 10m), dán kính chắn gió xe hơi';
    wiegandFormat = `EPC Gen2 96-Bit [ID: ${hexOnly.slice(0, 8)}...]`;
  }
  // B. Thẻ Mifare Ultralight / NTAG213 / NTAG215 / NTAG216 - 7-byte UID (14 ký tự Hex)
  else if (hexOnly.length === 14 || (cleaned.split(':').length === 7 && hexOnly.length === 14)) {
    if (hexOnly.startsWith('04')) {
      standard = 'MIFARE_ULTRALIGHT';
      standardName = 'NXP NTAG213 / NTAG215 / Mifare Ultralight (7-Byte UID)';
      frequency = '13.56MHz';
      frequencyDisplay = '13.56 MHz (NFC Forum Type 2 Tag)';
      protocol = 'ISO/IEC 14443-3A';
      bitLength = 56;
      byteLength = 7;
      securityRating = 'Cơ bản (Không mã hóa)';
      securityLevel = 'MEDIUM';
      canClone = false; // 7-byte UID từ NXP khó làm giả hơn 4-byte
      recommendedUse = 'Thẻ gửi xe thông minh chống trùng mã, vé xe công viên';
      wiegandFormat = `UID 7-Byte [NXP ID: ${hexOnly.slice(0, 4)}...]`;
    } else {
      standard = 'MIFARE_DESFIRE';
      standardName = 'Mifare DESFire EV1/EV2/EV3 (Bảo Mật Cao)';
      frequency = '13.56MHz';
      frequencyDisplay = '13.56 MHz (NFC Forum Type 4 Tag)';
      protocol = 'ISO/IEC 14443-4A (T=CL)';
      bitLength = 56;
      byteLength = 7;
      securityRating = 'Phần cứng EAL5+';
      securityLevel = 'MAX';
      canClone = false;
      recommendedUse = 'Hệ thống bãi xe cơ quan chính phủ, ngân hàng, thanh toán vé xe tự động';
      wiegandFormat = `DESFire 7-Byte [AES-128 Hardware Vault]`;
    }
  }
  // C. Thẻ ICODE SLIX (ISO 15693) hoặc Sony FeliCa - 8-byte UID (16 ký tự Hex)
  else if (hexOnly.length === 16) {
    if (hexOnly.startsWith('E0')) {
      standard = 'ISO15693_ICODE';
      standardName = 'NXP ICODE SLIX / SLIX2 (ISO 15693 Vicinity)';
      frequency = '13.56MHz';
      frequencyDisplay = '13.56 MHz (ISO 15693 Tầm Đọc Rộng)';
      protocol = 'ISO/IEC 15693 Vicinity Tag';
      bitLength = 64;
      byteLength = 8;
      securityRating = 'Mã hóa Crypto-1';
      securityLevel = 'HIGH';
      canClone = false;
      recommendedUse = 'Bãi xe ô tô quét xa 1m, trạm mượn sách, thẻ cư dân cao cấp';
      wiegandFormat = `Vicinity 64-Bit [UID: ${hexOnly.slice(0, 4)}...]`;
    } else {
      standard = 'FELICA_SONY';
      standardName = 'Sony FeliCa RC-S (Thẻ Tốc Độ Cao Nhật Bản)';
      frequency = '13.56MHz';
      frequencyDisplay = '13.56 MHz (FeliCa NFC-F)';
      protocol = 'JIS X 6319-4 / ISO 18092';
      bitLength = 64;
      byteLength = 8;
      securityRating = 'Phần cứng EAL5+';
      securityLevel = 'MAX';
      canClone = false;
      recommendedUse = 'Thẻ bãi xe cao tốc, trạm tàu điện, xe buýt thông minh';
      wiegandFormat = `FeliCa IDm 64-Bit`;
    }
  }
  // D. Thẻ 125KHz RFID EM4100 / TK4100 (10 số thập phân hoặc 8 ký tự Hex với tiền tố 125K)
  else if (
    explicitFrequencyHint === '125KHz' ||
    (isPureDigits && digitsOnly.length === 10) ||
    cleaned.startsWith('125K-') ||
    cleaned.startsWith('ID-') ||
    (isPureDigits && digitsOnly.length === 8)
  ) {
    if (cleaned.includes('HID') || (facilityCode && facilityCode > 0 && facilityCode < 256 && digitsOnly.length <= 8)) {
      standard = 'HID_PROX_26';
      standardName = 'HID ProxCard II / ISOProx (125KHz 26-bit)';
      frequency = '125KHz';
      frequencyDisplay = '125 KHz (Low Frequency Prox)';
      protocol = 'Wiegand FSK / ASK Radio Frequency';
      bitLength = 26;
      byteLength = 4;
      securityRating = 'Mã hóa Crypto-1';
      securityLevel = 'MEDIUM';
      canClone = true;
      recommendedUse = 'Bãi đỗ xe văn phòng, cổng barrier tòa nhà cao ốc quốc tế';
      wiegandFormat = wiegandFormat || `Wiegand-26 chuẩn HID`;
    } else if (cleaned.includes('T5577') || cleaned.includes('COPY')) {
      standard = 'T5577_REWRITABLE';
      standardName = 'Atmel T5577 / EM4305 (Thẻ Trắng Ghi Chép Lại)';
      frequency = '125KHz';
      frequencyDisplay = '125 KHz (Low Frequency Rewritable)';
      protocol = 'ISO 11784/11785 RFID';
      bitLength = 64;
      byteLength = 5;
      securityRating = 'Cơ bản (Không mã hóa)';
      securityLevel = 'LOW';
      canClone = true;
      recommendedUse = 'Thẻ dự phòng, thẻ phát hành sao chép cho bảo vệ';
      wiegandFormat = wiegandFormat || `EM-ID 64-Bit Rewritable`;
    } else {
      standard = 'EM4100_PROX';
      standardName = 'EM4100 / EM4200 / TK4100 (Thẻ Móc Khóa / Thẻ Trắng Phổ Biến)';
      frequency = '125KHz';
      frequencyDisplay = '125 KHz (RFID Low Frequency)';
      protocol = 'EM Microelectronic 64-bit ASK';
      bitLength = 64;
      byteLength = 5;
      securityRating = 'Cơ bản (Không mã hóa)';
      securityLevel = 'LOW';
      canClone = true;
      recommendedUse = 'Thẻ gửi xe máy phổ biến nhất tại chung cư, siêu thị, trường học';
      wiegandFormat = wiegandFormat || `Wiegand-26 (Đầu đọc 8H10D USB)`;
    }
  }
  // E. Thẻ Kép 2 Tần Số (Dual Chip Combo)
  else if (explicitFrequencyHint === 'DUAL' || cleaned.includes('DUAL') || cleaned.includes('COMBO')) {
    standard = 'DUAL_COMBO_CHIP';
    standardName = 'Thẻ Kép 2 Tần Số (Mifare 13.56M + RFID 125K)';
    frequency = 'DUAL';
    frequencyDisplay = '13.56 MHz (NFC) & 125 KHz (RFID) Kép';
    protocol = 'ISO/IEC 14443-A + EM4100 ASK';
    bitLength = 32;
    byteLength = 4;
    securityRating = 'Mã hóa Crypto-1';
    securityLevel = 'HIGH';
    canClone = false;
    recommendedUse = 'Thẻ giữ xe tích hợp thẻ thang máy chung cư, thẻ nhân viên';
    wiegandFormat = wiegandFormat || `Dual Wiegand-26 / 34`;
  }
  // F. Thẻ Mifare Classic 1K / 4K (4-Byte UID - 8 ký tự Hex chuẩn)
  else if (hexOnly.length === 8 || (cleaned.split(':').length === 4 && hexOnly.length === 8)) {
    standard = 'MIFARE_CLASSIC_1K';
    standardName = 'NXP Mifare Classic 1K / 4K (S50/S70, 4-Byte UID)';
    frequency = '13.56MHz';
    frequencyDisplay = '13.56 MHz (High Frequency NFC)';
    protocol = 'ISO/IEC 14443-3A';
    bitLength = 32;
    byteLength = 4;
    securityRating = 'Mã hóa Crypto-1';
    securityLevel = 'MEDIUM';
    canClone = true;
    recommendedUse = 'Thẻ gửi xe máy & ô tô tiêu chuẩn bãi xe thông minh';
    wiegandFormat = wiegandFormat || `Wiegand-34 / Wiegand-26`;
  } else {
    // Fallback thông minh cho các chuẩn thẻ NFC / RFID còn lại
    standard = 'GENERIC_NFC';
    standardName = 'Thẻ NFC Đa Chuẩn ISO/IEC 14443';
    frequency = explicitFrequencyHint || '13.56MHz';
    frequencyDisplay = frequency === 'UHF' ? '860 - 960 MHz (UHF)' : '13.56 MHz (NFC)';
    protocol = frequency === 'UHF' ? 'ISO/IEC 18000-6C' : 'ISO/IEC 14443-A/B';
    bitLength = hexOnly.length * 4 || 32;
    byteLength = Math.max(1, Math.ceil(bitLength / 8));
  }

  // Reverse Hex (Hỗ trợ đầu đọc Little-Endian vs Big-Endian)
  let reverseHex = hexOnly;
  if (hexOnly.length % 2 === 0) {
    const pairs: string[] = [];
    for (let i = 0; i < hexOnly.length; i += 2) {
      pairs.push(hexOnly.slice(i, i + 2));
    }
    reverseHex = pairs.reverse().join('');
  }

  const decimalCode = isPureDigits 
    ? digitsOnly 
    : decValue > 0 
    ? String(decValue).padStart(10, '0') 
    : 'N/A';

  return {
    standard,
    standardName,
    frequency,
    frequencyDisplay,
    protocol,
    bitLength,
    byteLength,
    wiegandFormat,
    facilityCode,
    cardIdDec,
    securityRating,
    securityLevel,
    canClone,
    recommendedUse,
    rawHex: hexOnly.toUpperCase() || cleaned.toUpperCase(),
    decimalCode,
    reverseHex: reverseHex.toUpperCase()
  };
}

/**
 * Trả về danh sách tất cả các chuẩn thẻ hỗ trợ để người dùng tham khảo
 */
export function getSupportedCardStandardsList() {
  return [
    {
      type: 'MIFARE_CLASSIC_1K',
      name: 'Mifare Classic 1K / 4K',
      freq: '13.56 MHz',
      protocol: 'ISO 14443-A',
      desc: 'Chuẩn phổ biến nhất trong hệ thống bãi xe thông minh hiện nay, UID 4-byte / 7-byte.'
    },
    {
      type: 'MIFARE_ULTRALIGHT',
      name: 'NTAG213 / NTAG215 / Ultralight',
      freq: '13.56 MHz',
      protocol: 'ISO 14443-3A',
      desc: 'Chip NFC NXP chính hãng 7-byte UID chống làm giả, tương thích mọi điện thoại có NFC.'
    },
    {
      type: 'MIFARE_DESFIRE',
      name: 'Mifare DESFire EV1/EV2/EV3',
      freq: '13.56 MHz',
      protocol: 'ISO 14443-4A',
      desc: 'Cấp độ bảo mật cao nhất, mã hóa phần cứng AES-128 chống clone tuyệt đối.'
    },
    {
      type: 'EM4100_PROX',
      name: 'EM4100 / TK4100 RFID',
      freq: '125 KHz',
      protocol: 'EM ASK 64-bit',
      desc: 'Thẻ từ móc khóa xanh hoặc thẻ trắng bãi xe giá rẻ, quẹt nhanh qua đầu đọc USB.'
    },
    {
      type: 'HID_PROX_26',
      name: 'HID ProxCard II (26-bit)',
      freq: '125 KHz',
      protocol: 'Wiegand-26',
      desc: 'Chuẩn kiểm soát ra vào tòa nhà quốc tế, tích hợp Facility Code phân vùng.'
    },
    {
      type: 'DUAL_COMBO_CHIP',
      name: 'Thẻ Kép 2 Tần Số (Combo)',
      freq: '13.56M & 125K',
      protocol: 'Dual Chip',
      desc: 'Tích hợp 2 cuộn ăng-ten trong 1 phôi thẻ: vừa quẹt barrier bãi xe vừa bấm thang máy.'
    },
    {
      type: 'UHF_EPC_GEN2',
      name: 'UHF RFID Tầm Xa (EPC Gen2)',
      freq: '860 - 960 MHz',
      protocol: 'ISO 18000-6C',
      desc: 'Thẻ dán kính xe ô tô hoặc tem biển số, barrier tự động mở từ xa 3m - 10m.'
    },
    {
      type: 'ISO15693_ICODE',
      name: 'NXP ICODE SLIX (Vicinity)',
      freq: '13.56 MHz',
      protocol: 'ISO 15693',
      desc: 'Tầm đọc xa hơn ISO 14443, dùng cho cổng thư viện, bãi xe ô tô cao cấp.'
    }
  ];
}

/**
 * Tiện ích chuyển đổi và chuẩn hóa mã định danh thẻ cho tất cả các loại đầu đọc USB
 */
export function cleanCardCode(str: string): string {
  return (str || '').toString().toLowerCase().replace(/[\s.:\-_]/g, '');
}

export function hexToBytes(hex: string): number[] {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 2) {
    bytes.push(parseInt(clean.slice(i, i + 2), 16));
  }
  return bytes;
}

export function bytesToHex(bytes: number[] | Uint8Array, separator = ''): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(separator);
}

export function reverseHexBytes(hex: string): string {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  if (clean.length % 2 !== 0) return hex;
  const pairs: string[] = [];
  for (let i = 0; i < clean.length; i += 2) {
    pairs.push(clean.slice(i, i + 2));
  }
  return pairs.reverse().join('');
}

/**
 * Thuật toán đối soát thẻ đa năng:
 * Tự động tìm kiếm thẻ theo:
 * 1. Mã số thẻ (UID) chính xác (Hex chuẩn như E4:55:78:61 hoặc 04:7B:A2:91)
 * 2. Số thẻ dập trên phôi (13833, THE-01)
 * 3. Biển số xe (29A-888.88)
 * 4. Mã 10 số thập phân Big-Endian do đầu đọc USB RFID gửi về (3830741089)
 * 5. Mã 10 số thập phân Little-Endian do đầu đọc USB gửi về (1635276260)
 * 6. Mã Hex đảo byte (Reverse Hex 617855E4 <-> E4557861)
 * 7. Mã Wiegand-26 / Wiegand-34 (cắt bớt số 0 ở đầu)
 */
export function matchCardFlexible(inputCode: string, cards: any[]): any | undefined {
  if (!inputCode) return undefined;
  const raw = inputCode.trim();
  const cleaned = cleanCardCode(raw);
  if (!cleaned) return undefined;

  // 1. So khớp trực tiếp thông thường
  for (const c of cards) {
    if (
      cleanCardCode(c.cardNumber) === cleaned ||
      cleanCardCode(c.cardUid) === cleaned ||
      cleanCardCode(c.licensePlate) === cleaned ||
      (c.cardNumber && c.cardNumber.trim().toLowerCase() === raw.toLowerCase()) ||
      (c.cardUid && c.cardUid.trim().toLowerCase() === raw.toLowerCase()) ||
      (c.licensePlate && c.licensePlate.trim().toLowerCase() === raw.toLowerCase())
    ) {
      return c;
    }
  }

  // 2. Nếu đầu vào là chuỗi số thập phân (do đầu đọc USB HID Keyboard Wedge gửi)
  const isDigits = /^\d+$/.test(cleaned);
  if (isDigits && cleaned.length >= 4) {
    const decNum = BigInt(cleaned);
    const hexFull = decNum.toString(16).toLowerCase();
    const hex8 = hexFull.padStart(8, '0').slice(-8);
    const revHex8 = reverseHexBytes(hex8).toLowerCase();

    for (const c of cards) {
      const cUidClean = cleanCardCode(c.cardUid);
      const cNumClean = cleanCardCode(c.cardNumber);

      // So khớp với hex chuyển đổi từ số
      if (cUidClean === hex8 || cUidClean === revHex8 || cUidClean === hexFull) {
        return c;
      }

      // So khớp nếu c.cardUid là Hex và chuyển sang số Decimal
      const cUidHex = c.cardUid.replace(/[^0-9a-fA-F]/g, '');
      if (cUidHex.length >= 6 && cUidHex.length <= 16) {
        try {
          const cDecBig = BigInt('0x' + cUidHex).toString();
          const cDecLittle = BigInt('0x' + reverseHexBytes(cUidHex)).toString();
          if (
            cleaned === cDecBig ||
            cleaned === cDecLittle ||
            cleaned.padStart(10, '0') === cDecBig.padStart(10, '0') ||
            cleaned.padStart(10, '0') === cDecLittle.padStart(10, '0')
          ) {
            return c;
          }
        } catch {
          // ignore bigint conversion error
        }
      }

      // So khớp bỏ tiền tố số 0 ở đầu (00013833 -> 13833)
      if (cleaned.replace(/^0+/, '') === cNumClean.replace(/^0+/, '')) {
        return c;
      }
    }
  }

  // 3. Nếu đầu vào là Hex nhưng trong DB lưu dạng số hoặc ngược lại
  const isHexOnly = /^[0-9a-f]+$/i.test(cleaned);
  if (isHexOnly && cleaned.length >= 6) {
    const revHex = reverseHexBytes(cleaned).toLowerCase();
    for (const c of cards) {
      const cUidClean = cleanCardCode(c.cardUid);
      if (cUidClean === revHex) {
        return c;
      }
      try {
        const decVal = BigInt('0x' + cleaned).toString();
        if (cleanCardCode(c.cardNumber) === decVal) {
          return c;
        }
      } catch {
        // ignore
      }
    }
  }

  return undefined;
}
