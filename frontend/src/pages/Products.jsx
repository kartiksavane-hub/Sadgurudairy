import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import DairyLogo from '../components/DairyLogo';
import {
  Package,
  Plus,
  Edit2,
  Trash2,
  Search,
  IndianRupee,
  CheckCircle,
  X,
  AlertTriangle,
} from 'lucide-react';

const Products = () => {
  const { isAdmin } = useAuth();
  const { lang } = useLanguage();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState({ text: '', type: '' });

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    marathiName: '',
    unit: 'लिटर / किलो',
    sellingPrice: '',
    description: '',
  });

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await api.get('/products');
      if (res.data.success) {
        setProducts(res.data.products || []);
      }
    } catch (err) {
      console.error('Error fetching products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleOpenAdd = () => {
    setSelectedProduct(null);
    setFormData({
      name: '',
      marathiName: '',
      unit: 'लिटर / किलो',
      sellingPrice: '',
      description: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (prod) => {
    setSelectedProduct(prod);
    setFormData({
      name: prod.name || '',
      marathiName: prod.marathiName || prod.name || '',
      unit: prod.unit || 'लिटर / किलो',
      sellingPrice: prod.sellingPrice || 0,
      description: prod.description || '',
    });
    setIsModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.sellingPrice) {
      alert('उत्पादनाचे नाव आणि विक्री दर आवश्यक आहे!');
      return;
    }

    try {
      const payload = {
        name: formData.name.trim(),
        marathiName: formData.marathiName.trim() || formData.name.trim(),
        unit: formData.unit.trim() || 'लिटर / किलो',
        sellingPrice: parseFloat(formData.sellingPrice) || 0,
        description: formData.description ? formData.description.trim() : '',
      };

      if (selectedProduct) {
        const res = await api.put(`/products/${selectedProduct._id}`, payload);
        if (res.data.success) {
          setMessage({ text: 'उत्पादन माहिती अद्ययावत झाली!', type: 'success' });
        }
      } else {
        const res = await api.post('/products', payload);
        if (res.data.success) {
          setMessage({ text: 'नवीन उत्पादन यशस्वीरीत्या जोडले!', type: 'success' });
        }
      }
      setIsModalOpen(false);
      fetchProducts();
    } catch (err) {
      alert(err.response?.data?.message || 'उत्पादन सेव्ह करताना अडचण आली');
    }
  };

  const handleDeleteProduct = async (id, name) => {
    if (window.confirm(`तुम्हाला नक्की "${name}" हे उत्पादन हटवायचे आहे का?`)) {
      try {
        const res = await api.delete(`/products/${id}`);
        if (res.data.success) {
          setMessage({ text: `"${name}" उत्पादन हटवले गेले`, type: 'success' });
          fetchProducts();
        }
      } catch (err) {
        alert(err.response?.data?.message || 'Error deleting product');
      }
    }
  };

  const filteredProducts = products.filter((p) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      p.name?.toLowerCase().includes(q) ||
      p.marathiName?.toLowerCase().includes(q) ||
      String(p.sellingPrice).includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <DairyLogo size="md" showText={false} />
          <div>
            <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <Package className="w-5 h-5 text-blue-600" />
              <span>{lang === 'mr' ? 'दुग्धजन्य उत्पादने व दर (Products & Prices)' : 'Products & Prices'}</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-200">
                {products.length} उत्पादने
              </span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              दूध, पनीर, तूप, दही, लोणी इत्यादींची नावे आणि अधिकृत विक्री दर (Selling Price)
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            onClick={handleOpenAdd}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>नवीन उत्पादन जोडा (Add Product)</span>
          </button>
        )}
      </div>

      {/* Alert Message */}
      {message.text && (
        <div
          className={`flex items-center justify-between p-3 rounded-xl text-xs font-bold ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
              : 'bg-rose-50 text-rose-800 border border-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4" />
            <span>{message.text}</span>
          </div>
          <button onClick={() => setMessage({ text: '', type: '' })}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="उत्पादन शोधा (उदा. दूध, तूप, पनीर)..."
          className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
        />
      </div>

      {/* Products Table (Simplified: Product Name & Selling Price Only) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-xs">उत्पादने लोड होत आहेत...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Package className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">कोणतेही उत्पादन सापडले नाही</p>
            {isAdmin && (
              <p className="text-xs text-slate-400 mt-1">
                वरील '+ नवीन उत्पादन जोडा' बटनावर क्लिक करून नवीन उत्पादन तयार करा.
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                  <th className="py-3 px-4 w-16 text-center">अ.क्र.</th>
                  <th className="py-3 px-5">उत्पादनाचे नाव (Product Name)</th>
                  <th className="py-3 px-4 text-center">एकक (Unit)</th>
                  <th className="py-3 px-5 text-right font-bold text-emerald-800">विक्री दर (Selling Price)</th>
                  {isAdmin && <th className="py-3 px-4 w-28 text-center">कृती (Actions)</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((prod, idx) => (
                  <tr key={prod._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 text-center font-bold text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-5 font-semibold text-slate-900">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 font-bold flex items-center justify-center flex-shrink-0 border border-blue-100">
                          <Package className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-800">
                            {prod.marathiName || prod.name}
                          </p>
                          {prod.marathiName && prod.marathiName !== prod.name && (
                            <p className="text-[11px] text-slate-400 font-normal">{prod.name}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium text-xs">
                        {prod.unit || 'नग'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <span className="inline-flex items-center text-sm sm:text-base font-extrabold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200">
                        ₹{Number(prod.sellingPrice || 0).toLocaleString('en-IN')}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenEdit(prod)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="संपादित करा"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(prod._id, prod.marathiName || prod.name)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="हटवा"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: Add / Edit Product */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Package className="w-5 h-5 text-blue-600" />
                <span>{selectedProduct ? 'उत्पादन संपादित करा' : 'नवीन उत्पादन जोडा'}</span>
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  उत्पादनाचे नाव (मराठीत) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="उदा. म्हशीचे तूप किंवा पनीर"
                  value={formData.marathiName}
                  onChange={(e) => setFormData({ ...formData, marathiName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Product Name (English) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="उदा. Buffalo Ghee किंवा Paneer"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    विक्री दर (Selling Price ₹) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-400 font-bold">₹</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      required
                      placeholder="0"
                      value={formData.sellingPrice}
                      onChange={(e) => setFormData({ ...formData, sellingPrice: e.target.value })}
                      className="w-full pl-7 pr-3 py-2 border border-slate-300 rounded-lg text-sm font-bold text-emerald-700 focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    एकक (Unit)
                  </label>
                  <input
                    type="text"
                    placeholder="उदा. kg, लिटर, पॅकेट"
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  वर्णन (Description - ऐच्छिक)
                </label>
                <input
                  type="text"
                  placeholder="अतिरिक्त माहिती"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  रद्द करा
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                >
                  {selectedProduct ? 'बदल जतन करा' : 'उत्पादन जतन करा'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Products;
