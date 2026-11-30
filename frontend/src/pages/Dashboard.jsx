import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import StatCard from '../components/StatCard';
import DairyLogo from '../components/DairyLogo';
import {
  Users,
  Milk,
  IndianRupee,
  TrendingUp,
  AlertCircle,
  TableProperties,
  MessageCircle,
  PlusCircle,
  ArrowRight,
  UserCheck,
  FileSpreadsheet,
  Receipt,
  Settings as SettingsIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

const Dashboard = () => {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports/dashboard');
      if (res.data.success) {
        setStats(res.data.stats);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-600 text-sm font-medium">डॅशबोर्ड लोड होत आहे...</p>
        </div>
      </div>
    );
  }

  const todayDelivery = stats?.todayDelivery || {};
  const monthlyDelivery = stats?.monthlyDelivery || {};

  const pieData = [
    { name: lang === 'mr' ? 'गायीचे दूध (Cow)' : 'Cow Milk', value: monthlyDelivery.cowLitres || 50, color: '#3b82f6' },
    { name: lang === 'mr' ? 'म्हशीचे दूध (Buffalo)' : 'Buffalo Milk', value: monthlyDelivery.buffaloLitres || 50, color: '#10b981' },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-2xl p-6 text-white shadow-md relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative z-10 flex items-center gap-4">
          <DairyLogo size="lg" showText={false} />
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              {lang === 'mr' ? 'सद्गुरू डेअरी व्यवस्थापन प्रणाली' : 'Sadguru Dairy Management'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              SADGURU DAIRY (सद्गुरू डेअरी)
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm max-w-xl">
              {lang === 'mr'
                ? 'दैनिक सकाळ-संध्याकाळ दूध वाटप, डायनॅमिक रजिस्टर्स, व्हॉट्सॲप बिलिंग आणि कर्मचारी व्यवस्थापन.'
                : 'Daily morning & evening milk delivery registers, WhatsApp billing & staff management.'}
            </p>
          </div>
        </div>

        {/* Quick Actions in Banner */}
        <div className="relative z-10 flex flex-wrap gap-2">
          <button
            onClick={() => navigate('/customers')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-slate-800 text-xs font-bold hover:bg-slate-100 transition-colors shadow-xs"
          >
            <PlusCircle className="w-4 h-4 text-blue-600" />
            <span>{t('addCustomer')}</span>
          </button>
          <button
            onClick={() => navigate('/get-milk')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors shadow-xs"
          >
            <TableProperties className="w-4 h-4" />
            <span>{lang === 'mr' ? 'Get Milk (नोंदणी)' : 'Get Milk'}</span>
          </button>
          <button
            onClick={() => navigate('/whatsapp-bills')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-green-500 text-white text-xs font-bold hover:bg-green-600 transition-colors shadow-xs"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t('navWhatsApp')}</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('todayTotalMilk')}
          value={`${todayDelivery.totalLitres || 0} L`}
          subtitle={`सकाळ: ${todayDelivery.morningLitres || 0} L | संध्‍याकाळ: ${todayDelivery.eveningLitres || 0} L`}
          icon={Milk}
          color="blue"
          onClick={() => navigate('/get-milk')}
        />

        <StatCard
          title={t('todaySales')}
          value={`₹${(todayDelivery.todaySales || 0).toLocaleString('en-IN')}`}
          subtitle={`दूध: ₹${todayDelivery.milkSales || 0} | इतर पदार्थ: ₹${todayDelivery.productSales || 0}`}
          icon={IndianRupee}
          color="emerald"
        />

        <StatCard
          title={t('monthlySales')}
          value={`₹${(monthlyDelivery.totalRevenue || 0).toLocaleString('en-IN')}`}
          subtitle={`एकूण संकलन: ${monthlyDelivery.totalLitres || 0} L`}
          icon={TrendingUp}
          color="indigo"
          onClick={() => navigate('/reports')}
        />

        <StatCard
          title={t('pendingPayments')}
          value={`₹${(monthlyDelivery.pendingPayments || 0).toLocaleString('en-IN')}`}
          subtitle={`${stats?.pendingBillsCount || 0} प्रलंबित बिले`}
          icon={AlertCircle}
          color="rose"
          onClick={() => navigate('/whatsapp-bills')}
        />
      </div>

      {/* New Stats Row: Dynamic Sheets, Staff Members, Active Customers, Total Payments */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div
          onClick={() => navigate('/get-milk')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs cursor-pointer hover:border-blue-400 transition"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-semibold">{lang === 'mr' ? 'सक्रिय रजिस्टर्स' : 'Active Sheets'}</p>
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-xl font-bold text-slate-800 mt-1">
            {stats?.activeSheetsCount || 0}{' '}
            <span className="text-xs text-slate-400 font-normal">
              (स: {stats?.morningSheetCount || 0} | सं: {stats?.eveningSheetCount || 0})
            </span>
          </p>
        </div>

        <div
          onClick={() => navigate('/settings')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs cursor-pointer hover:border-emerald-400 transition"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-semibold">{lang === 'mr' ? 'कर्मचारी (Members)' : 'Active Staff'}</p>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold text-emerald-700 mt-1">
            {stats?.totalActiveMembers || 0}{' '}
            <span className="text-xs text-slate-400 font-normal">सक्रिय (Vicky, Naman...)</span>
          </p>
        </div>

        <div
          onClick={() => navigate('/customers')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs cursor-pointer hover:border-indigo-400 transition"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-semibold">{t('activeCustomers')}</p>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-xl font-bold text-slate-800 mt-1">
            {stats?.activeCustomers || 0}{' '}
            <span className="text-xs text-slate-400 font-normal">/ {stats?.totalCustomers || 0}</span>
          </p>
        </div>

        <div
          onClick={() => navigate('/payments')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs cursor-pointer hover:border-amber-400 transition"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-semibold">{lang === 'mr' ? 'प्राप्त देयके (Payments)' : 'Total Received'}</p>
            <Receipt className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl font-bold text-amber-700 mt-1">
            ₹{(stats?.totalPayments || 0).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Milk Trend Area Chart */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-base">
                {lang === 'mr' ? 'मागील ७ दिवसांचे दूध संकलन (लिटर)' : 'Last 7 Days Milk Collection (L)'}
              </h3>
              <p className="text-xs text-slate-500">सकाळ व संध्याकाळ दैनंदिन वाटप प्रमाण</p>
            </div>
            <button
              onClick={() => navigate('/get-milk')}
              className="text-xs text-blue-600 font-semibold hover:underline flex items-center gap-1"
            >
              <span>{t('view')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats?.dailyTrend || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="morningGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="eveningGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff' }}
                  labelStyle={{ color: '#94a3b8', fontSize: '11px', fontWeight: 'bold' }}
                />
                <Area
                  type="monotone"
                  dataKey="morning"
                  name={lang === 'mr' ? 'सकाळ (Morning)' : 'Morning'}
                  stroke="#f59e0b"
                  fillOpacity={1}
                  fill="url(#morningGrad)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="evening"
                  name={lang === 'mr' ? 'संध्याकाळ (Evening)' : 'Evening'}
                  stroke="#2563eb"
                  fillOpacity={1}
                  fill="url(#eveningGrad)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Milk Type Split Pie Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-slate-800 text-base mb-1">
              {lang === 'mr' ? 'दूध प्रकार वर्गीकरण' : 'Milk Type Distribution'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">गाय (G) विरूद्ध म्हैस (M)</p>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36} iconSize={10} wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-around text-center text-xs">
            <div>
              <p className="text-slate-500 font-medium">{lang === 'mr' ? 'गायीचे दूध' : 'Cow Milk'}</p>
              <p className="font-bold text-blue-600 text-base">{monthlyDelivery.cowLitres || 0} L</p>
            </div>
            <div className="w-px h-8 bg-slate-200"></div>
            <div>
              <p className="text-slate-500 font-medium">{lang === 'mr' ? 'म्हशीचे दूध' : 'Buffalo Milk'}</p>
              <p className="font-bold text-emerald-600 text-base">{monthlyDelivery.buffaloLitres || 0} L</p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          onClick={() => navigate('/get-milk')}
          className="bg-white p-5 rounded-xl border border-slate-200 hover:border-blue-400 hover:shadow-md cursor-pointer transition-all flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
            <TableProperties className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-bold text-slate-800 text-sm">
              {lang === 'mr' ? 'Get Milk (दूध संकलन नोंदवही)' : 'Get Milk Register'}
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'mr' ? 'डायनॅमिक सीट्स, सकाळ-संध्याकाळ १ ते ३१ तारखेचे रजिस्टर' : 'Dynamic morning & evening sheets with day 1-31 grid'}
            </p>
          </div>
        </div>

        <div
          onClick={() => navigate('/whatsapp-bills')}
          className="bg-white p-5 rounded-xl border border-slate-200 hover:border-green-400 hover:shadow-md cursor-pointer transition-all flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-xl bg-green-100 text-green-600 flex items-center justify-center flex-shrink-0">
            <MessageCircle className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-bold text-slate-800 text-sm">
              {lang === 'mr' ? '१-क्लिक व्हॉट्सॲप बिलिंग' : '1-Click WhatsApp Bills'}
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'mr' ? 'सद्गुरू डेअरी ब्रँडेड PDF बिल व QR कोड थेट पाठवा' : 'Send branded PDF bill with QR code directly'}
            </p>
          </div>
        </div>

        <div
          onClick={() => navigate('/settings')}
          className="bg-white p-5 rounded-xl border border-slate-200 hover:border-purple-400 hover:shadow-md cursor-pointer transition-all flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center flex-shrink-0">
            <SettingsIcon className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-bold text-slate-800 text-sm">
              {lang === 'mr' ? 'कर्मचारी व लॉगिन व्यवस्थापन' : 'Member & Login Management'}
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'mr' ? 'नवीन कर्मचारी तयार करा, पासवर्ड बदला, शीट वाटप करा' : 'Manage Vicky, Naman accounts, reset passwords'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
