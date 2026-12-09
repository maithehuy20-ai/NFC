import { NFCCardRecord, VehicleType, CardStatus } from '../types/nfc';

const CSV_HEADERS = [
  'Mã số thẻ (UID)',
  'Number (Số thẻ)',
  'Biển số xe',
  'Loại xe',
  'Mẫu xe',
  'Hình ảnh xe',
  'Chủ sở hữu',
  'Số điện thoại',
  'Vị trí căn hộ',
  'Trạng thái',
  'Ngày đăng ký',
  'Ghi chú'
];

function escapeCsvField(field: unknown): string {
  if (field === null || field === undefined) return '""';
  const str = String(field);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

// Xuất danh sách thẻ từ ra file CSV
export function exportCardsToCsv(cards: NFCCardRecord[], filename?: string): void {
  const rows = cards.map((c) => [
    escapeCsvField(c.cardUid),
    escapeCsvField(c.cardNumber),
    escapeCsvField(c.licensePlate),
    escapeCsvField(c.vehicleType),
    escapeCsvField(c.vehicleModel),
    escapeCsvField(c.vehicleImage),
    escapeCsvField(c.ownerName),
    escapeCsvField(c.ownerPhone),
    escapeCsvField(c.unitLocation),
    escapeCsvField(c.status === 'ACTIVE' ? 'Hoạt động' : c.status === 'LOCKED' ? 'Bị khóa' : 'Hết hạn'),
    escapeCsvField(c.registeredDate),
    escapeCsvField(c.notes || '')
  ]);

  const csvContent =
    '\uFEFF' +
    CSV_HEADERS.map((h) => `"${h}"`).join(',') +
    '\n' +
    rows.map((r) => r.join(',')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const dateStr = new Date().toISOString().slice(0, 10);
  a.download = filename || `danh_sach_the_xe_nfc_${dateStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Tải file mẫu CSV để người dùng nhập liệu theo đúng cột
export function downloadCardsCsvTemplate(): void {
  const sampleCards: NFCCardRecord[] = [
    {
      id: 'template-1',
      cardUid: '04:1A:2B:3C:4D:5E:80',
      cardNumber: 'THE-0201',
      licensePlate: '29A-123.45',
      vehicleType: 'Ô tô 4-7 chỗ',
      vehicleModel: 'Toyota Corolla Cross Trắng',
      vehicleImage: '/src/assets/images/car_suv_white_1792137930641.jpg',
      ownerName: 'Nguyễn Văn Mẫu',
      ownerPhone: '0912 345 678',
      unitLocation: 'Căn hộ P.1205 Tòa A',
      status: 'ACTIVE',
      registeredDate: '2026-03-15',
      notes: 'Thẻ gửi xe ô tô tháng'
    },
    {
      id: 'template-2',
      cardUid: '04:88:99:AA:BB:CC:81',
      cardNumber: 'THE-0202',
      licensePlate: '59-B1 678.90',
      vehicleType: 'Xe tay ga',
      vehicleModel: 'Honda SH 150i Đỏ',
      vehicleImage: '/src/assets/images/scooter_honda_sh_1792137930479.jpg',
      ownerName: 'Trần Thị Thử',
      ownerPhone: '0988 777 666',
      unitLocation: 'Căn hộ B-0502',
      status: 'ACTIVE',
      registeredDate: '2026-03-15',
      notes: 'Xe gửi tầng hầm xe máy'
    }
  ];

  exportCardsToCsv(sampleCards, 'Mau_File_Nhap_The_Xe_NFC.csv');
}

// Phân tách các dòng CSV an toàn, chịu lỗi dấu ngoặc kép không đóng/dấu ngoặc kép lồng (như 14" hoặc "Wave"), hỗ trợ dấu phẩy (,), chấm phẩy (;), tab
export function parseCsvRows(text: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, '').trim();
  if (!cleanText) return [];

  // Tách các dòng mẫu để tự động dò dấu phân cách chính xác nhất (thử với 50 dòng đầu)
  const sampleLines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (sampleLines.length === 0) return [];

  const candidates = [',', ';', '\t'];
  let bestDelimiter = ',';
  let highestScore = -1;

  for (const candidate of candidates) {
    let matchCount = 0;
    let totalCols = 0;
    const testSample = sampleLines.slice(0, Math.min(sampleLines.length, 40));
    for (const line of testSample) {
      let inQ = false;
      let count = 0;
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '"') inQ = !inQ;
        else if (line[i] === candidate && !inQ) count++;
      }
      if (count > 0) {
        matchCount++;
        totalCols += count;
      }
    }
    const score = matchCount * 100 + totalCols;
    if (score > highestScore) {
      highestScore = score;
      bestDelimiter = candidate;
    }
  }

  const delimiter = bestDelimiter;
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (char === '"') {
      if (inQuotes) {
        if (nextChar === '"') {
          currentField += '"';
          i++; // skip escaped quote ""
        } else {
          inQuotes = false;
        }
      } else {
        // Chỉ coi là mở ngoặc kép nếu nằm ở đầu trường (tránh nuốt dòng khi có ký hiệu inch như 14" hay ngoặc kép giữa chữ)
        if (currentField.trim() === '') {
          inQuotes = true;
        } else {
          currentField += '"';
        }
      }
    } else if (char === delimiter && !inQuotes) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (char === '\r' || char === '\n') {
      // Phục hồi an toàn: nếu gặp xuống dòng trong file thẻ xe mà inQuotes vẫn mở (dấu " bị thiếu đóng),
      // đóng inQuotes tại dòng đó để không nuốt mất hàng ngàn dòng tiếp theo
      if (inQuotes) {
        inQuotes = false;
      }

      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentField.trim());
      if (currentRow.some((f) => f.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((f) => f.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

export interface ParseResult {
  success: boolean;
  cards: NFCCardRecord[];
  errors: string[];
  totalParsed: number;
}

export function parseCardsFromCsv(csvText: string): ParseResult {
  const rows = parseCsvRows(csvText);
  return parseCardsFromRows(rows);
}

// Chuẩn hóa chuỗi so khớp tiêu đề: bỏ dấu tiếng Việt, chữ hoa, ký tự đặc biệt
function normalizeHeaderStr(s: unknown): string {
  if (!s) return '';
  return String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');
}

export function parseCardsFromRows(rows: string[][]): ParseResult {
  if (!rows || rows.length === 0) {
    return {
      success: false,
      cards: [],
      errors: ['Bảng dữ liệu trống hoặc không có nội dung.'],
      totalParsed: 0,
    };
  }

  // Lọc bỏ hàng hoàn toàn trống
  const cleanRows = rows.filter((r) => r && r.some((cell) => cell && String(cell).trim().length > 0));
  if (cleanRows.length === 0) {
    return {
      success: false,
      cards: [],
      errors: ['Bảng tính không có dòng nào chứa dữ liệu.'],
      totalParsed: 0,
    };
  }

  // Từ khóa tiếng Việt & tiếng Anh cho các cột quản lý bãi xe
  // LƯU Ý: Không cho 'stt' vào numberKeywords để tránh gán nhầm cột số thứ tự làm số thẻ!
  const numberKeywords = [
    'sothe', 'mathe', 'masothe', 'sothedinhdanh', 'cardnumber', 'cardno', 
    'cardid', 'theso', 'mathexe', 'sothexe', 'socard', 'mangan', 'macap', 
    'idthe', 'card', 'idthexe', 'the'
  ];
  const sttKeywords = ['stt', 'sothutu', 'no', 'tt', 'order', 'idx'];
  const uidKeywords = [
    'carduid', 'mauid', 'mathechip', 'manfc', 'rfid', 'mavatly', 'uid', 
    'csn', 'chipid', 'chip', 'physicalid', 'nfc', 'rfidcode', 'serial', 
    'machip', 'mathevip', 'sn', 'chipcode'
  ];
  const plateKeywords = [
    'biensoxe', 'bienso', 'bienkiemsoat', 'bks', 'bsx', 'soxe', 'bienxe', 
    'biendk', 'licenseplate', 'platenumber', 'plate', 'bien', 'sobaodanh', 
    'bksxe', 'dangky', 'dks', 'sodk', 'biensoxeoto', 'biensoxemay'
  ];
  const typeKeywords = [
    'loaixe', 'phanloaixe', 'nhomxe', 'hangxe', 'vehicletype', 'loai', 
    'phuongtien', 'tenloai', 'loaipt', 'type', 'nhom'
  ];
  const modelKeywords = [
    'mauxe', 'hieuxe', 'dongxe', 'tenxe', 'vehiclemodel', 'nhanhieu', 
    'model', 'nhanhieuxe', 'hangxe', 'brand', 'nhan'
  ];
  const ownerKeywords = [
    'chusohuu', 'chuxe', 'tenchuxe', 'hoten', 'hovaten', 'tenkhach', 
    'khachhang', 'nguoisudung', 'fullname', 'owner', 'ten', 'chuthe', 
    'tenchuthe', 'nguoithue', 'khach', 'name', 'custname', 'chuhokhau'
  ];
  const phoneKeywords = [
    'sodienthoai', 'sdt', 'dienthoai', 'ownerphone', 'mobile', 'lienhe', 
    'phone', 'tel', 'sohp', 'telephone', 'didong'
  ];
  const unitKeywords = [
    'canho', 'vitri', 'sophong', 'phong', 'diachi', 'khuvuc', 'apartment', 
    'location', 'unit', 'room', 'can', 'macan', 'macanho', 'toanha', 
    'block', 'toa', 'tang', 'vitriguixe', 'diadiem'
  ];
  const statusKeywords = ['trangthai', 'tinhtrang', 'status', 'tthai', 'trangthaithe', 'hoatdong'];
  const dateKeywords = [
    'ngaydangky', 'ngaycap', 'ngaytao', 'ngayvao', 'registereddate', 
    'ngay', 'date', 'ngaybd', 'ngayhethan', 'hsd', 'ngaydk'
  ];
  const notesKeywords = ['ghichu', 'diengiai', 'notes', 'note', 'mota', 'chitiet'];
  const imageKeywords = ['hinhanh', 'anhxe', 'vehicleimage', 'image', 'photo', 'anh'];

  // Quét tới 25 dòng đầu tiên để tự động tìm dòng tiêu đề tốt nhất (tránh banner/meta info)
  let headerRowIndex = 0;
  let maxScore = -1;

  const isHeaderMatch = (h: string, k: string): boolean => {
    if (k.length <= 3) return h === k;
    return h === k || h.includes(k);
  };

  for (let r = 0; r < Math.min(cleanRows.length, 25); r++) {
    const rowNorm = cleanRows[r].map((cell) => normalizeHeaderStr(cell));
    let score = 0;
    if (rowNorm.some((h) => plateKeywords.some((k) => isHeaderMatch(h, k)))) score += 5;
    if (rowNorm.some((h) => numberKeywords.some((k) => isHeaderMatch(h, k)))) score += 5;
    if (rowNorm.some((h) => uidKeywords.some((k) => isHeaderMatch(h, k)))) score += 4;
    if (rowNorm.some((h) => typeKeywords.some((k) => isHeaderMatch(h, k)))) score += 2;
    if (rowNorm.some((h) => ownerKeywords.some((k) => isHeaderMatch(h, k)))) score += 2;
    if (rowNorm.some((h) => phoneKeywords.some((k) => isHeaderMatch(h, k)))) score += 2;
    if (rowNorm.some((h) => unitKeywords.some((k) => isHeaderMatch(h, k)))) score += 2;
    if (rowNorm.some((h) => sttKeywords.some((k) => isHeaderMatch(h, k)))) score += 1;

    if (score > maxScore) {
      maxScore = score;
      headerRowIndex = r;
    }
  }

  const hasHeaders = maxScore >= 6;
  const headerRow = hasHeaders ? cleanRows[headerRowIndex] : [];
  const normalizedHeaders = headerRow.map((h) => normalizeHeaderStr(h));

  const findCol = (keywords: string[]): number => {
    if (!hasHeaders) return -1;
    // Tìm khớp chính xác trước
    const exactIdx = normalizedHeaders.findIndex((h) => keywords.some((k) => h === k));
    if (exactIdx !== -1) return exactIdx;
    // Tìm khớp chuỗi con an toàn
    return normalizedHeaders.findIndex((h) => keywords.some((k) => isHeaderMatch(h, k)));
  };

  let colPlate = findCol(plateKeywords);
  let colNumber = findCol(numberKeywords);
  let colStt = findCol(sttKeywords);
  let colUid = findCol(uidKeywords);
  let colType = findCol(typeKeywords);
  let colModel = findCol(modelKeywords);
  let colImage = findCol(imageKeywords);
  let colOwner = findCol(ownerKeywords);
  let colPhone = findCol(phoneKeywords);
  let colUnit = findCol(unitKeywords);
  let colStatus = findCol(statusKeywords);
  let colDate = findCol(dateKeywords);
  let colNotes = findCol(notesKeywords);

  const dataStartRow = hasHeaders ? headerRowIndex + 1 : 0;
  const dataRows = cleanRows.slice(dataStartRow);
  const sampleScanRows = dataRows.slice(0, Math.min(dataRows.length, 100));

  // Regex nhận diện biển số xe (chuẩn Việt Nam và mã xe bãi xe)
  const plateRegex = /\b\d{2}[A-ZĐ][0-9A-Z]?[-. ]?\d{3,5}\b/i;
  const generalVehicleCodeRegex = /^[A-Z0-9]{2,6}[-. ][A-Z0-9]{2,8}$/i;
  const uidRegex = /^([0-9A-F]{2}[:\-]){3,7}[0-9A-F]{2}$/i;
  const phoneRegex = /^0[35789]\d{8}$/;

  // Tự động suy luận cột Biển số xe từ dữ liệu thực tế nếu chưa nhận diện được qua header
  if (colPlate === -1 && sampleScanRows.length > 0) {
    const maxCols = Math.max(...sampleScanRows.map((r) => r.length));
    let bestPlateCol = -1;
    let maxPlateHits = 0;

    for (let c = 0; c < maxCols; c++) {
      if (c === colNumber || c === colUid || c === colPhone) continue;
      const hits = sampleScanRows.filter(
        (r) => r[c] && (plateRegex.test(String(r[c]).trim()) || generalVehicleCodeRegex.test(String(r[c]).trim()))
      ).length;
      if (hits > maxPlateHits) {
        maxPlateHits = hits;
        bestPlateCol = c;
      }
    }
    if (bestPlateCol !== -1 && maxPlateHits >= 1) {
      colPlate = bestPlateCol;
    }
  }

  // Tự động suy luận cột UID từ dữ liệu hex nếu chưa có
  if (colUid === -1 && sampleScanRows.length > 0) {
    const maxCols = Math.max(...sampleScanRows.map((r) => r.length));
    for (let c = 0; c < maxCols; c++) {
      if (c === colPlate || c === colNumber) continue;
      const hits = sampleScanRows.filter((r) => r[c] && uidRegex.test(String(r[c]).trim())).length;
      if (hits >= 2) {
        colUid = c;
        break;
      }
    }
  }

  // Tự động suy luận cột Số điện thoại
  if (colPhone === -1 && sampleScanRows.length > 0) {
    const maxCols = Math.max(...sampleScanRows.map((r) => r.length));
    for (let c = 0; c < maxCols; c++) {
      if (c === colPlate || c === colNumber || c === colUid) continue;
      const hits = sampleScanRows.filter((r) => r[c] && phoneRegex.test(String(r[c]).trim().replace(/\s/g, ''))).length;
      if (hits >= 2) {
        colPhone = c;
        break;
      }
    }
  }

  // Nếu chưa có cột số thẻ:
  if (colNumber === -1) {
    // Nếu có cột STT và không có cột số thẻ, ta có thể dùng cột STT hoặc một cột số/mã
    if (colStt !== -1) {
      colNumber = colStt;
    } else if (cleanRows[0] && cleanRows[0].length >= 2) {
      colNumber = 0;
      if (colPlate === -1) colPlate = 1;
    } else {
      colNumber = 0;
    }
  }

  // Nếu vẫn chưa tìm được cột biển số, chọn cột tiếp theo sau số thẻ
  if (colPlate === -1) {
    const fallbackCol = [1, 2, 3, 0].find((c) => c !== colNumber && c !== colUid);
    colPlate = fallbackCol !== undefined ? fallbackCol : (colNumber === 0 ? 1 : 0);
  }

  const cards: NFCCardRecord[] = [];
  const errors: string[] = [];

  for (let r = dataStartRow; r < cleanRows.length; r++) {
    const row = cleanRows[r];
    if (!row || row.length === 0 || row.every((c) => !String(c || '').trim())) {
      continue;
    }

    const rowNum = r + 1;

    let rawPlate = colPlate !== -1 && row[colPlate] ? String(row[colPlate]).trim() : '';
    let rawNumber = colNumber !== -1 && row[colNumber] ? String(row[colNumber]).trim() : '';
    let rawUid = colUid !== -1 && row[colUid] ? String(row[colUid]).trim() : '';

    // Bỏ qua các dòng tổng kết ở cuối bảng (ví dụ: Tổng cộng, Total, Người lập, Ngày in...)
    const normPlate = normalizeHeaderStr(rawPlate);
    const normNumber = normalizeHeaderStr(rawNumber);
    if (
      normPlate.startsWith('tongcong') ||
      normPlate.startsWith('total') ||
      normPlate.startsWith('nguoilap') ||
      normPlate.startsWith('ngaylap') ||
      normPlate.startsWith('tongso') ||
      normNumber.startsWith('tongcong') ||
      normNumber.startsWith('total')
    ) {
      continue;
    }

    // Nếu ô biển số rỗng, quét xem ô nào khác trong dòng có dạng biển số không
    if (!rawPlate) {
      const foundPlateCell = row.find((c) => {
        const val = String(c || '').trim();
        return plateRegex.test(val) || generalVehicleCodeRegex.test(val);
      });
      if (foundPlateCell) {
        rawPlate = String(foundPlateCell).trim();
      }
    }

    // Nếu vẫn chưa có biển số: KHÔNG ĐƯỢC BỎ QUA DÒNG NÀY!
    // Hệ thống quản lý kho thẻ phải nhận toàn bộ 3590 dòng (bao gồm thẻ cư dân, thẻ thang máy, thẻ dự phòng, thẻ đi bộ)
    if (!rawPlate) {
      if (rawNumber) {
        rawPlate = `THE-${rawNumber}`;
      } else if (rawUid) {
        rawPlate = `NFC-${rawUid.slice(-6).replace(/:/g, '')}`;
      } else {
        rawPlate = `XE-${String(rowNum).padStart(4, '0')}`;
      }
    }

    const licensePlate = rawPlate.toUpperCase();

    // Tự động gán mã số thẻ nếu dòng này chưa có
    if (!rawNumber) {
      if (colStt !== -1 && row[colStt] && String(row[colStt]).trim()) {
        rawNumber = String(row[colStt]).trim();
      } else if (licensePlate && !licensePlate.startsWith('THE-')) {
        const cleanPlateDigits = licensePlate.replace(/[^A-Z0-9]/g, '');
        rawNumber = cleanPlateDigits ? `TX-${cleanPlateDigits}` : `THE-${rowNum}`;
      } else if (rawUid) {
        rawNumber = `NFC-${rawUid.slice(-6).replace(/:/g, '')}`;
      } else {
        rawNumber = `THE-${rowNum}`;
      }
    }
    const cardNumber = rawNumber.toUpperCase();

    // Chuẩn hóa hoặc tạo UID vật lý cho thẻ chip
    let cardUid = rawUid;
    if (!cardUid) {
      const hexParts = Array.from({ length: 4 }, (_, i) => {
        const val = ((cardNumber.charCodeAt(i % cardNumber.length) || 42) * 17 + i * 31 + r * 7) % 256;
        return val.toString(16).padStart(2, '0').toUpperCase();
      });
      cardUid = `04:${hexParts.join(':')}`;
    }

    // Nhận diện loại xe thông minh
    const rawType = colType !== -1 && row[colType] ? String(row[colType]).trim() : '';
    const normType = normalizeHeaderStr(rawType);
    let vehicleType: VehicleType = 'Xe tay ga';
    if (
      normType.includes('otodien') ||
      (normType.includes('oto') && normType.includes('dien')) ||
      normType.includes('vfe34') ||
      normType.includes('vf')
    ) {
      vehicleType = 'Ô tô điện';
    } else if (normType.includes('xedapdien') || normType.includes('maydien') || normType.includes('dien')) {
      vehicleType = 'Xe đạp điện / Máy điện';
    } else if (
      normType.includes('oto') ||
      normType.includes('car') ||
      normType.includes('4cho') ||
      normType.includes('7cho') ||
      normType.includes('4-7') ||
      normType.includes('suv') ||
      normType.includes('sedan')
    ) {
      vehicleType = 'Ô tô 4-7 chỗ';
    } else if (normType.includes('phankhoilon') || normType.includes('pkl') || normType.includes('moto')) {
      vehicleType = 'Xe phân khối lớn';
    } else if (normType.includes('bantai') || normType.includes('pickup') || normType.includes('tainhe') || normType.includes('tai')) {
      vehicleType = 'Xe bán tải / Tải nhẹ';
    } else if (normType.includes('xemayso') || normType.includes('wave') || normType.includes('sirius') || normType.includes('so')) {
      vehicleType = 'Xe máy số';
    } else if (
      normType.includes('xemay') ||
      normType.includes('sh') ||
      normType.includes('airblade') ||
      normType.includes('vision') ||
      normType.includes('lead')
    ) {
      vehicleType = 'Xe tay ga';
    }

    // Gán ảnh mẫu chất lượng cao phù hợp loại xe nếu không có link ảnh
    let vehicleImage = colImage !== -1 && row[colImage] ? String(row[colImage]).trim() : '';
    if (!vehicleImage || vehicleImage.length < 5) {
      if (vehicleType === 'Ô tô điện') {
        vehicleImage = '/src/assets/images/electric_car_vinfast_1792137930807.jpg';
      } else if (vehicleType === 'Ô tô 4-7 chỗ' || vehicleType === 'Xe bán tải / Tải nhẹ') {
        vehicleImage = '/src/assets/images/car_suv_white_1792137930641.jpg';
      } else {
        vehicleImage = '/src/assets/images/scooter_honda_sh_1792137930479.jpg';
      }
    }

    // Trạng thái thẻ
    const rawStatus = colStatus !== -1 && row[colStatus] ? String(row[colStatus]).toLowerCase() : '';
    let status: CardStatus = 'ACTIVE';
    if (rawStatus.includes('khóa') || rawStatus.includes('lock') || rawStatus.includes('khoa') || rawStatus.includes('tam ngung')) {
      status = 'LOCKED';
    } else if (rawStatus.includes('hạn') || rawStatus.includes('expire') || rawStatus.includes('het han')) {
      status = 'EXPIRED';
    }

    // Tạo ID duy nhất tuyệt đối cho từng dòng thẻ (không gây xung đột khi nạp 3590 dòng)
    const cleanNumberForId = cardNumber.replace(/[^a-zA-Z0-9_-]/g, '_') || `the_${rowNum}`;
    const uniqueCardId = `card-${cleanNumberForId}-${rowNum}`;

    const card: NFCCardRecord = {
      id: uniqueCardId,
      cardUid,
      cardNumber,
      licensePlate,
      vehicleType,
      vehicleModel:
        (colModel !== -1 && row[colModel] ? String(row[colModel]) : '').trim() ||
        `${vehicleType} (${licensePlate})`,
      vehicleImage,
      ownerName: (colOwner !== -1 && row[colOwner] ? String(row[colOwner]) : '').trim() || 'Cư dân / Khách hàng',
      ownerPhone: (colPhone !== -1 && row[colPhone] ? String(row[colPhone]) : '').trim() || 'Chưa cập nhật',
      unitLocation: (colUnit !== -1 && row[colUnit] ? String(row[colUnit]) : '').trim() || 'Khu gửi xe',
      status,
      registeredDate:
        (colDate !== -1 && row[colDate] ? String(row[colDate]) : '').trim() ||
        new Date().toISOString().slice(0, 10),
      notes: (colNotes !== -1 && row[colNotes] ? String(row[colNotes]) : '').trim(),
    };

    cards.push(card);
  }

  return {
    success: cards.length > 0,
    cards,
    errors,
    totalParsed: cards.length,
  };
}
