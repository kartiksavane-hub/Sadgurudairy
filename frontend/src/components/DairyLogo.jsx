import React from 'react';

/**
 * Reusable Unified Logo for Sadguru Dairy
 * Color palette: Dark Blue (#0f172a / #1e3a8a), Emerald Green (#10b981 / #059669), White
 */
const DairyLogo = ({ size = 'md', showText = true, textLight = true, className = '' }) => {
  const sizeMap = {
    xs: { icon: 'w-7 h-7', text: 'text-sm', sub: 'text-[9px]' },
    sm: { icon: 'w-9 h-9', text: 'text-base', sub: 'text-[10px]' },
    md: { icon: 'w-11 h-11', text: 'text-lg', sub: 'text-xs' },
    lg: { icon: 'w-14 h-14', text: 'text-xl', sub: 'text-xs' },
    xl: { icon: 'w-20 h-20', text: 'text-2xl', sub: 'text-sm' },
  };

  const selectedSize = sizeMap[size] || sizeMap.md;

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* SVG Emblem with drop shadow */}
      <div className={`${selectedSize.icon} flex-shrink-0 rounded-2xl overflow-hidden shadow-md shadow-emerald-500/15 border border-emerald-500/30 bg-slate-900`}>
        <img
          src="/logo.svg"
          alt="Sadguru Dairy Logo"
          className="w-full h-full object-contain"
        />
      </div>

      {/* Brand Text */}
      {showText && (
        <div className="flex flex-col min-w-0">
          <span
            className={`font-black tracking-wide leading-tight uppercase ${
              textLight ? 'text-white' : 'text-slate-900'
            } ${selectedSize.text}`}
          >
            SADGURU DAIRY
          </span>
          <span className={`font-bold text-emerald-400 tracking-normal ${selectedSize.sub}`}>
            सद्गुरू डेअरी
          </span>
        </div>
      )}
    </div>
  );
};

export default DairyLogo;
