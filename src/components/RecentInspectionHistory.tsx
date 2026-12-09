import React, { useState } from 'react';
import { ScanLog, NFCCardRecord, ScanAction } from '../types/nfc';
import { LicensePlateBadge } from './LicensePlateBadge';
import { feedback } from '../utils/feedback';
import { 
  History, 
  Search, 
  LogIn, 
  LogOut, 
  CheckCircle, 
  AlertTriangle, 
  Clock, 
  Camera, 
  Cpu, 
  Eye, 
  ArrowRight,
  Filter,
  Trash2,
  Calendar,
  Sparkles,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface RecentInspectionHistoryProps {
  logs: ScanLog[];
  cards: NFCCardRecord[];
  onSelectCardForInspection: (card: NFCCardRecord) => void;
  onNavigateToLogs?: () => void;
  onClearLogs?: () => void;
  className?: string;
  maxDisplay?: number;
}

export const RecentInspectionHistory: React.FC<RecentInspectionHistoryProps> = ({
  logs,
  cards,
  onSelectCardForInspection,
  onNavigateToLogs,
  onClearLogs,
  className = '',
  maxDisplay = 8
}) => {
  const [filterAction, setFilterAction] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  // Filter logs by status and query
  const filteredLogs = logs.filter((log) => {
    const matchesAction = 
      filterAction === 'ALL' ||
      (filterAction === 'VALID' ? log.result === 'VALID' : filterAction === 'LOCKED' ? log.result === 'LOCKED' : log.action === filterAction);

    const term = searchQuery.trim().toLowerCase().replace(/[\s.:\-_]/g, '');
    let matchesQuery = true;
    if (term) {
      const cleanPlate = log.licensePlate.toLowerCase().replace(/[\s.:\-_]/g, '');
      const cleanUid = log.cardUid.toLowerCase().replace(/[\s.:\-_]/g, '');
      const cleanNum = log.cardNumber.toLowerCase().replace(/[\s.:\-_]/g, '');
      const cleanModel = (log.vehicleModel || '').toLowerCase().replace(/[\s.:\-_]/g, '');
      matchesQuery =
        cleanPlate.includes(term) ||
        cleanUid.includes(term) ||
        cleanNum.includes(term) ||
        cleanModel.includes(term);
    }

    return matchesAction && matchesQuery;
  });

  const displayLogs = filteredLogs.slice(0, maxDisplay);

  // Format relative time (e.g. "Vừa xong", "2 phút trước", "14:20:10")
  const formatTimeAgo = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHour = Math.floor(diffMin / 60);

      if (diffSec < 45) return 'Vừa xong';
      if (diffMin < 60) return `${diffMin} phút trước`;
      if (diffHour < 24) return `${diffHour} giờ trước`;
      return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch {
      return isoString;
    }
  };

  const inspectCount = logs.filter((l) => l.action === 'INSPECT').length;
  const inCount = logs.filter((l) => l.action === 'CHECK_IN').length;
  const outCount = logs.filter((l) => l.action === 'CHECK_OUT').length;

  const handleCardClick = (log: ScanLog) => {
    feedback.playTapSound();
    // Find matching card record in database or construct one from log
    const matched = cards.find(
      (c) =>
        c.cardUid.toLowerCase() === log.cardUid.toLowerCase() ||
        c.cardNumber.toLowerCase() === log.cardNumber.toLowerCase() ||
        c.licensePlate.toLowerCase() === log.licensePlate.toLowerCase()
    );

    if (matched) {
      onSelectCardForInspection(matched);
    } else {
      // Create a temporary card record for preview
      const tempCard: NFCCardRecord = {
        id: `temp-${log.id}`,
        cardUid: log.cardUid,
        cardNumber: log.cardNumber || 'THẺ LẠ',
        licensePlate: log.licensePlate || 'CHƯA ĐK',
        vehicleType: (log.vehicleType as any) || 'Xe máy số',
        vehicleModel: log.vehicleModel || 'Chưa đăng ký',
        vehicleImage: log.vehicleImage || log.snapshotImage || 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=500',
        ownerName: 'Khách vãng lai / Thẻ mới',
        ownerPhone: 'N/A',
        unitLocation: 'Cổng kiểm soát',
        status: log.result === 'LOCKED' ? 'LOCKED' : 'ACTIVE',
        registeredDate: new Date().toISOString()
      };
      onSelectCardForInspection(tempCard);
    }
  };

  return (
    <div className={`rounded-3xl bg-slate-900 border border-slate-800 p-4 sm:p-5 shadow-xl space-y-4 ${className}`}>
      {/* Section Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800 flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <span>Lịch Sử Thẻ Đã Kiểm Tra Gần Đây</span>
              </h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {logs.length} lượt
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Theo dõi và đối soát ngay các lượt kiểm tra, vào và ra bãi xe
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onNavigateToLogs && (
            <button
              onClick={() => {
                feedback.playTapSound();
                onNavigateToLogs();
              }}
              className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-indigo-300 hover:text-white border border-slate-700 flex items-center gap-1 active:scale-95 transition"
              title="Mở toàn bộ danh sách lịch sử"
            >
              <span>Xem tất cả ({logs.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={() => {
              feedback.playTapSound();
              setIsExpanded(!isExpanded);
            }}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-white transition"
            title={isExpanded ? 'Thu gọn lịch sử' : 'Mở rộng lịch sử'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-3 animate-in fade-in duration-200">
          {/* Quick Filters & Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 text-xs">
            {/* Filter action buttons */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => setFilterAction('ALL')}
                className={`px-2.5 py-1 rounded-xl font-medium transition shrink-0 ${
                  filterAction === 'ALL'
                    ? 'bg-indigo-600 text-white font-bold'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                Tất cả ({logs.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterAction('VALID')}
                className={`px-2.5 py-1 rounded-xl font-medium transition shrink-0 flex items-center gap-1 ${
                  filterAction === 'VALID'
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                <CheckCircle className="w-3 h-3 text-emerald-400" />
                <span>Hợp lệ ({logs.filter(l => l.result === 'VALID').length})</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterAction('LOCKED')}
                className={`px-2.5 py-1 rounded-xl font-medium transition shrink-0 flex items-center gap-1 ${
                  filterAction === 'LOCKED'
                    ? 'bg-rose-600 text-white font-bold'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                <AlertTriangle className="w-3 h-3 text-rose-400" />
                <span>Bị khóa ({logs.filter(l => l.result === 'LOCKED').length})</span>
              </button>
            </div>

            {/* Quick search input */}
            <div className="relative min-w-[170px]">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Lọc biển số, mã thẻ..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 text-xs text-white placeholder:text-slate-500 focus:outline-none transition"
              />
            </div>
          </div>

          {/* Log Items Feed */}
          {displayLogs.length === 0 ? (
            <div className="p-8 text-center bg-slate-950/60 border border-dashed border-slate-800/80 rounded-2xl text-xs text-slate-400 space-y-1">
              <Clock className="w-6 h-6 text-slate-600 mx-auto mb-1.5" />
              <p className="font-medium text-slate-300">Chưa có lượt kiểm tra nào phù hợp</p>
              <p className="text-[11px] text-slate-500">
                Hãy quẹt thẻ trên đầu đọc hoặc áp thẻ NFC vào điện thoại để tự động ghi lịch sử đối soát.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {displayLogs.map((log) => {
                const timeDate = new Date(log.timestamp);
                const timeOnly = timeDate.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                const relativeTime = formatTimeAgo(log.timestamp);

                const isInspect = log.action === 'INSPECT';
                const isCheckIn = log.action === 'CHECK_IN';
                const isCheckOut = log.action === 'CHECK_OUT';

                return (
                  <div
                    key={log.id}
                    onClick={() => handleCardClick(log)}
                    className="p-3 sm:p-3.5 rounded-2xl bg-slate-950/80 hover:bg-slate-850 border border-slate-800/90 hover:border-indigo-500/40 transition flex items-center justify-between gap-3 cursor-pointer group active:scale-[0.99]"
                    title="Bấm vào để kiểm tra đối soát thẻ này ngay lập tức"
                  >
                    {/* Left: Action Icon + Plate + Number + Vehicle info */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          isInspect
                            ? 'bg-purple-500/15 text-purple-400 border-purple-500/30'
                            : isCheckIn
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : 'bg-blue-500/15 text-blue-400 border-blue-500/30'
                        }`}
                      >
                        {isInspect ? (
                          <Search className="w-4 h-4" />
                        ) : isCheckIn ? (
                          <LogIn className="w-4 h-4" />
                        ) : (
                          <LogOut className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {log.licensePlate && log.licensePlate !== 'CHƯA CÓ' ? (
                            <LicensePlateBadge plate={log.licensePlate} size="sm" />
                          ) : (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              THẺ MỚI
                            </span>
                          )}

                          <span className="font-mono text-xs font-bold text-white group-hover:text-indigo-300 transition">
                            {log.cardNumber}
                          </span>

                          {/* Action Badge */}
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              isInspect
                                ? 'bg-purple-500/20 text-purple-300'
                                : isCheckIn
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-blue-500/20 text-blue-300'
                            }`}
                          >
                            {isInspect ? 'KIỂM TRA' : isCheckIn ? 'VÀO BÃI' : 'RA BÃI'}
                          </span>

                          {log.result === 'LOCKED' && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                              BỊ KHÓA
                            </span>
                          )}
                        </div>

                        {/* Specs & UID subtitle */}
                        <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2 truncate">
                          <span className="font-mono text-[10px] truncate max-w-[120px] text-slate-300">
                            UID: {log.cardUid}
                          </span>
                          {log.cardStandard && (
                            <>
                              <span>·</span>
                              <span className="text-teal-400/90 truncate flex items-center gap-1 text-[10px]">
                                <Cpu className="w-2.5 h-2.5" />
                                <span>{log.cardStandard.split('(')[0]}</span>
                              </span>
                            </>
                          )}
                          {log.vehicleModel && (
                            <>
                              <span>·</span>
                              <span className="truncate">{log.vehicleModel}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Time + Inspection button */}
                    <div className="flex items-center gap-2.5 shrink-0">
                      {/* Vehicle image thumbnail if available */}
                      {log.vehicleImage && (
                        <div className="w-10 h-8 rounded-lg overflow-hidden bg-slate-900 border border-slate-800 hidden sm:block">
                          <img src={log.vehicleImage} alt="Xe" className="w-full h-full object-cover" />
                        </div>
                      )}

                      <div className="text-right">
                        <div className="text-xs font-mono font-semibold text-slate-200">
                          {timeOnly}
                        </div>
                        <div className="text-[10px] text-slate-400 flex items-center justify-end gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          <span>{relativeTime}</span>
                        </div>
                      </div>

                      <div className="p-2 rounded-xl bg-slate-800 group-hover:bg-indigo-600 text-slate-400 group-hover:text-white transition">
                        <Eye className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Footer note */}
          {logs.length > maxDisplay && (
            <div className="pt-1 text-center">
              <button
                onClick={() => {
                  feedback.playTapSound();
                  if (onNavigateToLogs) onNavigateToLogs();
                }}
                className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <span>Xem thêm {logs.length - maxDisplay} lượt kiểm tra khác trong Nhật Ký</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
