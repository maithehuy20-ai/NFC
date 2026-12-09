import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { ScanLog, NFCCardRecord } from '../types/nfc';
import { LicensePlateBadge } from './LicensePlateBadge';
import { 
  BarChart3, 
  TrendingUp, 
  Clock, 
  Eye, 
  Calendar, 
  Flame, 
  Search, 
  Cpu, 
  ChevronRight,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { feedback } from '../utils/feedback';

interface ScanPeakHoursChartProps {
  logs: ScanLog[];
  cards?: NFCCardRecord[];
  onSelectCardForInspection?: (card: NFCCardRecord) => void;
}

type TimeFilter = 'TODAY' | 'ALL' | 'LAST_7_DAYS';
type ChartType = 'BAR' | 'AREA';

interface HourlyData {
  hour: number;
  label: string;
  total: number;
  logs: ScanLog[];
}

export const ScanPeakHoursChart: React.FC<ScanPeakHoursChartProps> = ({
  logs,
  cards = [],
  onSelectCardForInspection
}) => {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('ALL');
  const [chartType, setChartType] = useState<ChartType>('BAR');
  const [selectedHour, setSelectedHour] = useState<number | null>(null);

  // Filter logs by date range
  const filteredLogs = useMemo(() => {
    if (!logs.length) return [];
    const now = new Date();
    
    if (timeFilter === 'TODAY') {
      const todayStr = now.toDateString();
      return logs.filter((log) => new Date(log.timestamp).toDateString() === todayStr);
    }
    
    if (timeFilter === 'LAST_7_DAYS') {
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return logs.filter((log) => new Date(log.timestamp) >= sevenDaysAgo);
    }
    
    return logs;
  }, [logs, timeFilter]);

  // Aggregate into 24 hours (0h -> 23h)
  const { hourlyData, peakHour, morningPeak, eveningPeak } = useMemo(() => {
    const hours: HourlyData[] = Array.from({ length: 24 }, (_, i) => ({
      hour: i,
      label: `${i.toString().padStart(2, '0')}:00`,
      total: 0,
      logs: []
    }));

    filteredLogs.forEach((log) => {
      const date = new Date(log.timestamp);
      const h = date.getHours();
      if (h >= 0 && h < 24) {
        hours[h].total += 1;
        hours[h].logs.push(log);
      }
    });

    // Find peak hour overall
    let maxHour = hours[0];
    let maxMorning = hours[8];
    let maxEvening = hours[17];

    hours.forEach((h) => {
      if (h.total > maxHour.total) {
        maxHour = h;
      }
      // Morning window: 6h to 11h
      if (h.hour >= 6 && h.hour <= 11 && h.total > maxMorning.total) {
        maxMorning = h;
      }
      // Evening window: 16h to 21h
      if (h.hour >= 16 && h.hour <= 21 && h.total > maxEvening.total) {
        maxEvening = h;
      }
    });

    return {
      hourlyData: hours,
      peakHour: maxHour.total > 0 ? maxHour : null,
      morningPeak: maxMorning.total > 0 ? maxMorning : null,
      eveningPeak: maxEvening.total > 0 ? maxEvening : null
    };
  }, [filteredLogs]);

  // Active selected hour logs (or peak hour if none selected)
  const activeHourIndex = selectedHour !== null ? selectedHour : (peakHour ? peakHour.hour : null);
  const activeHourData = activeHourIndex !== null ? hourlyData[activeHourIndex] : null;

  const handleSelectCard = (log: ScanLog) => {
    if (!onSelectCardForInspection) return;
    feedback.playTapSound();
    const matched = cards.find(
      (c) =>
        c.cardUid.toLowerCase() === log.cardUid.toLowerCase() ||
        c.cardNumber.toLowerCase() === log.cardNumber.toLowerCase() ||
        c.licensePlate.toLowerCase() === log.licensePlate.toLowerCase()
    );

    if (matched) {
      onSelectCardForInspection(matched);
    } else {
      const tempCard: NFCCardRecord = {
        id: `temp-${log.id}`,
        cardUid: log.cardUid,
        cardNumber: log.cardNumber || 'THẺ LẠ',
        licensePlate: log.licensePlate || 'CHƯA ĐK',
        vehicleType: (log.vehicleType as any) || 'Xe máy số',
        vehicleModel: log.vehicleModel || 'Chưa đăng ký',
        vehicleImage: log.vehicleImage || 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=500',
        ownerName: 'Khách kiểm tra',
        ownerPhone: 'N/A',
        unitLocation: 'Cổng an ninh',
        status: log.result === 'LOCKED' ? 'LOCKED' : 'ACTIVE',
        registeredDate: new Date().toISOString()
      };
      onSelectCardForInspection(tempCard);
    }
  };

  // Custom tooltip for chart
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const hData = hourlyData.find((h) => h.label === label);
      const total = hData?.total || 0;

      return (
        <div className="bg-slate-900/95 backdrop-blur-md p-3 rounded-xl border border-indigo-500/40 shadow-2xl text-xs space-y-1.5 min-w-[210px]">
          <div className="flex items-center justify-between pb-1 border-b border-slate-800">
            <span className="font-bold text-white flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-indigo-400" /> Khung giờ: {label} - {label.split(':')[0]}:59
            </span>
            <span className="font-extrabold text-indigo-300 bg-indigo-950/80 px-2 py-0.5 rounded-full border border-indigo-700/50">
              {total} thẻ
            </span>
          </div>

          <div className="pt-1 text-slate-300 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span>
              Số lượt quét thẻ:
            </span>
            <span className="font-bold text-indigo-300">{total} lượt</span>
          </div>

          {hData && hData.logs.length > 0 && (
            <div className="pt-1.5 border-t border-slate-800/80 text-[10px] text-amber-300">
              Nhấp vào cột để xem danh sách thẻ được quét trong giờ này
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-slate-900/90 backdrop-blur border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
      {/* Top Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 text-indigo-400 border border-indigo-500/30">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              Phân Tích Số Lượng Quét Thẻ Theo Khung Giờ (24H)
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Recharts
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Nắm bắt mật độ và khung giờ cao điểm quét thẻ để bố trí nhân lực quản lý bãi xe
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Time Filter */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => {
                feedback.playTapSound();
                setTimeFilter('TODAY');
              }}
              className={`px-2.5 py-1 rounded-lg transition font-medium ${
                timeFilter === 'TODAY'
                  ? 'bg-indigo-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Hôm nay
            </button>
            <button
              onClick={() => {
                feedback.playTapSound();
                setTimeFilter('LAST_7_DAYS');
              }}
              className={`px-2.5 py-1 rounded-lg transition font-medium ${
                timeFilter === 'LAST_7_DAYS'
                  ? 'bg-indigo-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              7 ngày qua
            </button>
            <button
              onClick={() => {
                feedback.playTapSound();
                setTimeFilter('ALL');
              }}
              className={`px-2.5 py-1 rounded-lg transition font-medium ${
                timeFilter === 'ALL'
                  ? 'bg-indigo-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Tất cả
            </button>
          </div>

          {/* Chart Type Toggle */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => {
                feedback.playTapSound();
                setChartType('BAR');
              }}
              className={`px-2.5 py-1 rounded-lg transition font-medium ${
                chartType === 'BAR'
                  ? 'bg-indigo-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Cột
            </button>
            <button
              onClick={() => {
                feedback.playTapSound();
                setChartType('AREA');
              }}
              className={`px-2.5 py-1 rounded-lg transition font-medium ${
                chartType === 'AREA'
                  ? 'bg-indigo-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Miền
            </button>
          </div>
        </div>
      </div>

      {/* Peak Hours Insights Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Overall Peak */}
        <div 
          onClick={() => {
            if (peakHour) {
              feedback.playTapSound();
              setSelectedHour(peakHour.hour);
            }
          }}
          className={`cursor-pointer p-3.5 rounded-2xl border transition-all ${
            selectedHour === (peakHour?.hour ?? -1)
              ? 'bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/30'
              : 'bg-slate-950/60 border-slate-800 hover:border-amber-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-amber-400 font-semibold mb-1">
            <span className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-400 animate-pulse" />
              Cao Điểm Toàn Ngày
            </span>
            <span className="text-[10px] text-slate-400">Xem thẻ</span>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-lg sm:text-xl font-extrabold text-white">
              {peakHour ? `${peakHour.label} - ${peakHour.hour}:59` : 'Chưa có'}
            </div>
            <div className="text-xs font-bold text-amber-300">
              {peakHour ? `${peakHour.total} lượt quét` : '0 lượt'}
            </div>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Mật độ quẹt thẻ tập trung cao nhất
          </div>
        </div>

        {/* Morning Rush */}
        <div 
          onClick={() => {
            if (morningPeak) {
              feedback.playTapSound();
              setSelectedHour(morningPeak.hour);
            }
          }}
          className={`cursor-pointer p-3.5 rounded-2xl border transition-all ${
            selectedHour === (morningPeak?.hour ?? -1)
              ? 'bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/30'
              : 'bg-slate-950/60 border-slate-800 hover:border-emerald-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-emerald-400 font-semibold mb-1">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Cao Điểm Sáng (06h - 11h)
            </span>
            <span className="text-[10px] text-slate-400">Xem thẻ</span>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-lg sm:text-xl font-extrabold text-white">
              {morningPeak ? `${morningPeak.label} - ${morningPeak.hour}:59` : 'Chưa có'}
            </div>
            <div className="text-xs font-bold text-emerald-300">
              {morningPeak ? `${morningPeak.total} lượt quét` : '0 lượt'}
            </div>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Khung giờ kiểm tra đầu ngày
          </div>
        </div>

        {/* Evening Rush */}
        <div 
          onClick={() => {
            if (eveningPeak) {
              feedback.playTapSound();
              setSelectedHour(eveningPeak.hour);
            }
          }}
          className={`cursor-pointer p-3.5 rounded-2xl border transition-all ${
            selectedHour === (eveningPeak?.hour ?? -1)
              ? 'bg-indigo-950/40 border-indigo-500 ring-2 ring-indigo-500/30'
              : 'bg-slate-950/60 border-slate-800 hover:border-indigo-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-indigo-400 font-semibold mb-1">
            <span className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-indigo-400" />
              Cao Điểm Chiều (16h - 21h)
            </span>
            <span className="text-[10px] text-slate-400">Xem thẻ</span>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-lg sm:text-xl font-extrabold text-white">
              {eveningPeak ? `${eveningPeak.label} - ${eveningPeak.hour}:59` : 'Chưa có'}
            </div>
            <div className="text-xs font-bold text-indigo-300">
              {eveningPeak ? `${eveningPeak.total} lượt quét` : '0 lượt'}
            </div>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Khung giờ kiểm tra cuối ngày
          </div>
        </div>
      </div>

      {/* Main Recharts Container */}
      <div className="h-64 sm:h-72 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'BAR' ? (
            <BarChart
              data={hourlyData}
              onClick={(state) => {
                if (state && state.activeTooltipIndex !== undefined) {
                  const clickedHour = Number(state.activeTooltipIndex);
                  feedback.playTapSound();
                  setSelectedHour(clickedHour);
                }
              }}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorBarGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#818cf8" />
                  <stop offset="100%" stopColor="#4f46e5" />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#64748b"
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                interval={1}
              />
              <YAxis
                stroke="#64748b"
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                allowDecimals={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                align="right"
                iconType="circle"
                wrapperStyle={{ paddingBottom: '12px', fontSize: '11px' }}
                formatter={() => <span className="text-indigo-400 font-semibold">Số lượt quét thẻ</span>}
              />
              <Bar dataKey="total" name="total" fill="url(#colorBarGradient)" radius={[6, 6, 0, 0]} />
            </BarChart>
          ) : (
            <AreaChart
              data={hourlyData}
              onClick={(state) => {
                if (state && state.activeTooltipIndex !== undefined) {
                  const clickedHour = Number(state.activeTooltipIndex);
                  feedback.playTapSound();
                  setSelectedHour(clickedHour);
                }
              }}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorTotalArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#64748b"
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                interval={1}
              />
              <YAxis
                stroke="#64748b"
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                allowDecimals={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                align="right"
                iconType="circle"
                wrapperStyle={{ paddingBottom: '12px', fontSize: '11px' }}
                formatter={() => <span className="text-indigo-400 font-semibold">Số lượt quét thẻ</span>}
              />
              <Area type="monotone" dataKey="total" name="total" stroke="#6366f1" strokeWidth={2.5} fillOpacity={1} fill="url(#colorTotalArea)" />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Quick Hour Selector Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 pt-1 border-t border-slate-800">
        <span className="text-xs text-slate-400 shrink-0 font-medium flex items-center gap-1 mr-1">
          <Clock className="w-3.5 h-3.5 text-slate-400" /> Chọn giờ:
        </span>
        {hourlyData.map((h) => {
          const isSelected = selectedHour === h.hour || (selectedHour === null && peakHour?.hour === h.hour);
          const hasTraffic = h.total > 0;
          return (
            <button
              key={h.hour}
              onClick={() => {
                feedback.playTapSound();
                setSelectedHour(h.hour);
              }}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition ${
                isSelected
                  ? 'bg-indigo-600 text-white ring-2 ring-indigo-400 shadow-md scale-105'
                  : hasTraffic
                  ? 'bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700'
                  : 'bg-slate-950/60 text-slate-500 hover:text-slate-300 border border-slate-900'
              }`}
            >
              {h.label} {hasTraffic && `(${h.total})`}
            </button>
          );
        })}
      </div>

      {/* Section: Thông tin chi tiết thẻ được quét trong khung giờ được chọn */}
      <div className="bg-slate-950/90 rounded-2xl p-4 border border-slate-800/80 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400">
              <Eye className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                Thông Tin Thẻ Được Quét Trong Khung Giờ: 
                <span className="text-indigo-400 bg-indigo-950/80 px-2.5 py-0.5 rounded-lg border border-indigo-700/50">
                  {activeHourData ? `${activeHourData.label} - ${activeHourData.hour}:59` : '--:--'}
                </span>
              </h4>
              <p className="text-xs text-slate-400">
                {activeHourData ? (
                  <>
                    Có <strong className="text-emerald-400">{activeHourData.total} thẻ</strong> đã quét trong khung giờ này
                  </>
                ) : (
                  'Chọn một khung giờ trên biểu đồ để xem thông tin chi tiết các thẻ đã quét'
                )}
              </p>
            </div>
          </div>

          {activeHourData && activeHourData.logs.length > 0 && (
            <span className="text-[11px] text-slate-400 bg-slate-900 px-3 py-1 rounded-xl border border-slate-800">
              Bấm vào thẻ để xem toàn bộ thông số kỹ thuật
            </span>
          )}
        </div>

        {/* List of cards scanned in this hour */}
        {activeHourData && activeHourData.logs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {activeHourData.logs.map((log) => {
              const isLocked = log.result === 'LOCKED' || log.result === 'UNREGISTERED';
              const logTime = new Date(log.timestamp).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
              });

              return (
                <div
                  key={log.id}
                  onClick={() => handleSelectCard(log)}
                  className="group relative flex items-center justify-between p-3 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-indigo-500/50 cursor-pointer transition shadow-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <LicensePlateBadge plate={log.licensePlate} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                          isLocked 
                            ? 'bg-rose-500/15 text-rose-400 border-rose-500/30' 
                            : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        }`}>
                          {isLocked ? 'BỊ KHÓA' : 'ĐÃ KIỂM TRA'}
                        </span>
                        <span className="text-xs font-mono font-bold text-slate-200 truncate">
                          {log.cardNumber || log.cardUid}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5 truncate">
                        <span className="flex items-center gap-1 text-slate-400">
                          <Cpu className="w-3 h-3 text-indigo-400 shrink-0" />
                          {log.cardStandard || 'NFC Standard'}
                        </span>
                        <span>·</span>
                        <span className="truncate">{log.vehicleModel || log.vehicleType}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-2">
                    <div className="text-right">
                      <div className="text-xs font-mono font-bold text-slate-300">{logTime}</div>
                      <div className="text-[10px] text-slate-500">{log.operator}</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-indigo-400 group-hover:translate-x-0.5 transition" />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-8 text-center text-slate-500 text-xs">
            <Clock className="w-8 h-8 mx-auto text-slate-600 mb-2 opacity-50" />
            Khung giờ {activeHourData?.label} không có lượt quét thẻ nào trong khoảng thời gian đã chọn.
          </div>
        )}
      </div>
    </div>
  );
};
