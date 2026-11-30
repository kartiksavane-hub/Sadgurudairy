import React, { useState, useEffect } from 'react';
import api from '../api/client';
import Modal from './Modal';
import { ShoppingBag, Calendar, CheckCircle2, AlertCircle, RefreshCw, Plus } from 'lucide-react';

const AddDailyProductModal = ({ isOpen, onClose, onSaved, initialCustomerId = null, initialDate = null }) => {
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const todayIso = new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    customerId: initialCustomerId || '',
    productId: '',
    deliveryDate: initialDate || todayIso,
    quantity: 1,
    unit: 'नग',
    unitPrice: 0,
    totalAmount: 0,
    notes: '',
  });

  useEffect(() => {
    if (isOpen) {
      setError(null);
      fetchInitialData();
    }
  }, [isOpen]);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const [custRes, prodRes] = await Promise.all([
        api.get('/customers'),
        api.get('/products'),
      ]);

      let activeCusts = [];
      if (custRes.data.success) {
        activeCusts = (custRes.data.customers || []).filter((c) => c.status === 'active');
        setCustomers(activeCusts);
      }

      let prodList = [];
      if (prodRes.data.success) {
        prodList = prodRes.data.products || [];
        setProducts(prodList);
      }

      const defaultCustId = initialCustomerId || (activeCusts.length > 0 ? activeCusts[0]._id : '');
      const defaultProd = prodList.length > 0 ? prodList[0] : null;

      if (defaultProd) {
        setFormData((prev) => {
          const qty = 1;
          const price = defaultProd.sellingPrice || 0;
          return {
            ...prev,
            customerId: defaultCustId,
            productId: defaultProd._id,
            unit: defaultProd.unit || 'नग',
            unitPrice: price,
            quantity: qty,
            totalAmount: qty * price,
          };
        });
      } else {
        setFormData((prev) => ({ ...prev, customerId: defaultCustId }));
      }
    } catch (err) {
      console.error('Failed to fetch modal data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleProductChange = (prodId) => {
    const prod = products.find((p) => p._id === prodId);
    if (!prod) return;

    const price = prod.sellingPrice || 0;
    const defaultUnit = prod.unit || 'नग';

    setFormData((prev) => {
      const qty = prev.quantity || 1;
      const amt = calculateAmount(qty, prev.unit || defaultUnit, price, prod);
      return {
        ...prev,
        productId: prodId,
        unit: defaultUnit,
        unitPrice: price,
        totalAmount: amt,
      };
    });
  };

  // Helper to handle unit scaling (e.g. 500 g at ₹400/kg = ₹200)
  const calculateAmount = (qty, unit, price, prodObj = null) => {
    const q = parseFloat(qty) || 0;
    const p = parseFloat(price) || 0;
    const currentProd = prodObj || products.find((pr) => pr._id === formData.productId);
    const prodBaseUnit = (currentProd?.unit || '').toLowerCase();
    const curUnit = (unit || '').toLowerCase();

    // If unit is grams and base product unit is kg
    if ((curUnit === 'g' || curUnit === 'ग्रॅम' || curUnit === 'gm') && prodBaseUnit.includes('kg')) {
      return Number(((q / 1000) * p).toFixed(2));
    }
    // If unit is ml and base product unit is L
    if (curUnit === 'ml' && prodBaseUnit.includes('l')) {
      return Number(((q / 1000) * p).toFixed(2));
    }
    return Number((q * p).toFixed(2));
  };

  const handleQuantityChange = (qtyVal) => {
    const q = parseFloat(qtyVal) || 0;
    const amt = calculateAmount(q, formData.unit, formData.unitPrice);
    setFormData((prev) => ({ ...prev, quantity: qtyVal, totalAmount: amt }));
  };

  const handleUnitChange = (unitVal) => {
    const amt = calculateAmount(formData.quantity, unitVal, formData.unitPrice);
    setFormData((prev) => ({ ...prev, unit: unitVal, totalAmount: amt }));
  };

  const handlePriceChange = (priceVal) => {
    const p = parseFloat(priceVal) || 0;
    const amt = calculateAmount(formData.quantity, formData.unit, p);
    setFormData((prev) => ({ ...prev, unitPrice: priceVal, totalAmount: amt }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.customerId) {
      setError('कृपया ग्राहक निवडा');
      return;
    }
    if (!formData.productId) {
      setError('कृपया उत्पादन निवडा');
      return;
    }
    if (!formData.quantity || parseFloat(formData.quantity) <= 0) {
      setError('कृपया योग्य प्रमाण प्रविष्ट करा');
      return;
    }

    try {
      setSaving(true);
      setError(null);
      const res = await api.post('/products/daily-sale', {
        customerId: formData.customerId,
        productId: formData.productId,
        quantity: parseFloat(formData.quantity),
        unit: formData.unit,
        unitPrice: parseFloat(formData.unitPrice),
        totalAmount: parseFloat(formData.totalAmount),
        deliveryDate: formData.deliveryDate,
        notes: formData.notes,
      });

      if (res.data.success) {
        alert(res.data.message || 'उत्पादन ग्राहकाच्या बिलामध्ये यशस्वीरीत्या जोडले!');
        if (onSaved) onSaved(res.data.sale);
        onClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'उत्पादन जोडताना त्रुटी आली');
    } finally {
      setSaving(false);
    }
  };

  const selectedProduct = products.find((p) => p._id === formData.productId);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-lg"
      title="Add Other Products (दैनिक ग्राहकाला इतर उत्पादने जोडा)"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-blue-50/70 p-3 rounded-xl border border-blue-200 text-xs text-blue-900 leading-relaxed">
          🛍️ <strong>इतर दुग्धजन्य उत्पादने:</strong> पनीर, तूप, दही इत्यादी उत्पादने निवडून ग्राहकाच्या मासिक बिलामध्ये समाविष्ट करा.
        </div>

        {/* Customer Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            ग्राहक निवडा (Select Customer) *
          </label>
          <select
            value={formData.customerId}
            onChange={(e) => setFormData({ ...formData, customerId: e.target.value })}
            disabled={loading || saving}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500"
          >
            {loading ? (
              <option>ग्राहक लोड होत आहेत...</option>
            ) : customers.length === 0 ? (
              <option>कोणतेही ग्राहक उपलब्ध नाहीत</option>
            ) : (
              customers.map((c) => (
                <option key={c._id} value={c._id}>
                  #{c.customerId} - {c.marathiName || c.name}
                </option>
              ))
            )}
          </select>
        </div>

        {/* Product Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            उत्पादन निवडा (Select Product) *
          </label>
          <select
            value={formData.productId}
            onChange={(e) => handleProductChange(e.target.value)}
            disabled={loading || saving}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
          >
            {products.length === 0 ? (
              <option>कोणतेही उत्पादन उपलब्ध नाही</option>
            ) : (
              products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.marathiName || p.name} (दर: ₹{p.sellingPrice}/{p.unit})
                </option>
              ))
            )}
          </select>
        </div>

        {/* Delivery Date */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            वितरण तारीख (Delivery Date) *
          </label>
          <input
            type="date"
            required
            value={formData.deliveryDate}
            onChange={(e) => setFormData({ ...formData, deliveryDate: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Quantity, Unit & Price */}
        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              प्रमाण (Quantity) *
            </label>
            <input
              type="number"
              step="any"
              min="0.01"
              required
              value={formData.quantity}
              onChange={(e) => handleQuantityChange(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-bold border border-slate-300 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-blue-500"
              placeholder="उदा. 500 किंवा 1"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              एकक (Unit) *
            </label>
            <select
              value={formData.unit}
              onChange={(e) => handleUnitChange(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-blue-500"
            >
              <option value="kg">kg (किलो)</option>
              <option value="g">g (ग्रॅम)</option>
              <option value="L">L (लिटर)</option>
              <option value="ml">ml (मि.ली.)</option>
              <option value="नग">नग (Piece)</option>
              <option value="pkt">pkt (पाकीट)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              दर (Rate ₹) *
            </label>
            <input
              type="number"
              step="any"
              min="0"
              required
              value={formData.unitPrice}
              onChange={(e) => handlePriceChange(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-bold border border-slate-300 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Total Amount Preview Card */}
        <div className="p-3 bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-300 uppercase tracking-wider font-semibold">
              एकूण रक्कम (Product Amount):
            </span>
            <div className="text-xs text-indigo-300 font-medium mt-0.5">
              {formData.quantity} {formData.unit} @ ₹{formData.unitPrice}
            </div>
          </div>
          <div className="text-xl font-extrabold text-emerald-400">
            ₹{formData.totalAmount}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            टीप (Optional Notes)
          </label>
          <input
            type="text"
            placeholder="उदा. सणासाठी १ किलो पनीर व ५०० ग्रॅम खवा"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-800"
          />
        </div>

        {/* Buttons */}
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
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs disabled:opacity-50"
          >
            {saving ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>जतन होत आहे...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>उत्पादन बिलामध्ये जोडा</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AddDailyProductModal;
