import React, { useState } from 'react';
import { ScanLog, NFCCardRecord } from '../types/nfc';
import { LicensePlateBadge } from './LicensePlateBadge';
import { 
  Download, 
  Trash2, 
  LogIn, 
  LogOut, 
  CheckCircle, 
  AlertTriangle, 
  Camera, 
  Calendar, 
  Clock, 
  Search, 
  FileSpreadsheet, 
  Cpu, 
  Eye, 
  X,
  BarChart3
} from 'lucide-react';
import { feedback } from '../utils/feedback';
import { downloadExcelFile } from '../utils/excelExporter';
import { ScanPeakHoursChart } from './ScanPeakHoursChart';

interface ScanLogsViewProps {
  logs: ScanLog[];
  cards?: NFCCardRecord[];
  onClearLogs: () => void;
  onSelectCardForInspection?: (card: NFCCardRecord) => void;
}

export const ScanLogsView: React.FC<ScanLogsViewProps> = ({ 
  logs, 
  cards = [],
  onClearLogs,
  onSelectCardForInspection 
}) => {
  const [filterAction, setFilterAction] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showChart, setShowChart] = useState<boolean>(true);

  const validCount = logs.filter((l) => l.result === 'VALID').length;
  const lockedCount = logs.filter((l) => l.result === 'LOCKED' || l.result === 'UNREGISTERED').length;

  const normalize = (str: string) => str.toLowerCase().replace(/[\s.:\-_]/g, '');

  const filteredLogs = logs.filter((log) => {
    const matchesAction =
      filterAction === 'ALL' ||
      (filterAction === 'VALID' ? log.result === 'VALID' : filterAction === 'LOCKED' ? (log.result === 'LOCKED' || log.result === 'UNREGISTERED') : log.action === filterAction);
    
    let matchesSearch = true;
    const term = searchTerm.trim().toLowerCase();
    if (term) {
      const cleanTerm = normalize(term);
      const cleanPlate = normalize(log.licensePlate);
      const cleanUid = normalize(log.cardUid);
      const cleanNum = normalize(log.cardNumber);
      const cleanModel = normalize(log.vehicleModel || '');
      matchesSearch =
        cleanPlate.includes(cleanTerm) ||
        cleanUid.includes(cleanTerm) ||
        cleanNum.includes(cleanTerm) ||
        cleanModel.includes(cleanTerm);
    }

    return matchesAction && matchesSearch;
  });

  const exportExcel = () => {
    feedback.playTapSound();
    downloadExcelFile(cards, logs);
  };

  const exportCsv = () => {
    feedback.playTapSound();
    const headers = ['Thời gian', 'Mã thẻ (UID)', 'Số thẻ (Number)', 'Chuẩn chip', 'Biển số xe', 'Loại xe', 'Hiệu xe', 'Hành động', 'Kết quả', 'Người kiểm tra'];
    const rows = logs.map((l) => [
      new Date(l.timestamp).toLocaleString('vi-VN'),
      `"${l.cardUid}"`,
      `"${l.cardNumber}"`,
      `"${l.cardStandard || 'NFC Standard'}"`,
      `"${l.licensePlate}"`,
      `"${l.vehicleType}"`,
      `"${l.vehicleModel}"`,
      l.action === 'CHECK_IN' ? 'VÀO BÃI' : l.action === 'CHECK_OUT' ? 'RA BÃI' : 'KIỂM TRA',
      l.result === 'VALID' ? 'HỢP LỆ' : l.result === 'LOCKED' ? 'BỊ KHÓA' : 'CẢNH BÁO',
      `"${l.operator}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lich_su_kiem_tra_the_nfc_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleInspectLog = (log: ScanLog) => {
    if (!onSelectCardForInspection) return;
    feedback.playTapSound();
    const matched = cards.find(
      (c) =>
        c.cardUid.toLowerCase() === log.cardUid.toLowerCase() ||
        c.cardNumber.toLowerCase() === log.cardNumber.toLowerCase() ||
        c.licensePlate.toLowerCase() === log.licensePlate.toLowerCase()
    );

    if (matched) {
      onSelectCardForInspection(matched);
    } else {
      const tempCard: NFCCardRecord = {
        id: `temp-${log.id}`,
        cardUid: log.cardUid,
        cardNumber: log.cardNumber || 'THẺ LẠ',
        licensePlate: log.licensePlate || 'CHƯA ĐK',
        vehicleType: (log.vehicleType as any) || 'Xe máy số',
        vehicleModel: log.vehicleModel || 'Chưa đăng ký',
        vehicleImage: log.vehicleImage || log.snapshotImage || 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=500',
        ownerName: 'Khách kiểm tra',
        ownerPhone: 'N/A',
        unitLocation: 'Cổng an ninh',
        status: log.result === 'LOCKED' ? 'LOCKED' : 'ACTIVE',
        registeredDate: new Date().toISOString()
      };
      onSelectCardForInspection(tempCard);
    }
  };

  const inspectCount = logs.filter((l) => l.action === 'INSPECT').length;
  const inCount = logs.filter((l) => l.action === 'CHECK_IN').length;
  const outCount = logs.filter((l) => l.action === 'CHECK_OUT').length;

  return (
    <div className="space-y-4 pb-20">
      {/* Header and Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Lịch Sử Kiểm Tra &amp; Đối Soát Thẻ Từ</h2>
          <p className="text-xs text-slate-400">
            Tổng cộng: <strong className="text-emerald-400">{logs.length} lượt đã ghi nhận</strong> ({validCount} hợp lệ · {lockedCount} cảnh báo/khóa)
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              feedback.playTapSound();
              setShowChart(!showChart);
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition active:scale-95 border ${
              showChart
                ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500/40 hover:bg-indigo-600/40'
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750 hover:text-white'
            }`}
            title="Bật/Tắt Biểu đồ lưu lượng giờ cao điểm"
          >
            <BarChart3 className="w-3.5 h-3.5 text-indigo-400" />
            <span>{showChart ? 'Thu gọn biểu đồ' : 'Biểu đồ giờ cao điểm'}</span>
          </button>

          {logs.length > 0 && (
            <>
              <button
                onClick={exportExcel}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-600/30 to-teal-600/30 hover:from-emerald-600/40 hover:to-teal-600/40 text-emerald-300 border border-emerald-500/40 text-xs font-semibold active:scale-95 transition shadow-sm"
                title="Xuất file Excel (.xlsx) gồm 2 sheet"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                <span>Xuất Excel (.xlsx)</span>
              </button>
              <button
                onClick={exportCsv}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold active:scale-95 transition"
                title="Xuất file CSV UTF-8"
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <span>Xuất CSV</span>
              </button>
              <button
                onClick={() => {
                  if (confirm('Bạn có chắc muốn xóa sạch toàn bộ lịch sử kiểm tra thẻ từ?')) {
                    feedback.playTapSound();
                    onClearLogs();
                  }
                }}
                className="p-2 rounded-xl bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 text-xs transition"
                title="Xóa toàn bộ lịch sử"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Recharts Peak Hours Analysis & Card Scans Breakdown */}
      {showChart && (
        <ScanPeakHoursChart
          logs={logs}
          cards={cards}
          onSelectCardForInspection={onSelectCardForInspection}
        />
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Tìm trong lịch sử: Biển số xe, Mã thẻ UID, Số thẻ Number hoặc Kiểu xe..."
          className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-slate-900 border border-slate-800 focus:border-indigo-500 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none transition shadow-inner"
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 text-xs overflow-x-auto pb-1">
        <button
          onClick={() => setFilterAction('ALL')}
          className={`px-3 py-1.5 rounded-xl font-medium transition shrink-0 ${
            filterAction === 'ALL'
              ? 'bg-indigo-600 text-white font-bold'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          Tất cả ({logs.length})
        </button>
        <button
          onClick={() => setFilterAction('VALID')}
          className={`px-3 py-1.5 rounded-xl font-medium transition shrink-0 flex items-center gap-1.5 ${
            filterAction === 'VALID'
              ? 'bg-emerald-600 text-white font-bold'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
          <span>Thẻ hợp lệ ({validCount})</span>
        </button>
        <button
          onClick={() => setFilterAction('LOCKED')}
          className={`px-3 py-1.5 rounded-xl font-medium transition shrink-0 flex items-center gap-1.5 ${
            filterAction === 'LOCKED'
              ? 'bg-rose-600 text-white font-bold'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
          <span>Cảnh báo / Bị khóa ({lockedCount})</span>
        </button>
      </div>

      {/* Log list */}
      {filteredLogs.length === 0 ? (
        <div className="p-10 text-center bg-slate-900 border border-slate-800 rounded-3xl text-slate-400 text-xs">
          Chưa có lượt quẹt thẻ nào được ghi nhận. Hãy sang tab &ldquo;Quét Thẻ&rdquo; và thực hiện quẹt thẻ.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLogs.map((log) => {
            const timeDate = new Date(log.timestamp);
            const timeStr = timeDate.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            const dateStr = timeDate.toLocaleDateString('vi-VN');

            return (
              <div
                key={log.id}
                className="p-4 rounded-3xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition"
              >
                <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
                  {/* Left: Card Icon + Plate + Card info */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                        log.result === 'LOCKED'
                          ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                          : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      }`}
                    >
                      {log.result === 'LOCKED' ? (
                        <AlertTriangle className="w-5 h-5 text-rose-400" />
                      ) : (
                        <Cpu className="w-5 h-5 text-emerald-400" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {log.licensePlate && log.licensePlate !== 'CHƯA CÓ' ? (
                          <LicensePlateBadge plate={log.licensePlate} size="sm" />
                        ) : (
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            THẺ MỚI
                          </span>
                        )}
                        <span className="font-mono text-xs font-bold text-white">
                          {log.cardNumber}
                        </span>

                        {/* Status Badge */}
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                            log.result === 'LOCKED'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {log.result === 'LOCKED' ? 'BỊ KHÓA' : 'ĐÃ KIỂM TRA'}
                        </span>

                        <span className="text-xs text-slate-300 font-medium">
                          {log.vehicleType}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[10px] text-slate-300">UID: {log.cardUid}</span>
                        {log.cardStandard && (
                          <>
                            <span>·</span>
                            <span className="text-teal-400/90 flex items-center gap-1 font-mono text-[10px]">
                              <Cpu className="w-2.5 h-2.5" />
                              <span>{log.cardStandard.split('(')[0]}</span>
                            </span>
                          </>
                        )}
                        {log.vehicleModel && (
                          <>
                            <span>·</span>
                            <span>{log.vehicleModel}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Timestamp & Action */}
                  <div className="flex items-center gap-3 self-end sm:self-center shrink-0">

                    {/* Time */}
                    <div className="text-right">
                      <div className="font-mono text-xs font-semibold text-white">
                        {timeStr}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {dateStr}
                      </div>
                    </div>

                    {/* Inspect button */}
                    {onSelectCardForInspection && (
                      <button
                        onClick={() => handleInspectLog(log)}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white transition active:scale-95 flex items-center gap-1 text-xs font-semibold"
                        title="Kiểm tra đối soát thẻ này trên màn hình quét"
                      >
                        <Eye className="w-3.5 h-3.5 text-emerald-400 group-hover:text-white" />
                        <span className="hidden sm:inline">Kiểm tra</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
