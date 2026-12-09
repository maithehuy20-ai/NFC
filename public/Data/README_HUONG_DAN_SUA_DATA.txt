================================================================================
HUONG DAN CHINH SUA DU LIEU THE XE (DATA DIRECTORY) - NFC PARKING PRO
================================================================================

Thu muc "Data/" nay duoc thiet ke danh rieng cho:
- Lap trinh vien (Developer) can tich hop he thong SQL / REST API.
- Quan ly ky thuat bãi xe can them/sua/xoa hang loat the xe bang Microsoft Excel hoac SQL.

1. FILE "Danh_Sach_The_Xe.csv":
   - Dinh dang: CSV chuan UTF-8 co BOM (Ho tro tieng Viet co dau 100% tren Microsoft Excel).
   - Cach sua bang Excel:
     * Nhap dup chuot de mo file truc tiep bang Excel.
     * Them dong moi hoac sua thong tin cac cot:
       + Cot A: Mã số thẻ (UID) - vi du: 04:7B:A2:91 hoac ma the chip 13.56M/125K.
       + Cot B: Number (Số thẻ dinh danh) - vi du: 13833 hoac THE-01.
       + Cot C: Biển số xe - vi du: 29A-888.88 hoac 59M2-286.11.
       + Cot D: Loại xe (Xe tay ga, Xe may so, Ô tô 4-7 chỗ, Ô tô điện,...).
       + Cot E: Mẫu xe (Honda SH 150i, VinFast VF8, Toyota Vios,...).
       + Cot F: Tan so the (13.56MHz, 125KHz hoac DUAL).
       + Cot G: Hinh anh xe (duong dan hoac URL anh).
       + Cot H: Chu so huu (Ho ten cu dan / khach hang).
       + Cot I: So dien thoai.
       + Cot J: Vi tri can ho / phong ban.
       + Cot K: Trang thai (Hoat dong, Bi khoa, Het han).
       + Cot L: Ngay dang ky (YYYY-MM-DD).
       + Cot M: Ghi chu.
     * Bam Ctrl+S de luu lai file CSV.
   - Cach nap vao ung dung:
     * Mo ung dung NFC Parking Pro.
     * Vao muc "Kho Dữ Liệu Thẻ", nhan nut "Nạp từ file CSV / Excel" roi chon file nay.
     * Toan bo the moi se duoc dong bo ngay lap tuc ma khong can go tay tung the!

2. FILE "Du_Lieu_The_Xe.sql":
   - Chup schema va toan bo tap lenh SQL CREATE TABLE, CREATE INDEX, INSERT INTO.
   - Dung duoc cho:
     * SQLite (khuyen dung cho phan mem Offline Windows).
     * MySQL / MariaDB (cho he thong Server may chu noi bo phong an ninh).
     * PostgreSQL (cho he thong Enterprise Cloud).
     * SQL Server (SSMS).
   - Cong cu mo va chay SQL mien phi khuyen dung:
     * DBeaver Community (dbeaver.io)
     * DB Browser for SQLite (sqlitebrowser.org)
     * HeidiSQL (heidisql.com)
     * Navicat Premium

3. LUU Y QUAN TRONG:
   - Moi the nen co 1 Ma UID va 1 Bien so xe duy nhat de tranh trung lap.
   - Dau doc the USB se quet tu dong gia tri o cot "Mã số thẻ (UID)" hoac "Number".
================================================================================
