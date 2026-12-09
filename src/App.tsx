import React, { useState, useEffect, useCallback } from 'react';
import { NFCCardRecord, ScanLog } from './types/nfc';
import { INITIAL_CARDS } from './data/mockCards';
import { NfcScannerView } from './components/NfcScannerView';
import { CardDatabaseView } from './components/CardDatabaseView';
import { ScanLogsView } from './components/ScanLogsView';
import { SettingsView } from './components/SettingsView';
import { AddCardModal } from './components/AddCardModal';
import { CsvImportModal } from './components/CsvImportModal';
import { AndroidNfcGuideModal } from './components/AndroidNfcGuideModal';
import { isWebNfcSupported } from './utils/webNfc';
import { feedback } from './utils/feedback';
import { exportCardsToCsv } from './utils/csvHelper';
import { usePWAInstall } from './hooks/usePWAInstall';
import { GoogleDriveSyncModal } from './components/GoogleDriveSyncModal';
import { GooglePlayPublishModal } from './components/GooglePlayPublishModal';
import { WindowsInstallModal } from './components/WindowsInstallModal';
import { CardEncryptionModal } from './components/CardEncryptionModal';
import { CardDetailModal } from './components/CardDetailModal';
import { downloadExcelFile } from './utils/excelExporter';
import { googleDriveSync } from './services/googleDriveService';
import { cloudSync, CloudSyncStatus, setCardsExplicitlyCleared, isCardsExplicitlyCleared } from './services/cloudSyncService';
import { testFirestoreConnection } from './lib/firebase';
import { 
  Radio, 
  CreditCard, 
  History, 
  Settings, 
  Download, 
  Smartphone, 
  Shield, 
  HelpCircle, 
  FileSpreadsheet,
  Package,
  Monitor,
  RotateCcw
} from 'lucide-react';

const STORAGE_KEY_CARDS = 'nfc_vehicle_cards_v3';
const STORAGE_KEY_LOGS = 'nfc_vehicle_logs_v3';

export default function App() {
  const [cards, setCards] = useState<NFCCardRecord[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_CARDS);
      if (stored) {
        return JSON.parse(stored);
      }
      if (isCardsExplicitlyCleared()) {
        return [];
      }
    } catch {
      // Fallback
    }
    return INITIAL_CARDS;
  });

  const [logs, setLogs] = useState<ScanLog[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_LOGS);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // Fallback
    }
    return [];
  });

  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>(cloudSync.getStatus());

  const [syncState, setSyncState] = useState<{
    isSynced: boolean;
    isSyncing: boolean;
    lastSyncTime: Date | null;
    error: string | null;
  }>({
    isSynced: false,
    isSyncing: true,
    lastSyncTime: null,
    error: null,
  });

  const [currentTab, setCurrentTab] = useState<'scan' | 'database' | 'logs' | 'settings'>('scan');
  const [selectedCardForScan, setSelectedCardForScan] = useState<NFCCardRecord | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [initialUidForAdd, setInitialUidForAdd] = useState<string>('');
  const [isCsvImportOpen, setIsCsvImportOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isDriveSyncOpen, setIsDriveSyncOpen] = useState(false);
  const [isGooglePlayOpen, setIsGooglePlayOpen] = useState(false);
  const [isWindowsModalOpen, setIsWindowsModalOpen] = useState(false);
  const [isEncryptionModalOpen, setIsEncryptionModalOpen] = useState(false);
  const [detailModalCard, setDetailModalCard] = useState<NFCCardRecord | null>(null);
  const { isInstallable, isInstalled, isAndroid, install } = usePWAInstall();

  // Lắng nghe URL params quét thẻ tự động (VD: ?nfc=E2801191 hoặc ?plate=29A-888.88)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const nfcParam = params.get('nfc') || params.get('tag') || params.get('uid') || params.get('card') || params.get('plate');
    if (nfcParam && cards.length > 0) {
      const term = nfcParam.trim().toLowerCase().replace(/[\s.:\-_]/g, '');
      const matched = cards.find((c) => {
        const cleanUid = c.cardUid.toLowerCase().replace(/[\s.:\-_]/g, '');
        const cleanNum = c.cardNumber.toLowerCase().replace(/[\s.:\-_]/g, '');
        const cleanPlate = c.licensePlate.toLowerCase().replace(/[\s.:\-_]/g, '');
        return cleanUid === term || cleanNum === term || cleanPlate === term;
      });

      if (matched) {
        setSelectedCardForScan(matched);
        setCurrentTab('scan');
        feedback.notifySuccess();
      }

      // Clean the query parameter without reload
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [cards]);

  // Khởi tạo kiểm tra kết nối Firestore và lắng nghe đồng bộ thời gian thực (Android & PC)
  useEffect(() => {
    let isMounted = true;

    // Kiểm tra kết nối Firestore theo quy chuẩn Firebase skill
    testFirestoreConnection().catch((err) => {
      console.warn('[Firestore] Kiểm tra kết nối:', err);
    });

    // Lắng nghe trạng thái đám mây Firestore
    const unsubCloudStatus = cloudSync.subscribeStatus((st) => {
      if (!isMounted) return;
      setCloudStatus(st);
    });

    // Lắng nghe đồng bộ thẻ xe từ Firestore (Đồng bộ tức thời giữa Android và PC)
    cloudSync.subscribeCards((remoteCards) => {
      if (!isMounted) return;
      if (remoteCards) {
        setCards(remoteCards);
        if (remoteCards.length === 0) {
          setSelectedCardForScan(null);
        }
      }
    });

    // Lắng nghe lịch sử quét thẻ từ Firestore
    cloudSync.subscribeScanLogs((remoteLogs) => {
      if (!isMounted) return;
      if (remoteLogs && remoteLogs.length > 0) {
        setLogs(remoteLogs);
      }
    });

    // Lắng nghe và đồng bộ dữ liệu bãi xe qua Google Drive & Google Sheets
    const unsubDriveCards = googleDriveSync.onCardsUpdated((newCards) => {
      if (!isMounted) return;
      if (newCards && newCards.length > 0) {
        setCards(newCards);
        // Lưu đồng loạt lên Firestore để các máy khác (Android/PC) nhận ngay
        cloudSync.saveCardsBatch(newCards).catch((err) => {
          console.warn('[Firestore] Lỗi lưu batch từ Google Drive:', err);
        });
        setSyncState({
          isSynced: true,
          isSyncing: false,
          lastSyncTime: new Date(),
          error: null,
        });
      }
    });

    // Cập nhật trạng thái đồng bộ Google Drive
    const unsubDriveConfig = googleDriveSync.subscribeConfig((cfg) => {
      if (!isMounted) return;
      setSyncState({
        isSynced: cfg.lastSyncStatus === 'success',
        isSyncing: cfg.lastSyncStatus === 'syncing',
        lastSyncTime: cfg.lastSyncTime ? new Date() : null,
        error: cfg.lastError || null,
      });
    });

    // Tự động kích hoạt chu kỳ đồng bộ Google Drive nếu người dùng đã bật
    const driveCfg = googleDriveSync.getConfig();
    if (driveCfg.autoSyncMinutes > 0) {
      googleDriveSync.startAutoSync(driveCfg.autoSyncMinutes);
    }

    return () => {
      isMounted = false;
      cloudSync.unsubscribeAll();
      unsubDriveCards();
      unsubDriveConfig();
      googleDriveSync.stopAutoSync();
    };
  }, []);

  // Save to LocalStorage for fast offline cache fallback
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CARDS, JSON.stringify(cards));
    } catch {
      try {
        // If storage quota exceeded due to large data, save lightweight metadata
        const stripped = cards.map(({ vehicleImage, ...c }) => ({
          ...c,
          vehicleImage: vehicleImage.startsWith('data:') ? '' : vehicleImage
        }));
        localStorage.setItem(STORAGE_KEY_CARDS, JSON.stringify(stripped));
      } catch {
        // Ignore quota error in browser storage
      }
    }
  }, [cards]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(logs));
    } catch {
      // Storage error
    }
  }, [logs]);

  // Lưu nhật ký quét thẻ vào bộ nhớ cục bộ và Firestore (dùng useCallback tránh re-render scanner)
  const handleRecordScan = useCallback((log: ScanLog) => {
    setLogs((prev) => [log, ...prev]);
    cloudSync.saveScanLog(log).catch((err) => {
      console.warn('[Firestore] Lỗi lưu nhật ký quét:', err);
    });
  }, []);

  // Thêm thẻ xe mới
  const handleAddCard = useCallback((newCard: NFCCardRecord) => {
    setCardsExplicitlyCleared(false);
    setCards((prev) => [newCard, ...prev]);
    setSelectedCardForScan(newCard);
    setCurrentTab('scan');
    cloudSync.saveCard(newCard).catch((err) => {
      console.warn('[Firestore] Lỗi lưu thẻ mới:', err);
    });
  }, []);

  // Cập nhật thông tin thẻ xe
  const handleUpdateCard = useCallback((updatedCard: NFCCardRecord) => {
    setCards((prev) => prev.map((c) => (c.id === updatedCard.id ? updatedCard : c)));
    cloudSync.saveCard(updatedCard).catch((err) => {
      console.warn('[Firestore] Lỗi cập nhật thẻ:', err);
    });
  }, []);

  // Xóa thẻ xe
  const handleDeleteCard = useCallback((id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
    setSelectedCardForScan((prev) => (prev?.id === id ? null : prev));
    cloudSync.deleteCard(id).catch((err) => {
      console.warn('[Firestore] Lỗi xóa thẻ:', err);
    });
  }, []);

  const handleExportCardsCsv = () => {
    feedback.playTapSound();
    exportCardsToCsv(cards);
  };

  // Nạp danh sách thẻ từ file CSV
  const handleImportCards = (importedCards: NFCCardRecord[], mode: 'merge' | 'replace') => {
    if (importedCards.length > 0) {
      setCardsExplicitlyCleared(false);
    }
    if (mode === 'replace') {
      setCards(importedCards);
      if (importedCards.length > 0) {
        setSelectedCardForScan(importedCards[0]);
      } else {
        setSelectedCardForScan(null);
      }
    } else {
      // Merge: Cập nhật nếu trùng số thẻ hoặc UID, nếu chưa có thì thêm mới
      const mergedList = [...cards];
      for (const imported of importedCards) {
        const existingIdx = mergedList.findIndex(
          (c) =>
            c.cardNumber.toUpperCase() === imported.cardNumber.toUpperCase() ||
            c.cardUid.toLowerCase() === imported.cardUid.toLowerCase()
        );
        if (existingIdx !== -1) {
          mergedList[existingIdx] = { ...mergedList[existingIdx], ...imported };
        } else {
          mergedList.unshift(imported);
        }
      }
      setCards(mergedList);
      if (importedCards.length > 0) {
        setSelectedCardForScan(importedCards[0]);
      }
    }

    // Đẩy đồng loạt lên Firestore
    cloudSync.saveCardsBatch(importedCards).catch((err) => {
      console.warn('[Firestore] Lỗi lưu batch sau import:', err);
    });
  };

  // Xóa toàn bộ nhật ký quét
  const handleClearLogs = () => {
    setLogs([]);
    cloudSync.clearAllLogs().catch((err) => {
      console.warn('[Firestore] Lỗi xóa toàn bộ nhật ký:', err);
    });
  };

  // Xóa toàn bộ dữ liệu kho thẻ (trên thiết bị và Firestore đám mây)
  const handleDeleteAllCards = async () => {
    feedback.playTapSound();
    setCardsExplicitlyCleared(true);
    setCards([]);
    setSelectedCardForScan(null);
    try {
      localStorage.setItem(STORAGE_KEY_CARDS, '[]');
    } catch {
      // Ignore storage error
    }
    const deletedCount = await cloudSync.deleteAllCards();
    feedback.notifySuccess();
    return deletedCount;
  };

  // Khôi phục dữ liệu mẫu ban đầu
  const handleResetData = async () => {
    setCardsExplicitlyCleared(false);
    setCards(INITIAL_CARDS);
    setLogs([]);
    setSelectedCardForScan(INITIAL_CARDS[0]);
    try {
      localStorage.removeItem(STORAGE_KEY_CARDS);
      localStorage.removeItem(STORAGE_KEY_LOGS);
      await cloudSync.forcePushAllCards(INITIAL_CARDS);
      await cloudSync.clearAllLogs();
      feedback.notifySuccess();
    } catch {
      // Ignore
    }
  };

  // Đồng bộ toàn bộ dữ liệu thẻ xe lên Firestore đám mây (Đẩy tất cả thẻ hiện tại lên để các máy khác nhận được ngay)
  const handleForceCloudSync = async () => {
    feedback.playTapSound();
    try {
      const count = await cloudSync.forcePushAllCards(cards);
      feedback.notifySuccess();
      return count;
    } catch (e: any) {
      console.warn('Lỗi đồng bộ đám mây:', e);
      throw e;
    }
  };

  // Tải lại trực tiếp danh sách thẻ từ Firestore
  const handlePullFromCloud = async () => {
    feedback.playTapSound();
    try {
      const remoteCards = await cloudSync.fetchCardsDirect();
      if (remoteCards) {
        setCardsExplicitlyCleared(remoteCards.length === 0);
        setCards(remoteCards);
        if (remoteCards.length === 0) {
          setSelectedCardForScan(null);
        }
        feedback.notifySuccess();
      }
    } catch (e) {
      console.warn('Lỗi tải lại thẻ từ đám mây:', e);
    }
  };

  // Đồng bộ thủ công trực tiếp từ Google Drive / Google Sheets
  const handleForceSync = async () => {
    setSyncState((prev) => ({ ...prev, isSyncing: true, error: null }));
    try {
      const result = await googleDriveSync.syncNow();
      if (result.syncedCards && result.syncedCards.length > 0) {
        setCards(result.syncedCards);
      }
      setSyncState({
        isSynced: true,
        isSyncing: false,
        lastSyncTime: new Date(),
        error: null,
      });
      feedback.notifySuccess();
    } catch (e: any) {
      setSyncState((prev) => ({
        ...prev,
        isSyncing: false,
        error: e?.message || String(e),
      }));
      throw e;
    }
  };

  const switchTab = (tab: 'scan' | 'database' | 'logs' | 'settings') => {
    feedback.playTapSound();
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-emerald-500 selection:text-slate-950">
      {/* Top Mobile App Header */}
      <header className="sticky top-0 z-40 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80 px-4 py-3 pt-safe">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          {/* Brand Wordmark */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-emerald-500/20">
              <Radio className="w-4 h-4 text-slate-950" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-white flex items-center gap-1.5">
                <span>NFC PARKING PRO</span>
                <button
                  onClick={() => setIsGuideOpen(true)}
                  className={`text-[10px] font-mono font-medium px-1.5 py-0.5 rounded border flex items-center gap-1 active:scale-95 transition ${
                    isAndroid
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
                      : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30 hover:bg-indigo-500/25'
                  }`}
                  title="Bấm để xem hướng dẫn chi tiết cho thiết bị này"
                >
                  <Smartphone className="w-2.5 h-2.5" />
                  <span>{isAndroid ? 'ANDROID' : 'PC & ANDROID'}</span>
                </button>
              </h1>
              <p className="text-[10px] text-slate-400 -mt-0.5">Kiểm Tra Thẻ Từ Quản Lý Xe</p>
            </div>
          </div>

          {/* Right Header Action: Reset Scanner, Cloud Sync Badge, PWA install and Guide */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Nút Đặt lại máy quét nhỏ gọn trên đầu trang */}
            {currentTab === 'scan' && (
              <button
                onClick={() => {
                  feedback.playTapSound();
                  window.dispatchEvent(new CustomEvent('nfc-reset-scanner'));
                }}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-amber-300 hover:text-white text-xs font-semibold shadow-xs active:scale-95 transition"
                title="Bấm để đặt lại máy quét về trạng thái sẵn sàng"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Đặt lại máy quét</span>
                <span className="sm:hidden font-mono text-[10px]">Đặt lại</span>
              </button>
            )}

            {/* Realtime Firestore Cloud Sync Button */}
            <button
              onClick={() => {
                handleForceCloudSync().catch(() => {
                  // Trạng thái lỗi đã được cập nhật trong cloudStatus.error
                });
              }}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-[11px] transition active:scale-95 shadow-sm ${
                cloudStatus.isSyncing
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  : cloudStatus.error
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:border-emerald-500/50'
              }`}
              title={cloudStatus.error || 'Đồng bộ đám mây Firestore tức thì giữa tất cả các thiết bị Android & PC'}
            >
              <Radio className={`w-3.5 h-3.5 ${cloudStatus.isSyncing ? 'animate-pulse text-amber-400' : 'text-emerald-400'}`} />
              <span className="hidden sm:inline text-slate-400">Đám mây:</span>
              <span className="font-semibold text-emerald-400 flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${cloudStatus.isSyncing ? 'bg-amber-400 animate-ping' : 'bg-emerald-400 animate-pulse'}`} />
                {cloudStatus.isSyncing ? 'Đang đồng bộ...' : `${cards.length} xe`}
              </span>
            </button>

            {/* Google Drive & Sheets Sync Status Button */}
            <button
              onClick={() => setIsDriveSyncOpen(true)}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/30 text-[11px] text-emerald-300 hover:border-emerald-500/50 transition active:scale-95 shadow-sm"
              title="Đồng bộ dữ liệu bãi xe qua Google Drive & Google Sheets"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline text-slate-400">Drive:</span>
              <span className="flex items-center gap-1 font-semibold text-emerald-400">
                <span className={`w-1.5 h-1.5 rounded-full ${syncState.isSyncing ? 'bg-amber-400 animate-ping' : 'bg-emerald-400 animate-pulse'}`} />
                Sheets
              </span>
            </button>

            {/* Xuất file cài đặt AAB cho Android */}
            <button
              onClick={() => setIsGooglePlayOpen(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500/15 via-teal-500/15 to-sky-500/15 border border-emerald-500/40 text-emerald-300 hover:text-white hover:border-emerald-400 text-xs font-semibold shadow-xs active:scale-95 transition"
              title="Xuất file cài đặt AAB (Android App Bundle) để nộp lên Google Play Store"
            >
              <Package className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Xuất AAB</span>
              <span className="sm:hidden font-mono text-[10px]">AAB</span>
            </button>

            {/* Xuất gói cài đặt offline cho Windows */}
            <button
              onClick={() => setIsWindowsModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500/15 via-blue-500/15 to-indigo-500/15 border border-sky-500/40 text-sky-300 hover:text-white hover:border-sky-400 text-xs font-semibold shadow-xs active:scale-95 transition"
              title="Xuất gói cài đặt offline cho máy tính Windows (PC / Laptop bốt bảo vệ)"
            >
              <Monitor className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Xuất Windows</span>
              <span className="sm:hidden font-mono text-[10px]">PC</span>
            </button>

            {isInstallable && !isInstalled && (
              <button
                onClick={() => install()}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs active:scale-95 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cài App</span>
              </button>
            )}

            <button
              onClick={() => setIsGuideOpen(true)}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition active:scale-95"
              title="Hướng dẫn sử dụng thẻ NFC"
            >
              <HelpCircle className="w-4 h-4 text-emerald-400" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-2xl w-full mx-auto p-3.5 sm:p-5">
        {currentTab === 'scan' && (
          <NfcScannerView
            key={selectedCardForScan?.id || 'default'}
            cards={cards}
            initialCard={selectedCardForScan}
            logs={logs}
            onRecordScan={handleRecordScan}
            onOpenGuide={() => setIsGuideOpen(true)}
            onOpenWindowsSetup={() => setIsWindowsModalOpen(true)}
            onNavigateToLogs={() => setCurrentTab('logs')}
            onAddNewCardWithUid={(uid) => {
              setInitialUidForAdd(uid);
              setIsAddModalOpen(true);
            }}
          />
        )}

        {currentTab === 'database' && (
          <CardDatabaseView
            cards={cards}
            onAddClick={() => {
              setInitialUidForAdd('');
              setIsAddModalOpen(true);
            }}
            onAddClickWithUid={(uid) => {
              setInitialUidForAdd(uid);
              setIsAddModalOpen(true);
            }}
            onExportCsv={handleExportCardsCsv}
            onImportClick={() => setIsCsvImportOpen(true)}
            onDriveSyncClick={() => setIsDriveSyncOpen(true)}
            onOpenWindowsInstall={() => setIsWindowsModalOpen(true)}
            onUpdateCard={handleUpdateCard}
            onDeleteCard={handleDeleteCard}
            onDeleteAllCards={handleDeleteAllCards}
            cloudSyncStatus={cloudStatus}
            onForceCloudSync={handleForceCloudSync}
            onPullFromCloud={handlePullFromCloud}
            onSelectCardForInspection={(card) => {
              setSelectedCardForScan(card);
              setCurrentTab('scan');
            }}
          />
        )}

        {currentTab === 'logs' && (
          <ScanLogsView
            logs={logs}
            cards={cards}
            onClearLogs={handleClearLogs}
            onSelectCardForInspection={(card) => {
              setSelectedCardForScan(card);
              setCurrentTab('scan');
            }}
          />
        )}

        {currentTab === 'settings' && (
          <SettingsView
            onResetData={handleResetData}
            onDeleteAllCards={handleDeleteAllCards}
            onOpenGuide={() => setIsGuideOpen(true)}
            onExportCsv={handleExportCardsCsv}
            onExportExcel={() => downloadExcelFile(cards, logs)}
            onImportClick={() => setIsCsvImportOpen(true)}
            onOpenDriveSync={() => setIsDriveSyncOpen(true)}
            onOpenGooglePlay={() => setIsGooglePlayOpen(true)}
            onOpenWindowsInstall={() => setIsWindowsModalOpen(true)}
            onOpenEncryption={() => setIsEncryptionModalOpen(true)}
            syncStatus={syncState}
            onForceSync={handleForceSync}
            cloudSyncStatus={cloudStatus}
            onForceCloudSync={handleForceCloudSync}
            cardsCount={cards.length}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-slate-950/90 backdrop-blur-md border-t border-slate-800 pb-safe">
        <div className="max-w-2xl mx-auto grid grid-cols-4 items-center h-16">
          {/* Tab 1: Quét Thẻ */}
          <button
            onClick={() => switchTab('scan')}
            className={`flex flex-col items-center justify-center h-full active:scale-95 transition-all ${
              currentTab === 'scan'
                ? 'text-emerald-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className={`p-1 rounded-xl transition ${currentTab === 'scan' ? 'bg-emerald-500/10' : ''}`}>
              <Radio className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">Quét Thẻ</span>
          </button>

          {/* Tab 2: Danh Sách Thẻ */}
          <button
            onClick={() => switchTab('database')}
            className={`flex flex-col items-center justify-center h-full active:scale-95 transition-all ${
              currentTab === 'database'
                ? 'text-emerald-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className={`p-1 rounded-xl transition ${currentTab === 'database' ? 'bg-emerald-500/10' : ''}`}>
              <CreditCard className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">Kho Thẻ</span>
          </button>

          {/* Tab 3: Nhật Ký */}
          <button
            onClick={() => switchTab('logs')}
            className={`flex flex-col items-center justify-center h-full active:scale-95 transition-all ${
              currentTab === 'logs'
                ? 'text-emerald-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className={`p-1 rounded-xl transition ${currentTab === 'logs' ? 'bg-emerald-500/10' : ''} relative`}>
              <History className="w-5 h-5" />
              {logs.length > 0 && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400" />
              )}
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">Nhật Ký</span>
          </button>

          {/* Tab 4: Cài Đặt */}
          <button
            onClick={() => switchTab('settings')}
            className={`flex flex-col items-center justify-center h-full active:scale-95 transition-all ${
              currentTab === 'settings'
                ? 'text-emerald-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className={`p-1 rounded-xl transition ${currentTab === 'settings' ? 'bg-emerald-500/10' : ''}`}>
              <Settings className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">Cài Đặt</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <AddCardModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setInitialUidForAdd('');
        }}
        onAddCard={handleAddCard}
        existingCardsCount={cards.length}
        existingCards={cards}
        initialUid={initialUidForAdd}
      />

      <CsvImportModal
        isOpen={isCsvImportOpen}
        onClose={() => setIsCsvImportOpen(false)}
        onImport={handleImportCards}
        currentCount={cards.length}
      />

      <AndroidNfcGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        isNfcSupported={isWebNfcSupported()}
      />

      <GooglePlayPublishModal
        isOpen={isGooglePlayOpen}
        onClose={() => setIsGooglePlayOpen(false)}
      />

      <GoogleDriveSyncModal
        isOpen={isDriveSyncOpen}
        onClose={() => setIsDriveSyncOpen(false)}
        onSyncSuccess={(syncedCards) => {
          setCards(syncedCards);
        }}
      />

      {/* Windows Offline Setup Packager Modal */}
      <WindowsInstallModal
        isOpen={isWindowsModalOpen}
        onClose={() => setIsWindowsModalOpen(false)}
        cards={cards}
      />

      {/* Custom Card UID Encryption Configuration Modal */}
      <CardEncryptionModal
        isOpen={isEncryptionModalOpen}
        onClose={() => setIsEncryptionModalOpen(false)}
        onConfigSaved={() => {
          feedback.notifySuccess();
        }}
      />

      {/* Detailed Technical Card Inspection Modal */}
      {detailModalCard && (
        <CardDetailModal
          isOpen={!!detailModalCard}
          card={detailModalCard}
          onClose={() => setDetailModalCard(null)}
        />
      )}
    </div>
  );
}
