import JSZip from 'jszip';
import { NFCCardRecord } from '../types/nfc';
import { INITIAL_CARDS } from '../data/mockCards';

function escapeCsvField(val: any): string {
  if (val === null || val === undefined) return '""';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

function escapeSqlString(val: any): string {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

/**
 * Tạo nội dung file CSV danh sách thẻ xe (UTF-8 có BOM để mở bằng Excel tiếng Việt không lỗi font)
 */
export function generateCardsCsvContent(cards: NFCCardRecord[]): string {
  const headers = [
    'Mã số thẻ (UID)',
    'Number (Số thẻ)',
    'Biển số xe',
    'Loại xe',
    'Mẫu xe',
    'Tần số thẻ',
    'Hình ảnh xe',
    'Chủ sở hữu',
    'Số điện thoại',
    'Vị trí căn hộ',
    'Trạng thái',
    'Ngày đăng ký',
    'Ghi chú'
  ];

  const rows = cards.map((c) =>
    [
      c.cardUid,
      c.cardNumber,
      c.licensePlate,
      c.vehicleType,
      c.vehicleModel,
      c.frequency || 'DUAL',
      c.vehicleImage,
      c.ownerName,
      c.ownerPhone,
      c.unitLocation,
      c.status === 'ACTIVE' ? 'Hoạt động' : c.status === 'LOCKED' ? 'Bị khóa' : 'Hết hạn',
      c.registeredDate,
      c.notes || ''
    ]
      .map(escapeCsvField)
      .join(',')
  );

  return '\uFEFF' + [headers.map(escapeCsvField).join(','), ...rows].join('\r\n');
}

/**
 * Tạo nội dung file SQL chứa Schema và dữ liệu INSERT toàn bộ thẻ xe
 */
export function generateCardsSqlContent(cards: NFCCardRecord[]): string {
  let sql = `-- ==============================================================================
-- DATABASE SCHEMA & SEED DATA: REMIX NFC PARKING PRO (WINDOWS OFFLINE)
-- He thong quan ly the tu xe may & o to
-- Tuong thich: SQLite, MySQL, PostgreSQL, Microsoft SQL Server
-- Ngay tao: ${new Date().toISOString()}
-- ==============================================================================

-- 1. BANG THONG TIN THE TU XE (VEHICLE_CARDS)
CREATE TABLE IF NOT EXISTS vehicle_cards (
    id VARCHAR(128) PRIMARY KEY,
    card_uid VARCHAR(64) NOT NULL,
    card_number VARCHAR(64) NOT NULL,
    license_plate VARCHAR(64) NOT NULL,
    vehicle_type VARCHAR(128) NOT NULL,
    vehicle_model VARCHAR(256),
    frequency VARCHAR(32) DEFAULT 'DUAL',
    vehicle_image VARCHAR(1024),
    owner_name VARCHAR(256),
    owner_phone VARCHAR(64),
    unit_location VARCHAR(256),
    status VARCHAR(32) DEFAULT 'ACTIVE',
    registered_date VARCHAR(64),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cards_uid ON vehicle_cards(card_uid);
CREATE INDEX IF NOT EXISTS idx_cards_number ON vehicle_cards(card_number);
CREATE INDEX IF NOT EXISTS idx_cards_plate ON vehicle_cards(license_plate);

-- 2. BANG NHAT KY QUET THE RA VAO (SCAN_LOGS)
CREATE TABLE IF NOT EXISTS scan_logs (
    id VARCHAR(128) PRIMARY KEY,
    timestamp VARCHAR(64) NOT NULL,
    card_uid VARCHAR(64) NOT NULL,
    card_number VARCHAR(64),
    license_plate VARCHAR(64),
    vehicle_type VARCHAR(128),
    vehicle_model VARCHAR(256),
    vehicle_image VARCHAR(1024),
    snapshot_image TEXT,
    action VARCHAR(32) NOT NULL, -- CHECK_IN, CHECK_OUT, INSPECT
    result VARCHAR(32) NOT NULL, -- VALID, WARNING_MISMATCH, UNREGISTERED, LOCKED
    operator VARCHAR(128) DEFAULT 'Cổng An Ninh 01',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON scan_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_logs_plate ON scan_logs(license_plate);

-- ==============================================================================
-- 3. DU LIEU THE XE (${cards.length} THE XE HIEN TAI)
-- ==============================================================================

`;

  for (const c of cards) {
    const id = c.id || `card_${c.cardNumber}`;
    sql += `INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES (${escapeSqlString(id)}, ${escapeSqlString(c.cardUid)}, ${escapeSqlString(c.cardNumber)}, ${escapeSqlString(c.licensePlate)}, ${escapeSqlString(c.vehicleType)}, ${escapeSqlString(c.vehicleModel)}, ${escapeSqlString(c.frequency || 'DUAL')}, ${escapeSqlString(c.vehicleImage)}, ${escapeSqlString(c.ownerName)}, ${escapeSqlString(c.ownerPhone)}, ${escapeSqlString(c.unitLocation)}, ${escapeSqlString(c.status || 'ACTIVE')}, ${escapeSqlString(c.registeredDate)}, ${escapeSqlString(c.notes || '')});\n`;
  }

  return sql;
}

/**
 * Tạo file HTML ứng dụng Standalone chạy 100% Offline trên Windows không cần Internet
 */
function generateStandaloneOfflineHtml(cards: NFCCardRecord[]): string {
  const cardsJson = JSON.stringify(cards);

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Remix NFC Parking Pro - Phiên Bản Windows Offline</title>
  <style>
    :root {
      --bg: #030712;
      --card-bg: #0f172a;
      --card-sub: #1e293b;
      --border: #334155;
      --accent: #10b981;
      --accent-hover: #059669;
      --text: #f8fafc;
      --text-muted: #94a3b8;
      --danger: #ef4444;
      --warning: #f59e0b;
      --blue: #38bdf8;
      --purple: #a855f7;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      padding: 16px;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 16px;
    }
    .header-title h1 {
      font-size: 18px;
      font-weight: 800;
      color: #fff;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .badge-offline {
      background: #047857;
      color: #d1fae5;
      padding: 3px 8px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 700;
    }
    .grid-main {
      display: grid;
      grid-template-columns: 1.25fr 0.75fr;
      gap: 16px;
    }
    @media (max-width: 960px) {
      .grid-main { grid-template-columns: 1fr; }
    }
    .panel {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 18px;
      margin-bottom: 16px;
    }
    .panel-title {
      font-size: 13px;
      font-weight: 700;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .lock-banner {
      background: rgba(180, 83, 9, 0.25);
      border: 1px solid var(--warning);
      color: #fde68a;
      padding: 10px 14px;
      border-radius: 12px;
      font-size: 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 14px;
    }
    .plate-badge {
      display: inline-block;
      background: #ffffff;
      color: #111827;
      border: 2px solid #000000;
      border-radius: 8px;
      padding: 4px 14px;
      font-family: monospace;
      font-size: 24px;
      font-weight: 900;
      letter-spacing: 1.5px;
      box-shadow: 0 4px 8px rgba(0,0,0,0.4);
    }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 14px;
    }
    .info-box {
      background: var(--card-sub);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 10px 12px;
    }
    .info-label {
      font-size: 11px;
      color: var(--text-muted);
      font-weight: 600;
      text-transform: uppercase;
    }
    .info-value {
      font-size: 15px;
      font-weight: 700;
      color: #fff;
      margin-top: 2px;
    }
    .info-mono {
      font-family: monospace;
      color: var(--accent);
      font-size: 16px;
    }
    .btn {
      background: var(--card-sub);
      color: #fff;
      border: 1px solid var(--border);
      padding: 8px 12px;
      border-radius: 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .btn:hover { background: #334155; }
    .btn-primary {
      background: var(--accent);
      border-color: var(--accent);
      color: #000;
    }
    .btn-primary:hover { background: var(--accent-hover); color: #fff; }
    .btn-action {
      flex: 1;
      padding: 12px;
      font-size: 13px;
      font-weight: 800;
      justify-content: center;
    }
    .actions-bar {
      display: flex;
      gap: 10px;
      margin-top: 16px;
    }
    .search-box {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }
    .search-box input {
      flex: 1;
      background: var(--card-sub);
      border: 1px solid var(--border);
      color: #fff;
      padding: 9px 12px;
      border-radius: 10px;
      font-size: 13px;
    }
    .search-box input:focus {
      outline: none;
      border-color: var(--accent);
    }
    .table-container {
      max-height: 340px;
      overflow-y: auto;
      border: 1px solid var(--border);
      border-radius: 12px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    th, td {
      padding: 8px 10px;
      text-align: left;
      border-bottom: 1px solid var(--border);
    }
    th {
      background: #0b1329;
      position: sticky;
      top: 0;
      color: var(--text-muted);
      font-weight: 700;
    }
    tr:hover { background: rgba(255,255,255,0.03); }
    .quick-chips {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      padding-bottom: 6px;
      margin-bottom: 12px;
    }
    .chip {
      background: var(--card-sub);
      border: 1px solid var(--border);
      color: #e2e8f0;
      padding: 5px 9px;
      border-radius: 8px;
      font-size: 11px;
      cursor: pointer;
      white-space: nowrap;
    }
    .chip:hover { border-color: var(--accent); color: var(--accent); }

    /* KHU VỰC TRẠM CẢM BIẾN & ĐẦU ĐỌC NFC */
    .hardware-hub {
      background: #020617;
      border: 1px solid #1e293b;
      border-radius: 16px;
      padding: 14px;
      margin-bottom: 14px;
    }
    .readers-status-bar {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 8px;
      margin-bottom: 12px;
    }
    .reader-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #0f172a;
      border: 1px solid #334155;
      padding: 8px 10px;
      border-radius: 10px;
      font-size: 11px;
    }
    .reader-pill.connected {
      border-color: #10b981;
      background: rgba(16, 185, 129, 0.1);
    }
    .reader-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #64748b;
    }
    .reader-dot.active {
      background: #10b981;
      box-shadow: 0 0 8px #10b981;
    }
    .diagnostic-terminal {
      background: #000;
      border: 1px solid #1e293b;
      border-radius: 10px;
      padding: 8px 12px;
      font-family: monospace;
      font-size: 11px;
      color: #38bdf8;
      max-height: 80px;
      overflow-y: auto;
      white-space: pre-line;
      line-height: 1.4;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-title">
      <h1>
        <span>🚗 REMIX NFC PARKING PRO</span>
        <span class="badge-offline">100% OFFLINE WINDOWS</span>
      </h1>
      <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
        Trạm kiểm soát bãi xe • Tương thích mọi đầu đọc USB: ACR122U (WebHID/PC-SC), RFID 125KHz/13.56MHz (Keyboard Wedge) &amp; Cổng COM
      </div>
    </div>
    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
      <button class="btn" onclick="document.getElementById('fileInput').click()">📂 Nạp File Data CSV</button>
      <input type="file" id="fileInput" accept=".csv" style="display: none;" onchange="handleFileSelect(event)">
      <button class="btn" onclick="exportDataToCsv()">💾 Xuất File CSV</button>
      <button class="btn" onclick="resetDefaultData()">🔄 Khôi Phục Gốc</button>
    </div>
  </div>

  <div id="lockBanner" class="lock-banner" style="display: none;">
    <div>
      <strong>🔒 ĐÃ KHÓA QUÉT TRÙNG (Đang giữ thẻ)</strong>
      <span style="margin-left: 8px; font-size: 11px;">Rút thẻ ra hoặc đợi <span id="cooldownSeconds">3</span>s để quẹt lại thẻ này</span>
    </div>
    <button class="btn" style="padding: 4px 10px; font-size: 11px;" onclick="unlockCooldown()">Mở khóa ngay</button>
  </div>

  <div class="grid-main">
    <!-- CỘT TRÁI: KẾT QUẢ ĐỐI SOÁT 5 NỘI DUNG XE -->
    <div>
      <div class="panel">
        <div class="panel-title">
          <span>KẾT QUẢ KIỂM TRA THÔNG TIN THẺ TỪ (5 NỘI DUNG)</span>
          <span id="cardStatusBadge" style="font-size: 11px; font-weight: 700; color: #10b981;">ĐANG HOẠT ĐỘNG</span>
        </div>

        <div style="text-align: center; padding: 6px 0;">
          <div class="info-label" style="margin-bottom: 4px;">3. BIỂN SỐ XE KIỂM SOÁT</div>
          <div id="cardPlate" class="plate-badge">29A-888.88</div>
        </div>

        <div class="info-grid">
          <div class="info-box">
            <div class="info-label">1. MÃ SỐ THẺ (UID)</div>
            <div id="cardUid" class="info-value info-mono">04:7B:A2:91:80:64:80</div>
          </div>
          <div class="info-box">
            <div class="info-label">2. NUMBER (SỐ THẺ ĐỊNH DANH)</div>
            <div id="cardNumber" class="info-value" style="font-size: 18px;">THE-0101</div>
          </div>
          <div class="info-box">
            <div class="info-label">4. LOẠI XE &amp; HIỆU XE</div>
            <div id="cardType" class="info-value">Ô tô 4-7 chỗ</div>
            <div id="cardModel" style="font-size: 12px; color: var(--text-muted);">Volkswagen T-Cross White</div>
          </div>
          <div class="info-box">
            <div class="info-label">CHỦ SỞ HỮU &amp; CĂN HỘ</div>
            <div id="cardOwner" class="info-value">Nguyễn Văn Hùng</div>
            <div id="cardLocation" style="font-size: 12px; color: var(--text-muted);">P.1802 - Tháp Landmark</div>
          </div>
        </div>

        <div class="info-grid" style="margin-top: 10px;">
          <div class="info-box">
            <div class="info-label">TẦN SỐ THẺ</div>
            <div id="cardFreq" class="info-value" style="color: #38bdf8;">13.56MHz NFC</div>
          </div>
          <div class="info-box">
            <div class="info-label">SỐ ĐIỆN THOẠI</div>
            <div id="cardPhone" class="info-value" style="font-family: monospace;">0912 345 678</div>
          </div>
        </div>

        <div class="actions-bar">
          <button class="btn btn-primary btn-action" onclick="recordAction('CHECK_IN')">📥 XE VÀO BÃI</button>
          <button class="btn btn-action" style="background: #2563eb; color: #fff; border-color: #3b82f6;" onclick="recordAction('CHECK_OUT')">📤 XE RA BÃI</button>
          <button class="btn btn-action" onclick="recordAction('INSPECT')">🔍 KIỂM TRA ĐỐI SOÁT</button>
        </div>
      </div>

      <!-- TRẠM KẾT NỐI ĐẦU ĐỌC NFC / RFID TRÊN WINDOWS -->
      <div class="panel">
        <div class="panel-title">
          <span>TRUNG TÂM KẾT NỐI ĐẦU ĐỌC NFC &amp; RFID WINDOWS</span>
          <span style="color: #10b981; font-size: 11px;">ĐANG HOẠT ĐỘNG</span>
        </div>

        <div class="hardware-hub">
          <div class="readers-status-bar">
            <!-- 1. Đầu đọc USB HID Wedge -->
            <div id="statusWedge" class="reader-pill connected">
              <span class="reader-dot active"></span>
              <div>
                <strong style="color: #e2e8f0;">USB Giả Lập Phím (HID)</strong>
                <div style="font-size: 10px; color: #94a3b8;">Sẵn sàng nhận mã (Enter/Tab)</div>
              </div>
            </div>

            <!-- 2. Đầu đọc ACR122U (WebHID) -->
            <div id="statusAcr122u" class="reader-pill">
              <span id="dotAcr122u" class="reader-dot"></span>
              <div style="flex: 1;">
                <strong style="color: #e2e8f0;">ACS ACR122U (WebHID)</strong>
                <div id="textAcr122u" style="font-size: 10px; color: #94a3b8;">Chưa kết nối</div>
              </div>
              <button class="btn" style="padding: 3px 8px; font-size: 10px;" onclick="connectWebHidAcr122u()">🔌 Kết Nối</button>
            </div>

            <!-- 3. Đầu đọc Cổng COM / Virtual Serial -->
            <div id="statusSerial" class="reader-pill">
              <span id="dotSerial" class="reader-dot"></span>
              <div style="flex: 1;">
                <strong style="color: #e2e8f0;">Cổng COM / Serial</strong>
                <div id="textSerial" style="font-size: 10px; color: #94a3b8;">Chưa mở cổng</div>
              </div>
              <button class="btn" style="padding: 3px 8px; font-size: 10px;" onclick="connectWebSerial()">🔌 Chọn COM</button>
            </div>

            <!-- 4. Windows PC/SC Server Listener (Port 8088) -->
            <div id="statusServer" class="reader-pill">
              <span id="dotServer" class="reader-dot"></span>
              <div>
                <strong style="color: #e2e8f0;">Cầu Nối PC/SC (:8088)</strong>
                <div id="textServer" style="font-size: 10px; color: #94a3b8;">Đang dò tìm...</div>
              </div>
            </div>
          </div>

          <!-- Nhật ký chuẩn đoán phần cứng thời gian thực -->
          <div style="font-size: 11px; color: #cbd5e1; margin-bottom: 4px; display: flex; justify-content: space-between;">
            <span>Chuẩn đoán phần cứng (Hardware Live Feed):</span>
            <span id="diagStatus" style="color: #34d399;">Sẵn sàng quẹt thẻ</span>
          </div>
          <div id="diagTerminal" class="diagnostic-terminal">Khởi động hệ thống kết nối đầu đọc... Sẵn sàng nhận tín hiệu thẻ từ!</div>
        </div>

        <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 6px;">Quẹt nhanh các thẻ có sẵn:</div>
        <div id="quickChips" class="quick-chips"></div>

        <div class="search-box">
          <input type="text" id="searchInput" placeholder="Gõ biển số, số thẻ hoặc quẹt mã thủ công..." onkeydown="if(event.key==='Enter') searchCard()">
          <button class="btn" onclick="searchCard()">Tìm kiếm</button>
        </div>
      </div>
    </div>

    <!-- CỘT PHẢI: NHẬT KÝ RA VÀO OFFLINE -->
    <div>
      <div class="panel">
        <div class="panel-title">
          <span>NHẬT KÝ QUÉT THẺ TRẠM KIỂM SOÁT</span>
          <span id="logCount" style="color: var(--accent);">0 lượt</span>
        </div>

        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>Thời Gian</th>
                <th>Biển Số</th>
                <th>Số Thẻ</th>
                <th>Hành Động</th>
                <th>Kết Quả</th>
              </tr>
            </thead>
            <tbody id="logsTableBody">
              <tr>
                <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">
                  Chưa có lượt quét nào trong phiên làm việc này.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style="margin-top: 10px; display: flex; justify-content: space-between; font-size: 11px; color: var(--text-muted);">
          <span>Dữ liệu lưu tự động trong trình duyệt Offline (LocalStorage).</span>
          <a href="#" style="color: #38bdf8; text-decoration: none;" onclick="clearLogs(); return false;">Xóa nhật ký</a>
        </div>
      </div>

      <div class="panel" style="background: #020617;">
        <div class="panel-title">
          <span>HƯỚNG DẪN KẾT NỐI ĐẦU ĐỌC NFC TRÊN WINDOWS</span>
        </div>
        <div style="font-size: 12px; color: #cbd5e1; line-height: 1.6;">
          • <strong>Đầu đọc USB Giả Lập Phím (Sycreader, R60D, EM4100):</strong> Cắm vào máy tính là quẹt được ngay, hệ thống tự động đổi mã 10 số sang Hex UID.<br>
          • <strong>Đầu đọc ACS ACR122U / ACR1252U:</strong> Bấm nút <code>🔌 Kết Nối</code> ở mục ACR122U phía trên HOẶC chạy file <code>Ket-Noi-Dau-Doc-ACR122U.bat</code> để Windows tự động đẩy mã thẻ vào app!<br>
          • <strong>Thư mục Data:</strong> Mở <code>Data/Danh_Sach_The_Xe.csv</code> bằng Excel để sửa xe, sau đó bấm <code>📂 Nạp File Data CSV</code> để cập nhật!
        </div>
      </div>
    </div>
  </div>

  <script>
    // Dữ liệu ban đầu nạp từ hệ thống
    const DEFAULT_CARDS = ${cardsJson};
    let cards = [];
    let logs = [];
    let activeCard = null;

    // Khóa chống quét lặp
    let scanLock = false;
    let lastCode = '';
    let lastTime = 0;
    let cooldownTimer = null;
    let lastServerScanTime = 0;

    // Thiết bị phần cứng đã kết nối
    let activeHidDevice = null;
    let activeSerialPort = null;

    // Âm thanh Web Audio API thuần túy (100% Offline không cần file mp3)
    function playBeep(success = true) {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        if (success) {
          osc.frequency.setValueAtTime(880, ctx.currentTime);
          osc.frequency.setValueAtTime(1200, ctx.currentTime + 0.08);
          gain.gain.setValueAtTime(0.3, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
          osc.start();
          osc.stop(ctx.currentTime + 0.2);
        } else {
          osc.frequency.setValueAtTime(320, ctx.currentTime);
          gain.gain.setValueAtTime(0.4, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
          osc.start();
          osc.stop(ctx.currentTime + 0.35);
        }
      } catch (e) {}
    }

    function logDiagnostic(msg) {
      const term = document.getElementById('diagTerminal');
      const time = new Date().toLocaleTimeString('vi-VN');
      term.innerText = time + ' | ' + msg + '\\n' + term.innerText.slice(0, 1000);
      document.getElementById('diagStatus').innerText = msg.slice(0, 45);
    }

    function cleanCode(str) {
      return (str || '').toString().toLowerCase().replace(/[\\s.:\\-_]/g, '');
    }

    function reverseHex(hex) {
      const clean = hex.replace(/[^0-9a-fA-F]/g, '');
      if (clean.length % 2 !== 0) return hex;
      const pairs = [];
      for (let i = 0; i < clean.length; i += 2) {
        pairs.push(clean.slice(i, i + 2));
      }
      return pairs.reverse().join('');
    }

    // Thuật toán đối soát thẻ đa năng cho mọi đầu đọc (Hex, 10 số Decimal, Little-Endian, Reverse Hex, Wiegand)
    function findCardFlexible(rawInput) {
      if (!rawInput) return null;
      const term = rawInput.trim();
      const cleaned = cleanCode(term);
      if (!cleaned) return null;

      // 1. So khớp trực tiếp thông thường
      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        if (
          cleanCode(c.cardNumber) === cleaned ||
          cleanCode(c.cardUid) === cleaned ||
          cleanCode(c.licensePlate) === cleaned ||
          (c.cardNumber && c.cardNumber.trim().toLowerCase() === term.toLowerCase()) ||
          (c.cardUid && c.cardUid.trim().toLowerCase() === term.toLowerCase()) ||
          (c.licensePlate && c.licensePlate.trim().toLowerCase() === term.toLowerCase())
        ) {
          return c;
        }
      }

      // 2. Nếu đầu vào là chuỗi số thập phân (đầu đọc USB RFID thường gửi 10 chữ số)
      const isDigits = /^\\d+$/.test(cleaned);
      if (isDigits && cleaned.length >= 4) {
        try {
          const decBig = BigInt(cleaned);
          const hexFull = decBig.toString(16).toLowerCase();
          const hex8 = hexFull.padStart(8, '0').slice(-8);
          const revHex8 = reverseHex(hex8).toLowerCase();

          for (let i = 0; i < cards.length; i++) {
            const c = cards[i];
            const cUidClean = cleanCode(c.cardUid);
            const cNumClean = cleanCode(c.cardNumber);

            if (cUidClean === hex8 || cUidClean === revHex8 || cUidClean === hexFull) {
              return c;
            }

            const cUidHex = (c.cardUid || '').replace(/[^0-9a-fA-F]/g, '');
            if (cUidHex.length >= 6) {
              try {
                const cDecBig = BigInt('0x' + cUidHex).toString();
                const cDecLittle = BigInt('0x' + reverseHex(cUidHex)).toString();
                if (
                  cleaned === cDecBig ||
                  cleaned === cDecLittle ||
                  cleaned.padStart(10, '0') === cDecBig.padStart(10, '0') ||
                  cleaned.padStart(10, '0') === cDecLittle.padStart(10, '0')
                ) {
                  return c;
                }
              } catch(e) {}
            }

            if (cleaned.replace(/^0+/, '') === cNumClean.replace(/^0+/, '')) {
              return c;
            }
          }
        } catch(e) {}
      }

      // 3. Nếu đầu vào là Hex nhưng số thẻ lưu dạng số hoặc ngược lại
      const isHexOnly = /^[0-9a-f]+$/i.test(cleaned);
      if (isHexOnly && cleaned.length >= 6) {
        const revHexStr = reverseHex(cleaned).toLowerCase();
        for (let i = 0; i < cards.length; i++) {
          const c = cards[i];
          if (cleanCode(c.cardUid) === revHexStr) {
            return c;
          }
        }
      }

      return null;
    }

    // Khởi tạo ứng dụng
    function init() {
      const savedCards = localStorage.getItem('nfc_offline_cards');
      if (savedCards) {
        try { cards = JSON.parse(savedCards); } catch(e) { cards = DEFAULT_CARDS; }
      } else {
        cards = DEFAULT_CARDS;
      }

      const savedLogs = localStorage.getItem('nfc_offline_logs');
      if (savedLogs) {
        try { logs = JSON.parse(savedLogs); } catch(e) { logs = []; }
      }

      if (cards.length > 0) {
        displayCard(cards[0]);
      }
      renderQuickChips();
      renderLogs();
      setupKeyboardListener();
      checkAutoReconnectHid();
      startLocalServerPolling();
      logDiagnostic('Đã nạp sẵn ' + cards.length + ' thẻ xe vào hệ thống.');
    }

    function displayCard(card, isNewScan = false, source = '') {
      activeCard = card;
      document.getElementById('cardPlate').innerText = card.licensePlate || 'CHƯA CÓ';
      document.getElementById('cardUid').innerText = card.cardUid || 'N/A';
      document.getElementById('cardNumber').innerText = card.cardNumber || 'N/A';
      document.getElementById('cardType').innerText = card.vehicleType || 'Xe tay ga';
      document.getElementById('cardModel').innerText = card.vehicleModel || '';
      document.getElementById('cardOwner').innerText = card.ownerName || 'Cư dân / Khách';
      document.getElementById('cardLocation').innerText = card.unitLocation || 'Khu gửi xe';
      document.getElementById('cardFreq').innerText = card.frequency || '13.56MHz NFC';
      document.getElementById('cardPhone').innerText = card.ownerPhone || 'Chưa cập nhật';

      const statusEl = document.getElementById('cardStatusBadge');
      if (card.status === 'LOCKED') {
        statusEl.innerText = 'BỊ KHÓA';
        statusEl.style.color = '#ef4444';
      } else {
        statusEl.innerText = 'ĐANG HOẠT ĐỘNG';
        statusEl.style.color = '#10b981';
      }

      if (isNewScan) {
        playBeep(card.status !== 'LOCKED');
        logDiagnostic('ĐỐI SOÁT THÀNH CÔNG [' + (source || 'Đầu đọc') + ']: BKS ' + card.licensePlate + ' • Số thẻ ' + card.cardNumber);
      }
    }

    // Cơ chế khóa quét trùng đồng thời và chốt giữ thẻ (Latch Lock)
    function triggerScan(code, source = 'Đầu đọc USB') {
      if (scanLock) return;
      const clean = cleanCode(code);
      if (!clean) return;

      const now = Date.now();
      const matched = findCardFlexible(code);

      // Nếu đang hiển thị chính xe này và người dùng vẫn đang giữ thẻ:
      if (matched && activeCard && (activeCard.id === matched.id || cleanCode(activeCard.cardNumber) === clean || cleanCode(activeCard.cardUid) === clean)) {
        return; // Đã nhận diện và đang hiển thị, không lặp lại!
      }

      if (lastCode === clean && now - lastTime < 15000) {
        return;
      }
      if (now - lastTime < 1200) {
        return;
      }

      scanLock = true;
      lastCode = clean;
      lastTime = now;
      setTimeout(() => { scanLock = false; }, 1500);

      showLockBanner(4);

      if (matched) {
        displayCard(matched, true, source);
        addLog({
          timestamp: new Date().toLocaleTimeString('vi-VN'),
          plate: matched.licensePlate,
          number: matched.cardNumber,
          action: 'INSPECT',
          result: matched.status === 'LOCKED' ? 'LOCKED' : 'VALID'
        });
      } else {
        playBeep(false);
        logDiagnostic('CẢNH BÁO [' + source + ']: Thẻ chưa đăng ký (Mã: ' + code + ')');
        alert('Phát hiện mã thẻ chưa đăng ký: ' + code);
      }
    }


    function showLockBanner(seconds) {
      const banner = document.getElementById('lockBanner');
      const secEl = document.getElementById('cooldownSeconds');
      banner.style.display = 'flex';
      secEl.innerText = seconds;

      if (cooldownTimer) clearInterval(cooldownTimer);
      let remain = seconds;
      cooldownTimer = setInterval(() => {
        remain--;
        secEl.innerText = remain;
        if (remain <= 0) {
          clearInterval(cooldownTimer);
          banner.style.display = 'none';
        }
      }, 1000);
    }

    function unlockCooldown() {
      scanLock = false;
      lastCode = '';
      lastTime = 0;
      if (cooldownTimer) clearInterval(cooldownTimer);
      document.getElementById('lockBanner').style.display = 'none';
      logDiagnostic('Đã mở khóa quét thủ công.');
    }

    function recordAction(action) {
      if (!activeCard) return;
      playBeep(true);
      addLog({
        timestamp: new Date().toLocaleTimeString('vi-VN'),
        plate: activeCard.licensePlate,
        number: activeCard.cardNumber,
        action: action,
        result: activeCard.status === 'LOCKED' ? 'LOCKED' : 'VALID'
      });
      alert('Đã ghi nhận ' + (action === 'CHECK_IN' ? 'XE VÀO BÃI' : action === 'CHECK_OUT' ? 'XE RA BÃI' : 'KIỂM TRA') + ' cho xe: ' + activeCard.licensePlate);
    }

    function addLog(log) {
      logs.unshift(log);
      if (logs.length > 200) logs.pop();
      try { localStorage.setItem('nfc_offline_logs', JSON.stringify(logs)); } catch(e){}
      renderLogs();
    }

    function renderLogs() {
      document.getElementById('logCount').innerText = logs.length + ' lượt';
      const tbody = document.getElementById('logsTableBody');
      if (logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:20px;">Chưa có lượt quét nào.</td></tr>';
        return;
      }
      tbody.innerHTML = logs.map(l => \`
        <tr>
          <td>\${l.timestamp}</td>
          <td><strong>\${l.plate}</strong></td>
          <td>\${l.number}</td>
          <td>\${l.action === 'CHECK_IN' ? '📥 Vào' : l.action === 'CHECK_OUT' ? '📤 Ra' : '🔍 Soát'}</td>
          <td><span style="color:\${l.result === 'VALID' ? '#10b981' : '#ef4444'}; font-weight:700;">\${l.result === 'VALID' ? 'HỢP LỆ' : 'BỊ KHÓA'}</span></td>
        </tr>
      \`).join('');
    }

    function clearLogs() {
      if (confirm('Bạn có chắc muốn xóa lịch sử quét phiên này?')) {
        logs = [];
        localStorage.removeItem('nfc_offline_logs');
        renderLogs();
      }
    }

    function renderQuickChips() {
      const container = document.getElementById('quickChips');
      container.innerHTML = cards.slice(0, 7).map((c, i) => \`
        <button class="chip" onclick="displayCard(cards[\${i}], true, 'Thẻ Mẫu')">
          \${c.cardNumber} • \${c.licensePlate}
        </button>
      \`).join('');
    }

    function searchCard() {
      const q = cleanCode(document.getElementById('searchInput').value);
      if (!q) return;
      triggerScan(q, 'Tìm kiếm');
      document.getElementById('searchInput').value = '';
    }

    // 1. BẮT PHÍM ĐẦU ĐỌC THẺ USB RFID / NFC KEYBOARD WEDGE (Enter, Tab & Burst Auto-Commit)
    function setupKeyboardListener() {
      let buffer = '';
      let lastK = 0;
      let burstTimer = null;

      window.addEventListener('keydown', (e) => {
        const isInputFocused = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
        const now = Date.now();
        const delta = now - lastK;
        lastK = now;

        if (delta > 120) {
          buffer = '';
        }

        // Nếu nhấn Enter hoặc Tab (đầu đọc gửi ký tự kết thúc)
        if (e.key === 'Enter' || e.key === 'Tab') {
          if (buffer.trim().length >= 2) {
            triggerScan(buffer.trim(), 'USB Keyboard Wedge');
            if (e.key === 'Tab') e.preventDefault();
          }
          buffer = '';
          if (burstTimer) clearTimeout(burstTimer);
          return;
        }

        if (e.key.length === 1) {
          buffer += e.key;

          // Cơ chế Auto-Commit nếu đầu đọc gõ tốc độ cao (<65ms/ký tự) mà không có phím Enter kết thúc
          if (burstTimer) clearTimeout(burstTimer);
          if (buffer.length >= 8 && delta < 65) {
            burstTimer = setTimeout(() => {
              if (buffer.trim().length >= 8) {
                triggerScan(buffer.trim(), 'USB Hardware Burst');
                buffer = '';
              }
            }, 85);
          }
        }
      });
    }

    // 2. KẾT NỐI ĐẦU ĐỌC ACS ACR122U QUA WEBHID TRỰC TIẾP
    async function connectWebHidAcr122u() {
      if (!('hid' in navigator)) {
        alert('Trình duyệt hiện tại không hỗ trợ WebHID API. Hãy mở app qua file "Chay-NFC-Parking-Offline.bat" bằng Microsoft Edge hoặc Google Chrome!');
        return;
      }
      try {
        logDiagnostic('Đang mở hộp thoại chọn đầu đọc ACR122U...');
        const devices = await navigator.hid.requestDevice({
          filters: [
            { vendorId: 0x072f } // Advanced Card Systems Ltd. (ACR122U)
          ]
        });

        if (devices.length === 0) {
          // Thử mở lại không giới hạn vendorId nếu reader dùng VID khác
          const allDevs = await navigator.hid.requestDevice({ filters: [] });
          if (allDevs.length > 0) attachHidDevice(allDevs[0]);
          return;
        }

        await attachHidDevice(devices[0]);
      } catch (err) {
        logDiagnostic('Lỗi kết nối WebHID: ' + err.message);
      }
    }

    async function attachHidDevice(device) {
      try {
        if (!device.opened) {
          await device.open();
        }
        activeHidDevice = device;
        const pill = document.getElementById('statusAcr122u');
        const dot = document.getElementById('dotAcr122u');
        const text = document.getElementById('textAcr122u');

        pill.classList.add('connected');
        dot.classList.add('active');
        text.innerText = device.productName || 'Đã kết nối';

        logDiagnostic('ĐÃ KẾT NỐI ACR122U: ' + (device.productName || 'USB NFC Reader'));

        device.addEventListener('inputreport', (event) => {
          const { data } = event;
          const bytes = [];
          for (let i = 0; i < data.byteLength; i++) {
            bytes.push(data.getUint8(i));
          }

          // Trích xuất UID từ report nhận về
          let hexUid = bytes.map(b => b.toString(16).padStart(2, '0').toUpperCase()).join(':');
          if (bytes.length >= 4) {
            // Lọc các byte header nếu là chuẩn CCID
            const potentialUidBytes = bytes.filter(b => b !== 0x00 && b !== 0x90).slice(-7);
            if (potentialUidBytes.length >= 4) {
              const uidStr = potentialUidBytes.map(b => b.toString(16).padStart(2, '0').toUpperCase()).join(':');
              triggerScan(uidStr, 'ACR122U WebHID');
              return;
            }
          }
          triggerScan(hexUid, 'ACR122U WebHID');
        });
      } catch (e) {
        logDiagnostic('Lỗi mở thiết bị HID: ' + e.message);
      }
    }

    async function checkAutoReconnectHid() {
      if ('hid' in navigator) {
        try {
          const devices = await navigator.hid.getDevices();
          if (devices.length > 0) {
            await attachHidDevice(devices[0]);
          }
        } catch(e) {}
      }
    }

    // 3. KẾT NỐI ĐẦU ĐỌC QUA CỔNG COM / VIRTUAL SERIAL (PN532, RC522, RS232)
    async function connectWebSerial() {
      if (!('serial' in navigator)) {
        alert('Trình duyệt không hỗ trợ Web Serial. Vui lòng chạy app qua file "Chay-NFC-Parking-Offline.bat"!');
        return;
      }
      try {
        const port = await navigator.serial.requestPort();
        await port.open({ baudRate: 9600 });
        activeSerialPort = port;

        const pill = document.getElementById('statusSerial');
        const dot = document.getElementById('dotSerial');
        const text = document.getElementById('textSerial');
        pill.classList.add('connected');
        dot.classList.add('active');
        text.innerText = 'Cổng COM đã mở';
        logDiagnostic('ĐÃ KẾT NỐI CỔNG COM SERIAL (9600 baud)');

        readSerialStream(port);
      } catch (err) {
        logDiagnostic('Lỗi cổng COM: ' + err.message);
      }
    }

    async function readSerialStream(port) {
      const textDecoder = new TextDecoderStream();
      const readableStreamClosed = port.readable.pipeTo(textDecoder.writable);
      const reader = textDecoder.readable.getReader();
      let serialBuffer = '';

      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          serialBuffer += value;
          if (serialBuffer.includes('\\n') || serialBuffer.includes('\\r')) {
            const parts = serialBuffer.split(/[\\r\\n]+/);
            for (let i = 0; i < parts.length - 1; i++) {
              const line = parts[i].trim();
              if (line.length >= 4) {
                triggerScan(line, 'Cổng COM Serial');
              }
            }
            serialBuffer = parts[parts.length - 1];
          }
        }
      } catch (e) {
        logDiagnostic('Ngắt kết nối Serial: ' + e.message);
      }
    }

    // 4. LẮNG NGHE CẦU NỐI WINDOWS PC/SC SERVICE (:8088/api/last-scan)
    function startLocalServerPolling() {
      if (!window.location.protocol.startsWith('http')) {
        document.getElementById('textServer').innerText = 'Chạy chế độ file://';
        return;
      }

      const pill = document.getElementById('statusServer');
      const dot = document.getElementById('dotServer');
      const text = document.getElementById('textServer');

      setInterval(async () => {
        try {
          const res = await fetch('/api/last-scan');
          if (res.ok) {
            pill.classList.add('connected');
            dot.classList.add('active');
            text.innerText = 'Đang lắng nghe PC/SC';

            const data = await res.json();
            if (data && data.uid && data.time && data.time > lastServerScanTime) {
              lastServerScanTime = data.time;
              triggerScan(data.uid, 'Cầu nối Windows PC/SC');
            }
          }
        } catch(e) {
          pill.classList.remove('connected');
          dot.classList.remove('active');
          text.innerText = 'Chưa bật bridge';
        }
      }, 600);
    }

    // Nạp file CSV từ thư mục Data
    function handleFileSelect(event) {
      const file = event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(e) {
        const text = e.target.result;
        parseAndLoadCsv(text);
      };
      reader.readAsText(file, 'utf-8');
    }

    function parseAndLoadCsv(csvText) {
      const lines = csvText.replace(/^\\uFEFF/, '').split(/\\r?\\n/).filter(l => l.trim().length > 0);
      if (lines.length < 2) {
        alert('File CSV không hợp lệ hoặc không có dữ liệu');
        return;
      }
      const newCards = [];
      for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(',').map(p => p.replace(/^"|"$/g, '').trim());
        if (parts.length >= 3 && (parts[1] || parts[2])) {
          newCards.push({
            id: 'card-' + (parts[1] || i),
            cardUid: parts[0] || ('04:AUTO:' + i),
            cardNumber: parts[1] || ('THE-' + i),
            licensePlate: parts[2] || 'CHƯA CÓ BKS',
            vehicleType: parts[3] || 'Xe tay ga',
            vehicleModel: parts[4] || '',
            frequency: parts[5] || 'DUAL',
            vehicleImage: parts[6] || '',
            ownerName: parts[7] || 'Cư dân',
            ownerPhone: parts[8] || '',
            unitLocation: parts[9] || '',
            status: (parts[10] && parts[10].toLowerCase().includes('khóa')) ? 'LOCKED' : 'ACTIVE',
            registeredDate: parts[11] || new Date().toISOString().slice(0, 10),
            notes: parts[12] || ''
          });
        }
      }
      if (newCards.length > 0) {
        cards = newCards;
        try { localStorage.setItem('nfc_offline_cards', JSON.stringify(cards)); } catch(e){}
        renderQuickChips();
        displayCard(cards[0]);
        logDiagnostic('ĐÃ NẠP THÀNH CÔNG ' + newCards.length + ' THẺ XE TỪ CSV');
        alert('Đã nạp thành công ' + newCards.length + ' thẻ xe từ file CSV!');
      }
    }

    function exportDataToCsv() {
      let csv = '\\uFEFFMã số thẻ (UID),Number (Số thẻ),Biển số xe,Loại xe,Mẫu xe,Tần số thẻ,Hình ảnh xe,Chủ sở hữu,Số điện thoại,Vị trí căn hộ,Trạng thái,Ngày đăng ký,Ghi chú\\r\\n';
      cards.forEach(c => {
        csv += [
          '"' + (c.cardUid || '') + '"',
          '"' + (c.cardNumber || '') + '"',
          '"' + (c.licensePlate || '') + '"',
          '"' + (c.vehicleType || '') + '"',
          '"' + (c.vehicleModel || '') + '"',
          '"' + (c.frequency || 'DUAL') + '"',
          '"' + (c.vehicleImage || '') + '"',
          '"' + (c.ownerName || '') + '"',
          '"' + (c.ownerPhone || '') + '"',
          '"' + (c.unitLocation || '') + '"',
          '"' + (c.status === 'LOCKED' ? 'Bị khóa' : 'Hoạt động') + '"',
          '"' + (c.registeredDate || '') + '"',
          '"' + (c.notes || '') + '"'
        ].join(',') + '\\r\\n';
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'Danh_Sach_The_Xe_Windows_Offline.csv';
      a.click();
    }

    function resetDefaultData() {
      if (confirm('Khôi phục danh sách thẻ mẫu mặc định?')) {
        cards = DEFAULT_CARDS;
        try { localStorage.setItem('nfc_offline_cards', JSON.stringify(cards)); } catch(e){}
        renderQuickChips();
        displayCard(cards[0]);
        alert('Đã khôi phục ' + cards.length + ' thẻ mẫu ban đầu!');
      }
    }

    init();
  </script>
</body>
</html>`;
}

/**
 * Tạo và đóng gói toàn bộ bộ cài đặt Offline cho hệ điều hành Windows (PC / Laptop)
 * Bao gồm thư mục Data/ chứa CSV và SQL để sửa trực tiếp, hỗ trợ 100% đầu đọc USB NFC/RFID
 */
export async function generateWindowsOfflineZipBlob(currentCards?: NFCCardRecord[]): Promise<Blob> {
  const zip = new JSZip();
  const effectiveCards = currentCards && currentCards.length > 0 ? currentCards : INITIAL_CARDS;

  // 1. Thư mục "Data/" - Chứa dữ liệu CSV và SQL trực tiếp cho lập trình viên và quản lý bãi xe
  const dataFolder = zip.folder('Data');
  if (dataFolder) {
    // 1.1. File CSV danh sách toàn bộ thẻ xe
    dataFolder.file('Danh_Sach_The_Xe.csv', generateCardsCsvContent(effectiveCards));

    // 1.2. File SQL Database Schema + Seed Data
    dataFolder.file('Du_Lieu_The_Xe.sql', generateCardsSqlContent(effectiveCards));

    // 1.3. File mẫu thêm thẻ mới
    const sampleCards: NFCCardRecord[] = [
      {
        id: 'sample-1',
        cardUid: '04:7B:A2:91:80:64:80',
        cardNumber: 'THE-0201',
        licensePlate: '29A-123.45',
        vehicleType: 'Ô tô 4-7 chỗ',
        vehicleModel: 'Toyota Corolla Cross Trắng',
        frequency: '13.56MHz',
        ownerName: 'Nguyễn Văn Mẫu',
        ownerPhone: '0912 345 678',
        unitLocation: 'P.1205 Tòa A',
        status: 'ACTIVE',
        registeredDate: '2026-03-15',
        notes: 'Thẻ gửi xe ô tô tháng',
        vehicleImage: ''
      },
      {
        id: 'sample-2',
        cardUid: '44:57:6C:BA',
        cardNumber: '13899',
        licensePlate: '59-B1 678.90',
        vehicleType: 'Xe tay ga',
        vehicleModel: 'Honda SH 150i Đỏ',
        frequency: 'DUAL',
        ownerName: 'Trần Thị Thử',
        ownerPhone: '0988 777 666',
        unitLocation: 'Căn hộ B-0502',
        status: 'ACTIVE',
        registeredDate: '2026-03-15',
        notes: 'Thẻ kép 125K/13.56M',
        vehicleImage: ''
      }
    ];
    dataFolder.file('Mau_Them_The_Moi.csv', generateCardsCsvContent(sampleCards));

    // 1.4. Hướng dẫn sửa dữ liệu
    const readmeData = `================================================================================
HUONG DAN CHINH SUA DU LIEU THE XE (DATA DIRECTORY) - NFC PARKING PRO
================================================================================

Thu muc "Data/" nay duoc tao de:
- Lap trinh vien (Developer) can tich hop he thong SQL, REST API hoac backup.
- Quan ly bai xe can them, sua, xoa hang loat the xe bang Microsoft Excel hoac SQL.

1. FILE "Danh_Sach_The_Xe.csv":
   - Dinh dang: CSV chuan UTF-8 co BOM (Mo truc tiep tren Microsoft Excel khong bi loi font).
   - Cach sua bang Excel:
     * Nhap dup chuot vao file de mo bang Excel.
     * Them dong moi hoac sua cac cot:
       - Cot A: Mã số thẻ (UID) - ví dụ: 04:7B:A2:91 hoặc E4:55:78:61.
       - Cot B: Number (Số thẻ định danh) - ví dụ: 13833 hoặc THE-01.
       - Cot C: Biển số xe - ví dụ: 29A-888.88 hoặc 59M2-286.11.
       - Cot D: Loại xe (Xe tay ga, Xe máy số, Ô tô 4-7 chỗ, Ô tô điện,...).
       - Cot E: Mẫu xe (Honda SH 150i, VinFast VF8, Toyota Vios,...).
       - Cot F: Tần số thẻ (13.56MHz, 125KHz hoặc DUAL).
       - Cot H: Chủ sở hữu.
       - Cot I: Số điện thoại.
       - Cot J: Vị trí căn hộ.
       - Cot K: Trạng thái (Hoạt động, Bị khóa, Hết hạn).
       - Cot L: Ngày đăng ký.
       - Cot M: Ghi chú.
     * Bam Ctrl+S de luu file CSV.
   - Cach cap nhat vao ung dung:
     * Mo ung dung bang file "Chay-NFC-Parking-Offline.bat".
     * Nhan nut "📂 Nạp File Data CSV" o goc phai tren cung va chon file nay!

2. FILE "Du_Lieu_The_Xe.sql":
   - Chup schema bang \`vehicle_cards\` va \`scan_logs\` cung toan bo tap lenh INSERT INTO.
   - Tuong thich:
     * SQLite (khuyen dung de tao file .db offline).
     * MySQL / MariaDB (cho may chu noi bo phong an ninh).
     * PostgreSQL.
     * SQL Server (SSMS).
   - Phan mem mien phi khuyen dung: DBeaver, DB Browser for SQLite, HeidiSQL.
================================================================================
`;
    dataFolder.file('README_HUONG_DAN_SUA_DATA.txt', readmeData);
  }

  // 2. Thư mục "App/" - Chứa toàn bộ giao diện và mã nguồn ứng dụng Standalone chạy 100% Offline
  const appFolder = zip.folder('App');
  if (appFolder) {
    appFolder.file('index.html', generateStandaloneOfflineHtml(effectiveCards));
  }

  // 3. File khởi chạy chính Offline trên Windows (Batch file tích hợp máy chủ cục bộ HTTP Port 8088 & WebNFC / WebHID flags)
  const batOffline = `@echo off
chcp 65001 > nul
title NFC Parking Pro - Khoi Chay Ung Dung Windows Offline
color 0A
cls

echo ======================================================================
echo    NFC PARKING PRO v3.5 - HE THONG KIEM SOAT THE XE (OFFLINE WINDOWS)
echo ======================================================================
echo  [+] Che do: 100% OFFLINE (KHONG CAN KET NOI INTERNET)
echo  [+] Dau doc ho tro:
echo      - USB Keyboard Wedge RFID (125KHz / 13.56MHz Mifare)
echo      - ACS ACR122U / ACR1252U (WebHID & Windows PC/SC)
echo      - Dau doc cong COM / Serial (RS232 / UART / PN532)
echo  [+] Du lieu the: Thu muc "Data\\Danh_Sach_The_Xe.csv" & "Data\\Du_Lieu_The_Xe.sql"
echo ======================================================================
echo.

set "APP_DIR=%~dp0"
set "PORT=8088"

echo [*] Dang khoi dong May chu Cuc bo HTTP Port %PORT% de kich hoat WebHID / WebNFC...

:: Khoi chay Web Server cuc bo nhe bang PowerShell chay ngam (ho tro API quet the va phuc vu file)
start /B "" powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference = 'SilentlyContinue'; $listener = New-Object System.Net.HttpListener; $listener.Prefixes.Add('http://localhost:%PORT%/'); try { $listener.Start(); } catch { exit }; $root = '%APP_DIR%'.TrimEnd('\\'); $global:LastScan = @{ uid = ''; time = 0 }; while ($listener.IsListening) { $ctx = $listener.GetContext(); $req = $ctx.Request; $res = $ctx.Response; $res.Headers.Add('Access-Control-Allow-Origin', '*'); $urlPath = $req.Url.LocalPath; if ($urlPath -eq '/api/last-scan') { $json = ('{\"uid\":\"' + $global:LastScan.uid + '\",\"time\":' + $global:LastScan.time + '}'); $b = [System.Text.Encoding]::UTF8.GetBytes($json); $res.ContentType = 'application/json'; $res.OutputStream.Write($b, 0, $b.Length); } elseif ($urlPath -eq '/api/scan') { $uid = $req.QueryString['uid']; if (-not $uid) { $uid = $req.QueryString['code'] }; if ($uid) { $global:LastScan = @{ uid = $uid; time = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() } }; $b = [System.Text.Encoding]::UTF8.GetBytes('{\"ok\":true}'); $res.ContentType = 'application/json'; $res.OutputStream.Write($b, 0, $b.Length); } else { $filePath = [System.IO.Path]::Combine($root, $urlPath.TrimStart('/').Replace('/', '\\')); if ([System.IO.File]::Exists($filePath)) { $ext = [System.IO.Path]::GetExtension($filePath).ToLower(); if ($ext -eq '.html') { $res.ContentType = 'text/html; charset=utf-8' } elseif ($ext -eq '.js') { $res.ContentType = 'application/javascript' } elseif ($ext -eq '.css') { $res.ContentType = 'text/css' } elseif ($ext -eq '.csv') { $res.ContentType = 'text/csv; charset=utf-8' }; $bytes = [System.IO.File]::ReadAllBytes($filePath); $res.OutputStream.Write($bytes, 0, $bytes.Length); } else { $res.StatusCode = 404; } }; $res.Close(); }"

:: Cho server san sang
timeout /t 1 > nul

set "TARGET_URL=http://localhost:%PORT%/App/index.html"

:: Uu tien 1: Microsoft Edge App Mode voi flag WebNFC
where msedge >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [*] Phat hien Microsoft Edge - Khoi chay che do App Kiosk Offline...
    start "" msedge --app="%TARGET_URL%" --enable-features=WebNFC --enable-blink-features=WebNFC --window-size=1366,860 --start-maximized
    goto :DONE
)

:: Uu tien 2: Google Chrome App Mode voi flag WebNFC
where chrome >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [*] Phat hien Google Chrome - Khoi chay che do App Kiosk Offline...
    start "" chrome --app="%TARGET_URL%" --enable-features=WebNFC --enable-blink-features=WebNFC --window-size=1366,860 --start-maximized
    goto :DONE
)

:: Uu tien 3: Trinh duyet mac dinh cua he thong
echo [*] Khoi chay bang trinh duyet mac dinh...
start "" "%TARGET_URL%"

:DONE
echo.
echo ======================================================================
echo  [V] UNG DUNG DA KHOI CHAY THANH CONG!
echo  [!] Cam dau doc USB RFID hoac ACR122U vao may tinh va bat dau quet the.
echo  [!] Neu dung dau doc ACR122U, ban co the chay them file:
echo      "Ket-Noi-Dau-Doc-ACR122U.bat" de tu dong bat the 100%%!
echo ======================================================================
timeout /t 3 > nul
exit
`;
  zip.file('Chay-NFC-Parking-Offline.bat', batOffline);

  // 4. File cấu hình và kết nối chuyên sâu cho đầu đọc thông minh ACS ACR122U / ACR1252U (PC/SC Bridge)
  const acr122uBat = `@echo off
chcp 65001 > nul
title NFC Parking Pro - Cau Noi Dau Doc ACR122U / PC-SC
color 0B
cls

echo ======================================================================
echo    CAU NOI DAU DOC THONG MINH ACS ACR122U / PC-SC (WINDOWS NATIVE)
echo ======================================================================
echo  [+] Ket noi truc tiep vao Windows Smart Card Subsystem (winscard.dll)
echo  [+] Ho tro: ACS ACR122U, ACR1252U, HID Omnikey, Sony PaSoRi, Mifare
echo  [+] Khi quet the, ma UID se tu dong day vao ung dung dang chay!
echo ======================================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "& {
  Write-Host '[*] Dang khoi tao ket noi Smart Card PC/SC...' -ForegroundColor Yellow;
  
  $code = @'
  using System;
  using System.Text;
  using System.Runtime.InteropServices;
  
  public class WinSCard {
      [DllImport(\"winscard.dll\")]
      public static extern int SCardEstablishContext(uint dwScope, IntPtr pvReserved1, IntPtr pvReserved2, out IntPtr phContext);
      
      [DllImport(\"winscard.dll\", EntryPoint = \"SCardListReadersA\", CharSet = CharSet.Ansi)]
      public static extern int SCardListReaders(IntPtr hContext, string mszGroups, byte[] mszReaders, ref int pcchReaders);
      
      [DllImport(\"winscard.dll\", EntryPoint = \"SCardConnectA\", CharSet = CharSet.Ansi)]
      public static extern int SCardConnect(IntPtr hContext, string szReader, uint dwShareMode, uint dwPreferredProtocols, out IntPtr phCard, out uint pdwActiveProtocol);
      
      [DllImport(\"winscard.dll\")]
      public static extern int SCardDisconnect(IntPtr hCard, uint dwDisposition);
      
      [DllImport(\"winscard.dll\")]
      public static extern int SCardReleaseContext(IntPtr hContext);
      
      [DllImport(\"winscard.dll\")]
      public static extern int SCardTransmit(IntPtr hCard, ref SCARD_IO_REQUEST pioSendPci, byte[] pbSendBuffer, int cbSendLength, IntPtr pioRecvPci, byte[] pbRecvBuffer, ref int pcbRecvLength);
      
      [StructLayout(LayoutKind.Sequential)]
      public struct SCARD_IO_REQUEST {
          public uint dwProtocol;
          public int cbPciLength;
      }
  }
'@;

  try {
    Add-Type -TypeDefinition $code -Language CSharp;
  } catch {
    Write-Host '[!] Add-Type warning: ' $_.Exception.Message -ForegroundColor Gray;
  }

  $hContext = [IntPtr]::Zero;
  $ret = [WinSCard]::SCardEstablishContext(0, [IntPtr]::Zero, [IntPtr]::Zero, [ref]$hContext);
  if ($ret -ne 0) {
    Write-Host '[X] Khong the khoi tao Smart Card Resource Manager tren Windows!' -ForegroundColor Red;
    Write-Host '    Hay kiem tra dich vu \"Smart Card\" trong services.msc da Start chua.' -ForegroundColor Gray;
    pause;
    exit;
  }

  $readersBuf = New-Object byte[] 2048;
  $bufLen = 2048;
  $ret = [WinSCard]::SCardListReaders($hContext, $null, $readersBuf, [ref]$bufLen);
  if ($ret -ne 0 -or $bufLen -le 2) {
    Write-Host '[!] Chua tim thay dau doc the PC/SC (ACR122U). Vui long cam dau doc vao cong USB!' -ForegroundColor Yellow;
    Write-Host '    He thong se tiep tuc kiem tra dinh ky...' -ForegroundColor Gray;
  } else {
    $readerStr = [System.Text.Encoding]::ASCII.GetString($readersBuf, 0, $bufLen - 2);
    Write-Host \"[V] DA PHAT HIEN DAU DOC: $readerStr\" -ForegroundColor Green;
  }

  Write-Host '';
  Write-Host '======================================================================' -ForegroundColor Cyan;
  Write-Host '  SAN SANG! HAY AP THE NFC VAO MAT DAU DOC ACR122U... (Nhan Ctrl+C de thoat)' -ForegroundColor Green;
  Write-Host '======================================================================' -ForegroundColor Cyan;
  Write-Host '';

  $lastUid = '';
  $lastTime = 0;

  while ($true) {
    $readersBuf = New-Object byte[] 2048;
    $bufLen = 2048;
    $ret = [WinSCard]::SCardListReaders($hContext, $null, $readersBuf, [ref]$bufLen);
    if ($ret -eq 0 -and $bufLen -gt 2) {
      $readerNames = [System.Text.Encoding]::ASCII.GetString($readersBuf, 0, $bufLen - 2).Split(\"\`0\");
      foreach ($rName in $readerNames) {
        if ([string]::IsNullOrWhiteSpace($rName)) { continue };
        $hCard = [IntPtr]::Zero;
        $activeProto = 0;
        # Connect T=0 or T=1 or DIRECT
        $connRet = [WinSCard]::SCardConnect($hContext, $rName, 2, 3, [ref]$hCard, [ref]$activeProto);
        if ($connRet -eq 0 -and $hCard -ne [IntPtr]::Zero) {
          # Send APDU FF CA 00 00 00 (Get UID)
          $sendPci = New-Object WinSCard+SCARD_IO_REQUEST;
          $sendPci.dwProtocol = $activeProto;
          $sendPci.cbPciLength = 8;
          $apdu = [byte[]]@(0xFF, 0xCA, 0x00, 0x00, 0x00);
          $recvBuf = New-Object byte[] 256;
          $recvLen = 256;
          $txRet = [WinSCard]::SCardTransmit($hCard, [ref]$sendPci, $apdu, 5, [IntPtr]::Zero, $recvBuf, [ref]$recvLen);
          if ($txRet -eq 0 -and $recvLen -ge 2) {
            # 2 byte cuoi la 90 00
            $uidLen = $recvLen - 2;
            if ($uidLen -ge 4) {
              $hexPairs = for ($i = 0; $i -lt $uidLen; $i++) { $recvBuf[$i].ToString('X2') };
              $uid = $hexPairs -join ':';
              $rawHex = $hexPairs -join '';
              $now = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds();

              if ($uid -ne $lastUid -or ($now - $lastTime) -gt 3500) {
                $lastUid = $uid;
                $lastTime = $now;
                try { [Console]::Beep(1400, 120); } catch {};
                Write-Host \"[\" (Get-Date -Format 'HH:mm:ss') \"] QUET THE THANH CONG: $uid (Raw: $rawHex)\" -ForegroundColor Green;
                
                # Gui qua Local Server API
                try {
                  $wc = New-Object System.Net.WebClient;
                  $wc.DownloadString(\"http://localhost:8088/api/scan?uid=\" + $uid);
                } catch {};
              }
            }
          }
          [WinSCard]::SCardDisconnect($hCard, 0) | Out-Null;
        }
      }
    }
    Start-Sleep -Milliseconds 300;
  }
}"
`;
  zip.file('Ket-Noi-Dau-Doc-ACR122U.bat', acr122uBat);

  // 5. File kiểm tra chuẩn đoán thiết bị đầu đọc NFC/RFID trên Windows
  const checkDevicesBat = `@echo off
chcp 65001 > nul
title NFC Parking Pro - Kiem Tra Thiet Bi Dau Doc Windows
color 0E
cls

echo ======================================================================
echo    CHUAN DOAN PHAN CUNG DAU DOC USB NFC & RFID TREN WINDOWS
echo ======================================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "& {
  Write-Host '1. DANH SACH DAU DOC SMART CARD (ACR122U, PC/SC):' -ForegroundColor Cyan;
  $smartCards = Get-PnpDevice -Class 'SmartCardReader' -ErrorAction SilentlyContinue;
  if ($smartCards) {
    $smartCards | Format-Table -Property FriendlyName, Status, InstanceId;
  } else {
    Write-Host '   [Chua phat hien dau doc Smart Card nao dang cam]' -ForegroundColor Gray;
  }

  Write-Host '';
  Write-Host '2. DANH SACH DAU DOC USB KEYBOARD HID (RFID 125K/13.56M WEDGE):' -ForegroundColor Cyan;
  $hidDevs = Get-PnpDevice -Class 'HIDClass' -ErrorAction SilentlyContinue | Where-Object { $_.FriendlyName -match 'RFID|NFC|Barcode|POS|Keyboard|Card' -or $_.InstanceId -match 'VID_072F|VID_04D9' };
  if ($hidDevs) {
    $hidDevs | Format-Table -Property FriendlyName, Status, InstanceId;
  } else {
    Write-Host '   [Cac thiet bi ban phim USB dang hoat dong binh thuong]' -ForegroundColor Gray;
  }

  Write-Host '';
  Write-Host '3. DANH SACH CONG COM / VIRTUAL SERIAL (PN532 / RS232):' -ForegroundColor Cyan;
  $ports = Get-PnpDevice -Class 'Ports' -ErrorAction SilentlyContinue;
  if ($ports) {
    $ports | Format-Table -Property FriendlyName, Status;
  } else {
    Write-Host '   [Khong co cong COM nao]' -ForegroundColor Gray;
  }
}"

echo ======================================================================
echo  Neu can ho tro ky thuat, hay xem file "README_WINDOWS_OFFLINE.txt"!
echo ======================================================================
pause
`;
  zip.file('Kiem-Tra-Dau-Doc-NFC.bat', checkDevicesBat);

  // 6. File khởi chạy trực tiếp không cần Server (dành cho PC không có quyền mở port localhost)
  const batDirect = `@echo off
chcp 65001 > nul
title NFC Parking Pro - Khoi Chay Truc Tiep (Direct Mode)
color 07
cls

echo Dang mo ung dung truc tiep tu tep App\\index.html...
set "APP_PATH=%~dp0App\\index.html"

where msedge >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    start "" msedge --app="file://%APP_PATH%" --start-maximized
    exit
)

where chrome >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    start "" chrome --app="file://%APP_PATH%" --start-maximized
    exit
)

start "" "file://%APP_PATH%"
exit
`;
  zip.file('Chay-Truc-Tiep-Khong-Can-Server.bat', batDirect);

  // 7. PowerShell Script tạo Shortcut Desktop
  const psInstaller = `# PowerShell Setup Script cho Windows 10 / Windows 11
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  DANG TAO SHORTCUT DESKTOP CHO NFC PARKING PRO (OFFLINE)  " -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

$CurrentDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
$TargetBat = "$CurrentDir\\Chay-NFC-Parking-Offline.bat"
$DesktopPath = [Environment]::GetFolderPath("Desktop")
$StartMenuPath = [Environment]::GetFolderPath("StartMenu") + "\\Programs"

$WshShell = New-Object -ComObject WScript.Shell

# Tao Shortcut tren Desktop
$ShortcutPath = "$DesktopPath\\NFC Parking Pro (Offline).lnk"
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $TargetBat
$Shortcut.WorkingDirectory = $CurrentDir
$Shortcut.Description = "He thong kiem tra the tu NFC & RFID quan ly bai xe (Offline)"
$Shortcut.Save()

Write-Host "[OK] Da tao Shortcut ngoai Desktop thanh cong!" -ForegroundColor Green

# Tao Shortcut trong Start Menu
$StartShortcutPath = "$StartMenuPath\\NFC Parking Pro (Offline).lnk"
$StartShortcut = $WshShell.CreateShortcut($StartShortcutPath)
$StartShortcut.TargetPath = $TargetBat
$StartShortcut.WorkingDirectory = $CurrentDir
$StartShortcut.Description = "NFC Parking Pro Offline"
$StartShortcut.Save()

Write-Host "[OK] Da them ung dung vao Start Menu Windows!" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "HOAN TAT! Ban co the mo ung dung ngay tu man hinh Desktop!" -ForegroundColor Green
Start-Sleep -Seconds 3
`;
  zip.file('Tao-Shortcut-Desktop.ps1', psInstaller);

  // 8. File hướng dẫn sử dụng toàn diện
  const readmeContent = `================================================================================
HUONG DAN CAI DAT & KET NOI DAU DOC NFC / RFID OFFLINE TREN WINDOWS
================================================================================

Bo cai dat nay duoc thiet ke de hoat dong 100% OFFLINE (khong can mang Internet)
tren tat ca cac may tinh de ban PC va Laptop chay Windows 10 hoac Windows 11.

1. CACH MO UNG DUNG:
   - Cach 1 (Khuyen dung - Ho tro day du dau doc):
     Nhap dup chuot vao file "Chay-NFC-Parking-Offline.bat".
     File nay se tu dong khoi chay may chu cuc bo an toan (localhost:8088),
     mo trinh duyet Edge hoac Chrome o che do Kiosk toan man hinh va kich hoat
     toan bo API phan cung WebHID, Web Serial va WebNFC!
   - Cach 2 (Tao bieu tuong Desktop):
     Chuot phai vao file "Tao-Shortcut-Desktop.ps1", chon "Run with PowerShell".
     Bieu tuong "NFC Parking Pro (Offline)" se xuat hien ngay ngoai man hinh Desktop!

2. HUONG DAN KET NOI CAC LOAI DAU DOC THE TREN WINDOWS:

   A. DAU DOC USB GIA LAP BAN PHIM (KEYBOARD WEDGE):
      - Cac dong dau doc: SYC-ID-IC, R60D, R20C, EM4100 125KHz, Mifare 13.56MHz USB.
      - Cach su dung: Cam dau doc vao cong USB may tinh. Khong can driver!
      - Tinh nang dac biet: He thong da tich hop bo giai ma da nang:
        * Tu dong doi ma 10 so thap phan sang Hex UID (vi du: 3830741089 -> E4:55:78:61).
        * Tu dong nhan dien ca phim Enter, phim Tab hoac che do ban nhanh (Burst).
        * Khop ngay lap tuc ca Bien so xe va Hinh anh xe!

   B. DAU DOC THONG MINH ACS ACR122U / ACR1252U (PC/SC & WEBHID):
      - Day la loai dau doc NFC pho bien nhat tai cac bai xe Viet Nam.
      - Co 2 cach de ung dung ket noi voi ACR122U:
        * Cach 1 (Qua giao dien WebHID):
          Mo app, tai khung "TRUNG TÂM KẾT NỐI ĐẦU ĐỌC", bam nut "🔌 Kết Nối" o muc ACR122U.
          Chon thiet bi ACR122U va bam Connect.
        * Cach 2 (Cau noi Windows PC/SC chuyen dung - Khuyen dung):
          Nhap dup chuot vao file "Ket-Noi-Dau-Doc-ACR122U.bat".
          Cua so lenh se chay ngam, tu dong phat am thanh Bip va day ma the truc tiep
          vao giao dien bãi xe moi khi co nguoi quet the!

   C. DAU DOC CONG COM / VIRTUAL SERIAL (PN532 / RS232 / UART):
      - Mo app, bam nut "🔌 Chọn COM" o muc Cổng COM / Serial.
      - Chon cong COM (COM3, COM4,...) voi baudrate 9600.

3. THU MUC DU LIEU "Data/":
   - "Danh_Sach_The_Xe.csv": Toan bo du lieu the xe hien tai.
     Mo bang Microsoft Excel de them/sua/xoa xe va luu lai (Ctrl+S).
   - "Du_Lieu_The_Xe.sql": Script SQL tao bang va INSERT du lieu danh cho lap trinh vien.
   - Sau khi sua file CSV, mo ung dung va bam nut "📂 Nạp File Data CSV" o goc phai tren!

4. KIEM TRA VA CHUAN DOAN THIET BI:
   - Nhap dup chuot vao file "Kiem-Tra-Dau-Doc-NFC.bat" de xem Windows da nhan dien dau doc chua.

Chuc ban van hanh he thong bai giu xe an toan va hieu qua!
================================================================================
`;
  zip.file('README_WINDOWS_OFFLINE.txt', readmeContent);

  return zip.generateAsync({ type: 'blob', mimeType: 'application/zip' });
}

/**
 * Tải trọn bộ file cài đặt offline Windows về máy
 */
export async function downloadWindowsOfflineZip(currentCards?: NFCCardRecord[]): Promise<void> {
  const blob = await generateWindowsOfflineZipBlob(currentCards);
  const now = new Date().toISOString().slice(0, 10);
  const fileName = `NFC-Parking-Pro-Windows-Offline-Data_${now}.zip`;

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
 * Tải trực tiếp file CSV từ thư mục Data
 */
export function downloadDataCsv(cards: NFCCardRecord[]): void {
  const content = generateCardsCsvContent(cards);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Danh_Sach_The_Xe.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Tải trực tiếp file SQL từ thư mục Data
 */
export function downloadDataSql(cards: NFCCardRecord[]): void {
  const content = generateCardsSqlContent(cards);
  const blob = new Blob([content], { type: 'application/sql;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Du_Lieu_The_Xe.sql';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
