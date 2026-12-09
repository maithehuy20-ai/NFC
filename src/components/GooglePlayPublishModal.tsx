import React, { useState } from 'react';
import { 
  X, 
  Download, 
  ExternalLink, 
  Copy, 
  Check, 
  Smartphone, 
  CheckCircle2, 
  ShieldCheck, 
  Sparkles, 
  FileCode, 
  Image, 
  Award, 
  ChevronRight, 
  Info,
  Package,
  Layers,
  Terminal,
  FileArchive
} from 'lucide-react';
import { feedback } from '../utils/feedback';
import { generateAABProjectZip } from '../utils/aabExporter';

interface GooglePlayPublishModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GooglePlayPublishModal: React.FC<GooglePlayPublishModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedPrivacy, setCopiedPrivacy] = useState(false);
  const [copiedAssetlinks, setCopiedAssetlinks] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(1);
  const [isZipping, setIsZipping] = useState(false);

  if (!isOpen) return null;

  const appUrl = typeof window !== 'undefined' 
    ? window.location.origin 
    : 'https://ais-pre-r47b6z7ycmpipgvgyy3nbd-726519509421.asia-northeast1.run.app';

  const hostName = typeof window !== 'undefined'
    ? window.location.hostname
    : 'ais-pre-r47b6z7ycmpipgvgyy3nbd-726519509421.asia-northeast1.run.app';

  const pwabuilderUrl = `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(appUrl)}`;

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(appUrl);
    setCopiedUrl(true);
    feedback.playTapSound();
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleDownloadProjectZip = async () => {
    setIsZipping(true);
    feedback.playTapSound();
    try {
      const blob = await generateAABProjectZip({
        appName: 'NFC Parking Pro',
        packageName: 'com.nfcparking.pro',
        versionName: '1.0.0',
        versionCode: 1,
        appUrl,
        hostName,
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'NFC_Parking_Pro_Android_AAB_Project.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      feedback.notifySuccess();
    } catch (err) {
      console.error('Lỗi khi tạo file nén dự án:', err);
      alert('Không thể tạo file nén: ' + String(err));
    } finally {
      setIsZipping(false);
    }
  };

  const privacyPolicyText = `CHÍNH SÁCH QUYỀN RIÊNG TƯ (PRIVACY POLICY) - ỨNG DỤNG NFC PARKING PRO
Cập nhật: Tháng 10/2026

1. Mục đích sử dụng:
Ứng dụng NFC Parking Pro được phát triển nhằm mục đích kiểm soát thẻ từ bãi đỗ xe và nhận diện phương tiện ra vào bãi an ninh.

2. Quyền truy cập:
- Quyền NFC (android.permission.NFC): Dùng để đọc mã số định danh thẻ từ (UID) của thẻ 13.56MHz và 125KHz phục vụ đối soát thông tin chủ xe.
- Quyền Máy ảnh (Camera): Dùng để chụp ảnh nhận diện biển số xe khi xe ra vào cổng.
- Ứng dụng KHÔNG thu thập danh bạ, vị trí GPS, tin nhắn hay thông tin thẻ tín dụng của người dùng.

3. Lưu trữ và Bảo mật:
Dữ liệu thẻ xe và lịch sử kiểm tra được lưu trữ an toàn trên thiết bị và đồng bộ trực tiếp qua Firebase Cloud Firestore / Google Sheets của ban quản trị bãi xe. Ứng dụng không bán thông tin cho bất kỳ bên thứ ba nào.

4. Liên hệ & Quyền xóa dữ liệu:
Mọi thắc mắc vui lòng liên hệ quản trị viên qua email hệ thống hoặc đăng ký hỗ trợ trực tiếp tại bãi xe.`;

  const handleCopyPrivacy = () => {
    navigator.clipboard.writeText(privacyPolicyText);
    setCopiedPrivacy(true);
    feedback.playTapSound();
    setTimeout(() => setCopiedPrivacy(false), 2000);
  };

  const assetlinksJson = `[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "com.nfcparking.pro",
      "sha256_cert_fingerprints": [
        "LẤY_MÃ_SHA256_TỪ_MỤC_APP_INTEGRITY_TRÊN_GOOGLE_PLAY_CONSOLE"
      ]
    }
  }
]`;

  const handleCopyAssetlinks = () => {
    navigator.clipboard.writeText(assetlinksJson);
    setCopiedAssetlinks(true);
    feedback.playTapSound();
    setTimeout(() => setCopiedAssetlinks(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/95 sticky top-0 z-10 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500/20 via-teal-500/20 to-sky-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>Xuất File Cài Đặt AAB (Android App Bundle)</span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Google Play
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Đóng gói thành tệp .AAB để đăng tải trực tiếp lên Google Play Console hoặc cài đặt Android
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

        {/* Stepper Tabs */}
        <div className="px-5 pt-3 pb-2 bg-slate-950/40 border-b border-slate-800/60 flex items-center justify-between text-xs overflow-x-auto gap-2">
          {[
            { id: 1, title: '1. Xuất file .AAB', icon: Package },
            { id: 2, title: '2. Ảnh & Tài nguyên', icon: Image },
            { id: 3, title: '3. Nộp lên Play Console', icon: Award },
            { id: 4, title: '4. Toàn màn hình (TWA)', icon: ShieldCheck },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                onClick={() => setActiveStep(s.id)}
                className={`px-3 py-1.5 rounded-xl font-semibold transition shrink-0 flex items-center gap-1.5 ${
                  activeStep === s.id
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{s.title}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1 text-xs">
          
          {/* STEP 1: GENERATE AAB / APK */}
          {activeStep === 1 && (
            <div className="space-y-4">
              {/* PRIMARY METHOD: PWABUILDER 1-CLICK CLOUD COMPILE */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-950/50 via-slate-900 to-slate-950 border border-emerald-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                    <Sparkles className="w-4 h-4" />
                    <span>Cách 1: Tải File .AAB Tự Động Qua PWABuilder (Khuyên dùng)</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Nhanh nhất • Miễn phí
                  </span>
                </div>

                <p className="text-slate-300 leading-relaxed text-[11px]">
                  <strong>PWABuilder</strong> (công cụ đám mây chính thức của Google &amp; Microsoft) sẽ tự động kiểm tra trang web, tạo chứng chỉ ký và đóng gói thành tệp <code>app-release.aab</code> chuẩn Google Play chỉ trong 30 giây:
                </p>

                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                  <span className="text-[10px] text-slate-400 block font-semibold">Địa chỉ URL ứng dụng để đóng gói:</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={appUrl}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                    />
                    <button
                      onClick={handleCopyUrl}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold flex items-center gap-1.5 shrink-0 transition"
                    >
                      {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedUrl ? 'Đã sao chép' : 'Sao chép'}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1 text-[11px] text-slate-300">
                  <div className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center shrink-0 text-[10px]">1</span>
                    <span>Bấm nút màu xanh bên dưới để mở thẳng trang đóng gói PWABuilder với URL ứng dụng của bạn.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center shrink-0 text-[10px]">2</span>
                    <span>Tại mục <strong>Android</strong>, bấm nút <strong>"Package for Store"</strong>.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center shrink-0 text-[10px]">3</span>
                    <span>Đặt <strong>Package ID</strong>: <code>com.nfcparking.pro</code>, <strong>App name</strong>: <code>NFC Parking Pro</code>.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center shrink-0 text-[10px]">4</span>
                    <span>Bấm <strong>"Generate Package"</strong> để tải ngay file zip chứa <code>app-release.aab</code> về máy tính!</span>
                  </div>
                </div>

                <div className="pt-2">
                  <a
                    href={pwabuilderUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-center flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 transition"
                  >
                    <span>Mở PWABuilder Để Tải File .AAB Ngay</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>

              {/* SECOND METHOD: DOWNLOAD FULL ANDROID STUDIO SOURCE CODE (.ZIP) */}
              <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white font-bold text-xs">
                    <FileArchive className="w-4 h-4 text-sky-400" />
                    <span>Cách 2: Tải Mã Nguồn Dự Án Android Studio Đã Cấu Hình Quyền NFC (.zip)</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20">
                    Offline Gradle
                  </span>
                </div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Tải toàn bộ bộ khung dự án Android TWA (bao gồm <code>build.gradle</code>, <code>AndroidManifest.xml</code> với intent-filter NFC và Camera, <code>twa-manifest.json</code>, và hướng dẫn build):
                </p>

                <button
                  type="button"
                  onClick={handleDownloadProjectZip}
                  disabled={isZipping}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-100 font-semibold flex items-center justify-center gap-2 border border-slate-700 active:scale-95 transition disabled:opacity-50"
                >
                  <Download className={`w-4 h-4 text-sky-400 ${isZipping ? 'animate-bounce' : ''}`} />
                  <span>{isZipping ? 'Đang nén dự án...' : 'Tải File Zip Dự Án Android Studio (.zip)'}</span>
                </button>

                <div className="p-2.5 rounded-xl bg-slate-950 font-mono text-[10.5px] text-slate-300 border border-slate-800 space-y-1">
                  <div className="text-slate-500"># Lệnh tạo file .aab bằng dòng lệnh sau khi giải nén:</div>
                  <div className="text-emerald-400">./gradlew bundleRelease</div>
                  <div className="text-slate-500"># File .aab sẽ nằm tại: app/build/outputs/bundle/release/app-release.aab</div>
                </div>
              </div>

              {/* THIRD METHOD: CLI */}
              <div className="p-4 rounded-2xl bg-slate-950/40 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-slate-300 font-bold text-xs">
                  <Terminal className="w-4 h-4 text-slate-400" />
                  <span>Cách 3: Dùng Google Bubblewrap CLI (Dành cho Lập trình viên)</span>
                </div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Chạy 3 lệnh sau trong máy có cài Node.js &amp; Java SDK để tự động build .AAB:
                </p>
                <div className="p-2.5 rounded-xl bg-slate-950 font-mono text-[10.5px] text-emerald-400 border border-slate-800 select-all space-y-1">
                  <div>npm install -g @bubblewrap/cli</div>
                  <div>bubblewrap init --manifest={appUrl}/manifest.json</div>
                  <div>bubblewrap build</div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: ASSETS & GRAPHICS */}
          {activeStep === 2 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <Image className="w-4 h-4 text-emerald-400" />
                  <span>Bộ ảnh đồ họa chuẩn bị tải lên Google Play Console</span>
                </h3>
                <p className="text-slate-400 text-[11px]">
                  Google Play bắt buộc 2 hình ảnh chính khi tạo trang thông tin ứng dụng:
                </p>
              </div>

              {/* 1. App Icon 512x512 */}
              <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col sm:flex-row items-center gap-4">
                <img
                  src="/pwa-512x512.png"
                  alt="App Icon 512x512"
                  className="w-20 h-20 rounded-2xl shadow-lg border border-emerald-500/30 shrink-0"
                />
                <div className="space-y-1 text-center sm:text-left flex-1">
                  <div className="font-bold text-white text-xs flex items-center justify-center sm:justify-start gap-2">
                    <span>1. Biểu tượng ứng dụng (App Icon)</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono">512 x 512 px</span>
                  </div>
                  <p className="text-slate-400 text-[11px]">
                    Định dạng PNG/JPEG, biểu tượng chip NFC và sóng vô tuyến chuyên nghiệp.
                  </p>
                  <a
                    href="/pwa-512x512.png"
                    download="NFC_Parking_Pro_Icon_512x512.png"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold mt-1 transition"
                  >
                    <Download className="w-3 h-3 text-emerald-400" />
                    <span>Tải ảnh Icon 512x512 về máy</span>
                  </a>
                </div>
              </div>

              {/* 2. Feature Graphic Banner 1024x500 */}
              <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-white text-xs flex items-center gap-2">
                    <span>2. Đồ họa tính năng (Feature Graphic)</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono">1024 x 500 px</span>
                  </div>
                  <a
                    href="/playstore-banner.jpg"
                    download="NFC_Parking_Pro_Feature_Graphic_1024x500.jpg"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition"
                  >
                    <Download className="w-3 h-3 text-emerald-400" />
                    <span>Tải ảnh Banner 1024x500</span>
                  </a>
                </div>
                <div className="rounded-xl overflow-hidden border border-slate-800 max-h-48">
                  <img
                    src="/playstore-banner.jpg"
                    alt="Play Store Feature Graphic"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>

              {/* 3. Privacy Policy template */}
              <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-white text-xs flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Chính sách quyền riêng tư (Privacy Policy URL)</span>
                  </div>
                  <button
                    onClick={handleCopyPrivacy}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1 transition"
                  >
                    {copiedPrivacy ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-slate-400" />}
                    <span>{copiedPrivacy ? 'Đã sao chép' : 'Sao chép mẫu'}</span>
                  </button>
                </div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Google Play yêu cầu mọi ứng dụng dùng Camera hoặc NFC phải cung cấp link Chính sách bảo mật. Bạn có thể sao chép văn bản mẫu này đăng lên Google Docs (chia sẻ xem công khai) rồi dán link vào Google Play Console.
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: PLAY CONSOLE CHECKLIST */}
          {activeStep === 3 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
                <div className="font-bold text-white text-sm flex items-center gap-2">
                  <Award className="w-4 h-4 text-emerald-400" />
                  <span>Quy trình nộp tệp .AAB trên Google Play Console</span>
                </div>

                <div className="space-y-2.5 text-[11px] text-slate-300">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                    <span className="font-semibold text-white">Bước 1: Đăng nhập Google Play Console</span>
                    <p className="text-slate-400">
                      Truy cập <a href="https://play.google.com/console" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline inline-flex items-center gap-0.5">play.google.com/console <ExternalLink className="w-2.5 h-2.5" /></a> (tài khoản nhà phát triển Google 25$ một lần duy nhất).
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                    <span className="font-semibold text-white">Bước 2: Tạo ứng dụng mới</span>
                    <p className="text-slate-400">
                      - <strong>Tên ứng dụng:</strong> NFC Parking Pro - Quét Thẻ Từ Xe Máy &amp; Ô Tô<br />
                      - <strong>Ngôn ngữ mặc định:</strong> Tiếng Việt (vi-VN)<br />
                      - <strong>Loại ứng dụng:</strong> Ứng dụng (App) • Miễn phí (Free).
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                    <span className="font-semibold text-white">Bước 3: Tải file .AAB lên Bản phát hành (Release)</span>
                    <p className="text-slate-400">
                      Vào mục <strong>Sản xuất (Production)</strong> hoặc <strong>Thử nghiệm nội bộ (Internal testing)</strong> &gt; Tạo bản phát hành mới &gt; Kéo thả file <code>app-release.aab</code> vừa tạo vào.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                    <span className="font-semibold text-white">Bước 4: Thiết lập nội dung &amp; Quyền ứng dụng</span>
                    <p className="text-slate-400">
                      Hoàn thành bảng câu hỏi phân loại độ tuổi, mục đích sử dụng (Công cụ bãi đỗ xe/tiện ích), và dán link Chính sách quyền riêng tư.
                    </p>
                  </div>
                </div>

                <a
                  href="https://play.google.com/console"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-center flex items-center justify-center gap-2 transition"
                >
                  <span>Mở Google Play Console</span>
                  <ExternalLink className="w-4 h-4 text-emerald-400" />
                </a>
              </div>
            </div>
          )}

          {/* STEP 4: DIGITAL ASSET LINKS */}
          {activeStep === 4 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950/40 to-slate-950 border border-indigo-500/30 space-y-3">
                <div className="font-bold text-white text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-indigo-400" />
                  <span>Xác thực Digital Asset Links (Chạy Full-Screen không có thanh URL)</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  Để ứng dụng chạy mượt mà như app gốc 100% trên Android mà <strong>không hiện thanh địa chỉ trình duyệt Chrome</strong>, Google yêu cầu xác minh tệp <code>assetlinks.json</code> trên tên miền web:
                </p>

                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2 text-[11px]">
                  <span className="font-semibold text-white block">1. Lấy mã SHA-256 trên Play Console:</span>
                  <p className="text-slate-400">
                    Vào <i>Google Play Console &gt; Ứng dụng &gt; Cấu hình &gt; Tính toàn vẹn của ứng dụng (App Integrity) &gt; Sao chép <strong>Chứng chỉ ký ứng dụng (SHA-256 fingerprint)</strong></i>.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-white">2. Nội dung file public/.well-known/assetlinks.json:</span>
                    <button
                      onClick={handleCopyAssetlinks}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold flex items-center gap-1"
                    >
                      {copiedAssetlinks ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedAssetlinks ? 'Đã sao chép' : 'Sao chép'}</span>
                    </button>
                  </div>
                  <pre className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[10px] text-emerald-400 overflow-x-auto">
                    {assetlinksJson}
                  </pre>
                  <p className="text-[10px] text-slate-500">
                    Tệp này đã được lưu sẵn trong thư mục <code>public/.well-known/assetlinks.json</code> của ứng dụng.
                  </p>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-800 bg-slate-900/95 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition"
          >
            Đóng
          </button>
          <div className="flex items-center gap-2">
            {activeStep > 1 && (
              <button
                onClick={() => setActiveStep((prev) => prev - 1)}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition"
              >
                Quay lại
              </button>
            )}
            {activeStep < 4 ? (
              <button
                onClick={() => setActiveStep((prev) => prev + 1)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 transition"
              >
                <span>Bước tiếp theo</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition"
              >
                Hoàn tất
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
