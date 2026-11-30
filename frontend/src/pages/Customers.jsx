import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import DairyLogo from '../components/DairyLogo';
import {
  Users,
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Phone,
  Milk,
  CheckCircle,
  XCircle,
  FileText,
  CreditCard,
  Package,
  Layers,
  Sun,
  Moon,
  AlertCircle,
  X,
  FileSpreadsheet,
  Check,
} from 'lucide-react';

const Customers = () => {
  const { user, isAdmin, isStaff } = useAuth();
  const { t, lang } = useLanguage();

  const [customers, setCustomers] = useState([]);
  const [sheetsList, setSheetsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedSheetFilter, setSelectedSheetFilter] = useState('all');
  const [viewMode, setViewMode] = useState('grouped'); // 'grouped' | 'table'
  const [message, setMessage] = useState({ text: '', type: '' });

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerLedger, setCustomerLedger] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    customerId: '',
    name: '',
    marathiName: '',
    whatsappNumber: '',
    alternativePhone: '',
    address: '',
    milkType: 'G',
    dailyQuantity: 1.0,
    morningDelivery: true,
    morningQuantity: 1.0,
    eveningDelivery: true,
    eveningQuantity: 1.0,
    milkRate: 60,
    buffaloMilkRate: 75,
    previousBalance: 0,
    otherCharges: 0,
    status: 'active',
    notes: '',
    assignedSheets: [],
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [resCust, resSheets] = await Promise.all([
        api.get('/customers', {
          params: {
            search: search.trim() || undefined,
            status: statusFilter !== 'all' ? statusFilter : undefined,
            milkType: typeFilter !== 'all' ? typeFilter : undefined,
            sheet: selectedSheetFilter !== 'all' ? selectedSheetFilter : undefined,
          },
        }),
        api.get('/registers/sheets'),
      ]);

      if (resCust.data.success) {
        setCustomers(resCust.data.customers || []);
      }
      if (resSheets.data.success) {
        setSheetsList(resSheets.data.sheets || []);
      }
    } catch (err) {
      console.error('Error fetching customers:', err);
      setMessage({
        text: err.response?.data?.message || 'ग्राहक माहिती लोड करताना त्रुटी आली',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [search, statusFilter, typeFilter, selectedSheetFilter]);

  const handleOpenAdd = () => {
    // If staff, default assigned sheet to their first available sheet
    const defaultSheets = isStaff && sheetsList.length > 0 ? [sheetsList[0].sheetId] : [];
    if (selectedSheetFilter && selectedSheetFilter !== 'all' && selectedSheetFilter !== 'unassigned') {
      defaultSheets.push(selectedSheetFilter);
    }

    setFormData({
      customerId: '',
      name: '',
      marathiName: '',
      whatsappNumber: '',
      alternativePhone: '',
      address: '',
      milkType: 'G',
      dailyQuantity: 1.0,
      morningDelivery: true,
      morningQuantity: 1.0,
      eveningDelivery: true,
      eveningQuantity: 1.0,
      milkRate: 60,
      buffaloMilkRate: 75,
      previousBalance: 0,
      otherCharges: 0,
      status: 'active',
      notes: '',
      assignedSheets: Array.from(new Set(defaultSheets)),
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (cust) => {
    setSelectedCustomer(cust);
    setFormData({
      customerId: cust.customerId,
      name: cust.name,
      marathiName: cust.marathiName || cust.name,
      whatsappNumber: cust.whatsappNumber || '',
      alternativePhone: cust.alternativePhone || '',
      address: cust.address || '',
      milkType: cust.milkType || 'G',
      dailyQuantity: cust.dailyQuantity || 1.0,
      morningDelivery: cust.morningDelivery !== false,
      morningQuantity: cust.morningQuantity || 1.0,
      eveningDelivery: cust.eveningDelivery !== false,
      eveningQuantity: cust.eveningQuantity || 1.0,
      milkRate: cust.milkRate || 60,
      buffaloMilkRate: cust.buffaloMilkRate || 75,
      previousBalance: cust.previousBalance || 0,
      otherCharges: cust.otherCharges || 0,
      status: cust.status || 'active',
      notes: cust.notes || '',
      assignedSheets: cust.assignedSheets || [],
    });
    setIsEditModalOpen(true);
  };

  const handleToggleSheetSelection = (sheetId) => {
    setFormData((prev) => {
      const current = prev.assignedSheets || [];
      const updated = current.includes(sheetId)
        ? current.filter((s) => s !== sheetId)
        : [...current, sheetId];
      return { ...prev, assignedSheets: updated };
    });
  };

  const handleOpenLedger = async (cust) => {
    setSelectedCustomer(cust);
    setIsLedgerModalOpen(true);
    try {
      setLedgerLoading(true);
      const res = await api.get(`/customers/${cust._id}/ledger`);
      if (res.data.success) {
        setCustomerLedger(res.data);
      }
    } catch (err) {
      console.error('Error fetching customer ledger:', err);
    } finally {
      setLedgerLoading(false);
    }
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert('कृपया ग्राहकाचे नाव प्रविष्ट करा!');
      return;
    }

    if (!formData.assignedSheets || formData.assignedSheets.length === 0) {
      alert('कृपया किमान एक दूध नोंदवही (Milk Sheet) निवडा!');
      return;
    }

    try {
      if (isEditModalOpen && selectedCustomer) {
        const res = await api.put(`/customers/${selectedCustomer._id}`, formData);
        if (res.data.success) {
          setMessage({ text: res.data.message || 'ग्राहक माहिती अद्ययावत झाली!', type: 'success' });
          setIsEditModalOpen(false);
        }
      } else {
        const res = await api.post('/customers', formData);
        if (res.data.success) {
          setMessage({ text: res.data.message || 'नवीन ग्राहक जोडला व नोंदवहीत सिंक झाला!', type: 'success' });
          setIsAddModalOpen(false);
        }
      }
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'ग्राहक जतन करताना त्रुटी आली');
    }
  };

  // Remove customer from a specific sheet (Staff & Admin)
  const handleRemoveFromSheet = async (customerId, sheetId, customerName, sheetName) => {
    const confirmMsg = `तुम्हाला ग्राहक '${customerName}' ला '${sheetName}' या नोंदवहीतून काढायचे आहे का?\n\n(टीप: ग्राहक डेटाबेसमध्ये आणि इतर वाटप केलेल्या शीट्समध्ये सुरक्षित राहील)`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await api.delete(`/customers/${customerId}?sheetId=${sheetId}`);
      if (res.data.success) {
        setMessage({ text: res.data.message, type: 'success' });
        fetchData();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'शीटमधून ग्राहक काढताना त्रुटी आली');
    }
  };

  // Permanent Delete Customer from entire database (Admin ONLY)
  const handlePermanentDelete = async (id, name) => {
    const confirmMsg = `सावधान! तुम्हाला नक्की ग्राहक "${name}" ला डेटाबेसमधून कायमस्वरूपी हटवायचे आहे का?\n\nहे केल्यास सर्व शीट्समधून ग्राहक निघून जाईल. (जुनी बिले व हिशोब सुरक्षित राहतील).`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await api.delete(`/customers/${id}?permanent=true`);
      if (res.data.success) {
        setMessage({ text: res.data.message || 'ग्राहक कायमस्वरूपी हटवला गेला', type: 'success' });
        fetchData();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting customer');
    }
  };

  const getSheetDisplayName = (sheetId) => {
    const found = sheetsList.find((s) => s.sheetId === sheetId);
    return found ? found.name : sheetId;
  };

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <DairyLogo size="md" showText={false} />
          <div>
            <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              <span>{lang === 'mr' ? 'ग्राहक व्यवस्थापन' : 'Customer Management'}</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-200">
                {customers.length} ग्राहक
              </span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              दूध नोंदवह्यांशी (Sheets) थेट जोडलेले ग्राहक, दूध दर आणि हिशोब
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setViewMode('grouped')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'grouped' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              📑 नोंदवहीनुसार गट (Sheet-wise)
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'table' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              📋 संपूर्ण यादी (All Table)
            </button>
          </div>

          <button
            onClick={handleOpenAdd}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{t('addCustomer')}</span>
          </button>
        </div>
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

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        {/* Search */}
        <div className="sm:col-span-5 relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ग्राहक शोधा (नाव, ग्राहक क्र., मोबाईल नंबर)..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
          />
        </div>

        {/* Sheet Dropdown Filter */}
        <div className="sm:col-span-3">
          <select
            value={selectedSheetFilter}
            onChange={(e) => setSelectedSheetFilter(e.target.value)}
            className="w-full bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
          >
            <option value="all">सर्व दूध नोंदवह्या (All Sheets)</option>
            {sheetsList.map((s) => (
              <option key={s.sheetId} value={s.sheetId}>
                {s.session === 'morning' ? '☀️ ' : '🌙 '} {s.name}
              </option>
            ))}
            <option value="unassigned">विना-वाटप ग्राहक (Unassigned)</option>
          </select>
        </div>

        {/* Milk Type Filter */}
        <div className="sm:col-span-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
          >
            <option value="all">सर्व प्रकार (All Milk)</option>
            <option value="G">गाय फक्त (Cow Only)</option>
            <option value="M">म्हैस फक्त (Buffalo Only)</option>
            <option value="B">दोन्ही (Both Cow & Buffalo)</option>
          </select>
        </div>

        {/* Status Filter */}
        <div className="sm:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
          >
            <option value="all">सर्व स्थिती (Status)</option>
            <option value="active">सक्रिय (Active)</option>
            <option value="inactive">बंद (Inactive)</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-slate-400">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          <p className="text-xs">ग्राहक माहिती लोड होत आहे...</p>
        </div>
      ) : customers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-slate-400">
          <Users className="w-12 h-12 mx-auto mb-2 text-slate-300" />
          <p className="text-sm font-semibold text-slate-700">कोणतेही ग्राहक सापडले नाहीत</p>
          <p className="text-xs text-slate-400 mt-1">
            '+ नवीन ग्राहक जोडा' वर क्लिक करून ग्राहक जोडा आणि त्याला दूध नोंदवही वाटप करा.
          </p>
        </div>
      ) : viewMode === 'grouped' ? (
        /* 1. SHEET-WISE GROUPED VIEW */
        <div className="space-y-6">
          {sheetsList
            .filter((s) => selectedSheetFilter === 'all' || selectedSheetFilter === s.sheetId)
            .map((sheet) => {
              const sheetCustomers = customers.filter(
                (c) => Array.isArray(c.assignedSheets) && c.assignedSheets.includes(sheet.sheetId)
              );

              return (
                <div
                  key={sheet.sheetId}
                  className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
                >
                  {/* Sheet Group Header */}
                  <div className="bg-gradient-to-r from-slate-50 via-blue-50/40 to-slate-50 px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-sm ${
                          sheet.session === 'morning'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {sheet.session === 'morning' ? (
                          <Sun className="w-4 h-4" />
                        ) : (
                          <Moon className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <h2 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                          <span>{sheet.name}</span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200">
                            {sheetCustomers.length} ग्राहक
                          </span>
                        </h2>
                        <p className="text-[11px] text-slate-400">
                          {sheet.session === 'morning' ? 'सकाळचे दूध वाटप सत्र' : 'संध्याकाळचे दूध वाटप सत्र'}
                        </p>
                      </div>
                    </div>

                    <span className="text-xs uppercase font-mono px-2.5 py-1 rounded-lg bg-white text-slate-700 border border-slate-200 font-bold">
                      {sheet.sheetId}
                    </span>
                  </div>

                  {/* Sheet Customers Table */}
                  {sheetCustomers.length === 0 ? (
                    <div className="py-8 text-center text-slate-400 text-xs">
                      या नोंदवहीत अद्याप ग्राहक जोडलेले नाहीत.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-600 font-bold text-[11px] uppercase">
                            <th className="py-2.5 px-3 w-16 text-center">शीट क्र.</th>
                            <th className="py-2.5 px-4">ग्राहक नाव व पत्ता</th>
                            <th className="py-2.5 px-3">दूध प्रकार</th>
                            <th className="py-2.5 px-3 text-right">दर (₹/L)</th>
                            <th className="py-2.5 px-3 text-center">दैनिक प्रमाण</th>
                            <th className="py-2.5 px-4">मोबाईल / WhatsApp</th>
                            <th className="py-2.5 px-3 text-right">मागील बाकी</th>
                            <th className="py-2.5 px-4 text-center">कृती (Actions)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sheetCustomers.map((cust) => {
                            const sheetSrNo = (cust.sheetCustomerIds && cust.sheetCustomerIds[sheet.sheetId])
                              ? cust.sheetCustomerIds[sheet.sheetId]
                              : cust.customerId;

                            return (
                            <tr key={cust._id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-3 text-center">
                                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-50 text-blue-800 font-extrabold text-xs border border-blue-200">
                                  {sheetSrNo}
                                </span>
                                <span className="block text-[10px] text-slate-400 font-mono mt-0.5">ID: {cust.customerId}</span>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-900 text-sm">
                                    {cust.marathiName || cust.name}
                                  </span>
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                    अ.क्र. #{sheetSrNo}
                                  </span>
                                </div>
                                {cust.marathiName && cust.marathiName !== cust.name && (
                                  <p className="text-[11px] text-slate-400">{cust.name}</p>
                                )}
                                {cust.address && (
                                  <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-xs">📍 {cust.address}</p>
                                )}
                                {cust.assignedSheets?.length > 1 && (
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {cust.assignedSheets.map((sId) => (
                                      <span
                                        key={sId}
                                        className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                                          sId === sheet.sheetId
                                            ? 'bg-blue-100 text-blue-800'
                                            : 'bg-slate-100 text-slate-600'
                                        }`}
                                      >
                                        {getSheetDisplayName(sId)} (#{cust.sheetCustomerIds?.[sId] || cust.customerId})
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                                    cust.milkType === 'B'
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                      : cust.milkType === 'M'
                                      ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                      : 'bg-amber-100 text-amber-800 border border-amber-200'
                                  }`}
                                >
                                  {cust.milkType === 'B' ? 'दोन्ही (Cow & Buff)' : cust.milkType === 'M' ? 'म्हैस (Buffalo)' : 'गाय (Cow)'}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-slate-800 text-xs">
                                {cust.milkType === 'B' ? (
                                  <div className="space-y-0.5">
                                    <div className="text-amber-700">गाय: ₹{cust.milkRate || 60}</div>
                                    <div className="text-purple-700">म्हैस: ₹{cust.buffaloMilkRate || 75}</div>
                                  </div>
                                ) : cust.milkType === 'M' ? (
                                  <span className="text-purple-700">₹{cust.buffaloMilkRate || 75}</span>
                                ) : (
                                  <span className="text-amber-700">₹{cust.milkRate || 60}</span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center font-semibold text-slate-700">
                                {cust.dailyQuantity || 1.0} L
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-slate-600">
                                {cust.whatsappNumber ? (
                                  <a
                                    href={`https://wa.me/91${cust.whatsappNumber.replace(/\D/g, '')}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-emerald-700 hover:underline flex items-center gap-1 font-semibold"
                                  >
                                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>{cust.whatsappNumber}</span>
                                  </a>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right font-bold">
                                <span
                                  className={
                                    (cust.previousBalance || 0) > 0 ? 'text-rose-600' : 'text-slate-500'
                                  }
                                >
                                  ₹{cust.previousBalance || 0}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-center">
                                <div className="flex items-center justify-center gap-1">
                                  {/* View Ledger */}
                                  <button
                                    onClick={() => handleOpenLedger(cust)}
                                    className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                                    title="हिशोब व इतिहास पहा"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>

                                  {/* Edit Customer */}
                                  <button
                                    onClick={() => handleOpenEdit(cust)}
                                    className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                    title="संपादित करा"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>

                                  {/* Remove from this sheet */}
                                  <button
                                    onClick={() =>
                                      handleRemoveFromSheet(
                                        cust._id,
                                        sheet.sheetId,
                                        cust.name,
                                        sheet.name
                                      )
                                    }
                                    className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition"
                                    title="या शीटमधून काढा"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>

                                  {/* Admin Permanent Delete */}
                                  {isAdmin && (
                                    <button
                                      onClick={() => handlePermanentDelete(cust._id, cust.name)}
                                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                      title="डेटाबेसमधून कायमस्वरूपी हटवा"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}

          {/* Unassigned Customers Section (if any) */}
          {customers.some((c) => !c.assignedSheets || c.assignedSheets.length === 0) && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="bg-slate-100 px-5 py-3 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-extrabold text-slate-700 text-sm flex items-center gap-2">
                  <span>विना-वाटप ग्राहक (Unassigned to any sheet)</span>
                </h2>
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500 mb-3">
                  खालील ग्राहकांना कोणतीही दूध नोंदवही वाटप केलेली नाही. त्यांना संपादित करून शीट निवडा:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {customers
                    .filter((c) => !c.assignedSheets || c.assignedSheets.length === 0)
                    .map((c) => (
                      <div
                        key={c._id}
                        className="p-3 rounded-xl border border-slate-200 flex items-center justify-between"
                      >
                        <div>
                          <p className="font-bold text-slate-800 text-xs">
                            {c.marathiName || c.name} (क्र. {c.customerId})
                          </p>
                          <p className="text-[11px] text-slate-400">{c.whatsappNumber || 'फोन नाही'}</p>
                        </div>
                        <button
                          onClick={() => handleOpenEdit(c)}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100"
                        >
                          शीट जोडा
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* 2. OVERALL TABLE VIEW */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-3 px-3 w-16 text-center">{t('srNo')}</th>
                  <th className="py-3 px-4">{t('name')}</th>
                  <th className="py-3 px-3">वाटप केलेल्या शीट्स</th>
                  <th className="py-3 px-3">{t('milkType')}</th>
                  <th className="py-3 px-3 text-right">{t('rate')}</th>
                  <th className="py-3 px-3 text-center">{lang === 'mr' ? 'दैनिक वाटप' : 'Daily Qty'}</th>
                  <th className="py-3 px-4">{t('phone')}</th>
                  <th className="py-3 px-3 text-right">{t('prevBalance')}</th>
                  <th className="py-3 px-3 text-center">{t('status')}</th>
                  <th className="py-3 px-4 w-28 text-center">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((cust) => (
                  <tr key={cust._id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-3 text-center font-bold text-slate-700">{cust.customerId}</td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{cust.marathiName || cust.name}</p>
                      {cust.marathiName && cust.marathiName !== cust.name && (
                        <p className="text-[11px] text-slate-400 font-normal">{cust.name}</p>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {cust.assignedSheets && cust.assignedSheets.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {cust.assignedSheets.map((sId) => (
                            <span
                              key={sId}
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200"
                            >
                              {getSheetDisplayName(sId)}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 font-semibold">विना-वाटप</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                          cust.milkType === 'M' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        <Milk className="w-3 h-3" />
                        <span>{cust.milkType === 'M' ? 'म्हैस' : 'गाय'}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-slate-800">₹{cust.milkRate}</td>
                    <td className="py-3 px-3 text-center font-semibold text-slate-700">
                      {cust.dailyQuantity || 1.0} L
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {cust.whatsappNumber ? (
                        <a
                          href={`https://wa.me/91${cust.whatsappNumber.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-700 hover:underline flex items-center gap-1 font-semibold"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{cust.whatsappNumber}</span>
                        </a>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">
                      <span className={(cust.previousBalance || 0) > 0 ? 'text-rose-600' : 'text-slate-500'}>
                        ₹{cust.previousBalance || 0}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          cust.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {cust.status === 'active' ? 'सक्रिय' : 'बंद'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenLedger(cust)}
                          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                          title="हिशोब"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(cust)}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          title="संपादित करा"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <button
                            onClick={() => handlePermanentDelete(cust._id, cust.name)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="हटवा"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit Customer with Assign to Milk Sheet */}
      {(isAddModalOpen || isEditModalOpen) && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl border border-slate-200 my-8 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                <span>{isEditModalOpen ? 'ग्राहक माहिती संपादित करा' : 'नवीन ग्राहक जोडा'}</span>
              </h3>
              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  setIsEditModalOpen(false);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-4 mt-4">
              {/* Customer ID & Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ग्राहकाचे नाव (मराठीत) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="उदा. बाळासाहेब पाटील"
                    value={formData.marathiName}
                    onChange={(e) => setFormData({ ...formData, marathiName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Customer Name (English)
                  </label>
                  <input
                    type="text"
                    placeholder="उदा. Balasaheb Patil"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* REQUIRED: Assign to Milk Sheet (दूध नोंदवही वाटप करा) */}
              <div className="bg-blue-50/60 p-4 rounded-xl border border-blue-200 space-y-2">
                <label className="block text-xs font-bold text-blue-900">
                  दूध नोंदवही वाटप करा (Assign to Milk Sheet) *
                </label>
                <p className="text-[11px] text-blue-700 leading-tight">
                  ग्राहक कोणत्या सकाळ किंवा संध्याकाळच्या नोंदवहीत समाविष्ट करायचा आहे ते निवडा (एकापेक्षा जास्त निवडू शकता):
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {sheetsList.map((sheet) => {
                    const isChecked = formData.assignedSheets?.includes(sheet.sheetId);
                    return (
                      <label
                        key={sheet.sheetId}
                        className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                          isChecked
                            ? 'bg-white border-blue-500 text-blue-950 font-bold shadow-2xs'
                            : 'bg-white/60 border-blue-200 text-slate-600 hover:bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSheetSelection(sheet.sheetId)}
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                        />
                        <div className="flex items-center gap-1.5 text-xs truncate">
                          {sheet.session === 'morning' ? (
                            <Sun className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                          ) : (
                            <Moon className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                          )}
                          <span className="truncate">{sheet.name}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Phone & Address */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp मोबाईल नंबर
                  </label>
                  <input
                    type="tel"
                    placeholder="9876543210"
                    value={formData.whatsappNumber}
                    onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    पत्ता / ठिकाण (Address)
                  </label>
                  <input
                    type="text"
                    placeholder="घर क्र., गल्ली किंवा परिसर"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Milk Type & Rates */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">दूध प्रकार *</label>
                  <select
                    value={formData.milkType}
                    onChange={(e) => setFormData({ ...formData, milkType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="G">गाय फक्त (Cow Milk Only)</option>
                    <option value="M">म्हैस फक्त (Buffalo Milk Only)</option>
                    <option value="B">दोन्ही (Both Cow & Buffalo)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    गाय दर (₹/L)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    disabled={formData.milkType === 'M'}
                    value={formData.milkRate}
                    onChange={(e) => setFormData({ ...formData, milkRate: e.target.value })}
                    className={`w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold text-amber-700 focus:ring-2 focus:ring-amber-500 ${
                      formData.milkType === 'M' ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : ''
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    म्हैस दर (₹/L)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    disabled={formData.milkType === 'G'}
                    value={formData.buffaloMilkRate || 75}
                    onChange={(e) => setFormData({ ...formData, buffaloMilkRate: e.target.value })}
                    className={`w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold text-purple-700 focus:ring-2 focus:ring-purple-500 ${
                      formData.milkType === 'G' ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : ''
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    दैनिक प्रमाण (L) *
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    required
                    value={formData.dailyQuantity}
                    onChange={(e) => setFormData({ ...formData, dailyQuantity: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Balances */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    मागील बाकी (Prev Balance ₹)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={formData.previousBalance}
                    onChange={(e) => setFormData({ ...formData, previousBalance: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-rose-700 font-bold focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    इतर आकार (Other Charges ₹)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={formData.otherCharges}
                    onChange={(e) => setFormData({ ...formData, otherCharges: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setIsEditModalOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  रद्द करा
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                >
                  {isEditModalOpen ? 'बदल जतन करा' : 'ग्राहक जतन करा'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Customer Ledger History */}
      {isLedgerModalOpen && selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-indigo-600" />
                <span>
                  ग्राहक हिशोब व इतिहास: {selectedCustomer.marathiName || selectedCustomer.name} (क्र.{' '}
                  {selectedCustomer.customerId})
                </span>
              </h3>
              <button onClick={() => setIsLedgerModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {ledgerLoading ? (
              <div className="py-12 text-center text-slate-400">
                <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-xs">हिशोब लोड होत आहे...</p>
              </div>
            ) : (
              <div className="space-y-4 mt-4">
                {/* Financial Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                    <p className="text-slate-500 font-semibold">एकूण दूध</p>
                    <p className="font-bold text-slate-800 text-sm mt-0.5">
                      {customerLedger?.summary?.totalMilkPurchased || 0} L
                    </p>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                    <p className="text-slate-500 font-semibold">दूध रक्कम</p>
                    <p className="font-bold text-blue-700 text-sm mt-0.5">
                      ₹{customerLedger?.summary?.totalMilkAmount || 0}
                    </p>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                    <p className="text-slate-500 font-semibold">जमा रक्कम</p>
                    <p className="font-bold text-emerald-700 text-sm mt-0.5">
                      ₹{customerLedger?.summary?.totalPaid || 0}
                    </p>
                  </div>
                  <div className="bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                    <p className="text-rose-600 font-bold">उर्वरित बाकी</p>
                    <p className="font-extrabold text-rose-700 text-sm mt-0.5">
                      ₹{customerLedger?.summary?.currentBalance || 0}
                    </p>
                  </div>
                </div>

                {/* Assigned Sheets */}
                <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100 flex items-center justify-between text-xs">
                  <span className="font-bold text-blue-900">वाटप केलेल्या शीट्स:</span>
                  <div className="flex flex-wrap gap-1">
                    {selectedCustomer.assignedSheets?.map((s) => (
                      <span key={s} className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-bold text-[10px]">
                        {getSheetDisplayName(s)}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Recent Payments Table */}
                <div>
                  <h4 className="font-bold text-xs text-slate-800 mb-1.5">अलिकडील देयके (Recent Payments):</h4>
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-600 font-bold">
                        <tr>
                          <th className="p-2">तारीख</th>
                          <th className="p-2">पद्धत</th>
                          <th className="p-2 text-right">रक्कम</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {customerLedger?.payments?.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="text-center py-4 text-slate-400">
                              कोणतेही देयक उपलब्ध नाही
                            </td>
                          </tr>
                        ) : (
                          customerLedger?.payments?.map((p) => (
                            <tr key={p._id}>
                              <td className="p-2 text-slate-600">
                                {new Date(p.paymentDate).toLocaleDateString('en-IN')}
                              </td>
                              <td className="p-2 uppercase font-mono text-[10px] text-slate-500">
                                {p.paymentMethod}
                              </td>
                              <td className="p-2 text-right font-bold text-emerald-700">₹{p.amount}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t">
                  <button
                    onClick={() => setIsLedgerModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
                  >
                    बंद करा
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Customers;
