import React from 'react';

interface LicensePlateBadgeProps {
  plate: string;
  size?: 'sm' | 'md' | 'lg';
  type?: 'standard' | 'commercial' | 'special';
}

export const LicensePlateBadge: React.FC<LicensePlateBadgeProps> = ({
  plate,
  size = 'md',
  type = 'standard'
}) => {
  // Biển số Việt Nam: Trắng viền đen (tiêu chuẩn), Vàng viền đen (kinh doanh vận tải)
  const isYellow = type === 'commercial';

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5 border',
    md: 'text-base px-3.5 py-1 border-2 tracking-wider',
    lg: 'text-2xl sm:text-3xl px-5 py-2 border-2 sm:border-[3px] tracking-widest'
  };

  return (
    <div
      className={`inline-flex items-center justify-center font-mono font-bold rounded-lg select-all uppercase shadow-xs transition-transform ${
        isYellow
          ? 'bg-amber-400 text-slate-950 border-slate-900 shadow-amber-950/20'
          : 'bg-white text-slate-950 border-slate-900 shadow-slate-950/20'
      } ${sizeClasses[size]}`}
      style={{
        textShadow: '0 0.5px 0.5px rgba(0,0,0,0.1)'
      }}
    >
      <span className="relative flex items-center gap-1.5">
        {plate}
      </span>
    </div>
  );
};
