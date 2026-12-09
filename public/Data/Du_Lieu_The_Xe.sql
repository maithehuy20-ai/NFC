-- ==============================================================================
-- DATABASE SCHEMA & SEED DATA: REMIX NFC PARKING PRO (WINDOWS OFFLINE)
-- He thong quan ly the tu xe may & o to
-- Tuong thich: SQLite, MySQL, PostgreSQL, Microsoft SQL Server
-- Ngay tao: 2026-10-29T00:17:18.334Z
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

-- Chi muc tim kiem nhanh theo Ma the va Bien so xe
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
-- 3. DU LIEU THE XE MAU BAN DAU (87 THE XE)
-- ==============================================================================

INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-1', '04:7B:A2:91:80:64:80', 'THE-0101', '29A-888.88', 'Ô tô 4-7 chỗ', 'Volkswagen T-Cross White SUV', '13.56MHz', '/src/assets/images/car_suv_white_1792137930641.jpg', 'Nguyễn Văn Hùng', '0912 345 678', 'Căn hộ P.1802 - Tháp Landmark', 'ACTIVE', '2025-01-15', 'Thẻ gửi xe ô tô tháng VIP (Tần số 13.56MHz NFC)');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-2', 'C4:63:1A:61', '13833', 'A3A02-13833', 'Xe tay ga', 'Honda SH 150i ABS Đỏ Mận', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYỄN THỊ NGỌC TRÂM', '0902 580 666', 'C22-10', 'ACTIVE', '2025-01-15', 'Thẻ kép 2 tần số: 125KHz RFID & 13.56MHz NFC');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-3', '7D:5E:C8:FD', '14843', 'D2710-14843', 'Xe tay ga', 'Honda SH 150i Đen Nhám', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'LÊ GIA HẢO', '0902 581 666', 'C20-21 ƯU TIÊN', 'ACTIVE', '2025-01-16', 'Thẻ kép 2 tần số: 125KHz RFID & 13.56MHz NFC');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-4', '44:57:6C:BA', '450', '36B6-46053', 'Xe tay ga', 'Honda Lead 125cc Bạc', '125KHz', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'TRỊNH THỊ CÚC', '0902 590 666', 'B12-20', 'ACTIVE', '2025-01-25', 'Thẻ bãi xe 125KHz (Số thẻ 450)');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-5', 'E4:0F:2C:3B', '2088', '59M2-28611', 'Xe tay ga', 'Honda Vision Trắng', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'BÀNH GIA MẪN B20.12', '0902 592 666', 'D12-03', 'ACTIVE', '2025-01-27', 'Thẻ kép 125KHz & 13.56MHz');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-6', '04:45:9D:E1:8B:3C:80', 'THE-0104', '51K-231.08', 'Ô tô điện', 'VinFast VF8 Xanh Biển', '13.56MHz', '/src/assets/images/electric_car_vinfast_1792137930807.jpg', 'Phạm Minh Đức', '0934 112 233', 'Căn hộ P.0908 - Tháp B', 'ACTIVE', '2025-03-01', 'Đăng ký kèm gói sạc trụ sạc tầng hầm B2');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-C4_63_1A_61', 'C4:63:1A:61', 'C4:63:1A:61', 'A3A02-13833', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI NGOC TRAM', '0902 580 666', 'C22-10', 'ACTIVE', '2025-01-15', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-7D_5E_C8_FD', '7D:5E:C8:FD', '7D:5E:C8:FD', 'D2710-14843', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'LE GIA HAO', '0902 581 666', 'C20-21', 'ACTIVE', '2025-01-16', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-7D_AE_E5_FD', '7D:AE:E5:FD', '7D:AE:E5:FD', 'D3A07-14854', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'TRAN QUOC VIET', '0902 582 666', 'C20-19', 'ACTIVE', '2025-01-17', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-2C_DA_FD_DF', '2C:DA:FD:DF', '2C:DA:FD:DF', 'B12B-15-12544', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'HOANG THI TUNG', '0902 583 666', 'C22-10', 'ACTIVE', '2025-01-18', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-5D_77_BF_FD', '5D:77:BF:FD', '5D:77:BF:FD', 'B2008-14851', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI CHUC QUYNH', '0902 584 666', 'A17-08', 'ACTIVE', '2025-01-19', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-0C_1A_F5_DF', '0C:1A:F5:DF', '0C:1A:F5:DF', 'B11-18-12540', 'Xe tay ga', 'Yamaha Grande', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'HUA THANH DUNG', '0902 585 666', 'B21-15', 'ACTIVE', '2025-01-20', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-8D_45_AE_FD', '8D:45:AE:FD', '8D:45:AE:FD', 'B2903-14855', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'HA MY VAN', '0902 586 666', 'B06-09', 'ACTIVE', '2025-01-21', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-6D_BF_D5_FD', '6D:BF:D5:FD', '6D:BF:D5:FD', 'B1206-14850', 'Xe tay ga', 'Honda SH Mode', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'DUONG HOANG MINH', '0902 587 666', 'B06-09', 'ACTIVE', '2025-01-22', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-2C_43_31_7B', '2C:43:31:7B', '2C:43:31:7B', 'C2005-21102', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'LE VAN LOI', '0902 588 666', 'D22-03', 'ACTIVE', '2025-01-23', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-7C_E9_67_7B', '7C:E9:67:7B', '7C:E9:67:7B', 'C2005-21101', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'LE VAN LOI', '0902 589 666', 'BQL', 'ACTIVE', '2025-01-24', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-44_57_6C_BA', '44:57:6C:BA', '44:57:6C:BA', '36B6-46053', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'TRINH THI CUC', '0902 590 666', 'B12-20', 'ACTIVE', '2025-01-25', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-AC_E4_15_A3', 'AC:E4:15:A3', 'AC:E4:15:A3', 'A1603-8532', 'Xe tay ga', 'Yamaha NVX', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'PHAM NHAT HUY', '0902 591 666', 'B18-10', 'ACTIVE', '2025-01-26', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-E4_0F_2C_3B', 'E4:0F:2C:3B', 'E4:0F:2C:3B', '59M2-28611', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'BANH GIA MAN', '0902 592 666', 'D12-03', 'ACTIVE', '2025-01-27', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-5D_4A_D5_55', '5D:4A:D5:55', '5D:4A:D5:55', '59P2-33132', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN TANG THI', '0902 593 666', 'C27-20', 'ACTIVE', '2025-01-28', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-7C_5A_10_F0', '7C:5A:10:F0', '7C:5A:10:F0', 'B1109-12543', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'DUONG VAN PHUC', '0902 594 666', 'C23-12', 'ACTIVE', '2025-01-29', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-0C_6E_48_29', '0C:6E:48:29', '0C:6E:48:29', '75L1-8678', 'Xe tay ga', 'Honda SH Mode', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN QUANG HUY', '0902 595 666', 'C06-21', 'ACTIVE', '2025-01-30', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-1D_03_E9_FD', '1D:03:E9:FD', '1D:03:E9:FD', 'C2310-14874', 'Xe tay ga', 'Honda Wave RSX', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN CHI THANH', '0902 596 666', 'D27-02', 'ACTIVE', '2025-01-31', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-2D_D4_E1_FD', '2D:D4:E1:FD', '2D:D4:E1:FD', 'B12A07-14833', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'LE HO VAN', '0902 597 666', 'C20-03', 'ACTIVE', '2025-02-01', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-2D_A7_E2_FD', '2D:A7:E2:FD', '2D:A7:E2:FD', 'C1905-14847', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'DINH THI NGOC ANH', '0902 598 666', 'C08-08', 'ACTIVE', '2025-02-02', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-3D_BC_B4_FD', '3D:BC:B4:FD', '3D:BC:B4:FD', 'C2815-14841', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI BINH AN', '0902 599 666', 'C25-15', 'ACTIVE', '2025-02-03', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-3D_EF_D5_FD', '3D:EF:D5:FD', '3D:EF:D5:FD', 'C2007-14880', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'HUYNH NGO CHINH DAI', '0902 600 666', 'C10-15', 'ACTIVE', '2025-02-04', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-B7_49_FA_EE', 'B7:49:FA:EE', 'B7:49:FA:EE', 'C2815-06796', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI BINH AN', '0902 601 666', 'B12B-15', 'ACTIVE', '2025-02-05', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-C0_CE_F0_3D', 'C0:CE:F0:3D', 'C0:CE:F0:3D', 'A12A01-07114', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'TRAN QUOC KHUAN', '0902 602 666', 'A-S09', 'ACTIVE', '2025-02-06', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-CD_CD_B9_FD', 'CD:CD:B9:FD', 'CD:CD:B9:FD', 'A1908-14832', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'BUI HAI NHI', '0902 603 666', 'C20-21', 'ACTIVE', '2025-02-07', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-AD_AB_DF_FD', 'AD:AB:DF:FD', 'AD:AB:DF:FD', 'C2521-14877', 'Xe tay ga', 'Yamaha Janus', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN VAN HOANG', '0902 604 666', 'C12B-03', 'ACTIVE', '2025-02-08', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-8D_4A_C3_FD', '8D:4A:C3:FD', '8D:4A:C3:FD', 'D2708-14845', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'HA THI BICH TUYEN', '0902 605 666', 'C24-18', 'ACTIVE', '2025-02-09', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-C4_FE_5F_BA', 'C4:FE:5F:BA', 'C4:FE:5F:BA', 'B1819-03925', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'VU THI XUAN', '0902 606 666', 'D16-06', 'ACTIVE', '2025-02-10', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-2D_67_CA_FD', '2D:67:CA:FD', '2D:67:CA:FD', 'C2115-14881', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'VU THI NGUYET', '0902 607 666', 'B15-05', 'ACTIVE', '2025-02-11', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-6C_5D_F2_DF', '6C:5D:F2:DF', '6C:5D:F2:DF', 'C1101-12964', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'DO VAN HUYEN', '0902 608 666', 'C26-18', 'ACTIVE', '2025-02-12', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-5D_35_D8_FD', '5D:35:D8:FD', '5D:35:D8:FD', '14895-A3A10', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'LUU THI HOANG QUAN', '0902 609 666', 'C26-18', 'ACTIVE', '2025-02-13', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-2D_B5_D0_FD', '2D:B5:D0:FD', '2D:B5:D0:FD', 'C12B12-14842', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'TON THUC PHAN', '0902 610 666', 'B05-21', 'ACTIVE', '2025-02-14', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-DD_F8_DC_FD', 'DD:F8:DC:FD', 'DD:F8:DC:FD', '14873-D2302', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'LE VAN THAO', '0902 611 666', 'BV', 'ACTIVE', '2025-02-15', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-4D_9D_CD_FD', '4D:9D:CD:FD', '4D:9D:CD:FD', 'C1805-14886', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'TRAN KHIEM MINH NGOC', '0902 612 666', 'B26-09', 'ACTIVE', '2025-02-16', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-E3_25_7B_CC', 'E3:25:7B:CC', 'E3:25:7B:CC', 'C0709-15825', 'Xe tay ga', 'Honda SH Mode', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'PHAM MINH KHANG', '0902 613 666', 'D25-03', 'ACTIVE', '2025-02-17', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-37_68_35_9F', '37:68:35:9F', '37:68:35:9F', 'B2118-06957', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'LE PHU DUC', '0902 614 666', 'D27-09', 'ACTIVE', '2025-02-18', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-3D_F1_D5_FD', '3D:F1:D5:FD', '3D:F1:D5:FD', 'C12A16-14827', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI NGOC NHUNG', '0902 615 666', 'D11-09', 'ACTIVE', '2025-02-19', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-9D_3C_CA_FD', '9D:3C:CA:FD', '9D:3C:CA:FD', 'C1703-14888', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'LUU TUAN HAI', '0902 616 666', 'B28-17', 'ACTIVE', '2025-02-20', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-1D_D0_C6_FD', '1D:D0:C6:FD', '1D:D0:C6:FD', 'B0716-14811', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'GIANG NHUAN SUONG', '0902 617 666', 'B-S12', 'ACTIVE', '2025-02-21', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-3D_58_C0_FD', '3D:58:C0:FD', '3D:58:C0:FD', 'D2108-14852', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI YEN LIEN', '0902 618 666', 'A07-09', 'ACTIVE', '2025-02-22', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-CD_E7_E0_FD', 'CD:E7:E0:FD', 'CD:E7:E0:FD', 'B0801-14831', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'PHAM THI HAI HA', '0902 619 666', 'C12B-17', 'ACTIVE', '2025-02-23', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-9D_DA_DF_FD', '9D:DA:DF:FD', '9D:DA:DF:FD', 'C12B16-14806', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'TRAN NGOC HIEU', '0902 620 666', 'A29-03', 'ACTIVE', '2025-02-24', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-FD_CB_C4_FD', 'FD:CB:C4:FD', 'FD:CB:C4:FD', 'C2521-14821', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN VAN HOANG', '0902 621 666', 'A23-06', 'ACTIVE', '2025-02-25', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-1D_38_C0_FD', '1D:38:C0:FD', '1D:38:C0:FD', 'A12-1014801', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN CHUAN NAM', '0902 622 666', 'A29-03', 'ACTIVE', '2025-02-26', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-FD_F5_B3_FD', 'FD:F5:B3:FD', 'FD:F5:B3:FD', 'C261-114830', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'DANG NGOC LONG', '0902 623 666', 'B12A-16', 'ACTIVE', '2025-02-27', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-CD_EC_D9_FD', 'CD:EC:D9:FD', 'CD:EC:D9:FD', 'B2711-14883', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI THUY NGOC', '0902 624 666', 'B27-07', 'ACTIVE', '2025-02-28', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-FD_73_C0_FD', 'FD:73:C0:FD', 'FD:73:C0:FD', '12B1-014808', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'THIEU THI LY', '0902 625 666', 'A17-11', 'ACTIVE', '2025-03-01', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-3C_1A_01_F0', '3C:1A:01:F0', '3C:1A:01:F0', 'C12A21-12581', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'TRUONG HOANG VIET', '0902 626 666', 'C10-12', 'ACTIVE', '2025-03-02', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-9D_98_E0_FD', '9D:98:E0:FD', '9D:98:E0:FD', 'B1905-14865', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI THU KIEU', '0902 627 666', 'A29-03', 'ACTIVE', '2025-03-03', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-8C_6A_F0_DF', '8C:6A:F0:DF', '8C:6A:F0:DF', 'B12B15-12535', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'HOANG THI TUNG', '0902 628 666', 'A29-03', 'ACTIVE', '2025-03-04', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-FC_90_F6_DF', 'FC:90:F6:DF', 'FC:90:F6:DF', 'A110-912533', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'PHAN HAI LONG', '0902 629 666', 'D12-08', 'ACTIVE', '2025-03-05', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-8D_E8_D8_FD', '8D:E8:D8:FD', '8D:E8:D8:FD', 'B1812-14864', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN HO QUOC LUC', '0902 630 666', 'A3A-09', 'ACTIVE', '2025-03-06', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-9D_F6_C5_FD', '9D:F6:C5:FD', '9D:F6:C5:FD', 'C12B17-14822', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'TRAN THI LE', '0902 631 666', 'A23-02', 'ACTIVE', '2025-03-07', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-7D_68_E8_FD', '7D:68:E8:FD', '7D:68:E8:FD', 'C2305-14836', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'LUU HUY CHIEN', '0902 632 666', 'A22-02', 'ACTIVE', '2025-03-08', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-ED_97_C5_FD', 'ED:97:C5:FD', 'ED:97:C5:FD', 'A19-06', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'BUI VAN THANG', '0902 633 666', 'A29-08', 'ACTIVE', '2025-03-09', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-10_C9_EF_3D', '10:C9:EF:3D', '10:C9:EF:3D', 'D2907-06676', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'Nguyen Thanh Thao', '0902 634 666', 'D-S02', 'ACTIVE', '2025-03-10', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-9D_85_E8_FD', '9D:85:E8:FD', '9D:85:E8:FD', 'B1820-14863', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'HUYNH LE THANH THAO', '0902 635 666', 'D05-15', 'ACTIVE', '2025-03-11', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-BD_1B_BE_FD', 'BD:1B:BE:FD', 'BD:1B:BE:FD', 'B2115-14862', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN PHUONG THAO', '0902 636 666', 'C05-03', 'ACTIVE', '2025-03-12', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-FC_1C_08_F0', 'FC:1C:08:F0', 'FC:1C:08:F0', '1262-0D1811', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'PHAM HOANG VINH', '0902 637 666', 'A12A-09', 'ACTIVE', '2025-03-13', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-CD_1E_B2_FD', 'CD:1E:B2:FD', 'CD:1E:B2:FD', 'D12A05-14853', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'HO THU HUONG', '0902 638 666', 'C29-17', 'ACTIVE', '2025-03-14', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-FD_27_B1_FD', 'FD:27:B1:FD', 'FD:27:B1:FD', 'A1707-14875', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'DO NGOC DUYEN', '0902 639 666', 'C27-18', 'ACTIVE', '2025-03-15', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-4D_7E_C3_FD', '4D:7E:C3:FD', '4D:7E:C3:FD', 'C1221-14574', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'VU THI NGOC THAO', '0902 640 666', 'D21-07', 'ACTIVE', '2025-03-16', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-EC_37_1A_F0', 'EC:37:1A:F0', 'EC:37:1A:F0', 'A150-312524', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'TRAN ANH TUAN', '0902 641 666', 'D07-08', 'ACTIVE', '2025-03-17', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-F7_FD_67_EB', 'F7:FD:67:EB', 'F7:FD:67:EB', 'B2007-6638', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'PHAM HO DUY', '0902 642 666', 'D23-12', 'ACTIVE', '2025-03-18', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-F2_41_05_C1', 'F2:41:05:C1', 'F2:41:05:C1', '8708-D2212', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'PHAM THI MY PHUONG', '0902 643 666', 'A28-16', 'ACTIVE', '2025-03-19', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-DC_FA_0F_F0', 'DC:FA:0F:F0', 'DC:FA:0F:F0', 'A243-12538', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THANH DUNG', '0902 644 666', 'A07-08', 'ACTIVE', '2025-03-20', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-3D_76_CE_FD', '3D:76:CE:FD', '3D:76:CE:FD', 'D2703-14848', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI MY DUYEN', '0902 645 666', 'C11-07', 'ACTIVE', '2025-03-21', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-DC_CD_FC_DF', 'DC:CD:FC:DF', 'DC:CD:FC:DF', 'D160-512612', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI CHINH', '0902 646 666', 'D24-08', 'ACTIVE', '2025-03-22', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-F2_22_4D_C1', 'F2:22:4D:C1', 'F2:22:4D:C1', '8666-C0720', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN HUYNH QUE NAM', '0902 647 666', 'D12B-03', 'ACTIVE', '2025-03-23', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-F0_42_D5_0B', 'F0:42:D5:0B', 'F0:42:D5:0B', '6718-A1106', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'TRAN MINH TRUNG', '0902 648 666', 'C27-18', 'ACTIVE', '2025-03-24', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-E2_EE_1A_C1', 'E2:EE:1A:C1', 'E2:EE:1A:C1', '8544-A0805', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI BICH TRAM', '0902 649 666', 'B10-05', 'ACTIVE', '2025-03-25', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-E2_0B_03_C1', 'E2:0B:03:C1', 'E2:0B:03:C1', '8664-C0708', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'KHONG TAN QUOC', '0902 650 666', 'C27-03', 'ACTIVE', '2025-03-26', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-CD_8C_AD_FD', 'CD:8C:AD:FD', 'CD:8C:AD:FD', 'D1115-14900', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'THI THANH TAM', '0902 651 666', 'C20-15', 'ACTIVE', '2025-03-27', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-DD_BD_B7_FD', 'DD:BD:B7:FD', 'DD:BD:B7:FD', 'B2718-14861', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'DANG MINH TINH', '0902 652 666', 'C20-08', 'ACTIVE', '2025-03-28', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-5C_4F_F5_DF', '5C:4F:F5:DF', '5C:4F:F5:DF', 'C1920-12596', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN DUC HAI', '0902 653 666', 'D19-01', 'ACTIVE', '2025-03-29', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-FD_0F_B0_FD', 'FD:0F:B0:FD', 'FD:0F:B0:FD', 'D0903-14846', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'DANG KIEU HOAI GIANG', '0902 654 666', 'C12A-12', 'ACTIVE', '2025-03-30', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-DC_B8_05_F0', 'DC:B8:05:F0', 'DC:B8:05:F0', 'D2108-12614', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI YEN LIEN', '0902 655 666', 'A11-05', 'ACTIVE', '2025-03-31', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-DC_96_07_F0', 'DC:96:07:F0', 'DC:96:07:F0', 'D271-012539', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'NGUYEN THI MY NGOC', '0902 656 666', 'A07-15', 'ACTIVE', '2025-04-01', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-2D_B8_D0_FD', '2D:B8:D0:FD', '2D:B8:D0:FD', 'B1505-14860', 'Xe tay ga', 'Honda Lead', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'LUONG NHAT THUY DIEM', '0902 657 666', 'C15-20', 'ACTIVE', '2025-04-02', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-DC_43_F5_DF', 'DC:43:F5:DF', 'DC:43:F5:DF', 'C720-12608', 'Xe tay ga', 'Honda Air Blade', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'HUYNH NGO CHINH DAI', '0902 658 666', 'C16-05', 'ACTIVE', '2025-04-03', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-AD_E2_B4_FD', 'AD:E2:B4:FD', 'AD:E2:B4:FD', 'A0610-14899', 'Xe tay ga', 'Honda Vision', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'PHAN DINH HOA', '0902 659 666', 'A12A-10', 'ACTIVE', '2025-04-04', 'Thẻ kép 125K/13.56M');
INSERT INTO vehicle_cards (id, card_uid, card_number, license_plate, vehicle_type, vehicle_model, frequency, vehicle_image, owner_name, owner_phone, unit_location, status, registered_date, notes)
VALUES ('card-FD_F9_B0_FD', 'FD:F9:B0:FD', 'FD:F9:B0:FD', 'A3A06-14898', 'Xe tay ga', 'Honda SH 150i', 'DUAL', '/src/assets/images/scooter_honda_sh_1792137930479.jpg', 'HONG THI NGUYEN THUY', '0902 660 666', 'BQLTN', 'ACTIVE', '2025-04-05', 'Thẻ kép 125K/13.56M');
