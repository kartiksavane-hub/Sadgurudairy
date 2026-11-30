import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import DairyLogo from './DairyLogo';
import {
  LayoutDashboard,
  Users,
  TableProperties,
  Package,
  Receipt,
  MessageCircle,
  CreditCard,
  TrendingDown,
  BarChart3,
  Settings as SettingsIcon,
  LogOut,
  X,
  QrCode,
  Layers,
} from 'lucide-react';

const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout, isAdmin, isStaff } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/dashboard', icon: LayoutDashboard, label: t('navDashboard'), roles: ['admin'] },
    { to: '/get-milk', icon: TableProperties, label: lang === 'mr' ? 'दूध संकलन / नोंदणी (Get Milk)' : 'Get Milk', roles: ['admin', 'staff'] },
    { to: '/customers', icon: Users, label: t('navCustomers'), roles: ['admin', 'staff'] },
    { to: '/billing', icon: Receipt, label: t('navBilling'), roles: ['admin', 'staff'] },
    { to: '/whatsapp-bills', icon: MessageCircle, label: t('navWhatsApp'), roles: ['admin'] },
    { to: '/payments', icon: CreditCard, label: t('navPayments'), roles: ['admin', 'staff'] },
    { to: '/products', icon: Package, label: t('navProducts'), roles: ['admin'] },
    { to: '/expenses', icon: TrendingDown, label: t('navExpenses'), roles: ['admin'] },
    { to: '/reports', icon: BarChart3, label: t('navReports'), roles: ['admin'] },
    { to: '/settings', icon: SettingsIcon, label: lang === 'mr' ? 'सेटिंग्ज व प्रशासन (Settings)' : 'Settings', roles: ['admin'] },
  ];

  const currentRole = user?.role || 'admin';
  const filteredNavItems = navItems.filter((item) => item.roles.includes(currentRole));

  const roleLabel = () => {
    if (isAdmin) return lang === 'mr' ? 'मुख्य व्यवस्थापक (Admin)' : 'Admin';
    if (isStaff) return `${user?.name || 'Staff'} (${lang === 'mr' ? 'कर्मचारी / डिलिव्हरी' : 'Staff / Delivery'})`;
    return 'Member';
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar container with Dark Navy theme */}
      <aside
        className={`fixed top-0 left-0 bottom-0 z-50 w-64 bg-slate-900 text-slate-100 flex flex-col border-r border-slate-800 transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header with Unified Logo */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
          <DairyLogo size="sm" showText={true} textLight={true} />
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Card */}
        <div className="px-4 py-3 bg-slate-800/40 border-b border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center font-bold text-sm text-emerald-400 border border-slate-600">
            {user?.name?.charAt(0) || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.name || 'User'}</p>
            <p className="text-xs text-emerald-400 truncate">{roleLabel()}</p>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {filteredNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => {
                if (window.innerWidth < 1024) onClose();
              }}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`
              }
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Footer Logout */}
        <div className="p-3 border-t border-slate-800">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('logout')}</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
