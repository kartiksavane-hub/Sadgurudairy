import React, { useState, useEffect } from 'react';
import api from '../api/client';
import Modal from './Modal';
import { Plus, Milk, Calendar, Clock, DollarSign, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';

const AddExtraMilkModal = ({ isOpen, onClose, onSaved, initialCustomerId = null, initialDate = null }) => {
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const todayIso = new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    customerId: initialCustomerId || '',
    date: initialDate || todayIso,
    session: 'morning',
    milkType: 'M', // default to buffalo if cow customer or vice versa
    quantity: 1,
    rate: 75,
    notes: '',
  });

  // Fetch active customers
  useEffect(() => {
    if (isOpen) {
      setError(null);
      fetchCustomers();
    }
  }, [isOpen]);

  const fetchCustomers = async () => {
    try {
      setLoadingCustomers(true);
      const res = await api.get('/customers');
      if (res.data.success) {
        const active = (res.data.customers || []).filter((c) => c.status === 'active');
        setCustomers(active);

        // Pre-select customer if provided or default to first
        const selectedId = initialCustomerId || (active.length > 0 ? active[0]._id : '');
        if (selectedId) {
          const cust = active.find((c) => c._id === selectedId);
          handleCustomerChange(selectedId, cust);
        }
      }
    } catch (err) {
      console.error('Failed to fetch customers:', err);
    } finally {
      setLoadingCustomers(false);
    }
  };

  const handleCustomerChange = (cId, customerObj = null) => {
    const cust = customerObj || customers.find((c) => c._id === cId);
    if (!cust) return;

    // By default, if customer is Cow regular, offer Buffalo extra milk, and vice versa!
    const targetType = cust.milkType === 'G' ? 'M' : 'G';
    const applicableRate = targetType === 'M' ? (cust.buffaloMilkRate || 75) : (cust.milkRate || 60);

    setFormData((prev) => ({
      ...prev,
      customerId: cId,
      milkType: targetType,
      rate: applicableRate,
    }));
  };

  const handleMilkTypeChange = (type) => {
    const cust = customers.find((c) => c._id === formData.customerId);
    const applicableRate = type === 'M'
      ? (cust?.buffaloMilkRate || 75)
      : (cust?.milkRate || 60);

    setFormData((prev) => ({
      ...prev,
      milkType: type,
      rate: applicableRate,
    }));
  };

  const totalAmount = Number(((parseFloat(formData.quantity) || 0) * (parseFloat(formData.rate) || 0)).toFixed(2));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.customerId) {
      setError('कृपया ग्राहक निवडा');
      return;
    }
    if (!formData.quantity || parseFloat(formData.quantity) <= 0) {
      setError('कृपया योग्य दूध प्रमाण प्रविष्ट करा');
      return;
    }

    try {
      setSaving(true);
      setError(null);
      const res = await api.post('/milk/extra', {
        customerId: formData.customerId,
        date: formData.date,
        session: formData.session,
        milkType: formData.milkType,
        quantity: parseFloat(formData.quantity),
        rate: parseFloat(formData.rate),
        notes: formData.notes,
      });

      if (res.data.success) {
        alert(res.data.message || 'जादा दूध नोंद यशस्वीरीत्या जतन झाली!');
        if (onSaved) onSaved(res.data.entry);
        onClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'जादा दूध नोंद जतन करताना त्रुटी आली');
    } finally {
      setSaving(false);
    }
  };

  const selectedCustomer = customers.find((c) => c._id === formData.customerId);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-lg"
      title="+ Add Extra Milk for Selected Date (जादा / नैमित्तिक दूध नोंद)"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-amber-50/70 p-3 rounded-xl border border-amber-200 text-xs text-amber-900 leading-relaxed">
          💡 <strong>नैमित्तिक / जादा दूध नोंद:</strong> ग्राहकाचे नियमित दुधाचे सेटिंग न बदलता कोणत्याही विशिष्ट तारखेसाठी गाय किंवा म्हैस जादा दूध नोंदवा.
        </div>

        {/* Customer Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            ग्राहक निवडा (Select Customer) *
          </label>
          <select
            value={formData.customerId}
            onChange={(e) => handleCustomerChange(e.target.value)}
            disabled={loadingCustomers || saving}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500"
          >
            {loadingCustomers ? (
              <option>ग्राहक लोड होत आहेत...</option>
            ) : customers.length === 0 ? (
              <option>कोणतेही ग्राहक उपलब्ध नाहीत</option>
            ) : (
              customers.map((c) => (
                <option key={c._id} value={c._id}>
                  #{c.customerId} - {c.marathiName || c.name} (नियमित: {c.milkType === 'B' ? 'दोन्ही' : c.milkType === 'M' ? 'म्हैस' : 'गाय'})
                </option>
              ))
            )}
          </select>
          {selectedCustomer && (
            <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
              <span>नियमित प्रकार: <strong>{selectedCustomer.milkType === 'B' ? 'दोन्ही' : selectedCustomer.milkType === 'M' ? 'म्हैस' : 'गाय'}</strong></span>
              <span>• गाय दर: ₹{selectedCustomer.milkRate || 60}</span>
              <span>• म्हैस दर: ₹{selectedCustomer.buffaloMilkRate || 75}</span>
            </div>
          )}
        </div>

        {/* Date and Session */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              तारीख (Delivery Date) *
            </label>
            <input
              type="date"
              required
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              वेळ (Session)
            </label>
            <select
              value={formData.session}
              onChange={(e) => setFormData({ ...formData, session: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500"
            >
              <option value="morning">सकाळ (Morning)</option>
              <option value="evening">संध्याकाळ (Evening)</option>
            </select>
          </div>
        </div>

        {/* Milk Type Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            जादा दुधाचा प्रकार निवडा (Extra Milk Type) *
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleMilkTypeChange('G')}
              className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                formData.milkType === 'G'
                  ? 'border-amber-500 bg-amber-50/80 ring-2 ring-amber-500/20 text-amber-950 font-bold'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <div>
                <div className="text-xs font-bold">गाय दूध (Cow Milk)</div>
                <div className="text-[10px] text-amber-700 font-semibold mt-0.5">दर: ₹{selectedCustomer?.milkRate || 60}/L</div>
              </div>
              <Milk className="w-4 h-4 text-amber-600" />
            </button>

            <button
              type="button"
              onClick={() => handleMilkTypeChange('M')}
              className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                formData.milkType === 'M'
                  ? 'border-purple-500 bg-purple-50/80 ring-2 ring-purple-500/20 text-purple-950 font-bold'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <div>
                <div className="text-xs font-bold">म्हैस दूध (Buffalo Milk)</div>
                <div className="text-[10px] text-purple-700 font-semibold mt-0.5">दर: ₹{selectedCustomer?.buffaloMilkRate || 75}/L</div>
              </div>
              <Milk className="w-4 h-4 text-purple-600" />
            </button>
          </div>
        </div>

        {/* Quantity & Rate */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              जादा प्रमाण (Quantity in Litres) *
            </label>
            <input
              type="number"
              step="0.25"
              min="0.1"
              required
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
              className="w-full px-3 py-2 text-sm font-bold border border-slate-300 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-blue-500"
              placeholder="उदा. 1.0"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              विक्री दर (Rate ₹/L) *
            </label>
            <input
              type="number"
              step="0.5"
              min="1"
              required
              value={formData.rate}
              onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
              className="w-full px-3 py-2 text-sm font-bold border border-slate-300 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Calculated Total Amount Preview */}
        <div className="p-3 bg-gradient-to-r from-slate-900 to-blue-950 text-white rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-300 uppercase tracking-wider font-semibold">एकूण रक्कम (Calculated Amount):</span>
            <div className="text-xs text-amber-300 font-medium mt-0.5">
              {formData.quantity || 0} L × ₹{formData.rate || 0}
            </div>
          </div>
          <div className="text-xl font-extrabold text-emerald-400">
            ₹{totalAmount}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            टीप / तपशील (Optional Notes)
          </label>
          <input
            type="text"
            placeholder="उदा. पाहुणे आल्यामुळे १ लिटर जादा म्हैस दूध"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-800"
          />
        </div>

        {/* Modal Buttons */}
        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
          >
            रद्द करा
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs disabled:opacity-50"
          >
            {saving ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>जतन होत आहे...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>जादा दूध जतन करा</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AddExtraMilkModal;
