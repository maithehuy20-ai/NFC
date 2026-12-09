import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  limit, 
  writeBatch,
  getDocs
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { NFCCardRecord, ScanLog } from '../types/nfc';
import { INITIAL_CARDS } from '../data/mockCards';

const CARDS_COLLECTION = 'vehicleCards';
const LOGS_COLLECTION = 'scanLogs';
export const CARDS_CLEARED_STORAGE_KEY = 'nfc_cards_cleared_v1';

export function isCardsExplicitlyCleared(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(CARDS_CLEARED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setCardsExplicitlyCleared(cleared: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (cleared) {
      localStorage.setItem(CARDS_CLEARED_STORAGE_KEY, 'true');
    } else {
      localStorage.removeItem(CARDS_CLEARED_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export interface CloudSyncStatus {
  isSynced: boolean;
  isSyncing: boolean;
  totalCards: number;
  totalLogs: number;
  lastSyncTime: string | null;
  error: string | null;
}

// Chuẩn hóa Document ID tuyệt đối an toàn cho Firestore Path (không có /, khoảng trắng, ký tự cấm)
export function sanitizeDocId(rawId: string): string {
  if (!rawId) return `card_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  return rawId
    .trim()
    .replace(/[\/\s#?\[\]:]+/g, '_')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 100) || `card_${Date.now()}`;
}

// Hàm chuẩn hóa dữ liệu thẻ xe trước khi ghi Firestore (loại bỏ hoàn toàn undefined, khớp 100% với firestore.rules)
export function sanitizeCardForFirestore(card: NFCCardRecord) {
  const cleanId = sanitizeDocId(card.id || `card-${card.cardNumber || Date.now()}`);

  // Chuẩn hóa status đúng danh sách: ['ACTIVE', 'LOCKED', 'EXPIRED']
  let safeStatus = (card.status || 'ACTIVE').trim().toUpperCase();
  if (safeStatus.includes('LOCK') || safeStatus.includes('KHOA') || safeStatus.includes('KHÓA')) {
    safeStatus = 'LOCKED';
  } else if (safeStatus.includes('EXP') || safeStatus.includes('HAN') || safeStatus.includes('HẠN')) {
    safeStatus = 'EXPIRED';
  } else {
    safeStatus = 'ACTIVE';
  }

  // Chuẩn hóa frequency đúng danh sách: ['13.56MHz', '125KHz', 'DUAL']
  let safeFreq = (card.frequency || 'DUAL').trim();
  if (safeFreq.includes('13') || safeFreq.toLowerCase().includes('nfc') || safeFreq.includes('mifare')) {
    safeFreq = '13.56MHz';
  } else if (safeFreq.includes('125') || safeFreq.toLowerCase().includes('rfid')) {
    safeFreq = '125KHz';
  } else {
    safeFreq = 'DUAL';
  }

  const payload: Record<string, string | undefined> = {
    id: cleanId,
    cardUid: (card.cardUid || '').trim().slice(0, 64),
    cardNumber: (card.cardNumber || '').trim().toUpperCase().slice(0, 64) || `THE-${Date.now().toString().slice(-4)}`,
    licensePlate: (card.licensePlate || '').trim().toUpperCase().slice(0, 64) || 'CHƯA CÓ BKS',
    vehicleType: (card.vehicleType || 'Xe tay ga').trim().slice(0, 128),
    vehicleModel: (card.vehicleModel || '').trim().slice(0, 256),
    vehicleImage: (card.vehicleImage || '').trim().slice(0, 4500000),
    frequency: safeFreq,
    ownerName: (card.ownerName || '').trim().slice(0, 256),
    ownerPhone: (card.ownerPhone || '').trim().slice(0, 64),
    unitLocation: (card.unitLocation || '').trim().slice(0, 256),
    status: safeStatus,
    registeredDate: (card.registeredDate || new Date().toISOString().split('T')[0]).trim().slice(0, 64),
    notes: (card.notes || '').trim().slice(0, 2048),
    updatedAt: new Date().toISOString(),
  };

  if (card.encryptedUid && typeof card.encryptedUid === 'string') {
    payload.encryptedUid = card.encryptedUid.trim().slice(0, 512);
  }

  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(payload)) {
    if (val !== undefined && val !== null) {
      result[key] = String(val);
    }
  }
  return { id: cleanId, data: result };
}

// Hàm chuẩn hóa dữ liệu lượt quét trước khi ghi Firestore
export function sanitizeScanLogForFirestore(log: ScanLog) {
  const cleanId = sanitizeDocId(log.id || `log-${Date.now()}`);
  
  let safeAction = (log.action || 'INSPECT').trim().toUpperCase();
  if (!['CHECK_IN', 'CHECK_OUT', 'INSPECT'].includes(safeAction)) {
    safeAction = 'INSPECT';
  }

  let safeResult = (log.result || 'VALID').trim().toUpperCase();
  if (!['VALID', 'WARNING_MISMATCH', 'UNREGISTERED', 'LOCKED'].includes(safeResult)) {
    safeResult = 'VALID';
  }

  const payload: Record<string, string | undefined> = {
    id: cleanId,
    timestamp: (log.timestamp || new Date().toISOString()).trim().slice(0, 64),
    cardUid: (log.cardUid || '').trim().slice(0, 64),
    cardNumber: (log.cardNumber || '').trim().toUpperCase().slice(0, 64),
    licensePlate: (log.licensePlate || '').trim().toUpperCase().slice(0, 64),
    vehicleType: (log.vehicleType || 'Xe tay ga').trim().slice(0, 128),
    vehicleModel: (log.vehicleModel || '').trim().slice(0, 256),
    vehicleImage: (log.vehicleImage || '').trim().slice(0, 4500000),
    action: safeAction,
    result: safeResult,
    operator: (log.operator || 'Cổng An Ninh').trim().slice(0, 128),
    notes: (log.notes || '').trim().slice(0, 2048),
  };

  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(payload)) {
    if (val !== undefined && val !== null) {
      result[key] = String(val);
    }
  }

  if (log.snapshotImage && typeof log.snapshotImage === 'string' && log.snapshotImage.trim().length > 0) {
    result.snapshotImage = log.snapshotImage.trim().slice(0, 4500000);
  }

  return { id: cleanId, data: result };
}

export class CloudSyncService {
  private unsubscribeCards: (() => void) | null = null;
  private unsubscribeLogs: (() => void) | null = null;
  private isInitialized = false;
  private statusListeners: ((status: CloudSyncStatus) => void)[] = [];
  private currentStatus: CloudSyncStatus = {
    isSynced: false,
    isSyncing: true,
    totalCards: 0,
    totalLogs: 0,
    lastSyncTime: null,
    error: null,
  };

  public getStatus(): CloudSyncStatus {
    return { ...this.currentStatus };
  }

  public subscribeStatus(listener: (status: CloudSyncStatus) => void): () => void {
    this.statusListeners.push(listener);
    listener(this.getStatus());
    return () => {
      this.statusListeners = this.statusListeners.filter((l) => l !== listener);
    };
  }

  private updateStatus(newStatus: Partial<CloudSyncStatus>) {
    this.currentStatus = { ...this.currentStatus, ...newStatus };
    this.statusListeners.forEach((l) => l(this.currentStatus));
  }

  private isQuotaExceededError(err: unknown): boolean {
    const code = (err as any)?.code;
    const msg = err instanceof Error ? err.message : String(err);
    return (
      code === 'resource-exhausted' ||
      msg.toLowerCase().includes('resource-exhausted') ||
      msg.toLowerCase().includes('quota exceeded')
    );
  }

  private formatSyncError(err: unknown): string {
    if (this.isQuotaExceededError(err)) {
      return 'Đã vượt quá hạn mức (Quota) miễn phí trong ngày của Firestore. Dữ liệu vẫn hoạt động cục bộ trên máy và hạn mức sẽ tự đặt lại vào ngày hôm sau.';
    }
    return err instanceof Error ? err.message : String(err);
  }

  // Lắng nghe dữ liệu thẻ xe thời gian thực từ Firestore (đồng bộ giữa Android và PC)
  subscribeCards(
    onCardsUpdated: (cards: NFCCardRecord[]) => void,
    onError?: (err: string) => void
  ) {
    if (this.unsubscribeCards) {
      this.unsubscribeCards();
    }

    try {
      this.updateStatus({ isSyncing: true, error: null });
      const cardsRef = collection(db, CARDS_COLLECTION);

      this.unsubscribeCards = onSnapshot(
        cardsRef,
        async (snapshot) => {
          if (snapshot.empty && !this.isInitialized) {
            this.isInitialized = true;
            // Nếu người dùng vừa chủ động xóa toàn bộ kho thẻ, không tự nạp lại dữ liệu mẫu
            if (isCardsExplicitlyCleared()) {
              this.updateStatus({
                isSynced: true,
                isSyncing: false,
                totalCards: 0,
                lastSyncTime: new Date().toLocaleTimeString('vi-VN') + ' ' + new Date().toLocaleDateString('vi-VN'),
                error: null,
              });
              onCardsUpdated([]);
              return;
            }
            // Lần đầu khởi tạo: Nếu Firestore chưa có dữ liệu, nạp danh sách xe mẫu lên đám mây
            try {
              console.log('[Firestore] Cơ sở dữ liệu thẻ đang trống, tự động nạp danh sách ban đầu...');
              await this.saveCardsBatch(INITIAL_CARDS);
              this.updateStatus({
                isSynced: true,
                isSyncing: false,
                totalCards: INITIAL_CARDS.length,
                lastSyncTime: new Date().toLocaleTimeString('vi-VN') + ' ' + new Date().toLocaleDateString('vi-VN'),
                error: null,
              });
              onCardsUpdated(INITIAL_CARDS);
            } catch (err) {
              const msg = err instanceof Error ? err.message : String(err);
              console.warn('Lỗi khi nạp thẻ xe ban đầu:', msg);
              this.updateStatus({ isSyncing: false, error: msg });
            }
            return;
          }

          this.isInitialized = true;
          const rawCards: NFCCardRecord[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            rawCards.push({
              id: docSnap.id,
              cardUid: data.cardUid || '',
              cardNumber: data.cardNumber || '',
              licensePlate: data.licensePlate || '',
              vehicleType: data.vehicleType || 'Xe tay ga',
              vehicleModel: data.vehicleModel || '',
              vehicleImage: data.vehicleImage || '',
              frequency: data.frequency || 'DUAL',
              ownerName: data.ownerName || '',
              ownerPhone: data.ownerPhone || '',
              unitLocation: data.unitLocation || '',
              status: data.status || 'ACTIVE',
              registeredDate: data.registeredDate || '',
              notes: data.notes || '',
            });
          });

          // Lọc trùng theo Document ID từ Firestore để bảo toàn toàn bộ 3590+ bản ghi thẻ
          const uniqueMap = new Map<string, NFCCardRecord>();
          for (const card of rawCards) {
            const key = card.id || (card.cardNumber ? card.cardNumber.trim().toUpperCase() : '') || (card.cardUid ? card.cardUid.trim().toLowerCase() : Math.random().toString());
            if (!uniqueMap.has(key)) {
              uniqueMap.set(key, card);
            } else {
              const prev = uniqueMap.get(key)!;
              uniqueMap.set(key, { ...prev, ...card });
            }
          }
          const remoteCards = Array.from(uniqueMap.values());

          // Sắp xếp thẻ mới nhất lên đầu
          remoteCards.sort((a, b) => (b.cardNumber || '').localeCompare(a.cardNumber || ''));
          setCardsExplicitlyCleared(remoteCards.length === 0);

          this.updateStatus({
            isSynced: true,
            isSyncing: false,
            totalCards: remoteCards.length,
            lastSyncTime: new Date().toLocaleTimeString('vi-VN') + ' ' + new Date().toLocaleDateString('vi-VN'),
            error: null,
          });

          // Cập nhật danh sách thẻ trên toàn bộ giao diện ngay lập tức
          onCardsUpdated(remoteCards);
        },
        (error) => {
          const msg = this.formatSyncError(error);
          if (this.isQuotaExceededError(error)) {
            console.warn('[Firestore] Vượt hạn mức đọc/ghi (Quota exceeded) - tạm dừng đồng bộ thời gian thực.');
            if (this.unsubscribeCards) {
              this.unsubscribeCards();
              this.unsubscribeCards = null;
            }
          } else {
            console.warn('[Firestore] Lỗi kết nối đồng bộ danh sách thẻ xe:', msg);
          }
          this.updateStatus({ isSyncing: false, isSynced: false, error: msg });
          if (onError) onError(msg);
        }
      );
    } catch (error) {
      const msg = this.formatSyncError(error);
      console.warn('[Firestore] Lỗi khởi tạo lắng nghe thẻ xe:', msg);
      this.updateStatus({ isSyncing: false, error: msg });
      if (onError) onError(msg);
    }
  }

  // Lắng nghe nhật ký quét thẻ thời gian thực từ Firestore
  subscribeScanLogs(
    onLogsUpdated: (logs: ScanLog[]) => void,
    onError?: (err: string) => void
  ) {
    if (this.unsubscribeLogs) {
      this.unsubscribeLogs();
    }

    try {
      const logsRef = collection(db, LOGS_COLLECTION);
      const q = query(logsRef, orderBy('timestamp', 'desc'), limit(150));

      this.unsubscribeLogs = onSnapshot(
        q,
        (snapshot) => {
          const remoteLogs: ScanLog[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            remoteLogs.push({
              id: docSnap.id,
              timestamp: data.timestamp || new Date().toISOString(),
              cardUid: data.cardUid || '',
              cardNumber: data.cardNumber || '',
              licensePlate: data.licensePlate || '',
              vehicleType: data.vehicleType || 'Xe tay ga',
              vehicleModel: data.vehicleModel || '',
              vehicleImage: data.vehicleImage || '',
              snapshotImage: data.snapshotImage || undefined,
              action: data.action || 'INSPECT',
              result: data.result || 'VALID',
              operator: data.operator || 'Cổng An Ninh',
              notes: data.notes || '',
            });
          });

          this.updateStatus({ totalLogs: remoteLogs.length });
          onLogsUpdated(remoteLogs);
        },
        (error) => {
          const msg = this.formatSyncError(error);
          if (this.isQuotaExceededError(error)) {
            console.warn('[Firestore] Vượt hạn mức (Quota exceeded) trên nhật ký quét - tạm dừng lắng nghe.');
            if (this.unsubscribeLogs) {
              this.unsubscribeLogs();
              this.unsubscribeLogs = null;
            }
          } else {
            console.warn('[Firestore] Lỗi kết nối đồng bộ nhật ký quét:', msg);
          }
          if (onError) onError(msg);
        }
      );
    } catch (error) {
      const msg = this.formatSyncError(error);
      console.warn('[Firestore] Lỗi khởi tạo lắng nghe nhật ký:', msg);
      if (onError) onError(msg);
    }
  }

  // Đẩy một thẻ xe lên Firestore (PC hay Mobile thêm/sửa thì thiết bị kia nhận ngay)
  async saveCard(card: NFCCardRecord): Promise<void> {
    setCardsExplicitlyCleared(false);
    const { id, data } = sanitizeCardForFirestore(card);
    const cardDocRef = doc(db, CARDS_COLLECTION, id);
    try {
      await setDoc(cardDocRef, data, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${CARDS_COLLECTION}/${id}`);
    }
  }

  // Xóa một thẻ xe khỏi Firestore
  async deleteCard(cardId: string): Promise<void> {
    const cleanId = sanitizeDocId(cardId);
    const cardDocRef = doc(db, CARDS_COLLECTION, cleanId);
    try {
      await deleteDoc(cardDocRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${CARDS_COLLECTION}/${cleanId}`);
    }
  }

  // Xóa toàn bộ dữ liệu kho thẻ trên Firestore (chia nhỏ batch để xử lý an toàn 3.500+ thẻ)
  async deleteAllCards(): Promise<number> {
    this.isInitialized = true;
    setCardsExplicitlyCleared(true);
    this.updateStatus({ isSyncing: true, error: null });

    try {
      const cardsRef = collection(db, CARDS_COLLECTION);
      let snapshot;
      try {
        snapshot = await getDocs(cardsRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, CARDS_COLLECTION);
      }

      if (!snapshot || snapshot.empty) {
        this.updateStatus({
          isSynced: true,
          isSyncing: false,
          totalCards: 0,
          lastSyncTime: new Date().toLocaleTimeString('vi-VN') + ' ' + new Date().toLocaleDateString('vi-VN'),
          error: null,
        });
        return 0;
      }

      const docs = snapshot.docs;
      const CHUNK_SIZE = 200;
      let deletedCount = 0;

      for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
        const chunk = docs.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach((docSnap) => {
          batch.delete(docSnap.ref);
        });

        try {
          await batch.commit();
          deletedCount += chunk.length;
        } catch (batchErr) {
          if (this.isQuotaExceededError(batchErr)) {
            throw new Error(this.formatSyncError(batchErr));
          }
          console.warn(`[Firestore] Lỗi batch xóa ${i + 1}-${i + chunk.length}, chuyển sang xóa từng thẻ:`, batchErr);
          for (const docSnap of chunk) {
            try {
              await deleteDoc(docSnap.ref);
              deletedCount++;
            } catch (singleErr) {
              if (this.isQuotaExceededError(singleErr)) {
                throw new Error(this.formatSyncError(singleErr));
              }
              handleFirestoreError(singleErr, OperationType.DELETE, `${CARDS_COLLECTION}/${docSnap.id}`);
            }
          }
        }
      }

      this.updateStatus({
        isSynced: true,
        isSyncing: false,
        totalCards: 0,
        lastSyncTime: new Date().toLocaleTimeString('vi-VN') + ' ' + new Date().toLocaleDateString('vi-VN'),
        error: null,
      });

      return deletedCount;
    } catch (error) {
      const msg = this.formatSyncError(error);
      this.updateStatus({ isSyncing: false, error: msg });
      throw new Error(msg);
    }
  }

  // Đẩy hàng loạt thẻ xe (an toàn, chia nhỏ batch 60 thẻ để tránh timeout trên mạng di động)
  async saveCardsBatch(cards: NFCCardRecord[]): Promise<number> {
    if (cards.length > 0) {
      setCardsExplicitlyCleared(false);
    }
    const CHUNK_SIZE = 60;
    let successCount = 0;

    for (let i = 0; i < cards.length; i += CHUNK_SIZE) {
      const chunk = cards.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);

      chunk.forEach((c) => {
        const { id, data } = sanitizeCardForFirestore(c);
        const ref = doc(db, CARDS_COLLECTION, id);
        batch.set(ref, data, { merge: true });
      });

      try {
        await batch.commit();
        successCount += chunk.length;
      } catch (error) {
        if (this.isQuotaExceededError(error)) {
          const quotaMsg = this.formatSyncError(error);
          this.updateStatus({ isSyncing: false, isSynced: false, error: quotaMsg });
          throw new Error(quotaMsg);
        }
        // Fallback: Thử ghi tuần tự từng thẻ nếu một thẻ trong mẻ bị lỗi
        console.warn(`[Firestore] Mẻ ${i + 1}-${i + chunk.length} lỗi, chuyển sang ghi từng thẻ:`, error);
        for (const singleCard of chunk) {
          try {
            await this.saveCard(singleCard);
            successCount++;
          } catch (singleErr) {
            if (this.isQuotaExceededError(singleErr)) {
              const quotaMsg = this.formatSyncError(singleErr);
              this.updateStatus({ isSyncing: false, isSynced: false, error: quotaMsg });
              throw new Error(quotaMsg);
            }
            console.error('[Firestore] Lỗi ghi thẻ cá nhân:', singleCard.cardNumber, singleErr);
          }
        }
      }
    }

    return successCount;
  }

  // Lưu một lượt quét thẻ vào Firestore
  async saveScanLog(log: ScanLog): Promise<void> {
    const { id, data } = sanitizeScanLogForFirestore(log);
    const logDocRef = doc(db, LOGS_COLLECTION, id);
    try {
      await setDoc(logDocRef, data);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${LOGS_COLLECTION}/${id}`);
    }
  }

  // Xóa toàn bộ lịch sử quét thẻ
  async clearAllLogs(): Promise<void> {
    try {
      const logsRef = collection(db, LOGS_COLLECTION);
      const snapshot = await getDocs(query(logsRef, limit(500)));
      if (snapshot.empty) return;

      const batch = writeBatch(db);
      snapshot.forEach((docSnap) => {
        batch.delete(docSnap.ref);
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, LOGS_COLLECTION);
    }
  }

  // Tải danh sách thẻ trực tiếp từ Firestore server
  async fetchCardsDirect(): Promise<NFCCardRecord[]> {
    const snapshot = await getDocs(collection(db, CARDS_COLLECTION));
    const rawList: NFCCardRecord[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      rawList.push({
        id: docSnap.id,
        cardUid: data.cardUid || '',
        cardNumber: data.cardNumber || '',
        licensePlate: data.licensePlate || '',
        vehicleType: data.vehicleType || 'Xe tay ga',
        vehicleModel: data.vehicleModel || '',
        vehicleImage: data.vehicleImage || '',
        frequency: data.frequency || 'DUAL',
        ownerName: data.ownerName || '',
        ownerPhone: data.ownerPhone || '',
        unitLocation: data.unitLocation || '',
        status: data.status || 'ACTIVE',
        registeredDate: data.registeredDate || '',
        notes: data.notes || '',
      });
    });

    const uniqueMap = new Map<string, NFCCardRecord>();
    for (const card of rawList) {
      const key = card.cardNumber.trim().toUpperCase() || card.cardUid.trim().toLowerCase() || card.id;
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, card);
      } else {
        const prev = uniqueMap.get(key)!;
        uniqueMap.set(key, { ...prev, ...card });
      }
    }
    return Array.from(uniqueMap.values());
  }

  // Nạp toàn bộ dữ liệu thẻ hiện tại lên đám mây (Force Push)
  async forcePushAllCards(cards: NFCCardRecord[]): Promise<number> {
    if (cards.length === 0) {
      return this.deleteAllCards();
    }
    this.updateStatus({ isSyncing: true, error: null });
    try {
      const count = await this.saveCardsBatch(cards);
      this.updateStatus({
        isSynced: true,
        isSyncing: false,
        totalCards: cards.length,
        lastSyncTime: new Date().toLocaleTimeString('vi-VN') + ' ' + new Date().toLocaleDateString('vi-VN'),
        error: null,
      });
      return count;
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      this.updateStatus({ isSyncing: false, error: msg });
      throw err;
    }
  }

  // Hủy các kết nối lắng nghe khi unmount
  unsubscribeAll() {
    if (this.unsubscribeCards) {
      this.unsubscribeCards();
      this.unsubscribeCards = null;
    }
    if (this.unsubscribeLogs) {
      this.unsubscribeLogs();
      this.unsubscribeLogs = null;
    }
  }
}

export const cloudSync = new CloudSyncService();
