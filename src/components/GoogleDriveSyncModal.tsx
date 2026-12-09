import React, { useState, useEffect } from 'react';
import { 
  X, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle, 
  FileSpreadsheet, 
  Clock, 
  ExternalLink,
  ChevronRight,
  Database,
  Search,
  Sparkles,
  Link,
  FolderOpen,
  Download
} from 'lucide-react';
import { 
  googleDriveSync, 
  DriveFileItem, 
  GoogleDriveSyncConfig 
} from '../services/googleDriveService';
import { NFCCardRecord } from '../types/nfc';
import { feedback } from '../utils/feedback';
import { downloadCardsCsvTemplate } from '../utils/csvHelper';

interface GoogleDriveSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSyncSuccess?: (cards: NFCCardRecord[]) => void;
}

export const GoogleDriveSyncModal: React.FC<GoogleDriveSyncModalProps> = ({
  isOpen,
  onClose,
  onSyncSuccess,
}) => {
  const [config, setConfig] = useState<GoogleDriveSyncConfig>(googleDriveSync.getConfig());
  const [currentUser, setCurrentUser] = useState(googleDriveSync.getCurrentUser());
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isListingFiles, setIsListingFiles] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'picker' | 'url'>('picker');
  const [sheetUrlInput, setSheetUrlInput] = useState(config.sheetUrl || '');

  // Subscribe to config changes
  useEffect(() => {
    const unsubConfig = googleDriveSync.subscribeConfig((cfg) => {
      setConfig(cfg);
      if (cfg.sheetUrl && !sheetUrlInput) {
        setSheetUrlInput(cfg.sheetUrl);
      }
    });

    const unsubAuth = googleDriveSync.initAuth(
      (user) => {
        setCurrentUser(user);
        // Auto-fetch files if token exists
        loadDriveFiles();
      },
      () => {
        setCurrentUser(null);
      }
    );

    return () => {
      unsubConfig();
      unsubAuth();
    };
  }, []);

  const loadDriveFiles = async () => {
    if (!googleDriveSync.getCachedToken()) return;
    setIsListingFiles(true);
    setErrorMessage(null);
    try {
      const files = await googleDriveSync.listDriveFiles();
      setDriveFiles(files);
    } catch (err: any) {
      console.warn('Lỗi lấy tệp Google Drive:', err);
      setErrorMessage(err.message || 'Không thể tải danh sách tệp Google Drive.');
    } finally {
      setIsListingFiles(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setErrorMessage(null);
    feedback.playTapSound();
    try {
      const { user } = await googleDriveSync.signInWithGoogle();
      setCurrentUser(user);
      feedback.notifySuccess();
      await loadDriveFiles();
    } catch (err: any) {
      const code = err?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        // Người dùng tự đóng cửa sổ đăng nhập - không phải lỗi hệ thống
        setErrorMessage('Đã đóng cửa sổ đăng nhập Google. Bấm lại nút khi bạn muốn tiếp tục, hoặc dùng tab "Đường dẫn Link / Xuất bản Web" để đồng bộ không cần đăng nhập.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMessage('Trình duyệt đã chặn cửa sổ bật lên (popup). Vui lòng chọn "Luôn cho phép cửa sổ bật lên" hoặc dùng tab "Đường dẫn Link / Xuất bản Web".');
      } else {
        console.error('Đăng nhập Google thất bại:', err);
        setErrorMessage(err?.message || 'Đăng nhập Google không thành công.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    feedback.playTapSound();
    await googleDriveSync.signOut();
    setCurrentUser(null);
    setDriveFiles([]);
  };

  const handleSelectFile = (file: DriveFileItem) => {
    feedback.playTapSound();
    const isCsv = file.mimeType.includes('csv') || file.name.endsWith('.csv');
    googleDriveSync.saveConfig({
      sourceType: 'drive_picker',
      fileId: file.id,
      fileName: file.name,
      sheetUrl: file.webViewLink || `https://docs.google.com/spreadsheets/d/${file.id}/edit`,
    });
    setSheetUrlInput(file.webViewLink || `https://docs.google.com/spreadsheets/d/${file.id}/edit`);
    setSyncMessage(`Đã chọn tệp: "${file.name}" (${isCsv ? 'Tệp CSV' : 'Google Sheets'}). Bấm "Đồng bộ dữ liệu ngay" để tải vào kho thẻ.`);
  };

  const handleSaveUrl = () => {
    const input = sheetUrlInput.trim();
    if (!input) {
      setErrorMessage('Vui lòng nhập đường dẫn Google Sheets hoặc link xuất bản CSV.');
      return;
    }
    const isPub = googleDriveSync.isPublishedUrl(input);
    const cleanId = googleDriveSync.extractSpreadsheetId(input);
    googleDriveSync.saveConfig({
      sourceType: isPub ? 'published_csv' : 'sheet_url',
      fileId: cleanId,
      sheetUrl: input,
      fileName: isPub ? 'Google Sheet (Xuất bản Web)' : `Google Sheet (${cleanId.slice(0, 10)}...)`,
    });
    setSyncMessage('Đã lưu cấu hình liên kết bảng tính. Bấm "Đồng bộ dữ liệu ngay" để nạp thẻ.');
  };

  const handleExecuteSync = async () => {
    setIsSyncing(true);
    setErrorMessage(null);
    setSyncMessage(null);
    feedback.playTapSound();

    try {
      const input = sheetUrlInput.trim();
      const targetUrl = activeTab === 'url' ? (input || config.sheetUrl) : (config.sheetUrl || input);
      const isPub = targetUrl ? googleDriveSync.isPublishedUrl(targetUrl) : false;
      const fileId = (activeTab === 'picker' && config.fileId) 
        ? config.fileId 
        : (targetUrl ? googleDriveSync.extractSpreadsheetId(targetUrl) : config.fileId);

      const result = await googleDriveSync.syncNow({
        sourceType: isPub ? 'published_csv' : (activeTab === 'picker' ? 'drive_picker' : 'sheet_url'),
        fileId,
        sheetUrl: targetUrl,
      });

      feedback.notifySuccess();
      setSyncMessage(result.message);
      if (onSyncSuccess && result.syncedCards.length > 0) {
        onSyncSuccess(result.syncedCards);
      }
    } catch (err: any) {
      console.error('Lỗi đồng bộ Drive:', err);
      setErrorMessage(err.message || 'Không thể đồng bộ dữ liệu bãi xe từ Google Drive.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAutoSyncChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const mins = parseInt(e.target.value, 10);
    googleDriveSync.startAutoSync(mins, (count) => {
      setSyncMessage(`Tự động đồng bộ hoàn tất: ${count} thẻ xe đã được cập nhật.`);
    });
  };

  if (!isOpen) return null;

  const filteredFiles = driveFiles.filter((f) =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/90 sticky top-0 z-10 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>Đồng Bộ Bãi Xe Từ Google Drive</span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Google Sheets API
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Tự động lấy danh sách xe cập nhật thường xuyên trên Google Drive đưa vào kho thẻ
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          
          {/* User Account State & Sign In with Google */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            {currentUser ? (
              <div className="flex items-center gap-3">
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || 'Google User'}
                    className="w-10 h-10 rounded-full border border-emerald-500/40"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold">
                    {currentUser.displayName ? currentUser.displayName[0] : 'G'}
                  </div>
                )}
                <div>
                  <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <span>{currentUser.displayName || 'Tài khoản Google'}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400 font-medium">Đã kết nối</span>
                  </div>
                  <div className="text-xs text-slate-400">{currentUser.email}</div>
                </div>
              </div>
            ) : (
              <div>
                <div className="text-sm font-semibold text-white">Chưa kết nối tài khoản Google</div>
                <div className="text-xs text-slate-400">Đăng nhập để xem danh sách bảng tính trên Google Drive của bạn</div>
              </div>
            )}

            {currentUser ? (
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  onClick={loadDriveFiles}
                  disabled={isListingFiles}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isListingFiles ? 'animate-spin' : ''}`} />
                  <span>Tải lại tệp</span>
                </button>
                <button
                  onClick={handleGoogleSignOut}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-medium transition"
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <button
                onClick={handleGoogleSignIn}
                disabled={isLoggingIn}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs flex items-center justify-center gap-2.5 shadow-sm transition active:scale-95 disabled:opacity-50"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{isLoggingIn ? 'Đang xác thực...' : 'Đăng nhập với Google'}</span>
              </button>
            )}
          </div>

          {/* Mode Switch Tabs */}
          <div className="flex p-1 bg-slate-950/60 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveTab('picker')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition ${
                activeTab === 'picker'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Chọn từ Google Drive ({driveFiles.length} tệp)</span>
            </button>
            <button
              onClick={() => setActiveTab('url')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition ${
                activeTab === 'url'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Link className="w-3.5 h-3.5" />
              <span>Đường dẫn Link / Xuất bản Web</span>
            </button>
          </div>

          {/* Mode 1: Drive File Picker */}
          {activeTab === 'picker' && (
            <div className="space-y-3">
              {currentUser ? (
                <>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Tìm tệp bảng tính trên Drive..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                    {isListingFiles ? (
                      <div className="text-center py-8 text-xs text-slate-400 flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                        <span>Đang tải danh sách bảng tính từ Google Drive...</span>
                      </div>
                    ) : filteredFiles.length > 0 ? (
                      filteredFiles.map((file) => {
                        const isSelected = config.fileId === file.id;
                        return (
                          <div
                            key={file.id}
                            onClick={() => handleSelectFile(file)}
                            className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between gap-3 ${
                              isSelected
                                ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                                : 'bg-slate-950/40 border-slate-800 hover:border-slate-700 text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-3 overflow-hidden">
                              <FileSpreadsheet className={`w-4 h-4 shrink-0 ${isSelected ? 'text-emerald-400' : 'text-slate-500'}`} />
                              <div className="truncate">
                                <div className="text-xs font-semibold truncate">{file.name}</div>
                                <div className="text-[10px] text-slate-500 flex items-center gap-2">
                                  {file.modifiedTime && (
                                    <span>Cập nhật: {new Date(file.modifiedTime).toLocaleDateString('vi-VN')}</span>
                                  )}
                                  <span>{file.mimeType.includes('spreadsheet') ? 'Google Sheet' : 'CSV'}</span>
                                </div>
                              </div>
                            </div>
                            {isSelected ? (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-slate-950 text-[10px] font-bold flex items-center gap-1 shrink-0">
                                <CheckCircle2 className="w-3 h-3" />
                                Đã chọn
                              </span>
                            ) : (
                              <button className="text-xs text-slate-400 hover:text-emerald-400 font-medium shrink-0 flex items-center gap-0.5">
                                <span>Chọn</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-6 text-xs text-slate-500">
                        {searchQuery ? 'Không tìm thấy tệp phù hợp.' : 'Chưa tìm thấy tệp Google Sheet hoặc CSV nào trên Drive của bạn.'}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="p-6 rounded-2xl bg-slate-950/40 border border-slate-800/80 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center">
                    <FolderOpen className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-white">Kết nối Google Drive</h4>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                      Đăng nhập để ứng dụng hiển thị danh sách tất cả các bảng tính gửi xe trên Google Drive của bạn một cách nhanh chóng.
                    </p>
                  </div>
                  <button
                    onClick={handleGoogleSignIn}
                    disabled={isLoggingIn}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-2 transition"
                  >
                    <span>Đăng nhập Google</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Mode 2: Direct Google Sheet URL / Published Web CSV */}
          {activeTab === 'url' && (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Đường dẫn Google Sheets hoặc Link "Xuất bản lên web" (CSV):
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://docs.google.com/spreadsheets/d/.../edit"
                    value={sheetUrlInput}
                    onChange={(e) => setSheetUrlInput(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  <button
                    onClick={handleSaveUrl}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold shrink-0 transition"
                  >
                    Lưu
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 mt-2 pt-1 border-t border-slate-800/60">
                  <button
                    type="button"
                    onClick={() => {
                      feedback.playTapSound();
                      downloadCardsCsvTemplate();
                    }}
                    className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 transition hover:underline"
                  >
                    <Download className="w-3 h-3" />
                    <span>Tải file mẫu CSV bãi xe (để đưa lên Drive)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      feedback.playTapSound();
                      const samplePubLink = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTQ_SampleParkingNfc_Example/pub?output=csv';
                      setSheetUrlInput(samplePubLink);
                    }}
                    className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1 transition"
                  >
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    <span>Xem định dạng link chuẩn</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-2 leading-relaxed bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                  💡 <strong className="text-white">Cách chia sẻ chuẩn:</strong> Dán link trực tiếp từ thanh địa chỉ Google Sheets (hoặc tệp CSV trên Drive). Nếu muốn điện thoại bảo vệ đồng bộ nhanh không cần hỏi đăng nhập Google, trên Google Sheets chọn <span className="text-emerald-400 font-medium">Tệp &gt; Chia sẻ &gt; Xuất bản lên web &gt; Chọn .CSV</span>.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5 flex items-center justify-between">
                  <span>Vùng dữ liệu trang tính (Range):</span>
                  <span className="text-[10px] text-emerald-400 font-normal">Tự động nhận diện toàn bộ bảng tính</span>
                </label>
                <input
                  type="text"
                  placeholder="Mặc định: Toàn bộ bảng tính (hoặc Trang1!A1:Z)"
                  value={config.sheetRange === 'A1:ZZ' ? '' : (config.sheetRange || '')}
                  onChange={(e) => googleDriveSync.saveConfig({ sheetRange: e.target.value.trim() })}
                  className="w-full px-3.5 py-2 bg-slate-950/80 border border-slate-800 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Để trống để hệ thống tự động tải tất cả các cột và dòng có trong trang tính đầu tiên.
                </p>
              </div>
            </div>
          )}

          {/* Active Target Summary */}
          {(config.fileName || config.fileId || config.sheetUrl) && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="truncate">
                  <span className="text-slate-400 block text-[10px]">Tệp đang liên kết:</span>
                  <span className="font-bold text-emerald-300 truncate block">
                    {config.fileName || config.sheetUrl || config.fileId}
                  </span>
                </div>
              </div>
              {config.sheetUrl && (
                <a
                  href={config.sheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-400 hover:text-emerald-300 p-1.5 rounded-lg hover:bg-emerald-500/20 transition shrink-0"
                  title="Mở trên Google Drive"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          {/* Auto Sync & Frequency Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5">
              <label className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Tần suất tự động cập nhật:</span>
              </label>
              <select
                value={config.autoSyncMinutes || 0}
                onChange={handleAutoSyncChange}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value={0}>Tắt (Chỉ đồng bộ thủ công khi bấm)</option>
                <option value={5}>Mỗi 5 phút (Thường xuyên)</option>
                <option value={15}>Mỗi 15 phút (Khuyên dùng)</option>
                <option value={30}>Mỗi 30 phút</option>
                <option value={60}>Mỗi 1 giờ</option>
              </select>
              <p className="text-[10px] text-slate-500">
                Khi có thay đổi trên Google Drive, kho thẻ sẽ tự động tải dữ liệu mới nhất.
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5">
              <label className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-slate-400" />
                <span>Nguồn dữ liệu bãi xe:</span>
              </label>
              <div className="text-[11px] text-slate-300 flex items-center gap-1.5 pt-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Google Drive &amp; Google Sheets</span>
              </div>
              <p className="text-[10px] text-slate-500 leading-normal">
                Mọi thiết bị (PC, điện thoại bảo vệ) đều lấy chung dữ liệu từ tệp Google Sheets trên Google Drive của bãi xe.
              </p>
            </div>
          </div>

          {/* Feedback messages */}
          {syncMessage && (
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{syncMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Last sync info */}
          {config.lastSyncTime && (
            <div className="text-[11px] text-slate-500 text-center flex items-center justify-center gap-2">
              <Clock className="w-3 h-3" />
              <span>Lần đồng bộ gần nhất: <strong className="text-slate-300">{config.lastSyncTime}</strong></span>
              {config.lastSyncCount !== undefined && (
                <span>• Đã nạp <strong className="text-emerald-400">{config.lastSyncCount}</strong> xe</span>
              )}
            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
          >
            Đóng
          </button>

          <button
            onClick={handleExecuteSync}
            disabled={isSyncing || (!config.fileId && !config.sheetUrl && !sheetUrlInput.trim())}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-2 transition active:scale-95 disabled:opacity-50 shadow-lg shadow-emerald-500/20"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Đang tải dữ liệu từ Google Drive...' : 'Đồng bộ dữ liệu ngay'}</span>
          </button>
        </div>

      </div>
    </div>
  );
};
