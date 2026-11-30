import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import DairyLogo from './DairyLogo';
import { Menu, Globe, Calendar, Clock } from 'lucide-react';

const Navbar = ({ onOpenSidebar, title }) => {
  const { lang, toggleLanguage } = useLanguage();
  const { user } = useAuth();

  const todayStr = new Date().toLocaleDateString(lang === 'mr' ? 'mr-IN' : 'en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between shadow-xs">
      {/* Left: Mobile hamburger & Page Title */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenSidebar}
          className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 lg:hidden focus:outline-none"
          title="Toggle Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Small mobile logo or title */}
        <div className="lg:hidden flex items-center gap-2">
          <DairyLogo size="xs" showText={false} />
        </div>

        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-800 leading-tight">
            {title || 'SADGURU DAIRY (सद्गुरू डेअरी)'}
          </h2>
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 mt-0.5">
            <span className="flex items-center gap-1 font-medium">
              <Calendar className="w-3.5 h-3.5 text-blue-500" />
              {todayStr}
            </span>
          </div>
        </div>
      </div>

      {/* Right Actions: Language Switch & Profile Chip */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Language Switch Button */}
        <button
          onClick={toggleLanguage}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors shadow-2xs"
          title="Toggle Language / भाषा बदला"
        >
          <Globe className="w-3.5 h-3.5 text-emerald-600" />
          <span>{lang === 'mr' ? 'मराठी' : 'English'}</span>
          <span className="text-[10px] text-slate-400 font-normal">
            ({lang === 'mr' ? 'EN' : 'मरा'})
          </span>
        </button>

        {/* User Badge */}
        <div className="hidden md:flex items-center gap-2 pl-3 border-l border-slate-200 text-xs">
          <div className="text-right">
            <p className="font-semibold text-slate-800 leading-tight">{user?.name}</p>
            <p className="text-[11px] text-emerald-600 font-medium capitalize">{user?.role?.replace('_', ' ')}</p>
          </div>
          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm">
            {user?.name?.charAt(0) || 'U'}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
