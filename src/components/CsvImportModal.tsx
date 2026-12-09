import React, { useState, useRef } from 'react';
import { NFCCardRecord } from '../types/nfc';
import { parseCardsFromCsv, downloadCardsCsvTemplate, ParseResult } from '../utils/csvHelper';
import { LicensePlateBadge } from './LicensePlateBadge';
import { feedback } from '../utils/feedback';
import { 
  Upload, 
  FileSpreadsheet, 
  X, 
  Check, 
  AlertCircle, 
  Download, 
  FileCheck,
  RefreshCw,
  Plus
} from 'lucide-react';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (importedCards: NFCCardRecord[], mode: 'merge' | 'replace') => void;
  currentCount: number;
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  isOpen,
  onClose,
  onImport,
  currentCount
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (!selected.name.toLowerCase().endsWith('.csv') && !selected.name.toLowerCase().endsWith('.txt')) {
      setErrorMsg('Vui lòng chọn file định dạng .CSV');
      return;
    }

    setFile(selected);
    setErrorMsg(null);
    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const result = parseCardsFromCsv(text);
        setParseResult(result);
        if (!result.success) {
          setErrorMsg(result.errors[0] || 'Không thể đọc dữ liệu thẻ từ file CSV.');
        } else {
          feedback.playTapSound();
        }
      } catch {
        setErrorMsg('Lỗi khi đọc file CSV. Vui lòng kiểm tra lại định dạng file.');
      } finally {
        setIsProcessing(false);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Không thể mở file CSV.');
      setIsProcessing(false);
    };
    reader.readAsText(selected, 'UTF-8');
  };

  const handleConfirmImport = () => {
    if (!parseResult || !parseResult.cards || parseResult.cards.length === 0) return;

    feedback.notifySuccess();
    onImport(parseResult.cards, importMode);
    onClose();
  };

  const resetFile = () => {
    setFile(null);
    setParseResult(null);
    setErrorMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-5 sm:p-6 text-slate-100 shadow-2xl my-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Nhập Dữ Liệu Thẻ Xe Từ File CSV</h3>
              <p className="text-xs text-slate-400">Sao lưu &amp; cập nhật hàng loạt thẻ xe</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="mt-4 space-y-4 text-xs sm:text-sm">
          {/* Download Template Banner */}
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-white text-xs">Chưa có file CSV mẫu?</div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Tải file Excel/CSV mẫu chuẩn với 12 cột thông tin xe để nhập liệu đúng cấu trúc.
              </p>
            </div>
            <button
              onClick={() => {
                feedback.playTapSound();
                downloadCardsCsvTemplate();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 font-semibold text-xs shrink-0 active:scale-95 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải file mẫu</span>
            </button>
          </div>

          {/* Upload Area */}
          {!file ? (
            <label className="border-2 border-dashed border-slate-700 hover:border-emerald-500 rounded-3xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center bg-slate-950/60 group">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv,text/plain"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="w-12 h-12 rounded-2xl bg-slate-800 group-hover:bg-emerald-500/20 text-slate-400 group-hover:text-emerald-400 flex items-center justify-center transition mb-3">
                <Upload className="w-6 h-6" />
              </div>
              <span className="font-bold text-white text-sm">
                Bấm để chọn file CSV từ thiết bị
              </span>
              <span className="text-xs text-slate-400 mt-1">
                Hỗ trợ định dạng file .CSV (Mã hóa UTF-8 tiếng Việt)
              </span>
            </label>
          ) : (
            <div className="space-y-3">
              {/* Selected File Bar */}
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5 truncate">
                  <FileCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div className="truncate">
                    <div className="font-semibold text-white text-xs truncate">{file.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {(file.size / 1024).toFixed(1)} KB · {(parseResult?.totalParsed || 0).toLocaleString('vi-VN')} bản ghi thẻ
                    </div>
                  </div>
                </div>
                <button
                  onClick={resetFile}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition"
                  title="Chọn file khác"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              {/* Parsing Warnings / Errors */}
              {errorMsg && (
                <div className="p-3 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>{errorMsg}</div>
                </div>
              )}

              {/* Preview parsed cards */}
              {parseResult && parseResult.success && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-semibold text-slate-200">
                      Xem trước (Nhận diện thành công {parseResult.cards.length.toLocaleString('vi-VN')} thẻ xe):
                    </span>
                    <span className="text-emerald-400 font-medium">Sẵn sàng nhập</span>
                  </div>

                  {/* Preview table / list */}
                  <div className="max-h-48 overflow-y-auto space-y-2 pr-1 rounded-2xl bg-slate-950 p-2 border border-slate-800">
                    {parseResult.cards.slice(0, 10).map((card, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <LicensePlateBadge plate={card.licensePlate} size="sm" />
                          <span className="font-mono font-bold text-emerald-400">
                            {card.cardNumber}
                          </span>
                          <span className="text-slate-300 truncate">{card.vehicleModel}</span>
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {card.ownerName}
                        </span>
                      </div>
                    ))}
                    {parseResult.cards.length > 10 && (
                      <div className="text-center py-1 text-[11px] text-slate-500">
                        ... và còn {parseResult.cards.length - 10} thẻ xe khác
                      </div>
                    )}
                  </div>

                  {/* Import Mode Options */}
                  <div className="pt-2">
                    <label className="font-semibold text-white text-xs block mb-2">
                      Chọn phương thức cập nhật kho thẻ:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setImportMode('merge')}
                        className={`p-3 rounded-2xl border text-left transition ${
                          importMode === 'merge'
                            ? 'bg-emerald-950/60 border-emerald-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="font-bold text-xs flex items-center gap-1.5">
                          <Plus className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Gộp thêm &amp; Cập nhật (Khuyên dùng)</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Giữ lại {currentCount} thẻ hiện có, thêm các thẻ mới và cập nhật nếu trùng số thẻ.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setImportMode('replace')}
                        className={`p-3 rounded-2xl border text-left transition ${
                          importMode === 'replace'
                            ? 'bg-rose-950/60 border-rose-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="font-bold text-xs flex items-center gap-1.5 text-rose-300">
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Ghi đè thay thế toàn bộ</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Xóa toàn bộ {currentCount} thẻ cũ và thay thế bằng danh sách trong file CSV này.
                        </p>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-5 pt-3 border-t border-slate-800 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 bg-slate-800 text-slate-300 hover:bg-slate-700 rounded-xl font-semibold text-xs sm:text-sm transition"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={!parseResult || !parseResult.success}
            onClick={handleConfirmImport}
            className={`flex-1 py-3 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition ${
              parseResult && parseResult.success
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Check className="w-4 h-4" />
            <span>
              {parseResult && parseResult.success
                ? `Xác nhận nạp ${parseResult.cards.length.toLocaleString('vi-VN')} thẻ`
                : 'Xác nhận nhập dữ liệu'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
