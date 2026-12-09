import React, { useState, useEffect } from 'react';
import { NFCCardRecord, VehicleType } from '../types/nfc';
import { LicensePlateBadge } from './LicensePlateBadge';
import { downloadExcelFile } from '../utils/excelExporter';
import { analyzeCardIdentifier, matchCardFlexible } from '../utils/cardDetector';
import { CardDetailModal } from './CardDetailModal';
import { EditCardModal } from './EditCardModal';
import { 
  Plus, 
  Search, 
  Lock, 
  Unlock, 
  Trash2, 
  Car, 
  Bike, 
  Zap, 
  Filter, 
  Smartphone,
  Eye,
  Pencil,
  Radio,
  Download,
  Upload,
  FileSpreadsheet,
  X,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
  Cpu,
  Monitor,
  AlertTriangle,
  CheckCircle2
} from 'lucide-react';
import { feedback } from '../utils/feedback';
import { webNfcScanner, isWebNfcSupported } from '../utils/webNfc';

import { CloudSyncStatus } from '../services/cloudSyncService';

interface CardDatabaseViewProps {
  cards: NFCCardRecord[];
  onAddClick: () => void;
  onAddClickWithUid?: (uid: string) => void;
  onExportCsv: () => void;
  onImportClick: () => void;
  onDriveSyncClick?: () => void;
  onOpenWindowsInstall?: () => void;
  onUpdateCard: (updatedCard: NFCCardRecord) => void;
  onDeleteCard: (id: string) => void;
  onDeleteAllCards?: () => Promise<number | void> | void;
  onSelectCardForInspection: (card: NFCCardRecord) => void;
  cloudSyncStatus?: CloudSyncStatus;
  onForceCloudSync?: () => Promise<number | void>;
  onPullFromCloud?: () => Promise<void>;
}

export type SearchScope = 'ALL' | 'PLATE' | 'UID' | 'NUMBER';

export const CardDatabaseView: React.FC<CardDatabaseViewProps> = ({
  cards,
  onAddClick,
  onAddClickWithUid,
  onExportCsv,
  onImportClick,
  onDriveSyncClick,
  onOpenWindowsInstall,
  onUpdateCard,
  onDeleteCard,
  onDeleteAllCards,
  onSelectCardForInspection,
  cloudSyncStatus,
  onForceCloudSync,
  onPullFromCloud
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [searchScope, setSearchScope] = useState<SearchScope>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [writingCardId, setWritingCardId] = useState<string | null>(null);
  const [writeMsg, setWriteMsg] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(30);
  const [selectedChipCard, setSelectedChipCard] = useState<NFCCardRecord | null>(null);
  const [editingCard, setEditingCard] = useState<NFCCardRecord | null>(null);
  const [detectedUnregistered, setDetectedUnregistered] = useState<string | null>(null);
  const [isDeleteAllModalOpen, setIsDeleteAllModalOpen] = useState(false);
  const [confirmDeleteAllChecked, setConfirmDeleteAllChecked] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [deleteAllError, setDeleteAllError] = useState<string | null>(null);
  const [deleteAllSuccessMsg, setDeleteAllSuccessMsg] = useState<string | null>(null);

  // Lắng nghe quẹt thẻ từ đầu đọc USB hoặc máy quét khi đang duyệt Kho Thẻ
  useEffect(() => {
    let buffer = '';
    let lastKeyTime = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')) {
        return;
      }

      const now = Date.now();
      if (now - lastKeyTime > 120) {
        buffer = '';
      }
      lastKeyTime = now;

      if (e.key === 'Enter') {
        const scanned = buffer.trim();
        if (scanned.length >= 2) {
          const matched = matchCardFlexible(scanned, cards);
          if (matched) {
            setSearchTerm(matched.cardNumber || matched.licensePlate);
            setSearchScope('ALL');
            feedback.notifySuccess();
            setDetectedUnregistered(null);
          } else {
            feedback.notifyWarning();
            setDetectedUnregistered(scanned);
          }
        }
        buffer = '';
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cards]);

  // Chuẩn hóa chuỗi tìm kiếm (loại bỏ dấu chấm, gạch ngang, hai chấm, khoảng trắng)
  const normalize = (str: string) => str.toLowerCase().replace(/[\s.:\-_]/g, '');

  const filteredCards = cards.filter((card) => {
    const term = searchTerm.trim().toLowerCase();
    const cleanTerm = normalize(term);

    let matchesSearch = true;
    if (term) {
      const cleanPlate = normalize(card.licensePlate);
      const cleanUid = normalize(card.cardUid);
      const cleanNumber = normalize(card.cardNumber);
      const cleanOwner = normalize(card.ownerName);
      const cleanModel = normalize(card.vehicleModel);

      if (searchScope === 'PLATE') {
        matchesSearch = cleanPlate.includes(cleanTerm) || card.licensePlate.toLowerCase().includes(term);
      } else if (searchScope === 'UID') {
        matchesSearch = cleanUid.includes(cleanTerm) || card.cardUid.toLowerCase().includes(term);
      } else if (searchScope === 'NUMBER') {
        matchesSearch = cleanNumber.includes(cleanTerm) || card.cardNumber.toLowerCase().includes(term);
      } else {
        // ALL: tìm theo biển số, mã thẻ UID, số thẻ, chủ xe hoặc model xe
        matchesSearch =
          cleanPlate.includes(cleanTerm) ||
          cleanUid.includes(cleanTerm) ||
          cleanNumber.includes(cleanTerm) ||
          cleanOwner.includes(cleanTerm) ||
          cleanModel.includes(cleanTerm);
      }
    }

    const matchesType =
      typeFilter === 'ALL' ||
      (typeFilter === 'MOTORBIKE' && (card.vehicleType.includes('Xe máy') || card.vehicleType.includes('Xe tay ga'))) ||
      (typeFilter === 'CAR' && card.vehicleType.includes('Ô tô')) ||
      (typeFilter === 'EV' && (card.vehicleType.includes('điện') || card.vehicleType.includes('EV')));

    const matchesStatus =
      statusFilter === 'ALL' || card.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredCards.length / pageSize));
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const paginatedCards = filteredCards.slice(startIndex, startIndex + pageSize);

  const handlePageChange = (newPage: number) => {
    feedback.playTapSound();
    setCurrentPage(Math.min(Math.max(1, newPage), totalPages));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleLock = (card: NFCCardRecord) => {
    feedback.playTapSound();
    const newStatus = card.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    onUpdateCard({ ...card, status: newStatus });
  };

  const handleWriteToNfc = (card: NFCCardRecord) => {
    if (!isWebNfcSupported()) {
      alert('Chức năng ghi thẻ NFC trực tiếp yêu cầu Google Chrome trên điện thoại Android có chip NFC.');
      return;
    }
    setWritingCardId(card.id);
    setWriteMsg('Hãy chạm thẻ NFC vào mặt lưng điện thoại để ghi thông tin xe...');
    
    webNfcScanner.writeTag(
      {
        cardNumber: card.cardNumber,
        licensePlate: card.licensePlate,
        vehicleType: card.vehicleType
      },
      () => {
        feedback.notifySuccess();
        setWriteMsg(`Đã ghi thành công dữ liệu thẻ ${card.cardNumber} vào chip NFC!`);
        setTimeout(() => {
          setWritingCardId(null);
          setWriteMsg(null);
        }, 3000);
      },
      (err) => {
        feedback.notifyWarning();
        setWriteMsg(`Lỗi ghi: ${err}`);
        setTimeout(() => {
          setWritingCardId(null);
          setWriteMsg(null);
        }, 3500);
      }
    );
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Real-time Cloud Sync Banner between Android and PC */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-3.5 sm:p-4 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
            <Radio className={`w-5 h-5 ${isCloudSyncing || cloudSyncStatus?.isSyncing ? 'animate-pulse' : ''}`} />
          </div>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <span>Đồng Bộ Đám Mây Đa Thiết Bị</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Firebase Realtime
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {cloudSyncStatus?.error ? (
                <span className="text-rose-400">Lỗi: {cloudSyncStatus.error}</span>
              ) : (
                <span>
                  Đồng bộ tức thì giữa <strong>Android &amp; PC</strong> · Đã lưu <strong>{cards.length} thẻ</strong> trên Firestore
                  {cloudSyncStatus?.lastSyncTime ? ` (${cloudSyncStatus.lastSyncTime})` : ''}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 flex-wrap">
          {onPullFromCloud && (
            <button
              onClick={async () => {
                setIsCloudSyncing(true);
                feedback.playTapSound();
                try {
                  await onPullFromCloud();
                } finally {
                  setIsCloudSyncing(false);
                }
              }}
              disabled={isCloudSyncing || cloudSyncStatus?.isSyncing}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700/80 font-semibold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition disabled:opacity-50"
              title="Tải lại toàn bộ dữ liệu mới nhất từ Firestore đám mây"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${isCloudSyncing ? 'animate-spin' : ''}`} />
              <span>Tải lại từ Cloud</span>
            </button>
          )}

          {onForceCloudSync && (
            <button
              onClick={async () => {
                setIsCloudSyncing(true);
                feedback.playTapSound();
                try {
                  await onForceCloudSync();
                } finally {
                  setIsCloudSyncing(false);
                }
              }}
              disabled={isCloudSyncing || cloudSyncStatus?.isSyncing}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition disabled:opacity-50"
              title="Đồng bộ toàn bộ kho thẻ hiện tại lên đám mây để tất cả thiết bị khác nhận ngay"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCloudSyncing || cloudSyncStatus?.isSyncing ? 'animate-spin' : ''}`} />
              <span>{isCloudSyncing ? 'Đang đồng bộ...' : 'Đẩy lên Cloud'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 1. THANH TÌM KIẾM ĐẦU TRANG CHO NGƯỜI QUẢN LÝ (Biển số xe, Mã thẻ UID, Số thẻ Number) */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-3.5 sm:p-4 shadow-xl space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white flex items-center gap-1.5 uppercase tracking-wider">
            <Search className="w-3.5 h-3.5 text-emerald-400" />
            <span>Tìm Kiếm Xe &amp; Thẻ Từ</span>
          </span>
          <span className="text-[11px] text-slate-400 font-mono">
            Kết quả: <strong className="text-emerald-400 font-bold">{filteredCards.length}</strong> / {cards.length} xe
          </span>
        </div>

        {/* Input tìm kiếm chính */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              searchScope === 'PLATE'
                ? 'Nhập Biển số xe cần tìm (VD: 29A-888.88, 59-A1)...'
                : searchScope === 'UID'
                ? 'Nhập Mã thẻ UID (VD: 04:7B:A2:91)...'
                : searchScope === 'NUMBER'
                ? 'Nhập Số thẻ Number (VD: THE-0101, 101)...'
                : 'Tìm theo Biển số xe, Mã số thẻ (UID) hoặc Số thẻ (Number)...'
            }
            className="w-full pl-10 pr-9 py-2.5 sm:py-3 rounded-2xl bg-slate-950 border border-slate-800 focus:border-emerald-500 text-xs sm:text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none transition shadow-inner"
          />
          {searchTerm && (
            <button
              onClick={() => {
                feedback.playTapSound();
                setSearchTerm('');
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition"
              title="Xóa ô tìm kiếm"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Tùy chọn phạm vi tìm kiếm: Tất cả | Biển số xe | Mã thẻ (UID) | Số thẻ (Number) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
          <span className="text-slate-400 text-[11px] font-medium shrink-0 mr-1">Tìm theo:</span>
          <button
            type="button"
            onClick={() => {
              feedback.playTapSound();
              setSearchScope('ALL');
            }}
            className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition shrink-0 ${
              searchScope === 'ALL'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Tất cả
          </button>
          <button
            type="button"
            onClick={() => {
              feedback.playTapSound();
              setSearchScope('PLATE');
            }}
            className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition shrink-0 ${
              searchScope === 'PLATE'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Biển số xe
          </button>
          <button
            type="button"
            onClick={() => {
              feedback.playTapSound();
              setSearchScope('UID');
            }}
            className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition shrink-0 ${
              searchScope === 'UID'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Mã thẻ (UID)
          </button>
          <button
            type="button"
            onClick={() => {
              feedback.playTapSound();
              setSearchScope('NUMBER');
            }}
            className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition shrink-0 ${
              searchScope === 'NUMBER'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Số thẻ (Number)
          </button>
        </div>
      </div>

      {/* Header and Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">Kho Dữ Liệu Thẻ Xe</h2>
          <p className="text-xs text-slate-400">
            Quản lý và tra cứu thông tin thẻ từ xe máy &amp; ô tô
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {onDriveSyncClick && (
            <button
              onClick={onDriveSyncClick}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 hover:from-emerald-500/20 hover:to-teal-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold active:scale-95 transition shadow-sm"
              title="Đồng bộ bãi xe thường xuyên từ Google Drive & Google Sheets"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Đồng bộ Google Drive</span>
            </button>
          )}
          <button
            onClick={() => {
              feedback.playTapSound();
              downloadExcelFile(cards);
            }}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-600/30 to-teal-600/30 hover:from-emerald-600/40 hover:to-teal-600/40 text-emerald-300 border border-emerald-500/40 text-xs font-semibold active:scale-95 transition shadow-sm"
            title="Xuất dữ liệu toàn bộ kho thẻ và nhật ký ra file Excel (.xlsx)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Xuất Excel (.xlsx)</span>
          </button>
          {onOpenWindowsInstall && (
            <button
              onClick={onOpenWindowsInstall}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-950/80 to-slate-900 hover:from-indigo-900/80 hover:to-slate-800 text-indigo-300 border border-indigo-500/40 text-xs font-semibold active:scale-95 transition shadow-sm"
              title="Xuất gói cài đặt Windows Offline và thư mục Data/ (CSV & SQL)"
            >
              <Monitor className="w-3.5 h-3.5 text-indigo-400" />
              <span>Gói Windows &amp; Data/</span>
            </button>
          )}
          <button
            onClick={onExportCsv}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-semibold active:scale-95 transition"
            title="Xuất toàn bộ danh sách thẻ ra file Excel CSV"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Xuất CSV</span>
          </button>
          <button
            onClick={onImportClick}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-semibold active:scale-95 transition"
            title="Nhập thẻ xe từ file CSV"
          >
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            <span>Nhập CSV</span>
          </button>
          <button
            onClick={onAddClick}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-md shadow-emerald-600/30 active:scale-95 transition"
            title="Nhận diện mã thẻ (NFC / USB / Camera) và đăng ký phương tiện mới"
          >
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>Nhận diện &amp; Đăng ký thẻ mới</span>
          </button>
          {onDeleteAllCards && (
            <button
              onClick={() => {
                feedback.playTapSound();
                setConfirmDeleteAllChecked(false);
                setDeleteAllError(null);
                setIsDeleteAllModalOpen(true);
              }}
              disabled={cards.length === 0 || isDeletingAll}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 disabled:opacity-40 disabled:cursor-not-allowed text-rose-300 border border-rose-500/40 text-xs font-semibold active:scale-95 transition shadow-sm"
              title="Xóa toàn bộ dữ liệu thẻ trong kho trên máy và đám mây"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>Xóa toàn bộ kho thẻ</span>
            </button>
          )}
        </div>
      </div>

      {/* Delete All Success Banner */}
      {deleteAllSuccessMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{deleteAllSuccessMsg}</span>
          </div>
          <button
            onClick={() => setDeleteAllSuccessMsg(null)}
            className="p-1 rounded-lg hover:bg-emerald-900/50 text-emerald-300"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Banner Phát hiện thẻ mới khi quẹt đầu đọc USB trên màn hình Kho Thẻ */}
      {detectedUnregistered && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-950/90 via-slate-900 to-slate-950 border-2 border-amber-500/50 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xl animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center justify-center shrink-0">
              <Radio className="w-5 h-5 animate-pulse text-amber-400" />
            </div>
            <div>
              <div className="font-bold text-amber-300 text-sm flex items-center gap-2">
                <span>PHÁT HIỆN THẺ MỚI TRÊN ĐẦU ĐỌC:</span>
                <span className="font-mono text-white bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                  {detectedUnregistered}
                </span>
              </div>
              <p className="text-slate-300 text-[11px] mt-0.5">
                Mã thẻ này chưa có trong kho dữ liệu. Bạn có muốn thực hiện đăng ký xe mới ngay cho thẻ này không?
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => setDetectedUnregistered(null)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold"
            >
              Bỏ qua
            </button>
            <button
              onClick={() => {
                feedback.playTapSound();
                if (onAddClickWithUid) {
                  onAddClickWithUid(detectedUnregistered);
                } else {
                  onAddClick();
                }
                setDetectedUnregistered(null);
              }}
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-md shadow-emerald-600/30 active:scale-95 transition flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Đăng ký thẻ này ngay</span>
            </button>
          </div>
        </div>
      )}

      {/* Writing Tag Banner */}
      {writeMsg && (
        <div className="p-4 rounded-2xl bg-indigo-950/80 border border-indigo-500/40 text-indigo-200 text-xs flex items-center gap-3 animate-pulse">
          <Radio className="w-5 h-5 text-indigo-400 shrink-0" />
          <span>{writeMsg}</span>
        </div>
      )}

      {/* Filter by Vehicle Type */}
      <div className="space-y-1">

        {/* Filter chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <button
            onClick={() => setTypeFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl font-medium transition shrink-0 ${
              typeFilter === 'ALL'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Tất cả loại xe
          </button>
          <button
            onClick={() => setTypeFilter('MOTORBIKE')}
            className={`px-3 py-1.5 rounded-xl font-medium transition shrink-0 flex items-center gap-1 ${
              typeFilter === 'MOTORBIKE'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Bike className="w-3.5 h-3.5" />
            Xe máy / Xe ga
          </button>
          <button
            onClick={() => setTypeFilter('CAR')}
            className={`px-3 py-1.5 rounded-xl font-medium transition shrink-0 flex items-center gap-1 ${
              typeFilter === 'CAR'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            Ô tô 4-7 chỗ
          </button>
          <button
            onClick={() => setTypeFilter('EV')}
            className={`px-3 py-1.5 rounded-xl font-medium transition shrink-0 flex items-center gap-1 ${
              typeFilter === 'EV'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Xe điện
          </button>
        </div>
      </div>

      {/* Pagination & Results Header */}
      <div className="flex items-center justify-between gap-2 px-1 text-xs text-slate-400">
        <div>
          <span>Tìm thấy </span>
          <strong className="text-white font-mono">{filteredCards.length.toLocaleString('vi-VN')}</strong>
          <span> thẻ xe</span>
          {filteredCards.length > 0 && (
            <span className="text-slate-500 hidden sm:inline">
              {' · '}Hiển thị {startIndex + 1} - {Math.min(startIndex + pageSize, filteredCards.length)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-slate-500">Mỗi trang:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="bg-slate-900 border border-slate-800 text-slate-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-emerald-500"
          >
            <option value={20}>20 thẻ</option>
            <option value={30}>30 thẻ</option>
            <option value={50}>50 thẻ</option>
            <option value={100}>100 thẻ</option>
          </select>
        </div>
      </div>

      {/* Cards List (Paginated) */}
      <div className="space-y-3">
        {paginatedCards.length === 0 ? (
          cards.length === 0 ? (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-3xl space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700 text-slate-400 flex items-center justify-center mx-auto">
                <CreditCard className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Kho thẻ hiện đang trống</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Chưa có dữ liệu thẻ xe nào trong kho. Bạn có thể đăng ký thẻ mới hoặc nhập danh sách từ file CSV / Google Drive.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
                <button
                  onClick={onAddClick}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Đăng ký thẻ mới</span>
                </button>
                <button
                  onClick={onImportClick}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition active:scale-95"
                >
                  <Upload className="w-3.5 h-3.5 text-sky-400" />
                  <span>Nhập từ CSV</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-3xl text-slate-400 text-xs">
              Không tìm thấy thẻ nào phù hợp với từ khóa &ldquo;{searchTerm}&rdquo;
            </div>
          )
        ) : (
          paginatedCards.map((card) => (
            <div
              key={card.id}
              className={`p-4 rounded-3xl border transition duration-150 ${
                card.status === 'LOCKED'
                  ? 'bg-slate-900/60 border-rose-950/60 opacity-80'
                  : 'bg-slate-900 hover:bg-slate-850 border-slate-800'
              }`}
            >
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                {/* Left: Thumbnail of Vehicle (5. Hình ảnh xe) */}
                <div className="flex items-center gap-3.5 w-full sm:w-auto">
                  <div className="w-20 h-16 sm:w-24 sm:h-20 rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shrink-0 relative">
                    <img
                      src={card.vehicleImage}
                      alt={card.licensePlate}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    {card.status === 'LOCKED' && (
                      <div className="absolute inset-0 bg-rose-950/70 flex items-center justify-center">
                        <Lock className="w-4 h-4 text-rose-400" />
                      </div>
                    )}
                  </div>

                  {/* Mid: The other 4 contents */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* 2: Number */}
                      <span className="font-mono font-bold text-xs text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-500/20">
                        {card.cardNumber}
                      </span>
                      {/* 1: Mã số thẻ */}
                      <span className="font-mono text-[11px] text-slate-400 truncate max-w-[150px]">
                        UID: {card.cardUid}
                      </span>
                      {(() => {
                        const spec = analyzeCardIdentifier(card.cardUid, card.frequency);
                        return (
                          <span
                            className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-teal-300 flex items-center gap-1 cursor-pointer hover:border-teal-500/50"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedChipCard(card);
                            }}
                            title={`${spec.standardName} (${spec.frequency}) - Bấm xem chi tiết`}
                          >
                            <Cpu className="w-3 h-3 text-teal-400" />
                            <span className="truncate max-w-[130px]">{spec.standardName}</span>
                          </span>
                        );
                      })()}
                    </div>

                    {/* 3: Biển số xe */}
                    <div className="mt-1.5 flex items-center gap-2">
                      <LicensePlateBadge plate={card.licensePlate} size="sm" />
                      {/* 4: Loại xe */}
                      <span className="text-xs font-semibold text-white truncate">
                        {card.vehicleModel}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-400 mt-1 truncate">
                      {card.ownerName} · {card.unitLocation}
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-1.5 self-end sm:self-center">
                  <button
                    onClick={() => {
                      feedback.playTapSound();
                      setSelectedChipCard(card);
                    }}
                    className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-teal-300 text-xs font-semibold flex items-center gap-1 active:scale-95 transition"
                    title="Xem thông số chip kỹ thuật & mô phỏng chip thẻ 3D"
                  >
                    <Cpu className="w-4 h-4 text-teal-400" />
                    <span className="hidden sm:inline">Chuẩn Chip</span>
                  </button>

                  <button
                    onClick={() => onSelectCardForInspection(card)}
                    className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-semibold flex items-center gap-1 active:scale-95 transition"
                    title="Kiểm tra thông tin thẻ này trên màn hình quét"
                  >
                    <Eye className="w-4 h-4" />
                    <span className="hidden sm:inline">Xem xe</span>
                  </button>

                  <button
                    onClick={() => {
                      feedback.playTapSound();
                      setEditingCard(card);
                    }}
                    className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-400 text-xs font-semibold flex items-center gap-1 active:scale-95 transition"
                    title="Chỉnh sửa thông tin xe, biển số, chủ xe, số thẻ"
                  >
                    <Pencil className="w-4 h-4" />
                    <span className="hidden sm:inline">Sửa</span>
                  </button>

                  {isWebNfcSupported() && (
                    <button
                      onClick={() => handleWriteToNfc(card)}
                      className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-400 text-xs font-semibold flex items-center gap-1 active:scale-95 transition"
                      title="Ghi thông tin vào thẻ NFC thật"
                    >
                      <Radio className="w-4 h-4" />
                      <span className="hidden sm:inline">Ghi NFC</span>
                    </button>
                  )}

                  <button
                    onClick={() => handleToggleLock(card)}
                    className={`p-2.5 rounded-xl transition active:scale-95 ${
                      card.status === 'ACTIVE'
                        ? 'bg-slate-800 text-slate-400 hover:text-rose-400'
                        : 'bg-rose-900/40 text-rose-300 hover:bg-rose-900/60'
                    }`}
                    title={card.status === 'ACTIVE' ? 'Khóa thẻ này' : 'Mở khóa thẻ'}
                  >
                    {card.status === 'ACTIVE' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={() => {
                      if (confirm(`Bạn có chắc muốn xóa thẻ ${card.cardNumber} (${card.licensePlate})?`)) {
                        feedback.playTapSound();
                        onDeleteCard(card.id);
                      }
                    }}
                    className="p-2.5 rounded-xl bg-slate-800 hover:bg-rose-900/40 text-slate-400 hover:text-rose-400 transition active:scale-95"
                    title="Xóa thẻ"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination Navigation Bar */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between flex-wrap gap-2 pt-2 px-1">
          <div className="text-xs text-slate-400">
            Trang <strong className="text-white font-mono">{validCurrentPage}</strong> / <span className="font-mono">{totalPages}</span>
          </div>

          <div className="flex items-center gap-1 text-xs">
            <button
              onClick={() => handlePageChange(1)}
              disabled={validCurrentPage === 1}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-slate-900 text-slate-300 border border-slate-800 transition active:scale-95"
              title="Trang đầu"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => handlePageChange(validCurrentPage - 1)}
              disabled={validCurrentPage === 1}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-slate-900 text-slate-300 border border-slate-800 transition active:scale-95"
              title="Trang trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Quick Page Jump Buttons */}
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum: number;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (validCurrentPage <= 3) {
                pageNum = i + 1;
              } else if (validCurrentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = validCurrentPage - 2 + i;
              }
              return (
                <button
                  key={pageNum}
                  onClick={() => handlePageChange(pageNum)}
                  className={`w-8 h-8 rounded-xl font-mono text-xs font-semibold transition active:scale-95 ${
                    validCurrentPage === pageNum
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            <button
              onClick={() => handlePageChange(validCurrentPage + 1)}
              disabled={validCurrentPage === totalPages}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-slate-900 text-slate-300 border border-slate-800 transition active:scale-95"
              title="Trang sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => handlePageChange(totalPages)}
              disabled={validCurrentPage === totalPages}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-slate-900 text-slate-300 border border-slate-800 transition active:scale-95"
              title="Trang cuối"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Technical Card Detail Modal */}
      {selectedChipCard && (
        <CardDetailModal
          isOpen={!!selectedChipCard}
          card={selectedChipCard}
          onClose={() => setSelectedChipCard(null)}
        />
      )}

      {/* Edit Card Modal */}
      {editingCard && (
        <EditCardModal
          isOpen={!!editingCard}
          card={editingCard}
          onClose={() => setEditingCard(null)}
          onSaveCard={(updated) => {
            onUpdateCard(updated);
            setEditingCard(null);
          }}
        />
      )}

      {/* Delete All Cards Confirmation Modal */}
      {isDeleteAllModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-rose-500/40 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-3 bg-rose-950/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Xóa Toàn Bộ Dữ Liệu Kho Thẻ</h3>
                  <p className="text-[11px] text-rose-300">Hành động không thể hoàn tác</p>
                </div>
              </div>
              <button
                onClick={() => !isDeletingAll && setIsDeleteAllModalOpen(false)}
                disabled={isDeletingAll}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-500/30 text-slate-200 space-y-1.5">
                <p>
                  Bạn sắp xóa vĩnh viễn toàn bộ{' '}
                  <strong className="text-rose-300 font-mono">{cards.length.toLocaleString('vi-VN')} thẻ xe</strong>{' '}
                  trong kho dữ liệu.
                </p>
                <p className="text-slate-400 text-[11px]">
                  Dữ liệu sẽ bị xóa khỏi bộ nhớ thiết bị này và đồng bộ xóa trên đám mây Firebase Firestore cho tất cả các máy Android &amp; PC đang kết nối.
                </p>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-950 border border-slate-800 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={confirmDeleteAllChecked}
                  onChange={(e) => setConfirmDeleteAllChecked(e.target.checked)}
                  disabled={isDeletingAll}
                  className="mt-0.5 rounded border-slate-700 bg-slate-900 text-rose-500 focus:ring-rose-500"
                />
                <span className="text-slate-300 leading-relaxed">
                  Tôi xác nhận đã sao lưu (nếu cần) và đồng ý xóa sạch toàn bộ dữ liệu kho thẻ.
                </span>
              </label>

              {deleteAllError && (
                <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-200 text-[11px]">
                  Lỗi khi xóa dữ liệu: {deleteAllError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsDeleteAllModalOpen(false)}
                  disabled={isDeletingAll}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition disabled:opacity-40"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={!confirmDeleteAllChecked || isDeletingAll}
                  onClick={async () => {
                    if (!onDeleteAllCards) return;
                    setIsDeletingAll(true);
                    setDeleteAllError(null);
                    try {
                      await onDeleteAllCards();
                      setIsDeleteAllModalOpen(false);
                      setSearchTerm('');
                      setCurrentPage(1);
                      setDeleteAllSuccessMsg('Đã xóa toàn bộ dữ liệu kho thẻ trên thiết bị và đám mây.');
                      setTimeout(() => setDeleteAllSuccessMsg(null), 5000);
                    } catch (err) {
                      setDeleteAllError(err instanceof Error ? err.message : String(err));
                    } finally {
                      setIsDeletingAll(false);
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold flex items-center gap-1.5 transition active:scale-95"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isDeletingAll ? 'Đang xóa dữ liệu...' : 'Xác nhận xóa toàn bộ'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
