// Web NFC API integration for Android Chrome

export interface NDEFReadingEvent extends Event {
  serialNumber: string;
  message: {
    records: Array<{
      recordType: string;
      mediaType?: string;
      id?: string;
      data?: DataView;
      encoding?: string;
      lang?: string;
    }>;
  };
}

export interface NDEFReaderInstance extends EventTarget {
  scan(options?: { signal?: AbortSignal }): Promise<void>;
  write(
    message: string | { records: Array<{ recordType: string; data: string | object }> },
    options?: { overwrite?: boolean; signal?: AbortSignal }
  ): Promise<void>;
  onreading: ((event: NDEFReadingEvent) => void) | null;
  onreadingerror: ((event: Event) => void) | null;
}

export function isWebNfcSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'NDEFReader' in window;
}

export function isAndroidDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  return /android/i.test(ua);
}

export function getDevicePlatform(): 'android' | 'desktop' {
  if (isAndroidDevice()) return 'android';
  return 'desktop';
}

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export class WebNfcScanner {
  private ndefReader: NDEFReaderInstance | null = null;
  private abortController: AbortController | null = null;
  private isScanning = false;
  private onReadCallback: ((data: { uid: string; payloadText?: string }) => void) | null = null;
  private onErrorCallback: ((err: string) => void) | null = null;
  private lastScannedUid = '';
  private lastScannedTime = 0;
  
  // Trạng thái "ĐÃ KHÓA" (Locked State):
  // Kích hoạt khi việc nhận diện thành công để ngăn chặn các tín hiệu kích hoạt tiếp theo trên Android
  // cho đến khi người dùng tự đặt lại máy quét hoặc nhận được tín hiệu "thẻ khác" cụ thể.
  private isLocked = false;
  private lockedTagId = '';
  private latchedUid = '';
  private lastHeartbeatTime = 0;
  private removalTimer: ReturnType<typeof setTimeout> | null = null;

  get scanning(): boolean {
    return this.isScanning;
  }

  get locked(): boolean {
    return this.isLocked;
  }

  get currentLockedTag(): string {
    return this.lockedTagId;
  }

  private normalizeTagId(str: string): string {
    return (str || '').toLowerCase().replace(/[\s.:\-_]/g, '');
  }

  // Khóa máy quét sau khi nhận diện thẻ thành công
  lock(tagId: string) {
    this.isLocked = true;
    this.lockedTagId = this.normalizeTagId(tagId);
  }

  // Mở khóa máy quét (khi người dùng tự đặt lại máy quét hoặc hoàn tất lượt xe)
  unlock() {
    this.isLocked = false;
    this.lockedTagId = '';
    this.latchedUid = '';
    this.lastScannedUid = '';
    this.lastScannedTime = 0;
    this.lastHeartbeatTime = 0;
    if (this.removalTimer) {
      clearTimeout(this.removalTimer);
      this.removalTimer = null;
    }
  }

  // Cho phép mở khóa chốt thủ công hoặc khi chuyển đổi thẻ
  resetCooldown() {
    this.unlock();
  }

  async startScan(
    onRead: (data: { uid: string; payloadText?: string }) => void,
    onError: (err: string) => void
  ): Promise<boolean> {
    this.onReadCallback = onRead;
    this.onErrorCallback = onError;

    // Nếu đang quét rồi, chỉ cần cập nhật callback mới mà không khởi động lại phần cứng để tránh lỗi lặp quét
    if (this.isScanning && this.ndefReader) {
      return true;
    }

    if (!isWebNfcSupported()) {
      onError('Trình duyệt này chưa hỗ trợ Web NFC API. Sử dụng Google Chrome trên thiết bị Android có chip NFC.');
      return false;
    }

    try {
      this.abortController = new AbortController();
      const NDEFReaderClass = (window as unknown as { NDEFReader: new () => NDEFReaderInstance }).NDEFReader;
      this.ndefReader = new NDEFReaderClass();

      this.ndefReader.onreading = (event: NDEFReadingEvent) => {
        let rawUid = (event.serialNumber || '').trim();
        let payloadText: string | undefined;

        if (event.message?.records && event.message.records.length > 0) {
          try {
            const firstRecord = event.message.records[0];
            if (firstRecord.data) {
              const textDecoder = new TextDecoder(firstRecord.encoding || 'utf-8');
              payloadText = textDecoder.decode(firstRecord.data);
            }
          } catch {
            // Ignore payload decode errors
          }
        }

        // Khắc phục triệt để lỗi sinh chuỗi ngẫu nhiên (Math.random) làm tràn lặp quét trên Android:
        // Nếu thẻ không cung cấp serialNumber, tạo fingerprint cố định ổn định từ payload hoặc record id
        if (!rawUid) {
          if (payloadText && payloadText.trim().length > 0) {
            rawUid = 'PAYLOAD-' + payloadText.trim();
          } else if (event.message?.records?.[0]?.id) {
            rawUid = 'REC-' + event.message.records[0].id;
          } else {
            rawUid = 'NFC-TAG-STABLE';
          }
        }

        const cleanUid = this.normalizeTagId(rawUid);
        const now = Date.now();

        // 1. KIỂM TRA TRẠNG THÁI "ĐÃ KHÓA" CỦA MÁY QUÉT:
        // Nếu máy quét đang ở trạng thái này:
        // - Nếu là CÙNG 1 THẺ đang bị khóa: NGĂN CHẶN HOÀN TOÀN tất cả các tín hiệu kích hoạt tiếp theo
        //   nhằm ngăn việc các sự kiện được kích hoạt liên tục trên các thiết bị Android.
        // - Nếu nhận được tín hiệu "THẺ KHÁC" cụ thể (cleanUid !== this.lockedTagId):
        //   Tự động mở khóa thẻ cũ và tiếp tục quy trình nhận diện thẻ mới!
        if (this.isLocked) {
          if (this.lockedTagId && this.lockedTagId === cleanUid) {
            // Đang khóa cùng thẻ này -> Chặn tuyệt đối!
            return;
          }
          // Nhận được tín hiệu "thẻ khác" cụ thể -> Mở khóa thẻ cũ để nhận diện thẻ mới
          this.unlock();
        }

        // 2. CẬP NHẬT TRẠNG THÁI "THẺ ĐANG Ở LƯNG MÁY" (Keep-Alive Heartbeat)
        this.lastHeartbeatTime = now;
        if (this.removalTimer) {
          clearTimeout(this.removalTimer);
        }
        // Khi người dùng rút thẻ ra khỏi lưng máy (> 2.5 giây không còn xung onreading),
        // tự động giải phóng chốt để sẵn sàng cho lần quẹt tiếp theo nếu chưa bị khóa cứng
        this.removalTimer = setTimeout(() => {
          this.latchedUid = '';
          this.removalTimer = null;
        }, 2500);

        // 3. CƠ CHẾ CHỐT GIỮ THẺ (LATCH LOCK):
        // Nếu thẻ này đang được chốt giữ ở lưng máy: Chặn lặp
        if (this.latchedUid && this.latchedUid === cleanUid) {
          return;
        }

        // Chặn xung nhiễu dội sóng vật lý < 1000ms
        if (now - this.lastScannedTime < 1000) {
          return;
        }

        // Chốt thẻ này lại ngay lập tức
        this.latchedUid = cleanUid;
        this.lastScannedUid = cleanUid;
        this.lastScannedTime = now;

        if (this.onReadCallback) {
          this.onReadCallback({ uid: rawUid, payloadText });
        }
      };

      this.ndefReader.onreadingerror = () => {
        if (this.onErrorCallback) {
          this.onErrorCallback('Không đọc được dữ liệu từ thẻ NFC. Vui lòng giữ thẻ cố định gần mặt sau điện thoại.');
        }
      };

      await this.ndefReader.scan({ signal: this.abortController.signal });
      this.isScanning = true;
      return true;
    } catch (error: unknown) {
      this.isScanning = false;
      const errMessage = error instanceof Error ? error.message : String(error);
      if (this.onErrorCallback) {
        this.onErrorCallback(errMessage);
      }
      return false;
    }
  }

  stopScan() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.isScanning = false;
    this.ndefReader = null;
    this.onReadCallback = null;
    this.onErrorCallback = null;
    this.resetCooldown();
  }


  // Ghi thông tin thẻ vào thẻ NFC thật qua Android
  async writeTag(
    dataPayload: { cardNumber: string; licensePlate: string; vehicleType: string },
    onSuccess: () => void,
    onError: (err: string) => void
  ) {
    if (!isWebNfcSupported()) {
      onError('Thiết bị hoặc trình duyệt không hỗ trợ Web NFC để ghi thẻ.');
      return;
    }

    try {
      const NDEFReaderClass = (window as unknown as { NDEFReader: new () => NDEFReaderInstance }).NDEFReader;
      const writer = new NDEFReaderClass();
      
      const jsonPayload = JSON.stringify(dataPayload);
      await writer.write({
        records: [
          {
            recordType: 'text',
            data: jsonPayload
          }
        ]
      });
      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      onError(msg);
    }
  }
}

export const webNfcScanner = new WebNfcScanner();
