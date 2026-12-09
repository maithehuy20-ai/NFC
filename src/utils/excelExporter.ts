import JSZip from 'jszip';
import { NFCCardRecord, ScanLog } from '../types/nfc';
import { analyzeCardIdentifier } from './cardDetector';
import { encryptCardUid, getStoredEncryptionConfig } from './cardEncryption';

/**
 * Xuất dữ liệu Thẻ và Nhật Ký ra file Excel (.xlsx) chuẩn OpenXML
 */
export async function generateExcelXlsxBlob(cards: NFCCardRecord[], logs: ScanLog[] = []): Promise<Blob> {
  const zip = new JSZip();
  const encConfig = getStoredEncryptionConfig();

  // Helper để escape XML
  const escapeXml = (str: string | number | undefined | null) => {
    if (str === undefined || str === null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  };

  // Tạo các dòng cho Sheet 1: Danh sách thẻ
  const cardHeaders = [
    'STT',
    'Mã Thẻ (UID Gốc)',
    'Mã Thẻ Đã Mã Hóa',
    'Số Thẻ (Number)',
    'Biển Số Xe',
    'Loại Xe',
    'Hiệu / Dòng Xe',
    'Chuẩn Chip Thẻ',
    'Tần Số Hoạt Động',
    'Định Dạng Wiegand',
    'Chủ Xe / Cư Dân',
    'Số Điện Thoại',
    'Căn Hộ / Phòng Ban',
    'Trạng Thái',
    'Ngày Đăng Ký',
    'Ghi Chú'
  ];

  let sheet1RowsXml = '';

  // Header row (Row 1)
  sheet1RowsXml += `<row r="1" spans="1:${cardHeaders.length}" ht="28" customHeight="1">`;
  cardHeaders.forEach((h, colIdx) => {
    const colLetter = String.fromCharCode(65 + colIdx);
    sheet1RowsXml += `<c r="${colLetter}1" t="inlineStr" s="1"><is><t>${escapeXml(h)}</t></is></c>`;
  });
  sheet1RowsXml += `</row>`;

  // Data rows
  cards.forEach((card, index) => {
    const rowNum = index + 2;
    const spec = analyzeCardIdentifier(card.cardUid, card.frequency);
    const encrypted = card.encryptedUid || (encConfig.enabled ? encryptCardUid(card.cardUid, encConfig) : 'Không kích hoạt');
    const statusText = card.status === 'ACTIVE' ? 'ĐANG HIỆU LỰC' : card.status === 'LOCKED' ? 'BỊ KHÓA' : 'HẾT HẠN';

    const values = [
      index + 1,
      card.cardUid,
      encrypted,
      card.cardNumber,
      card.licensePlate,
      card.vehicleType,
      card.vehicleModel || '---',
      spec.standardName,
      spec.frequencyDisplay,
      spec.wiegandFormat || 'Standard Hex',
      card.ownerName,
      card.ownerPhone,
      card.unitLocation,
      statusText,
      card.registeredDate,
      card.notes || ''
    ];

    sheet1RowsXml += `<row r="${rowNum}" spans="1:${values.length}" ht="22" customHeight="1">`;
    values.forEach((val, colIdx) => {
      const colLetter = String.fromCharCode(65 + colIdx);
      sheet1RowsXml += `<c r="${colLetter}${rowNum}" t="inlineStr"><is><t>${escapeXml(val)}</t></is></c>`;
    });
    sheet1RowsXml += `</row>`;
  });

  // Tạo các dòng cho Sheet 2: Nhật ký quẹt thẻ
  const logHeaders = [
    'STT',
    'Thời Gian',
    'Mã Thẻ (UID)',
    'Số Thẻ (Number)',
    'Biển Số Xe',
    'Loại Xe',
    'Hành Động',
    'Kết Quả',
    'Cổng / Nhân Viên Trực',
    'Ghi Chú'
  ];

  let sheet2RowsXml = '';
  sheet2RowsXml += `<row r="1" spans="1:${logHeaders.length}" ht="28" customHeight="1">`;
  logHeaders.forEach((h, colIdx) => {
    const colLetter = String.fromCharCode(65 + colIdx);
    sheet2RowsXml += `<c r="${colLetter}1" t="inlineStr" s="1"><is><t>${escapeXml(h)}</t></is></c>`;
  });
  sheet2RowsXml += `</row>`;

  logs.forEach((log, index) => {
    const rowNum = index + 2;
    const actionText = log.action === 'CHECK_IN' ? 'VÀO BÃI' : log.action === 'CHECK_OUT' ? 'RA BÃI' : 'KIỂM TRA';
    const resultText = log.result === 'VALID' ? 'HỢP LỆ' : log.result === 'LOCKED' ? 'CẢNH BÁO KHÓA' : 'CHƯA ĐĂNG KÝ';

    const values = [
      index + 1,
      log.timestamp ? new Date(log.timestamp).toLocaleString('vi-VN') : '---',
      log.cardUid,
      log.cardNumber,
      log.licensePlate,
      log.vehicleType,
      actionText,
      resultText,
      log.operator || 'Cổng An Ninh',
      log.notes || ''
    ];

    sheet2RowsXml += `<row r="${rowNum}" spans="1:${values.length}" ht="20" customHeight="1">`;
    values.forEach((val, colIdx) => {
      const colLetter = String.fromCharCode(65 + colIdx);
      sheet2RowsXml += `<c r="${colLetter}${rowNum}" t="inlineStr"><is><t>${escapeXml(val)}</t></is></c>`;
    });
    sheet2RowsXml += `</row>`;
  });

  // [Content_Types].xml
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`
  );

  // _rels/.rels
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  // xl/_rels/workbook.xml.rels
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  // xl/workbook.xml
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Danh Sách Thẻ Xe" sheetId="1" r:id="rId1"/>
    <sheet name="Nhật Ký Quẹt Thẻ" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`
  );

  // xl/styles.xml
  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><name val="Segoe UI"/><sz val="10"/></font>
    <font><b/><color rgb="FFFFFFFF"/><name val="Segoe UI"/><sz val="11"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`
  );

  // xl/worksheets/sheet1.xml
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    ${sheet1RowsXml}
  </sheetData>
</worksheet>`
  );

  // xl/worksheets/sheet2.xml
  zip.file(
    'xl/worksheets/sheet2.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    ${sheet2RowsXml}
  </sheetData>
</worksheet>`
  );

  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/**
 * Xuất dữ liệu Thẻ và Nhật Ký ra file CSV UTF-8 với BOM (tương thích 100% Microsoft Excel tiếng Việt)
 */
export function generateCardsCsvString(cards: NFCCardRecord[]): string {
  const encConfig = getStoredEncryptionConfig();
  const headers = [
    'STT',
    'Mã Thẻ (Card UID)',
    'Mã Thẻ Đã Mã Hóa',
    'Số Thẻ (Number)',
    'Biển Số Xe',
    'Loại Xe',
    'Hiệu Xe',
    'Chuẩn Chip Thẻ',
    'Tần Số',
    'Chủ Xe',
    'Số Điện Thoại',
    'Vị Trí Căn Hộ',
    'Trạng Thái',
    'Ngày Đăng Ký',
    'Ghi Chú'
  ];

  const rows = cards.map((c, i) => {
    const spec = analyzeCardIdentifier(c.cardUid, c.frequency);
    const encrypted = c.encryptedUid || (encConfig.enabled ? encryptCardUid(c.cardUid, encConfig) : '');
    return [
      i + 1,
      `"${c.cardUid}"`,
      `"${encrypted}"`,
      `"${c.cardNumber}"`,
      `"${c.licensePlate}"`,
      `"${c.vehicleType}"`,
      `"${c.vehicleModel || ''}"`,
      `"${spec.standardName}"`,
      `"${spec.frequencyDisplay}"`,
      `"${c.ownerName}"`,
      `"${c.ownerPhone}"`,
      `"${c.unitLocation}"`,
      `"${c.status}"`,
      `"${c.registeredDate}"`,
      `"${c.notes || ''}"`
    ].join(',');
  });

  // Prefix với UTF-8 BOM (\uFEFF)
  return '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
}

/**
 * Tải file Excel (.xlsx) về máy
 */
export async function downloadExcelFile(cards: NFCCardRecord[], logs: ScanLog[] = []): Promise<void> {
  const blob = await generateExcelXlsxBlob(cards, logs);
  const now = new Date().toISOString().slice(0, 10);
  const fileName = `Danh_Sach_The_Xe_NFC_Parking_${now}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Tải file CSV về máy
 */
export function downloadCsvFile(cards: NFCCardRecord[]): void {
  const csvContent = generateCardsCsvString(cards);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const now = new Date().toISOString().slice(0, 10);
  const fileName = `Danh_Sach_The_Xe_NFC_Parking_${now}.csv`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
