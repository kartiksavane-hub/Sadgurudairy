import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import ExcelRegister from './pages/ExcelRegister';
import SheetAllocation from './pages/SheetAllocation';
import QRCodeManagement from './pages/QRCodeManagement';
import Products from './pages/Products';
import Billing from './pages/Billing';
import WhatsAppBills from './pages/WhatsAppBills';
import Payments from './pages/Payments';
import Expenses from './pages/Expenses';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

const RootRedirect = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'staff') return <Navigate to="/get-milk" replace />;
  return <Navigate to="/dashboard" replace />;
};

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public route */}
            <Route path="/login" element={<Login />} />

            {/* Protected Routes inside shared Layout */}
            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/" element={<RootRedirect />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/customers" element={<Customers />} />
                <Route path="/get-milk" element={<ExcelRegister />} />
                <Route path="/excel-register" element={<ExcelRegister />} />
                <Route path="/sheet-allocation" element={<Navigate to="/settings?tab=allocation" replace />} />
                <Route path="/qr-management" element={<Navigate to="/settings?tab=qr" replace />} />
                <Route path="/products" element={<Products />} />
                <Route path="/billing" element={<Billing />} />
                <Route path="/whatsapp-bills" element={<WhatsAppBills />} />
                <Route path="/payments" element={<Payments />} />
                <Route path="/expenses" element={<Expenses />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
