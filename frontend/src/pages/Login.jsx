import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import DairyLogo from '../components/DairyLogo';
import { ShieldCheck, UserCheck, Globe, Lock, User, AlertCircle } from 'lucide-react';

const Login = () => {
  const [role, setRole] = useState('admin'); // 'admin' | 'staff'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { loginAdmin, loginStaff } = useAuth();
  const { lang, toggleLanguage } = useLanguage();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let res;
      if (role === 'admin') {
        res = await loginAdmin(username, password);
        if (res.success) {
          navigate('/dashboard');
        } else {
          setError(res.message || 'चुकीचे युझरनेम किंवा पासवर्ड (Invalid username or password)');
        }
      } else {
        res = await loginStaff(username, password);
        if (res.success) {
          navigate('/get-milk');
        } else {
          setError(res.message || 'चुकीचे युझरनेम किंवा पासवर्ड (Invalid username or password)');
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check backend connection.');
    } finally {
      setLoading(false);
    }
  };

  const autofillDemo = (type) => {
    if (type === 'admin') {
      setRole('admin');
      setUsername('admin');
      setPassword('admin123');
    } else if (type === 'vicky') {
      setRole('staff');
      setUsername('vicky');
      setPassword('vicky123');
    } else if (type === 'naman') {
      setRole('staff');
      setUsername('naman');
      setPassword('naman123');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-0 -left-40 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-0 -right-40 w-96 h-96 bg-emerald-600/20 rounded-full blur-3xl pointer-events-none"></div>

      {/* Top Language Toggle */}
      <div className="absolute top-4 right-4 z-10">
        <button
          onClick={toggleLanguage}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors"
        >
          <Globe className="w-3.5 h-3.5 text-emerald-400" />
          <span>{lang === 'mr' ? 'मराठी' : 'English'}</span>
        </button>
      </div>

      {/* Center Brand Header with Unified Logo */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center flex flex-col items-center">
        <DairyLogo size="xl" showText={true} textLight={true} className="mb-2 justify-center" />
        <p className="text-slate-300 text-xs font-medium mt-1">
          {lang === 'mr' ? 'दूध व्यवसाय ग्राहक व नोंदणी व्यवस्थापन प्रणाली' : 'Milk Dairy Business Management System'}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white/95 backdrop-blur-md py-8 px-6 sm:px-8 shadow-2xl rounded-2xl border border-slate-200">
          {/* Role selector tabs: Only Admin & Member (Vicky/Naman/Members) */}
          <div className="flex rounded-xl bg-slate-100 p-1 mb-6 gap-1">
            <button
              type="button"
              onClick={() => {
                setRole('admin');
                setError('');
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all ${
                role === 'admin'
                  ? 'bg-white text-blue-900 shadow-xs ring-1 ring-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>{lang === 'mr' ? 'व्यवस्थापक (Admin)' : 'Admin'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRole('staff');
                setError('');
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all ${
                role === 'staff'
                  ? 'bg-white text-emerald-900 shadow-xs ring-1 ring-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <span>{lang === 'mr' ? 'कर्मचारी (Vicky / Naman)' : 'Members (Vicky / Naman)'}</span>
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'mr' ? 'युझरनेम (Username)' : 'Username'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={role === 'admin' ? 'admin' : 'vicky or naman'}
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'mr' ? 'पासवर्ड (Password)' : 'Password'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <span>{lang === 'mr' ? 'लॉगिन करा' : 'Sign In'}</span>
              )}
            </button>
          </form>

          {/* Quick Demo Autofill Helper */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-[11px] text-center font-medium text-slate-500 mb-2.5">
              {lang === 'mr' ? 'खात्यासह त्वरित लॉगिन करा:' : 'Quick Sign-in:'}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => autofillDemo('admin')}
                className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-md transition-colors text-center"
              >
                🔑 Admin
              </button>
              <button
                type="button"
                onClick={() => autofillDemo('vicky')}
                className="py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-md transition-colors text-center"
              >
                👤 Vicky
              </button>
              <button
                type="button"
                onClick={() => autofillDemo('naman')}
                className="py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-md transition-colors text-center"
              >
                👤 Naman
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
