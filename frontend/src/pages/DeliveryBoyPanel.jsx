import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  Bike,
  Sun,
  Moon,
  Calendar,
  Check,
  X,
  Plus,
  Minus,
  Save,
  Send,
  Wifi,
  WifiOff,
  Milk,
  CheckCircle2,
  Clock,
  Sparkles,
  RefreshCw,
} from 'lucide-react';

const DeliveryBoyPanel = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();

  const todayIso = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [session, setSession] = useState('morning'); // 'morning' | 'evening'

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);

  // Monitor online / offline network status
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncOfflineEntries();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const fetchMyCustomers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/delivery-boys/my-customers', {
        params: {
          date: selectedDate,
          session,
        },
      });
      if (res.data.success) {
        setCustomers(res.data.customers);
      }
    } catch (err) {
      console.error('Error fetching customers:', err);
      // Fallback to local storage if offline
      const cached = localStorage.getItem(`cache_cust_${session}`);
      if (cached) {
        setCustomers(JSON.parse(cached));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyCustomers();
  }, [selectedDate, session]);

  // Sync offline queue if connection restored
  const syncOfflineEntries = async () => {
    const queue = JSON.parse(localStorage.getItem('offline_milk_queue') || '[]');
    if (queue.length > 0) {
      try {
        for (const item of queue) {
          await api.post('/milk/daily-batch', item);
        }
        localStorage.removeItem('offline_milk_queue');
        alert('ऑफलाईन नोंदी सर्व्हरवर यशस्वीरित्या सिंक झाल्या! (Offline entries synchronized)');
      } catch (err) {
        console.error('Failed to sync offline queue:', err);
      }
    }
  };

  // Quick modify quantity
  const updateQty = (id, delta) => {
    setCustomers((prev) =>
      prev.map((c) => {
        if (c._id === id) {
          const current = parseFloat(c.deliveredQuantity) || 0;
          const next = Math.max(0, Number((current + delta).toFixed(2)));
          return {
            ...c,
            deliveredQuantity: next,
            status: next > 0 ? 'delivered' : 'absent',
          };
        }
        return c;
      })
    );
  };

  // Mark 1-tap Status
  const setStatus = (id, newStatus) => {
    setCustomers((prev) =>
      prev.map((c) => {
        if (c._id === id) {
          return {
            ...c,
            status: newStatus,
            deliveredQuantity: newStatus === 'delivered' ? (c.defaultQuantity || 1.0) : 0,
          };
        }
        return c;
      })
    );
  };

  // Quick mark all pending as delivered
  const handleMarkAllDelivered = () => {
    setCustomers((prev) =>
      prev.map((c) => ({
        ...c,
        status: 'delivered',
        deliveredQuantity: c.defaultQuantity || 1.0,
      }))
    );
  };

  // Save all current entries
  const handleSaveAll = async () => {
    setSaving(true);
    setSaveSuccess(false);

    const payload = {
      date: selectedDate,
      session,
      entries: customers.map((c) => ({
        customer: c._id,
        customerIdRef: c._id,
        customerId: c.customerId,
        quantity: c.status === 'absent' || c.status === 'holiday' ? 0 : parseFloat(c.deliveredQuantity) || 0,
        rate: c.milkRate || 60,
        milkType: c.milkType || 'G',
        status: c.status || 'delivered',
      })),
    };

    if (navigator.onLine) {
      try {
        await api.post('/milk/daily-batch', payload);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      } catch (err) {
        alert('Error saving entries: ' + (err.response?.data?.message || err.message));
      } finally {
        setSaving(false);
      }
    } else {
      // Store in offline queue
      const queue = JSON.parse(localStorage.getItem('offline_milk_queue') || '[]');
      queue.push(payload);
      localStorage.setItem('offline_milk_queue', JSON.stringify(queue));
      setSaving(false);
      setSaveSuccess(true);
      alert('इंटरनेट उपलब्ध नाही. नोंदी ऑफलाईन साठवण्यात आल्या आहेत (Saved locally offline).');
    }
  };

  // Submit Daily Report
  const handleSubmitReport = () => {
    handleSaveAll();
    setReportSubmitted(true);
  };

  // Calculations for stats banner
  const completedCount = customers.filter((c) => c.status === 'delivered').length;
  const absentCount = customers.filter((c) => c.status === 'absent' || c.status === 'holiday').length;
  const pendingCount = customers.filter((c) => c.status === 'pending').length;
  const totalLitres = customers.reduce(
    (sum, c) => sum + (c.status === 'delivered' ? parseFloat(c.deliveredQuantity) || 0 : 0),
    0
  );

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-16">
      {/* Rider Header Bar */}
      <div className="bg-gradient-to-r from-slate-900 to-blue-900 rounded-2xl p-4 sm:p-5 text-white shadow-lg flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
            <Bike className="w-7 h-7" />
          </div>
          <div>
            <h1 className="font-extrabold text-base sm:text-lg tracking-tight">
              {user?.name || 'डिलिव्हरी पार्टनर'}
            </h1>
            <p className="text-xs text-emerald-300 font-medium">
              {user?.assignedArea || 'दैनिक दूध वितरण पॅनल'}
            </p>
          </div>
        </div>

        {/* Online / Offline status badge */}
        <div
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
            isOnline ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
          }`}
        >
          {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          <span>{isOnline ? 'Online' : 'Offline'}</span>
        </div>
      </div>

      {/* Date & Session Selector - Touch friendly */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex gap-2">
          {/* Session toggle buttons */}
          <button
            type="button"
            onClick={() => setSession('morning')}
            className={`flex-1 py-3 px-4 rounded-xl flex items-center justify-center gap-2 font-bold text-sm sm:text-base transition-all ${
              session === 'morning'
                ? 'bg-amber-500 text-white shadow-md shadow-amber-500/25 ring-2 ring-amber-400'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Sun className="w-5 h-5" />
            <span>सकाळ (Morning)</span>
          </button>

          <button
            type="button"
            onClick={() => setSession('evening')}
            className={`flex-1 py-3 px-4 rounded-xl flex items-center justify-center gap-2 font-bold text-sm sm:text-base transition-all ${
              session === 'evening'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25 ring-2 ring-blue-500'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Moon className="w-5 h-5" />
            <span>संध्याकाळ (Evening)</span>
          </button>
        </div>

        {/* Date input */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Calendar className="w-4 h-4 text-blue-600" />
            <span>दिनांक निवडा:</span>
          </div>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Summary KPI Pills */}
      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] text-slate-500 font-semibold">एकूण ग्राहक</p>
          <p className="text-base font-bold text-slate-800">{customers.length}</p>
        </div>
        <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] text-emerald-600 font-semibold">दूध दिले</p>
          <p className="text-base font-bold text-emerald-700">{completedCount}</p>
        </div>
        <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] text-amber-600 font-semibold">प्रलंबित</p>
          <p className="text-base font-bold text-amber-600">{pendingCount}</p>
        </div>
        <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] text-blue-600 font-semibold">एकूण दूध</p>
          <p className="text-base font-bold text-blue-700">{totalLitres.toFixed(1)} L</p>
        </div>
      </div>

      {/* Quick Mark All Button */}
      <div className="flex justify-between items-center px-1">
        <p className="text-xs font-bold text-slate-600">
          ग्राहक यादी ({customers.length})
        </p>
        <button
          onClick={handleMarkAllDelivered}
          className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>सर्वांना १-क्लिक वाटप करा</span>
        </button>
      </div>

      {/* Customer Delivery Cards List */}
      <div className="space-y-3">
        {loading ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-slate-200">
            <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-xs text-slate-500">ग्राहक यादी लोड होत आहे...</p>
          </div>
        ) : customers.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-slate-400">
            कोणतेही ग्राहक नियुक्त नाहीत
          </div>
        ) : (
          customers.map((cust) => {
            const isDelivered = cust.status === 'delivered';
            const isAbsent = cust.status === 'absent';
            const isHoliday = cust.status === 'holiday';

            return (
              <div
                key={cust._id}
                className={`bg-white rounded-2xl p-4 border transition-all ${
                  isDelivered
                    ? 'border-emerald-300 shadow-xs ring-1 ring-emerald-200'
                    : isAbsent || isHoliday
                    ? 'border-rose-200 bg-rose-50/20'
                    : 'border-slate-200 shadow-2xs'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  {/* Left: Customer Info */}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-md bg-slate-800 text-white font-bold text-xs flex items-center justify-center">
                        {cust.customerId}
                      </span>
                      <h3 className="font-extrabold text-base text-slate-900">
                        {cust.marathiName || cust.name}
                      </h3>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          cust.milkType === 'M'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {cust.milkType === 'M' ? 'म्हैस' : 'गाय'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 mt-1">
                      दर: ₹{cust.milkRate}/L | नियमित कोटा: {cust.defaultQuantity || 1}L
                    </p>
                    {cust.address && (
                      <p className="text-[11px] text-slate-400 truncate max-w-xs">{cust.address}</p>
                    )}
                  </div>

                  {/* Quantity Stepper with large buttons */}
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => updateQty(cust._id, -0.5)}
                      className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold flex items-center justify-center active:scale-95 shadow-2xs"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <span className="w-12 text-center font-extrabold text-base text-slate-900 font-mono">
                      {cust.deliveredQuantity || 0}
                      <span className="text-[10px] font-normal text-slate-400 ml-0.5">L</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => updateQty(cust._id, 0.5)}
                      className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center active:scale-95 shadow-2xs"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Status action buttons */}
                <div className="flex gap-2 mt-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setStatus(cust._id, 'delivered')}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      isDelivered
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    <span>दूध दिले ({cust.defaultQuantity || 1}L)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatus(cust._id, 'absent')}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isAbsent
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                    }`}
                  >
                    <span>बंद (Absent)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatus(cust._id, 'holiday')}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isHoliday
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                    }`}
                  >
                    <span>सुट्टी</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Sticky Bottom Actions Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 p-3 sm:p-4 shadow-xl">
        <div className="max-w-3xl mx-auto flex gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
          >
            {saving ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : saveSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{saveSuccess ? 'जतन झाले! (Saved)' : 'नोंदी जतन करा (Save All)'}</span>
          </button>

          <button
            type="button"
            onClick={handleSubmitReport}
            className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>दैनिक अहवाल सादर करा</span>
          </button>
        </div>
      </div>

      {/* Confirmation Modal for Report Submission */}
      <Modal
        isOpen={reportSubmitted}
        onClose={() => setReportSubmitted(false)}
        title="दैनिक अहवाल सादर झाला"
      >
        <div className="text-center py-4 space-y-3">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h3 className="text-lg font-bold text-slate-800">
            {session === 'morning' ? 'सकाळच्या' : 'संध्याकाळच्या'} सत्राचा अहवाल सेव्ह झाला!
          </h3>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-600 text-left space-y-1.5 max-w-sm mx-auto">
            <p>• दिनांक: {selectedDate}</p>
            <p>• सत्र: {session === 'morning' ? 'सकाळ' : 'संध्याकाळ'}</p>
            <p>• एकूण दूध वाटप: <span className="font-bold text-blue-700">{totalLitres.toFixed(1)} L</span></p>
            <p>• यशस्वी वाटप ग्राहक: <span className="font-bold text-emerald-700">{completedCount}</span></p>
            <p>• बंद / सुट्टी: <span className="font-bold text-rose-700">{absentCount}</span></p>
          </div>
          <button
            type="button"
            onClick={() => setReportSubmitted(false)}
            className="mt-2 w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm"
          >
            ठीक आहे (OK)
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default DeliveryBoyPanel;
