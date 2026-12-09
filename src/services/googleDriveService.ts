import { 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut as firebaseSignOut, 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { parseCardsFromRows, parseCardsFromCsv, parseCsvRows, ParseResult } from '../utils/csvHelper';
import { NFCCardRecord } from '../types/nfc';

// Google Workspace Scopes configured via set_up_oauth
export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
];

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
}

export interface GoogleDriveSyncConfig {
  sourceType: 'drive_picker' | 'sheet_url' | 'published_csv';
  fileId?: string;
  fileName?: string;
  sheetUrl?: string;
  sheetRange?: string; // e.g. 'Sheet1!A1:ZZ' or 'A1:ZZ'
  autoSyncMinutes: number; // 0 = disabled, 5, 15, 30, 60
  lastSyncTime?: string;
  lastSyncCount?: number;
  lastSyncStatus?: 'success' | 'error' | 'syncing' | 'idle';
  lastError?: string;
  mergeMode: 'merge' | 'overwrite';
}

const STORAGE_KEY_DRIVE_CONFIG = 'nfc_google_drive_sync_config_v1';

// In-memory token cache (NEVER persist accessToken in localStorage as per Workspace security rules)
let cachedAccessToken: string | null = null;
let isSigningIn = false;
let autoSyncTimerId: any = null;

class GoogleDriveSyncService {
  private config: GoogleDriveSyncConfig = {
    sourceType: 'sheet_url',
    sheetRange: '',
    autoSyncMinutes: 0,
    lastSyncStatus: 'idle',
    mergeMode: 'merge'
  };

  private listeners: ((config: GoogleDriveSyncConfig) => void)[] = [];
  private cardsListeners: ((cards: NFCCardRecord[]) => void)[] = [];

  constructor() {
    this.loadConfig();
  }

  private loadConfig() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DRIVE_CONFIG);
      if (saved) {
        this.config = { ...this.config, ...JSON.parse(saved) };
      }
    } catch {
      // Fallback defaults
    }
  }

  public saveConfig(newConfig: Partial<GoogleDriveSyncConfig>) {
    this.config = { ...this.config, ...newConfig };
    try {
      localStorage.setItem(STORAGE_KEY_DRIVE_CONFIG, JSON.stringify(this.config));
    } catch {
      // Ignore quota
    }
    this.notifyListeners();
  }

  public getConfig(): GoogleDriveSyncConfig {
    return { ...this.config };
  }

  public subscribeConfig(listener: (config: GoogleDriveSyncConfig) => void): () => void {
    this.listeners.push(listener);
    listener(this.getConfig());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    const current = this.getConfig();
    this.listeners.forEach((l) => l(current));
  }

  public onCardsUpdated(listener: (cards: NFCCardRecord[]) => void): () => void {
    this.cardsListeners.push(listener);
    return () => {
      this.cardsListeners = this.cardsListeners.filter((l) => l !== listener);
    };
  }

  public notifyCardsUpdated(cards: NFCCardRecord[]) {
    this.cardsListeners.forEach((l) => {
      try {
        l(cards);
      } catch (e) {
        console.error('Lỗi thông báo thẻ xe cập nhật từ Google Drive:', e);
      }
    });
  }

  // --- Google Auth with Drive & Sheets Scopes ---

  public initAuth(
    onAuthSuccess?: (user: User, token: string) => void,
    onAuthFailure?: () => void
  ): () => void {
    return onAuthStateChanged(auth, async (user: User | null) => {
      if (user) {
        if (cachedAccessToken) {
          if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
        } else if (!isSigningIn) {
          // In some cases (e.g. reload), accessToken must be refreshed via signInWithPopup
          if (onAuthFailure) onAuthFailure();
        }
      } else {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    });
  }

  public getCachedToken(): string | null {
    return cachedAccessToken;
  }

  public async signInWithGoogle(): Promise<{ user: User; accessToken: string }> {
    try {
      isSigningIn = true;
      const provider = new GoogleAuthProvider();
      GOOGLE_SCOPES.forEach((scope) => provider.addScope(scope));
      // Force prompt consent if needed
      provider.setCustomParameters({
        prompt: 'select_account',
      });

      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Không nhận được mã xác thực Google Workspace (Access Token).');
      }

      cachedAccessToken = credential.accessToken;
      return { user: result.user, accessToken: cachedAccessToken };
    } catch (error: any) {
      const isUserClosed = error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request';
      if (isUserClosed) {
        console.info('[GoogleDriveSync] Người dùng đã đóng cửa sổ đăng nhập Google.');
      } else {
        console.error('Google Sign In Error:', error);
      }
      throw error;
    } finally {
      isSigningIn = false;
    }
  }

  public async signOut(): Promise<void> {
    await firebaseSignOut(auth);
    cachedAccessToken = null;
    this.stopAutoSync();
  }

  public getCurrentUser(): User | null {
    return auth.currentUser;
  }

  // --- Drive & Sheets API Operations ---

  public async listDriveFiles(): Promise<DriveFileItem[]> {
    if (!cachedAccessToken) {
      throw new Error('Vui lòng đăng nhập Google trước để xem danh sách tệp Google Drive.');
    }

    const queryParams = new URLSearchParams({
      q: "(mimeType='application/vnd.google-apps.spreadsheet' or mimeType='text/csv' or mimeType='application/vnd.ms-excel' or name contains '.csv' or name contains '.xlsx') and trashed=false",
      fields: 'files(id,name,mimeType,modifiedTime,webViewLink,size)',
      orderBy: 'modifiedTime desc',
      pageSize: '50',
    });

    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${queryParams.toString()}`, {
      headers: {
        Authorization: `Bearer ${cachedAccessToken}`,
      },
    });

    if (!res.ok) {
      if (res.status === 401) {
        cachedAccessToken = null;
        throw new Error('Phiên đăng nhập Google đã hết hạn. Vui lòng kết nối lại tài khoản.');
      }
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error?.message || `Lỗi tải danh sách tệp Drive (${res.status})`);
    }

    const data = await res.json();
    return (data.files || []) as DriveFileItem[];
  }

  public isPublishedUrl(urlOrId: string): boolean {
    if (!urlOrId) return false;
    const str = urlOrId.trim();
    return (
      str.includes('/spreadsheets/d/e/') ||
      str.includes('pub?output=csv') ||
      str.includes('pubhtml') ||
      str.startsWith('2PACX-')
    );
  }

  public extractSpreadsheetId(input: string): string {
    if (!input) return '';
    const trimmed = input.trim();

    // Link xuất bản Web: /spreadsheets/d/e/(2PACX-xxx)/...
    if (trimmed.includes('/spreadsheets/d/e/')) {
      const pubMatch = trimmed.match(/\/spreadsheets\/d\/e\/([a-zA-Z0-9-_]+)/);
      if (pubMatch && pubMatch[1]) {
        return pubMatch[1];
      }
    }

    // Google Sheets URL tiêu chuẩn (hỗ trợ cả /u/0/d/..., /u/1/d/...): /spreadsheets(?:/u/\d+)?/d/(ID)/...
    const sheetMatch = trimmed.match(/\/spreadsheets(?:\/u\/\d+)?\/d\/([a-zA-Z0-9-_]+)/);
    if (sheetMatch && sheetMatch[1] && sheetMatch[1] !== 'e') {
      return sheetMatch[1];
    }

    // Google Drive URL tệp: /file/d/(ID)/...
    const driveFileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9-_]+)/);
    if (driveFileMatch && driveFileMatch[1]) {
      return driveFileMatch[1];
    }

    // Google Drive param: ?id=(ID) hoặc &id=(ID)
    const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9-_]+)/);
    if (idParamMatch && idParamMatch[1]) {
      return idParamMatch[1];
    }

    // ID trần (loại bỏ ký tự gạch chéo hoặc dấu ngoặc thừa)
    const cleanBare = trimmed.replace(/^[^a-zA-Z0-9-_]+|[^a-zA-Z0-9-_]+$/g, '');
    if (/^[a-zA-Z0-9-_]{15,}$/.test(cleanBare)) {
      return cleanBare;
    }

    return cleanBare || trimmed;
  }

  public async fetchSpreadsheetValues(
    spreadsheetId: string, 
    range?: string,
    originalInput?: string
  ): Promise<string[][]> {
    const cleanId = this.extractSpreadsheetId(spreadsheetId);

    // Nếu là liên kết xuất bản dạng web (pubhtml / 2PACX-...)
    if (this.isPublishedUrl(spreadsheetId) || cleanId.startsWith('2PACX-')) {
      const csvText = await this.fetchPublicWebCsv(originalInput || spreadsheetId);
      return parseCsvRows(csvText);
    }

    // Thử tuần tự các chiến lược đọc dữ liệu từ Google Workspace:
    if (cachedAccessToken) {
      // 1. Kiểm tra thông tin tệp trên Google Drive để xác định chính xác định dạng
      let mimeType = '';
      let fileName = '';
      try {
        const metaRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${cleanId}?fields=id,name,mimeType`,
          {
            headers: {
              Authorization: `Bearer ${cachedAccessToken}`,
            },
          }
        );
        if (metaRes.ok) {
          const meta = await metaRes.json();
          mimeType = meta.mimeType || '';
          fileName = meta.name || '';
        } else if (metaRes.status === 401) {
          cachedAccessToken = null;
          throw new Error('Phiên đăng nhập Google đã hết hạn. Vui lòng bấm Đăng nhập lại với Google.');
        }
      } catch (metaErr: any) {
        if (metaErr.message?.includes('Phiên đăng nhập')) throw metaErr;
        console.warn('[GoogleDriveSync] Lỗi đọc metadata tệp Drive:', metaErr);
      }

      // 2. Nếu là tệp CSV được lưu trên Google Drive: Tải nội dung tệp trực tiếp bằng Drive alt=media
      const isCsvFile =
        mimeType.includes('csv') ||
        mimeType.includes('plain') ||
        mimeType.includes('excel') ||
        fileName.toLowerCase().endsWith('.csv');

      if (isCsvFile) {
        try {
          const fileRes = await fetch(`https://www.googleapis.com/drive/v3/files/${cleanId}?alt=media`, {
            headers: {
              Authorization: `Bearer ${cachedAccessToken}`,
            },
          });
          if (fileRes.ok) {
            const csvText = await fileRes.text();
            const rows = parseCsvRows(csvText);
            if (rows.length > 0) return rows;
          }
        } catch (csvErr) {
          console.warn('[GoogleDriveSync] Tải tệp CSV qua Drive alt=media thất bại:', csvErr);
        }
      }

      // 3. Nếu là Google Sheets:
      // Dùng Google Drive API Export sang CSV (chuẩn xác, toàn bộ bảng tính, không lo lỗi range hay tên sheet)
      try {
        const exportUrl = `https://www.googleapis.com/drive/v3/files/${cleanId}/export?mimeType=text/csv`;
        const exportRes = await fetch(exportUrl, {
          headers: {
            Authorization: `Bearer ${cachedAccessToken}`,
          },
        });
        if (exportRes.ok) {
          const csvText = await exportRes.text();
          const rows = parseCsvRows(csvText);
          if (rows.length > 0) return rows;
        }
      } catch (exportErr) {
        console.warn('[GoogleDriveSync] Drive export failed, trying Sheets API:', exportErr);
      }

      // 4. Nếu người dùng nhập range cụ thể (ví dụ: Trang1!A1:Z50), gọi Google Sheets API v4
      try {
        let targetRange = range?.trim();
        if (!targetRange || targetRange === 'A1:ZZ') {
          const metaRes = await fetch(
            `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}?fields=sheets.properties(sheetId,title)`,
            {
              headers: {
                Authorization: `Bearer ${cachedAccessToken}`,
              },
            }
          );
          if (metaRes.ok) {
            const metaJson = await metaRes.json();
            const firstSheetTitle = metaJson.sheets?.[0]?.properties?.title || 'Sheet1';
            targetRange = `'${firstSheetTitle.replace(/'/g, "''")}'!A:ZZ`;
          } else {
            targetRange = 'A:ZZ';
          }
        }

        const valUrl = `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}/values/${encodeURIComponent(targetRange)}?valueRenderOption=FORMATTED_VALUE`;
        const valRes = await fetch(valUrl, {
          headers: {
            Authorization: `Bearer ${cachedAccessToken}`,
          },
        });

        if (valRes.ok) {
          const valJson = await valRes.json();
          if (valJson.values && Array.isArray(valJson.values) && valJson.values.length > 0) {
            return valJson.values as string[][];
          }
        }
      } catch (sheetsErr) {
        console.warn('[GoogleDriveSync] Sheets API query failed:', sheetsErr);
      }

      // 5. Fallback tải tệp Drive alt=media nếu chưa tải được
      try {
        const fileUrl = `https://www.googleapis.com/drive/v3/files/${cleanId}?alt=media`;
        const fileRes = await fetch(fileUrl, {
          headers: {
            Authorization: `Bearer ${cachedAccessToken}`,
          },
        });
        if (fileRes.ok) {
          const csvText = await fileRes.text();
          const rows = parseCsvRows(csvText);
          if (rows.length > 0) return rows;
        }
      } catch (fileErr) {
        console.warn('[GoogleDriveSync] Drive direct file download fallback failed:', fileErr);
      }
    }

    // Chiến lược 6: Public Google Sheets / Drive export (qua server proxy chống CORS)
    try {
      const publicCsvText = await this.fetchPublicWebCsv(originalInput || cleanId);
      const rows = parseCsvRows(publicCsvText);
      if (rows.length > 0) return rows;
    } catch (pubErr) {
      console.warn('[GoogleDriveSync] Public export fallback failed:', pubErr);
    }

    if (!cachedAccessToken) {
      throw new Error(
        'Không thể mở tệp Google. Vui lòng bấm "Đăng nhập với Google" để kết nối tài khoản bãi xe, hoặc mở bảng tính Google Sheets chọn: Tệp > Chia sẻ > Xuất bản lên web > Định dạng CSV.'
      );
    }

    throw new Error(
      `Không thể truy xuất dữ liệu từ tệp Google (Mã: ${cleanId}). Vui lòng kiểm tra lại quyền truy cập hoặc chọn tệp trực tiếp từ danh sách Google Drive.`
    );
  }

  public async fetchDriveCsvContent(fileId: string): Promise<string> {
    if (!cachedAccessToken) {
      throw new Error('Vui lòng đăng nhập Google để đọc tệp CSV từ Google Drive.');
    }

    const cleanId = this.extractSpreadsheetId(fileId);
    const url = `https://www.googleapis.com/drive/v3/files/${cleanId}?alt=media`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${cachedAccessToken}`,
      },
    });

    if (!res.ok) {
      throw new Error(`Không thể tải tệp CSV từ Drive (${res.status})`);
    }

    return await res.text();
  }

  // Hỗ trợ link Google Sheets công khai hoặc link "Xuất bản lên web" (CSV) qua Proxy chống CORS
  public async fetchPublicWebCsv(urlOrId: string): Promise<string> {
    let fetchUrl = urlOrId.trim();

    // Xử lý link xuất bản dạng web: /spreadsheets/d/e/.../pubhtml
    if (fetchUrl.includes('/spreadsheets/d/e/')) {
      fetchUrl = fetchUrl.replace(/\/pubhtml.*$/, '/pub?output=csv');
      if (!fetchUrl.includes('pub?output=csv')) {
        if (fetchUrl.includes('/pub')) {
          fetchUrl = fetchUrl.replace(/\/pub.*$/, '/pub?output=csv');
        } else {
          fetchUrl = fetchUrl.replace(/\/?$/, '/pub?output=csv');
        }
      }
    } else if (fetchUrl.startsWith('2PACX-')) {
      fetchUrl = `https://docs.google.com/spreadsheets/d/e/${fetchUrl}/pub?output=csv`;
    } else if (fetchUrl.includes('docs.google.com/spreadsheets/d/')) {
      const match = fetchUrl.match(/\/spreadsheets(?:\/u\/\d+)?\/d\/([a-zA-Z0-9-_]+)/);
      if (match && match[1] && match[1] !== 'e') {
        fetchUrl = `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv`;
      }
    } else if (fetchUrl.includes('drive.google.com/file/d/')) {
      const match = fetchUrl.match(/\/file\/d\/([a-zA-Z0-9-_]+)/);
      if (match && match[1]) {
        fetchUrl = `https://drive.google.com/uc?export=download&id=${match[1]}`;
      }
    } else if (/^[a-zA-Z0-9-_]{15,}$/.test(fetchUrl)) {
      fetchUrl = `https://docs.google.com/spreadsheets/d/${fetchUrl}/export?format=csv`;
    }

    // 1. Thử gọi trực tiếp nếu là link xuất bản web (Google cho phép CORS đối với pub?output=csv)
    if (fetchUrl.includes('pub?output=csv')) {
      try {
        const directRes = await fetch(fetchUrl);
        if (directRes.ok) {
          const text = await directRes.text();
          if (text && text.trim().length > 0) return text;
        }
      } catch (directErr) {
        console.warn('[GoogleDriveSync] Trực tiếp tải pub CSV thất bại, chuyển sang máy chủ proxy:', directErr);
      }
    }

    // 2. Gọi qua máy chủ proxy nội bộ (/api/proxy-sheet) để vượt rào cản CORS trình duyệt
    try {
      const proxyUrl = `/api/proxy-sheet?url=${encodeURIComponent(fetchUrl)}`;
      const proxyRes = await fetch(proxyUrl);
      if (proxyRes.ok) {
        const text = await proxyRes.text();
        if (text && text.trim().length > 0 && !text.includes('<!DOCTYPE html>')) {
          return text;
        }
      }
    } catch (proxyErr) {
      console.warn('[GoogleDriveSync] Proxy nội bộ lỗi:', proxyErr);
    }

    // 3. Fallback thử trực tiếp với access token nếu có
    try {
      const headers: Record<string, string> = {};
      if (cachedAccessToken) {
        headers['Authorization'] = `Bearer ${cachedAccessToken}`;
      }
      const directRes = await fetch(fetchUrl, { headers }).catch(() => null);
      if (directRes && directRes.ok) {
        const text = await directRes.text();
        if (text && text.trim().length > 0) return text;
      }
    } catch {
      // Ignore
    }

    throw new Error(
      'Không thể tải dữ liệu bảng tính từ đường dẫn này. Vui lòng bấm "Đăng nhập với Google" để kết nối tài khoản, hoặc vào Google Sheets chọn: Tệp > Chia sẻ > Xuất bản lên web > Định dạng CSV.'
    );
  }

  // --- Quy trình đồng bộ: Drive / Sheets -> Phân tích -> Lưu Firestore đồng bộ đa thiết bị ---

  public async syncNow(overrideConfig?: Partial<GoogleDriveSyncConfig>): Promise<{
    success: boolean;
    totalCards: number;
    syncedCards: NFCCardRecord[];
    errors: string[];
    message: string;
  }> {
    const activeConfig = { ...this.config, ...overrideConfig };
    this.saveConfig({ lastSyncStatus: 'syncing', lastError: undefined });

    try {
      const targetUrlOrId = (activeConfig.sheetUrl || activeConfig.fileId || '').trim();
      if (!targetUrlOrId) {
        throw new Error('Chưa cung cấp đường dẫn hoặc tệp bảng tính Google Sheets.');
      }

      let parsedResult: ParseResult;

      // Kiểm tra xem là link xuất bản web CSV trực tiếp
      if (this.isPublishedUrl(targetUrlOrId) || activeConfig.sourceType === 'published_csv') {
        const csvText = await this.fetchPublicWebCsv(targetUrlOrId);
        parsedResult = parseCardsFromCsv(csvText);
      } else {
        const cleanId = activeConfig.fileId || this.extractSpreadsheetId(targetUrlOrId);
        if (!cleanId) {
          throw new Error('Không thể xác định mã bảng tính từ đường dẫn đã nhập.');
        }

        const rows = await this.fetchSpreadsheetValues(cleanId, activeConfig.sheetRange, targetUrlOrId);
        parsedResult = parseCardsFromRows(rows);
      }

      if (!parsedResult.success || parsedResult.cards.length === 0) {
        throw new Error(
          parsedResult.errors.length > 0 
            ? parsedResult.errors[0] 
            : 'Không tìm thấy dữ liệu thẻ xe hợp lệ trong bảng tính. Đảm bảo bảng có các cột như "Biển số xe" (hoặc BKS, Số xe)...'
        );
      }

      // Cập nhật danh sách thẻ tới ứng dụng và lưu cache thiết bị
      this.notifyCardsUpdated(parsedResult.cards);

      const now = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + 
        ' ' + new Date().toLocaleDateString('vi-VN');

      this.saveConfig({
        lastSyncTime: now,
        lastSyncCount: parsedResult.cards.length,
        lastSyncStatus: 'success',
        lastError: undefined,
      });

      const skippedNote = parsedResult.errors.length > 0 
        ? ` (bỏ qua ${parsedResult.errors.length} dòng không có biển số)` 
        : '';

      return {
        success: true,
        totalCards: parsedResult.cards.length,
        syncedCards: parsedResult.cards,
        errors: parsedResult.errors,
        message: `Đồng bộ thành công ${parsedResult.cards.length} xe từ Google Drive lên toàn bộ hệ thống${skippedNote}!`,
      };
    } catch (err: any) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.saveConfig({
        lastSyncStatus: 'error',
        lastError: errorMsg,
      });
      throw err;
    }
  }

  // --- Auto-Sync Scheduler ---

  public startAutoSync(minutes: number, onSyncCallback?: (count: number) => void) {
    this.stopAutoSync();
    this.saveConfig({ autoSyncMinutes: minutes });

    if (minutes <= 0) return;

    const intervalMs = minutes * 60 * 1000;
    autoSyncTimerId = setInterval(async () => {
      try {
        console.log(`[GoogleDriveAutoSync] Tự động đồng bộ chu kỳ ${minutes} phút...`);
        const result = await this.syncNow();
        if (onSyncCallback) onSyncCallback(result.totalCards);
      } catch (e) {
        console.warn('[GoogleDriveAutoSync] Lỗi trong chu kỳ tự động:', e);
      }
    }, intervalMs);
  }

  public stopAutoSync() {
    if (autoSyncTimerId) {
      clearInterval(autoSyncTimerId);
      autoSyncTimerId = null;
    }
  }
}

export const googleDriveSync = new GoogleDriveSyncService();
