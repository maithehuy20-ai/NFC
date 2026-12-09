import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Camera, RefreshCw, X, Check, AlertCircle, Scan, Sparkles, CheckCircle2 } from 'lucide-react';
import { feedback } from '../utils/feedback';

interface CameraViewfinderProps {
  onCapture: (imageDataUrl: string) => void;
  onClose: () => void;
  title?: string;
  onScanCode?: (code: string) => void;
  mode?: 'photo' | 'scan_code';
}

export const CameraViewfinder: React.FC<CameraViewfinderProps> = ({
  onCapture,
  onClose,
  title = 'Chụp ảnh đối soát xe',
  onScanCode,
  mode = 'photo',
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [detectedCode, setDetectedCode] = useState<string | null>(null);
  const [isScanningActive, setIsScanningActive] = useState<boolean>(true);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    try {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }

      const newStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      setStream(newStream);
      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể truy cập camera';
      setCameraError(`Lỗi Camera: ${msg}. Vui lòng cấp quyền Camera trên trình duyệt Chrome (Android) hoặc máy tính.`);
    }
  }, [facingMode]);

  useEffect(() => {
    startCamera();
    return () => {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [facingMode]);

  const lastDetectedRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });

  // Real-time Barcode / QR detection for Chrome Android & Web
  useEffect(() => {
    if (!isScanningActive || previewImage) return;

    let timerId: any = null;
    let isDetecting = false;

    // Check if BarcodeDetector is supported
    const hasBarcodeDetector = typeof window !== 'undefined' && 'BarcodeDetector' in window;
    let detector: any = null;

    if (hasBarcodeDetector) {
      try {
        const BarcodeDetectorClass = (window as any).BarcodeDetector;
        detector = new BarcodeDetectorClass({
          formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'data_matrix', 'upc_a'],
        });
      } catch {
        detector = null;
      }
    }

    const scanFrame = async () => {
      if (!videoRef.current || !detector || isDetecting) return;
      const video = videoRef.current;
      if (video.readyState < 2) return;

      try {
        isDetecting = true;
        const barcodes = await detector.detect(video);
        if (barcodes && barcodes.length > 0) {
          const rawVal = barcodes[0].rawValue;
          if (rawVal && rawVal.trim().length > 0) {
            const clean = rawVal.trim();
            const now = Date.now();

            // Chống quét liên tục cùng 1 mã trong 3.5 giây và chống rung giật < 1000ms
            if (lastDetectedRef.current.code === clean && now - lastDetectedRef.current.time < 3500) {
              return;
            }
            if (now - lastDetectedRef.current.time < 1000) {
              return;
            }

            lastDetectedRef.current = { code: clean, time: now };
            setDetectedCode(clean);
            setIsScanningActive(false); // Ngắt quét lặp ngay khi phát hiện mã
            feedback.notifySuccess();
            if (onScanCode) {
              onScanCode(clean);
            }
          }
        }
      } catch {
        // Frame detection pass
      } finally {
        isDetecting = false;
      }
    };

    if (detector) {
      timerId = setInterval(scanFrame, 350);
    }

    return () => {
      if (timerId) clearInterval(timerId);
    };
  }, [isScanningActive, previewImage, onScanCode]);

  const switchCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const takeSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setPreviewImage(dataUrl);
      setIsScanningActive(false);
    }
  };

  const confirmSnapshot = () => {
    if (previewImage) {
      onCapture(previewImage);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      onClose();
    }
  };

  const retake = () => {
    setPreviewImage(null);
    setDetectedCode(null);
    setIsScanningActive(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-3 sm:p-5 backdrop-blur-md">
      {/* Top bar */}
      <div className="flex items-center justify-between text-white z-10 pb-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
            <Camera className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold text-xs sm:text-sm text-white block">{title}</span>
            <span className="text-[10px] text-slate-400">Tương thích hoàn hảo Android &amp; PC</span>
          </div>
        </div>
        <button
          onClick={() => {
            if (stream) stream.getTracks().forEach((t) => t.stop());
            onClose();
          }}
          className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 active:scale-95 transition"
          aria-label="Đóng camera"
        >
          <X className="w-5 h-5 text-slate-300" />
        </button>
      </div>

      {/* Main View Area */}
      <div className="relative flex-1 my-2 rounded-3xl overflow-hidden bg-slate-950 flex items-center justify-center border border-slate-800">
        {cameraError ? (
          <div className="p-6 text-center max-w-sm">
            <AlertCircle className="w-12 h-12 text-amber-400 mx-auto mb-3" />
            <p className="text-xs text-slate-300 mb-4 leading-relaxed">{cameraError}</p>
            <button
              onClick={() => startCamera()}
              className="px-4 py-2 bg-emerald-600 rounded-xl text-white text-xs font-semibold"
            >
              Thử lại Camera
            </button>
          </div>
        ) : previewImage ? (
          <div className="relative w-full h-full">
            <img
              src={previewImage}
              alt="Snapshot xem trước"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-md px-3 py-1 rounded-xl text-xs text-emerald-400 font-semibold border border-emerald-500/30 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đã chụp ảnh xe đối soát</span>
            </div>
          </div>
        ) : (
          <div className="relative w-full h-full flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />

            {/* Target Viewfinder Frame */}
            <div className="absolute inset-x-6 sm:inset-x-12 inset-y-12 sm:inset-y-16 border-2 border-emerald-400/50 rounded-3xl pointer-events-none flex flex-col justify-between p-3 overflow-hidden">
              {/* Laser scanner animation line */}
              <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-lg shadow-emerald-400/80 animate-pulse" />

              <div className="flex justify-between text-emerald-400/80 text-[10px] font-mono">
                <span>[GÓC TRÁI]</span>
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>AI SCANNER</span>
                </span>
                <span>[GÓC PHẢI]</span>
              </div>

              <div className="text-center text-xs text-white/95 bg-slate-950/70 backdrop-blur-md py-1.5 px-3 rounded-xl mx-auto border border-slate-700/60 max-w-xs shadow-lg">
                Căn chỉnh biển số xe, thẻ hoặc mã QR vào khung
              </div>

              <div className="flex justify-between text-emerald-400/80 text-[10px] font-mono">
                <span>[ANDROID &amp; PC]</span>
                <span>[BARRIER 01]</span>
              </div>
            </div>

            {/* Live Detected QR / Barcode Banner */}
            {detectedCode && (
              <div className="absolute top-4 inset-x-6 z-20 p-3 rounded-2xl bg-emerald-950/90 border border-emerald-500 text-white shadow-2xl flex items-center justify-between animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center gap-2 overflow-hidden">
                  <Scan className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div className="truncate">
                    <span className="text-[10px] text-emerald-300 block uppercase font-bold">Đã nhận diện mã thẻ:</span>
                    <span className="font-mono text-sm font-extrabold text-white truncate block">{detectedCode}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => {
                      setDetectedCode(null);
                      setIsScanningActive(true);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                  >
                    Quét lại
                  </button>
                  <button
                    onClick={() => {
                      if (onScanCode) onScanCode(detectedCode);
                      if (stream) stream.getTracks().forEach((t) => t.stop());
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                  >
                    Xác nhận
                  </button>
                </div>
              </div>

            )}
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="flex items-center justify-center gap-6 pb-2 pt-2">
        {previewImage ? (
          <>
            <button
              onClick={retake}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-slate-800 text-slate-200 text-xs font-semibold active:scale-95 transition"
            >
              <RefreshCw className="w-4 h-4" />
              Chụp lại
            </button>
            <button
              onClick={confirmSnapshot}
              className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 text-white text-xs font-bold shadow-lg shadow-emerald-600/30 active:scale-95 transition"
            >
              <Check className="w-4 h-4" />
              Lưu ảnh xe đối soát
            </button>
          </>
        ) : (
          <>
            <button
              onClick={switchCamera}
              className="p-3.5 rounded-2xl bg-slate-800 text-white hover:bg-slate-700 active:scale-95 transition shadow-sm"
              title="Đổi camera trước/sau"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
            <button
              onClick={takeSnapshot}
              className="w-16 h-16 rounded-full border-4 border-white bg-emerald-500 hover:bg-emerald-400 active:scale-90 transition flex items-center justify-center shadow-xl shadow-emerald-500/40"
              aria-label="Chụp ảnh"
            >
              <div className="w-12 h-12 rounded-full bg-white/20" />
            </button>
            <div className="w-12" /> {/* Spacer for balance */}
          </>
        )}
      </div>
    </div>
  );
};
