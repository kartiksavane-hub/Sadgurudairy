import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import { useLanguage } from '../context/LanguageContext';

const Layout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { t } = useLanguage();

  const getPageTitle = (pathname) => {
    switch (pathname) {
      case '/dashboard':
        return t('navDashboard');
      case '/customers':
        return t('navCustomers');
      case '/delivery-boys':
        return t('navDeliveryBoys');
      case '/delivery-panel':
        return 'Delivery Boy Panel (डिलिव्हरी)';
      case '/morning-milk':
        return t('navMorningMilk');
      case '/evening-milk':
        return t('navEveningMilk');
      case '/excel-register':
        return t('navExcelRegister');
      case '/products':
        return t('navProducts');
      case '/stock':
        return t('navStock');
      case '/billing':
        return t('navBilling');
      case '/whatsapp-bills':
        return t('navWhatsApp');
      case '/payments':
        return t('navPayments');
      case '/expenses':
        return t('navExpenses');
      case '/reports':
        return t('navReports');
      case '/settings':
        return t('navSettings');
      default:
        return 'Sadguru Dairy (सद्गुरू डेअरी)';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Navigation */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <Navbar
          onOpenSidebar={() => setSidebarOpen(true)}
          title={getPageTitle(location.pathname)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
