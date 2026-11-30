import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import Modal from '../components/Modal';
import { CreditCard, Plus, Trash2, Calendar, IndianRupee, Search, CheckCircle } from 'lucide-react';

const Payments = () => {
  const { lang } = useLanguage();
  const [payments, setPayments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    customerId: '',
    amount: '',
    paymentMode: 'cash',
    referenceNumber: '',
    notes: '',
  });

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const [resPay, resCust, resSum] = await Promise.all([
        api.get('/payments'),
        api.get('/customers?status=active'),
        api.get('/payments/summary'),
      ]);
      if (resPay.data.success) setPayments(resPay.data.payments);
      if (resCust.data.success) setCustomers(resCust.data.customers);
      if (resSum.data.success) setSummary(resSum.data);
    } catch (err) {
      console.error('Error fetching payments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const handleOpenAdd = () => {
    setPaymentForm({
      customerId: customers.length > 0 ? customers[0]._id : '',
      amount: '',
      paymentMode: 'cash',
      referenceNumber: '',
      notes: '',
    });
    setIsModalOpen(true);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      await api.post('/payments', paymentForm);
      setIsModalOpen(false);
      fetchPayments();
      alert('पेमेंट यशस्वीरित्या जमा करण्यात आले!');
    } catch (err) {
      alert(err.response?.data?.message || 'Error recording payment');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('तुम्हाला नक्की ही पावती हटवायची आहे का?')) {
      try {
        await api.delete(`/payments/${id}`);
        fetchPayments();
      } catch (err) {
        alert(err.response?.data?.message || 'Error deleting payment');
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-emerald-600" />
            <span>{lang === 'mr' ? 'पेमेंट व वसुली नोंदणी' : 'Payments & Collections'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            ग्राहकांकडून आलेली रोख रक्कम, गुगल पे, फोनपे किंवा बँक जमा नोंदी
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>नवीन पेमेंट जमा करा</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-emerald-600 shadow-2xs">
          <p className="text-xs text-slate-500 font-semibold">आजची एकूण वसुली (Today)</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            ₹{(summary?.todayTotal || 0).toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">{summary?.todayCount || 0} पावत्या</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-blue-600 shadow-2xs">
          <p className="text-xs text-slate-500 font-semibold">या महिन्याची एकूण वसुली</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">
            ₹{(summary?.monthTotal || 0).toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">{summary?.monthCount || 0} पावत्या</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-indigo-600 shadow-2xs">
          <p className="text-xs text-slate-500 font-semibold">पेमेंट प्रकार विभागणी</p>
          <div className="flex gap-3 text-xs mt-2 font-bold">
            <span className="text-slate-700">रोख: ₹{summary?.modeBreakdown?.cash || 0}</span>
            <span className="text-emerald-700">UPI: ₹{summary?.modeBreakdown?.upi || 0}</span>
          </div>
        </div>
      </div>

      {/* Payments History Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <h3 className="font-bold text-sm text-slate-800">जमा पावती इतिहास (Payment History)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">पावती क्र.</th>
                <th className="py-3 px-4">दिनांक</th>
                <th className="py-3 px-4">ग्राहक नाव</th>
                <th className="py-3 px-3 text-right">जमा रक्कम</th>
                <th className="py-3 px-3 text-center">प्रकार (Mode)</th>
                <th className="py-3 px-4">संदर्भ / UPI Txn ID</th>
                <th className="py-3 px-4">नोंद घेणारा</th>
                <th className="py-3 px-3 text-center">कृती</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p>पेमेंट नोंदी लोड होत आहेत...</p>
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-slate-400">
                    कोणत्याही पेमेंट नोंदी नाहीत
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-700 text-xs">
                      {p.paymentNumber}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {new Date(p.paymentDate).toLocaleDateString('mr-IN')}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800">
                      {p.customerName} (#{p.customerId})
                    </td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-emerald-700">
                      ₹{p.amount}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 uppercase">
                        {p.paymentMode}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500">
                      {p.referenceNumber || '-'}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">{p.recordedBy}</td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => handleDelete(p._id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete receipt"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="ग्राहक पेमेंट जमा करा (Record Payment)"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ग्राहक निवडा (Customer) *
            </label>
            <select
              required
              value={paymentForm.customerId}
              onChange={(e) => setPaymentForm({ ...paymentForm, customerId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            >
              <option value="">-- ग्राहक निवडा --</option>
              {customers.map((c) => (
                <option key={c._id} value={c._id}>
                  #{c.customerId} - {c.marathiName || c.name} (बाकी: ₹{c.previousBalance || 0})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                जमा रक्कम (Amount ₹) *
              </label>
              <input
                type="number"
                step="1"
                min="1"
                required
                value={paymentForm.amount}
                onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                placeholder="500"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                पेमेंट प्रकार *
              </label>
              <select
                value={paymentForm.paymentMode}
                onChange={(e) => setPaymentForm({ ...paymentForm, paymentMode: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value="cash">रोख (Cash)</option>
                <option value="upi">UPI / GPay / PhonePe</option>
                <option value="bank_transfer">बँक ट्रान्सफर (NEFT/IMPS)</option>
                <option value="cheque">धनादेश (Cheque)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              UPI ट्रॅन्झॅक्शन आयडी किंवा संदर्भ क्र.
            </label>
            <input
              type="text"
              value={paymentForm.referenceNumber}
              onChange={(e) => setPaymentForm({ ...paymentForm, referenceNumber: e.target.value })}
              placeholder="उदा. UPI-12345678"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              टीप / शेरा (Notes)
            </label>
            <input
              type="text"
              value={paymentForm.notes}
              onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
              placeholder="महिन्याचा भरणा किंवा आगाऊ"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              रद्द करा
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm"
            >
              पावती जमा करा
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Payments;
