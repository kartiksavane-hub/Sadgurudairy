import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import Modal from '../components/Modal';
import { TrendingDown, Plus, Trash2, Calendar, IndianRupee, Tag } from 'lucide-react';

const Expenses = () => {
  const { lang } = useLanguage();
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    title: '',
    category: 'Other Expenses',
    amount: '',
    expenseDate: new Date().toISOString().split('T')[0],
    paymentMode: 'cash',
    paidTo: '',
    notes: '',
  });

  const categories = [
    'Milk Purchase',
    'Transportation',
    'Electricity',
    'Employee Salary',
    'Packaging',
    'Equipment & Maintenance',
    'Feed & Veterinary',
    'Rent',
    'Other Expenses',
  ];

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      const [resExp, resSum] = await Promise.all([
        api.get('/expenses'),
        api.get('/expenses/summary'),
      ]);
      if (resExp.data.success) setExpenses(resExp.data.expenses);
      if (resSum.data.success) setSummary(resSum.data);
    } catch (err) {
      console.error('Error fetching expenses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, []);

  const handleOpenAdd = () => {
    setExpenseForm({
      title: '',
      category: 'Transportation',
      amount: '',
      expenseDate: new Date().toISOString().split('T')[0],
      paymentMode: 'cash',
      paidTo: '',
      notes: '',
    });
    setIsModalOpen(true);
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    try {
      await api.post('/expenses', expenseForm);
      setIsModalOpen(false);
      fetchExpenses();
      alert('खर्च नोंद यशस्वी!');
    } catch (err) {
      alert(err.response?.data?.message || 'Error recording expense');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('तुम्हाला नक्की ही खर्च नोंद हटवायची आहे का?')) {
      try {
        await api.delete(`/expenses/${id}`);
        fetchExpenses();
      } catch (err) {
        alert(err.response?.data?.message || 'Error deleting expense');
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <TrendingDown className="w-5 h-5 text-rose-600" />
            <span>{lang === 'mr' ? 'व्यवसाय खर्च नोंदणी' : 'Business Expenses'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            दूध खरेदी, वाहतूक, पगार, वीज बिल व इतर दैनंदिन खर्च
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>नवीन खर्च जोडा</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-rose-600 shadow-2xs">
          <p className="text-xs text-slate-500 font-semibold">या महिन्याचा एकूण खर्च</p>
          <p className="text-2xl font-bold text-rose-600 mt-1">
            ₹{(summary?.monthTotal || 0).toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">{summary?.count || 0} नोंदी</p>
        </div>
      </div>

      {/* Expenses History Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <h3 className="font-bold text-sm text-slate-800">खर्च तपशील इतिहास (Expense Ledger)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">दिनांक</th>
                <th className="py-3 px-4">खर्चाचे शीर्षक (Title)</th>
                <th className="py-3 px-3">श्रेणी (Category)</th>
                <th className="py-3 px-3 text-right">रक्कम</th>
                <th className="py-3 px-3 text-center">प्रकार (Mode)</th>
                <th className="py-3 px-4">कोणाला दिले (Paid To)</th>
                <th className="py-3 px-3 text-center">कृती</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p>खर्च लोड होत आहेत...</p>
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-400">
                    कोणत्याही खर्चाच्या नोंदी नाहीत
                  </td>
                </tr>
              ) : (
                expenses.map((exp) => (
                  <tr key={exp._id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 text-slate-600">
                      {new Date(exp.expenseDate).toLocaleDateString('mr-IN')}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-slate-800">{exp.title}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-800">
                        {exp.category}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-rose-700">
                      ₹{exp.amount}
                    </td>
                    <td className="py-2.5 px-3 text-center uppercase text-xs font-mono text-slate-600">
                      {exp.paymentMode}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{exp.paidTo || '-'}</td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => handleDelete(exp._id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete expense"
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

      {/* Record Expense Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="नवीन व्यवसाय खर्च जोडा (Add Expense)"
      >
        <form onSubmit={handleSaveExpense} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              खर्चाचे शीर्षक (Expense Title) *
            </label>
            <input
              type="text"
              required
              value={expenseForm.title}
              onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
              placeholder="उदा. गाडीचे डिझेल / वीज बिल / पॅकिंग साहित्य"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-rose-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                खर्च श्रेणी (Category) *
              </label>
              <select
                value={expenseForm.category}
                onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-rose-500 focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                रक्कम (Amount ₹) *
              </label>
              <input
                type="number"
                min="1"
                required
                value={expenseForm.amount}
                onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                placeholder="500"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                तारीख (Date)
              </label>
              <input
                type="date"
                value={expenseForm.expenseDate}
                onChange={(e) => setExpenseForm({ ...expenseForm, expenseDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                पेमेंट प्रकार
              </label>
              <select
                value={expenseForm.paymentMode}
                onChange={(e) => setExpenseForm({ ...expenseForm, paymentMode: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-rose-500 focus:outline-none"
              >
                <option value="cash">रोख (Cash)</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">बँक ट्रान्सफर</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              कोणाला दिले (Paid To)
            </label>
            <input
              type="text"
              value={expenseForm.paidTo}
              onChange={(e) => setExpenseForm({ ...expenseForm, paidTo: e.target.value })}
              placeholder="व्यक्ती किंवा दुकानाचे नाव"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-rose-500 focus:outline-none"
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
              className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-sm"
            >
              खर्च सेव्ह करा
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Expenses;
