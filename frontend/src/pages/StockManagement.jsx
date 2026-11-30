import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import Modal from '../components/Modal';
import { Boxes, Plus, AlertTriangle, ArrowDownRight, ArrowUpRight, History } from 'lucide-react';

const StockManagement = () => {
  const { lang } = useLanguage();
  const [products, setProducts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [isRestockOpen, setIsRestockOpen] = useState(false);
  const [selectedProd, setSelectedProd] = useState(null);
  const [restockQty, setRestockQty] = useState(10);
  const [unitCost, setUnitCost] = useState(0);
  const [notes, setNotes] = useState('');

  const fetchStockData = async () => {
    try {
      setLoading(true);
      const [resProd, resTx] = await Promise.all([
        api.get('/products'),
        api.get('/products/stock/transactions'),
      ]);
      if (resProd.data.success) setProducts(resProd.data.products);
      if (resTx.data.success) setTransactions(resTx.data.transactions);
    } catch (err) {
      console.error('Error fetching stock data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStockData();
  }, []);

  const handleOpenRestock = (prod) => {
    setSelectedProd(prod);
    setRestockQty(10);
    setUnitCost(prod.purchasePrice || 0);
    setNotes('स्टॉक खरेदी व भरणा');
    setIsRestockOpen(true);
  };

  const handleRestockSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProd) return;
    try {
      await api.post('/products/stock/add', {
        productId: selectedProd._id,
        quantity: restockQty,
        unitCost,
        notes,
      });
      setIsRestockOpen(false);
      fetchStockData();
      alert('स्टॉक यशस्वीरित्या जोडण्यात आला!');
    } catch (err) {
      alert(err.response?.data?.message || 'Error updating stock');
    }
  };

  const lowStockCount = products.filter((p) => p.isLowStock).length;

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Boxes className="w-5 h-5 text-blue-600" />
            <span>{lang === 'mr' ? 'दुग्धजन्य पदार्थ साठा व इन्व्हेंटरी' : 'Stock & Inventory'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            खरेदी साठा, विक्री घट व शिल्लक इन्व्हेंटरी ऑडिट
          </p>
        </div>

        {lowStockCount > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>{lowStockCount} पदार्थांचा साठा कमी झाला आहे!</span>
          </div>
        )}
      </div>

      {/* Stock Overview Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <h3 className="font-bold text-sm text-slate-800">सध्याचा उपलब्ध साठा</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">उत्पादन (Product)</th>
                <th className="py-3 px-3">श्रेणी (Category)</th>
                <th className="py-3 px-3 text-center">उपलब्ध साठा</th>
                <th className="py-3 px-3 text-right">खरेदी किंमत</th>
                <th className="py-3 px-3 text-right">विक्री किंमत</th>
                <th className="py-3 px-3 text-right">एकूण साठा मूल्य</th>
                <th className="py-3 px-4 text-center">कृती</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => {
                const stockVal = p.stockQuantity * p.purchasePrice;
                return (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-bold text-slate-800">
                      {p.marathiName || p.name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">{p.category}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-xs ${
                          p.isLowStock
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {p.stockQuantity} {p.unit}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">₹{p.purchasePrice}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">
                      ₹{p.sellingPrice}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                      ₹{stockVal.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <button
                        onClick={() => handleOpenRestock(p)}
                        className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1 mx-auto shadow-2xs transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>स्टॉक भरा</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Transaction Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-500" />
          <h3 className="font-bold text-sm text-slate-800">स्टॉक हालचालींचा इतिहास (Stock Ledger)</h3>
        </div>
        <div className="overflow-x-auto max-h-60 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 text-slate-600 font-semibold sticky top-0">
              <tr>
                <th className="py-2 px-4">दिनांक</th>
                <th className="py-2 px-4">उत्पादन</th>
                <th className="py-2 px-3 text-center">प्रकार</th>
                <th className="py-2 px-3 text-center">बदल प्रमाण</th>
                <th className="py-2 px-3 text-center">पूर्वीचा साठा</th>
                <th className="py-2 px-3 text-center">नवीन साठा</th>
                <th className="py-2 px-4">तपशील</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-6 text-center text-slate-400">
                    कोणतेही स्टॉक व्यवहार सापडले नाहीत
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx._id} className="hover:bg-slate-50">
                    <td className="py-1.5 px-4 text-slate-500">
                      {new Date(tx.date).toLocaleDateString('mr-IN')}
                    </td>
                    <td className="py-1.5 px-4 font-semibold text-slate-800">
                      {tx.product?.name || 'Product'}
                    </td>
                    <td className="py-1.5 px-3 text-center">
                      {tx.type === 'purchase' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          <ArrowUpRight className="w-3 h-3" />
                          खरेदी
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                          <ArrowDownRight className="w-3 h-3" />
                          विक्री
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-3 text-center font-bold">
                      {tx.type === 'purchase' ? `+${tx.quantity}` : `-${tx.quantity}`}
                    </td>
                    <td className="py-1.5 px-3 text-center text-slate-500">{tx.previousStock}</td>
                    <td className="py-1.5 px-3 text-center font-bold text-slate-800">{tx.newStock}</td>
                    <td className="py-1.5 px-4 text-slate-500">{tx.notes || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Restock Modal */}
      <Modal
        isOpen={isRestockOpen}
        onClose={() => setIsRestockOpen(false)}
        title={`${selectedProd?.marathiName || selectedProd?.name} - साठा भरा (Restock)`}
      >
        <form onSubmit={handleRestockSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                वाढवायचे प्रमाण ({selectedProd?.unit}) *
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={restockQty}
                onChange={(e) => setRestockQty(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                खरेदी दर प्रति एकक (₹)
              </label>
              <input
                type="number"
                step="0.5"
                value={unitCost}
                onChange={(e) => setUnitCost(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              नोंद / कारण (Notes)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="खरेदीदार किंवा आवक बिल क्र."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsRestockOpen(false)}
              className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              रद्द करा
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm"
            >
              साठा अद्ययावत करा
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default StockManagement;
