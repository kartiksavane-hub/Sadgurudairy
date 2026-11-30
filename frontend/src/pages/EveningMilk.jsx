import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { Moon, Calendar, Save, CheckCircle, Search, RefreshCw, Plus } from 'lucide-react';
import AddExtraMilkModal from '../components/AddExtraMilkModal';
import AddDailyProductModal from '../components/AddDailyProductModal';

const EveningMilk = () => {
  const { t, lang } = useLanguage();
  const todayIso = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [search, setSearch] = useState('');

  const [showExtraMilkModal, setShowExtraMilkModal] = useState(false);
  const [showAddProductModal, setShowAddProductModal] = useState(false);

  const fetchDailyEntries = async () => {
    try {
      setLoading(true);
      const res = await api.get('/milk/daily', {
        params: {
          date: selectedDate,
          session: 'evening',
        },
      });
      if (res.data.success) {
        setEntries(res.data.entries);
      }
    } catch (err) {
      console.error('Error fetching evening entries:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDailyEntries();
  }, [selectedDate]);

  const updateEntryQty = (customerId, qtyStr) => {
    const qty = parseFloat(qtyStr) || 0;
    setEntries((prev) =>
      prev.map((e) => {
        if (e.customerId === customerId) {
          return {
            ...e,
            quantity: qty,
            amount: qty * e.milkRate,
            status: qty > 0 ? 'delivered' : 'absent',
          };
        }
        return e;
      })
    );
  };

  const setEntryStatus = (customerId, status) => {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.customerId === customerId) {
          const qty = status === 'delivered' ? e.defaultQuantity : 0;
          return {
            ...e,
            status,
            quantity: qty,
            amount: qty * e.milkRate,
          };
        }
        return e;
      })
    );
  };

  const handleSaveBatch = async () => {
    try {
      setSaving(true);
      const payload = {
        date: selectedDate,
        session: 'evening',
        entries: entries.map((e) => ({
          customer: e.customer._id,
          customerIdRef: e.customer._id,
          customerId: e.customerId,
          quantity: e.status === 'absent' || e.status === 'holiday' ? 0 : e.quantity,
          rate: e.milkRate,
          milkType: e.milkType,
          status: e.status,
        })),
      };

      const res = await api.post('/milk/daily-batch', payload);
      if (res.data.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      alert('Error saving entries: ' + (err.response?.data?.message || err.message));
    } finally {
      setSaving(false);
    }
  };

  const filteredEntries = entries.filter((e) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      String(e.customerId).includes(q) ||
      (e.name && e.name.toLowerCase().includes(q)) ||
      (e.marathiName && e.marathiName.toLowerCase().includes(q))
    );
  });

  const totalLitres = entries.reduce(
    (sum, e) => sum + (e.status === 'delivered' ? e.quantity : 0),
    0
  );
  const totalAmount = entries.reduce(
    (sum, e) => sum + (e.status === 'delivered' ? e.amount : 0),
    0
  );

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Moon className="w-5 h-5 text-blue-600" />
            <span>{lang === 'mr' ? 'संध्याकाळचे दूध वाटप (Evening Milk)' : 'Evening Milk Delivery'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            संध्याकाळ सत्राचे दैनिक ग्राहक-निहाय दूध वितरण नोंदी (EVENING MILK)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowExtraMilkModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
            title="विशिष्ट तारखेसाठी जादा दूध नोंदवा"
          >
            <Plus className="w-4 h-4" />
            <span>+ जादा दूध</span>
          </button>

          <button
            onClick={() => setShowAddProductModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
            title="पनीर, तूप, दही इत्यादी उत्पादने जोडा"
          >
            <Plus className="w-4 h-4" />
            <span>+ इतर उत्पादने</span>
          </button>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5">
            <Calendar className="w-4 h-4 text-slate-500" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none"
            />
          </div>

          <button
            onClick={handleSaveBatch}
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-sm transition-all"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saveSuccess ? 'जतन झाले!' : 'जतन करा (Save)'}</span>
          </button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-xs text-slate-500 font-semibold">एकूण ग्राहक</p>
          <p className="text-xl font-bold text-slate-800 mt-1">{entries.length}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-xs text-slate-500 font-semibold">संध्याकाळ एकूण लिटर</p>
          <p className="text-xl font-bold text-blue-600 mt-1">{totalLitres.toFixed(1)} L</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-xs text-slate-500 font-semibold">संध्याकाळ एकूण रक्कम</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">₹{totalAmount.toLocaleString('en-IN')}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-xs text-slate-500 font-semibold">वाटप स्थिती</p>
          <p className="text-sm font-bold text-blue-600 mt-1">
            {entries.filter((e) => e.status === 'delivered').length} दिले / {entries.filter((e) => e.status === 'absent').length} बंद
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ग्राहक शोधा (नाव / क्र.)..."
          className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
        />
      </div>

      {/* Entries Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-3 px-3 w-16 text-center">{t('srNo')}</th>
                <th className="py-3 px-4">{t('name')}</th>
                <th className="py-3 px-3 text-center">{t('milkType')}</th>
                <th className="py-3 px-3 text-right">{t('rate')}</th>
                <th className="py-3 px-3 text-center w-32">प्रमाण (Litre)</th>
                <th className="py-3 px-3 text-right">रक्कम (₹)</th>
                <th className="py-3 px-4 text-center">स्थिती (Status)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p>संध्याकाळचे रेकॉर्ड लोड होत आहेत...</p>
                  </td>
                </tr>
              ) : filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-400">
                    कोणतेही ग्राहक सापडले नाहीत
                  </td>
                </tr>
              ) : (
                filteredEntries.map((e) => (
                  <tr key={e.customerId} className="hover:bg-blue-50/20">
                    <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                      #{e.customerId}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800">
                      {e.marathiName || e.name}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          e.milkType === 'M' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {e.milkType === 'M' ? 'म्हैस' : 'गाय'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium">₹{e.milkRate}</td>
                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="number"
                        step="0.25"
                        value={e.quantity}
                        onChange={(ev) => updateEntryQty(e.customerId, ev.target.value)}
                        className="w-20 px-2 py-1 text-center font-bold border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                      ₹{e.amount}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <div className="flex justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEntryStatus(e.customerId, 'delivered')}
                          className={`px-2 py-1 rounded-md text-[11px] font-bold ${
                            e.status === 'delivered'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          दूध दिले
                        </button>
                        <button
                          type="button"
                          onClick={() => setEntryStatus(e.customerId, 'absent')}
                          className={`px-2 py-1 rounded-md text-[11px] font-semibold ${
                            e.status === 'absent'
                              ? 'bg-rose-600 text-white'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          बंद
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Extra Milk Modal */}
      <AddExtraMilkModal
        isOpen={showExtraMilkModal}
        onClose={() => setShowExtraMilkModal(false)}
        initialDate={selectedDate}
        onSaved={() => {
          fetchDailyEntries();
        }}
      />

      {/* Add Daily Products Modal */}
      <AddDailyProductModal
        isOpen={showAddProductModal}
        onClose={() => setShowAddProductModal(false)}
        initialDate={selectedDate}
        onSaved={() => {
          fetchDailyEntries();
        }}
      />
    </div>
  );
};

export default EveningMilk;
