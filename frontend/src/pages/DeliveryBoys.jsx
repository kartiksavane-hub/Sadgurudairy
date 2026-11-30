import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import Modal from '../components/Modal';
import { Bike, Plus, Edit2, Trash2, Phone, MapPin, Users, CheckCircle, XCircle } from 'lucide-react';

const DeliveryBoys = () => {
  const { lang } = useLanguage();
  const [deliveryBoys, setDeliveryBoys] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedBoy, setSelectedBoy] = useState(null);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    name: '',
    mobileNumber: '',
    assignedArea: '',
    status: 'active',
  });

  const fetchDeliveryBoys = async () => {
    try {
      setLoading(true);
      const res = await api.get('/delivery-boys');
      if (res.data.success) {
        setDeliveryBoys(res.data.deliveryBoys);
      }
    } catch (err) {
      console.error('Error fetching delivery boys:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeliveryBoys();
  }, []);

  const handleOpenAdd = () => {
    setSelectedBoy(null);
    setFormData({
      username: '',
      password: '',
      name: '',
      mobileNumber: '',
      assignedArea: '',
      status: 'active',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (boy) => {
    setSelectedBoy(boy);
    setFormData({
      username: boy.username,
      password: '',
      name: boy.name,
      mobileNumber: boy.mobileNumber,
      assignedArea: boy.assignedArea || '',
      status: boy.status || 'active',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (selectedBoy) {
        await api.put(`/delivery-boys/${selectedBoy._id}`, formData);
      } else {
        await api.post('/delivery-boys', formData);
      }
      setIsModalOpen(false);
      fetchDeliveryBoys();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving delivery boy');
    }
  };

  const handleDelete = async (id, name) => {
    if (window.confirm(`तुम्हाला नक्की "${name}" हा डिलिव्हरी पार्टनर हटवायचा आहे का?`)) {
      try {
        await api.delete(`/delivery-boys/${id}`);
        fetchDeliveryBoys();
      } catch (err) {
        alert(err.response?.data?.message || 'Error deleting delivery boy');
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Bike className="w-5 h-5 text-blue-600" />
            <span>{lang === 'mr' ? 'डिलिव्हरी बॉईज व्यवस्थापन' : 'Delivery Boys'}</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 font-bold">
              {deliveryBoys.length}
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            दूध वितरण करणारे कर्मचारी, त्यांचे लॉगिन व वाटप परिसर
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>नवीन डिलिव्हरी पार्टनर जोडा</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-500">
            <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-xs">डिलिव्हरी बॉईज माहिती लोड होत आहे...</p>
          </div>
        ) : deliveryBoys.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
            कोणतेही डिलिव्हरी पार्टनर नाहीत
          </div>
        ) : (
          deliveryBoys.map((boy) => (
            <div
              key={boy._id}
              className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-base">
                      {boy.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">{boy.name}</h3>
                      <p className="text-xs font-mono text-slate-500">@{boy.username}</p>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      boy.status === 'active'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {boy.status === 'active' ? 'सक्रिय' : 'बंद'}
                  </span>
                </div>

                <div className="mt-4 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{boy.mobileNumber}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{boy.assignedArea || 'सर्व भाग'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-semibold text-blue-600">
                      {boy.customerCount || 0} ग्राहक नियुक्त
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  onClick={() => handleOpenEdit(boy)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5 text-amber-600" />
                  <span>संपादित करा</span>
                </button>
                <button
                  onClick={() => handleDelete(boy._id, boy.name)}
                  className="px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>हटवा</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={selectedBoy ? 'डिलिव्हरी पार्टनर माहिती संपादित करा' : 'नवीन डिलिव्हरी पार्टनर जोडा'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">नाव (Full Name) *</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="उदा. रमेश शिंदे"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                युझरनेम (Username) *
              </label>
              <input
                type="text"
                required
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                placeholder="delivery1"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                पासवर्ड (Password) {selectedBoy ? '(बदलायचा असल्यास)' : '*'}
              </label>
              <input
                type="password"
                required={!selectedBoy}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="••••••••"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                मोबाईल नंबर *
              </label>
              <input
                type="tel"
                required
                value={formData.mobileNumber}
                onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                placeholder="9876543210"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">स्थिती</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="active">सक्रिय (Active)</option>
                <option value="inactive">बंद (Inactive)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              वाटप परिसर / रस्ता भाग (Assigned Area)
            </label>
            <input
              type="text"
              value={formData.assignedArea}
              onChange={(e) => setFormData({ ...formData, assignedArea: e.target.value })}
              placeholder="उदा. मेन रोड, गल्ली क्र. १ ते ५"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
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
              जतन करा
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default DeliveryBoys;
