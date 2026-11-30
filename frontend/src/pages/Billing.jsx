import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Modal from '../components/Modal';
import {
  Receipt,
  FileText,
  Printer,
  Download,
  Calendar,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Search,
  Eye,
  MessageCircle,
  QrCode,
  Check,
  Plus,
  Send,
  Copy,
  ExternalLink,
  UserCheck,
  AlertTriangle,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { generateSadguruInvoicePdf } from '../utils/pdfInvoice';
import DairyLogo from '../components/DairyLogo';
import AddExtraMilkModal from '../components/AddExtraMilkModal';
import AddDailyProductModal from '../components/AddDailyProductModal';

const Billing = () => {
  const { isAdmin } = useAuth();
  const { lang } = useLanguage();
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Bill detail modal
  const [selectedBill, setSelectedBill] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [billDailyEntries, setBillDailyEntries] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [qrUpdating, setQrUpdating] = useState(false);
  const [qrInfo, setQrInfo] = useState(null);
  const [showDailyBreakdown, setShowDailyBreakdown] = useState(false);

  // Single Customer Bill Generation Modal
  const [isSingleGenOpen, setIsSingleGenOpen] = useState(false);
  const [activeCustomers, setActiveCustomers] = useState([]);
  const [selectedCustId, setSelectedCustId] = useState('');
  const [singleGenYear, setSingleGenYear] = useState(now.getFullYear());
  const [singleGenMonth, setSingleGenMonth] = useState(now.getMonth() + 1);
  const [singleGenQrSlot, setSingleGenQrSlot] = useState('QR1');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [previewError, setPreviewError] = useState(null);
  const [singleGenerating, setSingleGenerating] = useState(false);

  // WhatsApp Share Modal
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [whatsAppLoading, setWhatsAppLoading] = useState(false);
  const [whatsAppData, setWhatsAppData] = useState(null);
  const [whatsAppBill, setWhatsAppBill] = useState(null);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  // Extra Milk & Other Products Modals
  const [showExtraMilkModal, setShowExtraMilkModal] = useState(false);
  const [showAddProductModal, setShowAddProductModal] = useState(false);

  // Business profile settings state
  const [dairySettings, setDairySettings] = useState(null);

  const months = [
    { value: 1, name: 'जानेवारी (Jan)' },
    { value: 2, name: 'फेब्रुवारी (Feb)' },
    { value: 3, name: 'मार्च (Mar)' },
    { value: 4, name: 'एप्रिल (Apr)' },
    { value: 5, name: 'मे (May)' },
    { value: 6, name: 'जून (Jun)' },
    { value: 7, name: 'जुलै (Jul)' },
    { value: 8, name: 'ऑगस्ट (Aug)' },
    { value: 9, name: 'सप्टेंबर (Sep)' },
    { value: 10, name: 'ऑक्टोबर (Oct)' },
    { value: 11, name: 'नोव्हेंबर (Nov)' },
    { value: 12, name: 'डिसेंबर (Dec)' },
  ];

  const fetchBills = async () => {
    try {
      setLoading(true);
      const res = await api.get('/bills', {
        params: {
          year: selectedYear,
          month: selectedMonth,
          status: statusFilter,
          search,
        },
      });
      if (res.data.success) {
        setBills(res.data.bills);
        setSummary(res.data.summary);
      }
    } catch (err) {
      console.error('Error fetching bills:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchActiveCustomers = async () => {
    try {
      const res = await api.get('/customers', { params: { status: 'active' } });
      if (res.data.success) {
        setActiveCustomers(res.data.customers || []);
      }
    } catch (err) {
      console.error('Error fetching active customers:', err);
    }
  };

  const fetchDairySettings = async () => {
    try {
      const res = await api.get('/settings');
      if (res.data.success && res.data.settings) {
        setDairySettings(res.data.settings);
        return res.data.settings;
      }
    } catch (err) {
      console.warn('Error fetching dairy settings:', err.message);
    }
    return null;
  };

  useEffect(() => {
    fetchBills();
  }, [selectedYear, selectedMonth, statusFilter, search]);

  useEffect(() => {
    fetchActiveCustomers();
    fetchDairySettings();
  }, []);

  // Bulk Generate All Monthly Bills
  const handleGenerateAllBills = async () => {
    if (!window.confirm(`${selectedMonth}/${selectedYear} महिन्याची सर्व ग्राहकांची बिले तयार करायची आहेत का?`)) {
      return;
    }
    try {
      setGenerating(true);
      const res = await api.post('/bills/generate', {
        year: selectedYear,
        month: selectedMonth,
      });
      if (res.data.success) {
        alert(res.data.message);
        fetchBills();
      }
    } catch (err) {
      alert('Error generating bills: ' + (err.response?.data?.message || err.message));
    } finally {
      setGenerating(false);
    }
  };

  // Open Single Customer Bill Generation Modal
  const handleOpenSingleGenModal = () => {
    setSelectedCustId(activeCustomers.length > 0 ? activeCustomers[0]._id : '');
    setSingleGenYear(selectedYear);
    setSingleGenMonth(selectedMonth);
    setSingleGenQrSlot('QR1');
    setPreviewData(null);
    setPreviewError(null);
    setIsSingleGenOpen(true);
  };

  // Fetch Bill Preview for Single Customer
  const handleFetchPreview = async (cId, y, m) => {
    const custId = cId || selectedCustId;
    const yearVal = y || singleGenYear;
    const monthVal = m || singleGenMonth;

    if (!custId) {
      setPreviewError('कृपया ग्राहक निवडा');
      return;
    }

    try {
      setPreviewLoading(true);
      setPreviewError(null);
      setPreviewData(null);
      const res = await api.post('/bills/preview', {
        customerId: custId,
        year: yearVal,
        month: monthVal,
      });
      if (res.data.success) {
        setPreviewData(res.data.preview);
      }
    } catch (err) {
      setPreviewError(err.response?.data?.message || 'पूर्वावलोकन मिळवताना त्रुटी आली');
    } finally {
      setPreviewLoading(false);
    }
  };

  // Trigger preview when customer, month or year changes in modal
  useEffect(() => {
    if (isSingleGenOpen && selectedCustId) {
      handleFetchPreview(selectedCustId, singleGenYear, singleGenMonth);
    }
  }, [isSingleGenOpen, selectedCustId, singleGenYear, singleGenMonth]);

  // Execute Single Customer Bill Generation (or Regeneration)
  const handleExecuteSingleGeneration = async (regenerate = false) => {
    if (!selectedCustId) {
      alert('कृपया ग्राहक निवडा');
      return;
    }
    try {
      setSingleGenerating(true);
      const res = await api.post('/bills/generate', {
        customerId: selectedCustId,
        year: singleGenYear,
        month: singleGenMonth,
        selectedQRCode: singleGenQrSlot,
        regenerate,
      });

      if (res.data.success) {
        alert(res.data.message);
        setIsSingleGenOpen(false);
        fetchBills();
        // Open generated bill in detail view
        if (res.data.bills && res.data.bills.length > 0) {
          handleOpenDetail(res.data.bills[0]);
        }
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      if (err.response?.status === 409) {
        if (window.confirm(`${msg}\n\nतुम्हाला हे बिल पुन्हा तयार (Regenerate) करायचे आहे का?`)) {
          handleExecuteSingleGeneration(true);
          return;
        }
      } else {
        alert('त्रुटी: ' + msg);
      }
    } finally {
      setSingleGenerating(false);
    }
  };

  // Open Detail Modal
  const handleOpenDetail = async (bill) => {
    setSelectedBill(bill);
    setIsDetailOpen(true);
    setQrInfo(null);
    try {
      setDetailLoading(true);
      const [billRes, qrRes] = await Promise.all([
        api.get(`/bills/${bill._id}`),
        api.get(`/bills/${bill._id}/qr-image`),
      ]);
      if (billRes.data.success) {
        setSelectedBill(billRes.data.bill);
        setBillDailyEntries(billRes.data.dailyEntries || []);
      }
      if (qrRes.data.success && qrRes.data.hasQR) {
        setQrInfo(qrRes.data.qr);
      }
    } catch (err) {
      console.error('Error fetching bill detail:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  // Regenerate an already existing bill from detail modal
  const handleRegenerateFromDetail = async () => {
    if (!selectedBill) return;
    if (!window.confirm(`ग्राहक '${selectedBill.customerName}' चे हे बिल अद्ययावत नोंदींनुसार पुन्हा तयार (Regenerate) करायचे आहे का?`)) {
      return;
    }
    try {
      setDetailLoading(true);
      const res = await api.post('/bills/generate', {
        customerId: selectedBill.customer?._id || selectedBill.customer,
        year: selectedBill.year,
        month: selectedBill.month,
        selectedQRCode: selectedBill.selectedQRCode || 'QR1',
        regenerate: true,
      });
      if (res.data.success && res.data.bills?.[0]) {
        alert('बिल यशस्वीरीत्या पुन्हा तयार (Regenerated) झाले!');
        setSelectedBill(res.data.bills[0]);
        fetchBills();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'पुन्हा बिल तयार करताना त्रुटी आली');
    } finally {
      setDetailLoading(false);
    }
  };

  // Change selected QR code for an individual customer's bill
  const handleSelectQRCode = async (slot) => {
    if (!selectedBill) return;
    setQrUpdating(true);
    try {
      const res = await api.put(`/bills/${selectedBill._id}/select-qr`, { slot });
      if (res.data.success) {
        const updatedBill = res.data.bill;
        setSelectedBill(updatedBill);
        setBills((prev) => prev.map((b) => (b._id === updatedBill._id ? { ...b, selectedQRCode: slot } : b)));

        // Refresh QR image info
        const qrRes = await api.get(`/bills/${selectedBill._id}/qr-image`);
        if (qrRes.data.success && qrRes.data.hasQR) {
          setQrInfo(qrRes.data.qr);
        } else {
          setQrInfo(null);
        }
      }
    } catch (err) {
      alert(err.response?.data?.message || 'QR कोड बदलताना त्रुटी आली');
    } finally {
      setQrUpdating(false);
    }
  };

  // Open WhatsApp Share Modal
  const handleOpenWhatsApp = async (bill) => {
    setWhatsAppBill(bill);
    setWhatsAppData(null);
    setCopiedSuccess(false);
    setIsWhatsAppOpen(true);
    setWhatsAppLoading(true);
    try {
      const res = await api.get(`/bills/${bill._id}/whatsapp-message`);
      if (res.data.success) {
        setWhatsAppData(res.data);
      }
    } catch (err) {
      alert('WhatsApp संदेश तयार करताना त्रुटी आली: ' + (err.response?.data?.message || err.message));
    } finally {
      setWhatsAppLoading(false);
    }
  };

  // Copy WhatsApp Message to Clipboard
  const handleCopyWhatsAppMessage = () => {
    if (whatsAppData?.message) {
      navigator.clipboard.writeText(whatsAppData.message);
      setCopiedSuccess(true);
      setTimeout(() => setCopiedSuccess(false), 2500);
    }
  };

  // Open WhatsApp URL and record timestamp
  const handleLaunchWhatsApp = async () => {
    if (!whatsAppData?.whatsappUrl || !whatsAppBill) return;

    window.open(whatsAppData.whatsappUrl, '_blank');

    try {
      await api.post(`/bills/${whatsAppBill._id}/whatsapp-sent`);
      setBills((prev) =>
        prev.map((b) => (b._id === whatsAppBill._id ? { ...b, whatsappStatus: 'sent' } : b))
      );
    } catch (e) {
      console.warn('Failed to mark WhatsApp status:', e.message);
    }
  };

  // Generate Professional PDF Bill Invoice including the selected QR code
  const handleDownloadPdf = async (bill) => {
    try {
      // 1. Fetch latest saved business settings directly from database
      let currentSettings = dairySettings;
      try {
        const setRes = await api.get('/settings');
        if (setRes.data.success && setRes.data.settings) {
          currentSettings = setRes.data.settings;
          setDairySettings(currentSettings);
        }
      } catch (e) {
        console.warn('Fresh settings fetch failed, using state:', e.message);
      }

      // 2. Fetch selected QR image
      let qrData = null;
      try {
        const qrRes = await api.get(`/bills/${bill._id}/qr-image`);
        if (qrRes.data.success && qrRes.data.hasQR) {
          qrData = qrRes.data.qr;
        }
      } catch (e) {
        console.warn('QR fetch for PDF failed:', e.message);
      }

      // 3. Generate PDF with dynamic settings passed
      const doc = await generateSadguruInvoicePdf(bill, qrData, currentSettings || {});
      doc.save(`SADGURU_DAIRY_BILL_${bill.customerId}_${bill.month}_${bill.year}.pdf`);
    } catch (err) {
      alert('Error downloading PDF: ' + err.message);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <DairyLogo size="md" showText={false} />
          <div>
            <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-blue-600" />
              <span>{lang === 'mr' ? 'मासिक बिलिंग आणि पावत्या' : 'Billing & Invoices'}</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              गाय व म्हैस दुधाचा स्वतंत्र हिशोब, अचूक A4 PDF पावती, वैयक्तिक QR निवड व WhatsApp बिल शेअरिंग
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
            className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 focus:ring-2 focus:ring-blue-500"
          >
            {months.map((m) => (
              <option key={m.value} value={m.value}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
            className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 focus:ring-2 focus:ring-blue-500"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              {/* Extra Milk Button */}
              <button
                onClick={() => setShowExtraMilkModal(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all"
                title="विशिष्ट तारखेसाठी जादा दूध नोंदवा"
              >
                <Plus className="w-4 h-4" />
                <span>+ जादा दूध</span>
              </button>

              {/* Add Other Products Button */}
              <button
                onClick={() => setShowAddProductModal(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all"
                title="पनीर, तूप, दही इत्यादी उत्पादने जोडा"
              >
                <Plus className="w-4 h-4" />
                <span>+ इतर उत्पादने</span>
              </button>

              {/* Single Customer Bill Generator Button */}
              <button
                onClick={handleOpenSingleGenModal}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all"
                title="एका ग्राहकाचे बिल तपासून तयार करा"
              >
                <Plus className="w-4 h-4" />
                <span>ग्राहक बिल तयार करा</span>
              </button>

              {/* Bulk Generate All Bills Button */}
              <button
                onClick={handleGenerateAllBills}
                disabled={generating}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-50"
                title="सर्व सक्रिय ग्राहकांची या महिन्याची बिले तयार करा"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>तयार होत आहेत...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>सर्व मासिक बिले</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold">एकूण बिल आकारणी (Billed)</p>
              <p className="text-xl font-extrabold text-blue-900 mt-0.5">₹{summary.totalBilled}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
              <Receipt className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold">एकूण जमा रक्कम (Collected)</p>
              <p className="text-xl font-extrabold text-emerald-700 mt-0.5">₹{summary.totalCollected}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold">एकूण येणे बाकी (Pending)</p>
              <p className="text-xl font-extrabold text-rose-600 mt-0.5">₹{summary.totalPending}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600">
              <AlertCircle className="w-5 h-5" />
            </div>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="ग्राहक शोधा (नाव किंवा ग्राहक क्र.)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">सर्व स्थिती (All Bills)</option>
          <option value="unpaid">बाकी (Unpaid)</option>
          <option value="partially_paid">अंशतः जमा (Partial)</option>
          <option value="paid">पूर्ण भरले (Paid)</option>
        </select>
      </div>

      {/* Bills Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-3 px-3 w-14 text-center">क्र.</th>
                <th className="py-3 px-4">ग्राहक नाव</th>
                <th className="py-3 px-3 text-center">दूध प्रकार</th>
                <th className="py-3 px-3 text-center">गाय दूध (L)</th>
                <th className="py-3 px-3 text-center">म्हैस दूध (L)</th>
                <th className="py-3 px-3 text-center">एकूण दूध</th>
                <th className="py-3 px-3 text-right">दूध रक्कम</th>
                <th className="py-3 px-3 text-right">मागील बाकी</th>
                <th className="py-3 px-3 text-right font-extrabold text-blue-900">एकूण बिल</th>
                <th className="py-3 px-3 text-right text-emerald-700">जमा</th>
                <th className="py-3 px-3 text-right text-rose-600">शिल्लक</th>
                <th className="py-3 px-3 text-center">पेमेंट QR</th>
                <th className="py-3 px-3 text-center">स्थिती</th>
                <th className="py-3 px-4 text-center">कृती</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="14" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p>बिले लोड होत आहेत...</p>
                  </td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan="14" className="py-10 text-center text-slate-400">
                    या महिन्याची बिले अद्याप तयार केलेली नाहीत. वरील "ग्राहक बिल तयार करा" किंवा "सर्व मासिक बिले" बटणावर क्लिक करा.
                  </td>
                </tr>
              ) : (
                bills.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                      #{b.customerId}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800">
                      <div>{b.customerName}</div>
                      {b.customerMobile && (
                        <div className="text-[10px] text-slate-400 font-mono">{b.customerMobile}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          b.milkType === 'B' || (b.cowMilkLitres > 0 && b.buffaloLitres > 0)
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : b.milkType === 'M'
                            ? 'bg-purple-50 text-purple-700 border border-purple-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {b.milkType === 'B' || (b.cowMilkLitres > 0 && b.buffaloLitres > 0)
                          ? 'दोन्ही'
                          : b.milkType === 'M'
                          ? 'म्हैस'
                          : 'गाय'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-semibold text-amber-800">
                      {b.cowMilkLitres !== undefined ? `${b.cowMilkLitres} L` : (b.milkType === 'M' ? '-' : `${b.totalLitres} L`)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-semibold text-purple-800">
                      {b.buffaloLitres > 0 ? `${b.buffaloLitres} L` : (b.milkType === 'M' ? `${b.totalLitres} L` : '-')}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-blue-700">
                      {b.totalLitres} L
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold">₹{b.milkAmount}</td>
                    <td className="py-2.5 px-3 text-right text-slate-500">
                      {b.previousBalance > 0 ? `₹${b.previousBalance}` : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-blue-950">
                      ₹{b.finalAmount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                      ₹{b.paidAmount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-rose-600">
                      ₹{b.balanceAmount}
                    </td>
                    {/* Selected QR Badge */}
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          b.selectedQRCode === 'QR1'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : b.selectedQRCode === 'QR2'
                            ? 'bg-blue-100 text-blue-800 border border-blue-300'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <QrCode className="w-3 h-3" />
                        <span>{b.selectedQRCode || 'अनिवडित'}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          b.status === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : b.status === 'partially_paid'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {b.status === 'paid' ? 'पूर्ण भरले' : b.status === 'partially_paid' ? 'अंशतः' : 'बाकी'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenDetail(b)}
                          className="p-1 rounded text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          title="तपशील पहा / QR निवडा"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDownloadPdf(b)}
                          className="p-1 rounded text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                          title="A4 PDF पावती डाऊनलोड करा"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenWhatsApp(b)}
                          className="p-1 rounded text-slate-500 hover:text-green-600 hover:bg-green-50 transition-colors"
                          title="WhatsApp वर बिल शेअर करा"
                        >
                          <MessageCircle className="w-4 h-4 text-green-600" />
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

      {/* Modal: Single Customer Bill Generator & Preview */}
      <Modal
        isOpen={isSingleGenOpen}
        onClose={() => setIsSingleGenOpen(false)}
        maxWidth="max-w-2xl"
        title="ग्राहक बिल तयार करा (Single Customer Bill)"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200">
            {/* Customer Dropdown */}
            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ग्राहक निवडा (Customer) *
              </label>
              <select
                value={selectedCustId}
                onChange={(e) => setSelectedCustId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-semibold focus:ring-2 focus:ring-indigo-500"
              >
                {activeCustomers.length === 0 ? (
                  <option value="">कोणतेही ग्राहक उपलब्ध नाहीत</option>
                ) : (
                  activeCustomers.map((c) => (
                    <option key={c._id} value={c._id}>
                      #{c.customerId} - {c.marathiName || c.name} ({c.milkType === 'B' ? 'दोन्ही' : c.milkType === 'M' ? 'म्हैस' : 'गाय'})
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Month */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                महिना (Month) *
              </label>
              <select
                value={singleGenMonth}
                onChange={(e) => setSingleGenMonth(parseInt(e.target.value, 10))}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-semibold focus:ring-2 focus:ring-indigo-500"
              >
                {months.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Year */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                वर्ष (Year) *
              </label>
              <select
                value={singleGenYear}
                onChange={(e) => setSingleGenYear(parseInt(e.target.value, 10))}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-semibold focus:ring-2 focus:ring-indigo-500"
              >
                {[2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Payment QR Selection for this Bill */}
          <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2">
            <label className="block text-xs font-bold text-slate-800">
              पेमेंट QR कोड निवडा (Payment QR for Invoice):
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setSingleGenQrSlot('QR1')}
                className={`p-2 rounded-lg border text-left text-xs font-semibold transition-all ${
                  singleGenQrSlot === 'QR1'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>QR Code 1</span>
                  {singleGenQrSlot === 'QR1' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                </div>
                <div className="text-[10px] text-emerald-700 font-normal">मुख्य खाते (Primary)</div>
              </button>

              <button
                type="button"
                onClick={() => setSingleGenQrSlot('QR2')}
                className={`p-2 rounded-lg border text-left text-xs font-semibold transition-all ${
                  singleGenQrSlot === 'QR2'
                    ? 'border-blue-500 bg-blue-50 text-blue-900 ring-2 ring-blue-500/20'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>QR Code 2</span>
                  {singleGenQrSlot === 'QR2' && <Check className="w-3.5 h-3.5 text-blue-600" />}
                </div>
                <div className="text-[10px] text-blue-700 font-normal">पर्यायी खाते (Secondary)</div>
              </button>

              <button
                type="button"
                onClick={() => setSingleGenQrSlot('')}
                className={`p-2 rounded-lg border text-left text-xs font-semibold transition-all ${
                  singleGenQrSlot === ''
                    ? 'border-slate-400 bg-slate-100 text-slate-900'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>डिफॉल्ट UPI</span>
                  {singleGenQrSlot === '' && <Check className="w-3.5 h-3.5 text-slate-600" />}
                </div>
                <div className="text-[10px] text-slate-500 font-normal">कोणताही QR नाही</div>
              </button>
            </div>
          </div>

          {/* Preview State Display */}
          {previewLoading ? (
            <div className="py-8 text-center text-slate-500">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
              <p className="text-xs">दूध नोंदी व हिशोब तपासत आहे (Checking milk entries)...</p>
            </div>
          ) : previewError ? (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">बिल तयार करण्यात अडचण:</p>
                <p className="mt-0.5">{previewError}</p>
              </div>
            </div>
          ) : previewData ? (
            <div className="space-y-3">
              {/* Warning if 0 entries */}
              {!previewData.hasEntries && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">दूध नोंद उपलब्ध नाही (No milk entries found):</p>
                    <p className="mt-0.5">{previewData.warning}</p>
                  </div>
                </div>
              )}

              {/* Notice if already exists */}
              {previewData.isExisting && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">बिल आधीच अस्तित्वात आहे:</p>
                    <p className="mt-0.5">
                      या ग्राहकाचे या महिन्याचे बिल आधीच तयार झालेले आहे (बिल क्र: {previewData.existingBillNumber}). नवीन नोंदी समाविष्ट करण्यासाठी "बिल पुन्हा तयार करा (Regenerate)" बटण वापरा.
                    </p>
                  </div>
                </div>
              )}

              {/* Preview Summary Card */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 text-xs space-y-2">
                <div className="flex justify-between items-center font-bold text-slate-800 pb-2 border-b border-slate-200">
                  <span>ग्राहक: {previewData.customer.name} (#{previewData.customer.customerId})</span>
                  <span className="text-indigo-600">{previewData.monthName} {previewData.year}</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-slate-600">
                  <div>
                    गाय दूध: <strong>{previewData.cowMilkLitres || 0} L</strong> × ₹{previewData.milkRate} = ₹{previewData.cowMilkAmount || 0}
                  </div>
                  <div>
                    म्हैस दूध: <strong>{previewData.buffaloLitres || 0} L</strong> × ₹{previewData.buffaloRate || 75} = ₹{previewData.buffaloAmount || 0}
                  </div>
                  <div>
                    एकूण दूध: <strong>{previewData.totalLitres} L</strong> (₹{previewData.milkAmount})
                  </div>
                  {previewData.previousBalance > 0 && (
                    <div className="text-rose-600">
                      मागील बाकी: ₹{previewData.previousBalance}
                    </div>
                  )}
                  {previewData.otherCharges > 0 && (
                    <div>
                      इतर आकार: ₹{previewData.otherCharges}
                    </div>
                  )}

                  {previewData.productAmount > 0 && (
                    <div className="col-span-2 pt-1 border-t border-slate-200">
                      <div className="font-bold text-slate-800 mb-1 flex items-center justify-between">
                        <span>🛍️ इतर दुग्धजन्य पदार्थ:</span>
                        <span className="text-blue-700 font-extrabold">₹{previewData.productAmount}</span>
                      </div>
                      <div className="space-y-1 text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-slate-200">
                        {previewData.productItems && previewData.productItems.length > 0 ? (
                          previewData.productItems.map((p, idx) => (
                            <div key={idx} className="flex justify-between items-center">
                              <span>• {p.productName} ({p.quantity} {p.unit || 'नग'} @ ₹{p.unitPrice})</span>
                              <span className="font-bold text-slate-800">₹{p.totalAmount}</span>
                            </div>
                          ))
                        ) : (
                          <div className="flex justify-between">
                            <span>इतर उत्पादने</span>
                            <span className="font-bold">₹{previewData.productAmount}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200 flex justify-between items-center font-extrabold text-sm text-slate-900">
                  <span>एकूण देय रक्कम (Total Bill):</span>
                  <span className="text-emerald-700 font-black text-base">₹{previewData.finalAmount}</span>
                </div>
              </div>
            </div>
          ) : null}

          {/* Action Buttons */}
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsSingleGenOpen(false)}
              className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
            >
              रद्द करा
            </button>

            {previewData && (
              <button
                type="button"
                disabled={singleGenerating || (!previewData.hasEntries && !previewData.isExisting)}
                onClick={() => handleExecuteSingleGeneration(previewData.isExisting)}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs flex items-center gap-1.5 transition-all ${
                  previewData.isExisting
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {singleGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>तयार होत आहे...</span>
                  </>
                ) : previewData.isExisting ? (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    <span>बिल पुन्हा तयार करा (Regenerate)</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    <span>बिल तयार करा (Generate Bill)</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </Modal>

      {/* Modal: WhatsApp Share */}
      <Modal
        isOpen={isWhatsAppOpen}
        onClose={() => setIsWhatsAppOpen(false)}
        maxWidth="max-w-lg"
        title="WhatsApp वर बिल पाठवा"
      >
        <div className="space-y-4">
          {whatsAppLoading ? (
            <div className="py-8 text-center text-slate-500">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-green-600" />
              <p className="text-xs">संदेश तयार करत आहे...</p>
            </div>
          ) : whatsAppData ? (
            <div className="space-y-3.5">
              <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs flex items-center justify-between">
                <div>
                  <span className="text-slate-500">ग्राहक नाव:</span>
                  <p className="font-bold text-slate-900 text-sm">{whatsAppData.customerName}</p>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">WhatsApp नंबर:</span>
                  <p className="font-bold text-slate-900 font-mono">
                    {whatsAppData.phone ? `+${whatsAppData.phone}` : 'मोबाईल नंबर नोंदवलेला नाही'}
                  </p>
                </div>
              </div>

              {/* Message Box */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    ग्राहकाला पाठवला जाणारा संदेश:
                  </label>
                  <button
                    onClick={handleCopyWhatsAppMessage}
                    className="flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-semibold"
                  >
                    {copiedSuccess ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-600">कॉपी झाले!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>मेसेज कॉपी करा</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-sans whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto">
                  {whatsAppData.message}
                </pre>
              </div>

              {/* Notice */}
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-[11px] text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-700 flex-shrink-0" />
                  <span>महत्त्वाची सूचना (Important):</span>
                </p>
                <p>
                  1. फक्त 'WhatsApp उघडा' बटण दाबल्याने बिल पोहोचले असा अर्थ होत नाही. WhatsApp मध्ये जाऊन पाठवणे आवश्यक आहे.
                </p>
                <p>
                  2. ग्राहकाला संपूर्ण पावती पाठवण्यासाठी खालील 'PDF बिल डाऊनलोड करा' बटणाने पावती जतन करा आणि WhatsApp मध्ये सोबत अटॅच करा.
                </p>
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-end gap-2 pt-2 border-t border-slate-200">
                {whatsAppBill && (
                  <button
                    onClick={() => handleDownloadPdf(whatsAppBill)}
                    className="w-full sm:w-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Download className="w-4 h-4 text-slate-600" />
                    <span>PDF बिल डाऊनलोड करा</span>
                  </button>
                )}

                <button
                  onClick={handleLaunchWhatsApp}
                  className="w-full sm:w-auto px-5 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp उघडा (Open WhatsApp)</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </Modal>

      {/* Detailed Bill View & QR Code Selector Modal */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        maxWidth="max-w-2xl"
        title={
          selectedBill
            ? `${selectedBill.customerName} - ${selectedBill.month}/${selectedBill.year} दुधाचे बिल`
            : 'बिल तपशील'
        }
      >
        {selectedBill && (
          <div className="space-y-4">
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 text-xs space-y-2">
              <div className="flex justify-between font-semibold">
                <span>बिल क्रमांक: {selectedBill.billNumber}</span>
                <span>तारीख: {new Date(selectedBill.billDate).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between">
                <span>ग्राहक: {selectedBill.customerName} (क्र. #{selectedBill.customerId})</span>
                <span>दूध प्रकार: {selectedBill.milkType === 'B' ? 'दोन्ही (गाय व म्हैस)' : selectedBill.milkType === 'M' ? 'म्हैस' : 'गाय'}</span>
              </div>
            </div>

            {/* QR CODE SELECTION SECTION */}
            <div className="p-4 bg-gradient-to-r from-slate-50 to-blue-50/50 border border-slate-200 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-indigo-600" />
                  <h4 className="text-xs font-bold text-slate-800">
                    पेमेंट QR कोड निवडा (Select Payment QR for this Bill):
                  </h4>
                </div>
                {qrUpdating && <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />}
              </div>

              {/* QR Options */}
              <div className="grid grid-cols-3 gap-2.5">
                {/* QR 1 */}
                <button
                  type="button"
                  disabled={!isAdmin || qrUpdating}
                  onClick={() => handleSelectQRCode('QR1')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    selectedBill.selectedQRCode === 'QR1'
                      ? 'border-emerald-500 bg-emerald-50/70 shadow-xs ring-2 ring-emerald-500/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-xs text-slate-900">QR Code 1</span>
                    {selectedBill.selectedQRCode === 'QR1' && (
                      <Check className="w-4 h-4 text-emerald-600 font-extrabold" />
                    )}
                  </div>
                  <p className="text-[11px] text-emerald-700 font-semibold truncate">मुख्य खाते (Primary)</p>
                </button>

                {/* QR 2 */}
                <button
                  type="button"
                  disabled={!isAdmin || qrUpdating}
                  onClick={() => handleSelectQRCode('QR2')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    selectedBill.selectedQRCode === 'QR2'
                      ? 'border-blue-500 bg-blue-50/70 shadow-xs ring-2 ring-blue-500/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-xs text-slate-900">QR Code 2</span>
                    {selectedBill.selectedQRCode === 'QR2' && (
                      <Check className="w-4 h-4 text-blue-600 font-extrabold" />
                    )}
                  </div>
                  <p className="text-[11px] text-blue-700 font-semibold truncate">पर्यायी खाते (Secondary)</p>
                </button>

                {/* None */}
                <button
                  type="button"
                  disabled={!isAdmin || qrUpdating}
                  onClick={() => handleSelectQRCode('')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    !selectedBill.selectedQRCode
                      ? 'border-slate-400 bg-slate-100 shadow-xs'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-xs text-slate-600">कोणताही नाही</span>
                    {!selectedBill.selectedQRCode && <Check className="w-4 h-4 text-slate-600" />}
                  </div>
                  <p className="text-[11px] text-slate-500">डिफॉल्ट UPI ID</p>
                </button>
              </div>

              {/* Preview Attached QR */}
              {qrInfo && (
                <div className="flex items-center gap-3 pt-2 border-t border-slate-200/80">
                  {qrInfo.dataUrl && (
                    <img
                      src={qrInfo.dataUrl}
                      alt="Selected QR"
                      className="w-12 h-12 object-contain rounded-lg border border-slate-200 bg-white p-1"
                    />
                  )}
                  <div className="text-xs">
                    <p className="font-bold text-slate-800">{qrInfo.name || selectedBill.selectedQRCode}</p>
                    <p className="font-mono text-slate-600 text-[11px]">UPI: {qrInfo.upiId}</p>
                    <p className="text-[10px] text-emerald-600 font-semibold">
                      हाच QR कोड या ग्राहकाच्या PDF बिलामध्ये जोडला जाईल
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Bill Summary Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 text-left">तपशील</th>
                    <th className="py-2 px-3 text-center">प्रमाण</th>
                    <th className="py-2 px-3 text-right">दर</th>
                    <th className="py-2 px-3 text-right">रक्कम</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {/* Cow Milk Row */}
                  {(selectedBill.cowMilkLitres > 0 || selectedBill.milkType === 'G' || selectedBill.milkType === 'B') && (
                    <tr>
                      <td className="py-2 px-3 font-medium text-amber-900">गाय दूध (Cow Milk)</td>
                      <td className="py-2 px-3 text-center font-bold">{selectedBill.cowMilkLitres || (selectedBill.milkType === 'M' ? 0 : selectedBill.totalLitres)} L</td>
                      <td className="py-2 px-3 text-right">₹{selectedBill.cowMilkRate || selectedBill.milkRate}</td>
                      <td className="py-2 px-3 text-right font-semibold">
                        ₹{(selectedBill.cowMilkAmount !== undefined ? selectedBill.cowMilkAmount : ((selectedBill.cowMilkLitres || 0) * (selectedBill.cowMilkRate || selectedBill.milkRate))).toFixed(2)}
                      </td>
                    </tr>
                  )}

                  {/* Buffalo Milk Row */}
                  {(selectedBill.buffaloLitres > 0 || selectedBill.milkType === 'M' || selectedBill.milkType === 'B') && (
                    <tr>
                      <td className="py-2 px-3 font-medium text-purple-900">म्हैस दूध (Buffalo Milk)</td>
                      <td className="py-2 px-3 text-center font-bold">{selectedBill.buffaloLitres || (selectedBill.milkType === 'M' ? selectedBill.totalLitres : 0)} L</td>
                      <td className="py-2 px-3 text-right">₹{selectedBill.buffaloRate || 75}</td>
                      <td className="py-2 px-3 text-right font-semibold">
                        ₹{(selectedBill.buffaloAmount !== undefined ? selectedBill.buffaloAmount : ((selectedBill.buffaloLitres || 0) * (selectedBill.buffaloRate || 75))).toFixed(2)}
                      </td>
                    </tr>
                  )}

                  <tr className="bg-blue-50/50 font-bold">
                    <td className="py-2 px-3 text-blue-900">एकूण दूध खरेदी (Total Milk)</td>
                    <td className="py-2 px-3 text-center text-blue-900">{selectedBill.totalLitres} L</td>
                    <td className="py-2 px-3 text-right text-slate-400">-</td>
                    <td className="py-2 px-3 text-right text-blue-900 font-extrabold">₹{selectedBill.milkAmount}</td>
                  </tr>

                  {selectedBill.productAmount > 0 && (
                    <tr>
                      <td className="py-2 px-3 font-medium">इतर दुग्ध पदार्थ</td>
                      <td className="py-2 px-3 text-center">{selectedBill.productItems?.length || 0} वस्तू</td>
                      <td className="py-2 px-3 text-right text-slate-400">-</td>
                      <td className="py-2 px-3 text-right font-semibold">₹{selectedBill.productAmount}</td>
                    </tr>
                  )}

                  {selectedBill.productItems && selectedBill.productItems.length > 0 && (
                    selectedBill.productItems.map((item, idx) => (
                      <tr key={`prod-${idx}`} className="bg-amber-50/40 text-[11px] text-slate-700">
                        <td className="py-1.5 px-3 pl-6 font-medium">
                          • {item.productName || item.name}
                          {item.deliveryDate ? ` (${new Date(item.deliveryDate).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit' })})` : ''}
                        </td>
                        <td className="py-1.5 px-3 text-center">
                          {item.quantity} {item.unit || 'नग'}
                        </td>
                        <td className="py-1.5 px-3 text-right text-slate-500">₹{item.rate}</td>
                        <td className="py-1.5 px-3 text-right font-semibold text-slate-800">₹{item.amount}</td>
                      </tr>
                    ))
                  )}

                  {selectedBill.previousBalance > 0 && (
                    <tr>
                      <td className="py-2 px-3 font-medium text-rose-600">मागील बाकी (Previous Balance)</td>
                      <td className="py-2 px-3 text-center">-</td>
                      <td className="py-2 px-3 text-right text-slate-400">-</td>
                      <td className="py-2 px-3 text-right text-rose-600 font-bold">₹{selectedBill.previousBalance}</td>
                    </tr>
                  )}

                  {selectedBill.otherCharges > 0 && (
                    <tr>
                      <td className="py-2 px-3 font-medium">इतर आकार / पोहोच आकार</td>
                      <td className="py-2 px-3 text-center">-</td>
                      <td className="py-2 px-3 text-right text-slate-400">-</td>
                      <td className="py-2 px-3 text-right font-semibold">₹{selectedBill.otherCharges}</td>
                    </tr>
                  )}

                  {selectedBill.discount > 0 && (
                    <tr>
                      <td className="py-2 px-3 font-medium text-emerald-600">सूट (Discount)</td>
                      <td className="py-2 px-3 text-center">-</td>
                      <td className="py-2 px-3 text-right text-slate-400">-</td>
                      <td className="py-2 px-3 text-right text-emerald-600 font-bold">-₹{selectedBill.discount}</td>
                    </tr>
                  )}

                  <tr className="bg-slate-900 text-white font-bold text-sm">
                    <td className="py-2.5 px-3">एकूण देय रक्कम (Total Payable)</td>
                    <td className="py-2.5 px-3 text-center">-</td>
                    <td className="py-2.5 px-3 text-right text-slate-400">-</td>
                    <td className="py-2.5 px-3 text-right text-amber-300 font-black">₹{selectedBill.finalAmount}</td>
                  </tr>

                  <tr className="text-emerald-700 font-bold">
                    <td className="py-2 px-3">जमा रक्कम (Amount Paid)</td>
                    <td className="py-2 px-3 text-center">-</td>
                    <td className="py-2 px-3 text-right text-slate-400">-</td>
                    <td className="py-2 px-3 text-right">₹{selectedBill.paidAmount}</td>
                  </tr>

                  <tr className="text-rose-600 font-extrabold text-sm bg-rose-50/40">
                    <td className="py-2 px-3">शिल्लक बाकी (Balance Due)</td>
                    <td className="py-2 px-3 text-center">-</td>
                    <td className="py-2 px-3 text-right text-slate-400">-</td>
                    <td className="py-2 px-3 text-right">₹{selectedBill.balanceAmount}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Daily Milk Breakdown (3 vertical 10-day sections: 1-10, 11-20, 21-31) */}
            {selectedBill.dailyMilkBreakdown && selectedBill.dailyMilkBreakdown.length > 0 && (
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
                <button
                  type="button"
                  onClick={() => setShowDailyBreakdown(!showDailyBreakdown)}
                  className="w-full flex items-center justify-between p-3 bg-slate-100 hover:bg-slate-200/70 text-slate-800 font-bold text-xs transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600" />
                    दैनिक दूध तपशील (Daily Milk Details - ३ विभाग / 3 Sections)
                  </span>
                  <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {showDailyBreakdown ? 'तपशील लपवा ▲' : 'तपशील पहा ▼'}
                  </span>
                </button>

                {showDailyBreakdown && (
                  <div className="p-3 space-y-3 max-h-96 overflow-y-auto">
                    {[
                      { title: 'विभाग १: दिवस १ ते १० (Day 1–10)', start: 1, end: 10 },
                      { title: 'विभाग २: दिवस ११ ते २० (Day 11–20)', start: 11, end: 20 },
                      {
                        title: `विभाग ३: दिवस २१ ते ${selectedBill.dailyMilkBreakdown.length} (Day 21–${selectedBill.dailyMilkBreakdown.length})`,
                        start: 21,
                        end: selectedBill.dailyMilkBreakdown.length,
                      },
                    ].map((sec, secIdx) => {
                      const daysSlice = selectedBill.dailyMilkBreakdown.slice(sec.start - 1, sec.end);
                      const isCowOnly = selectedBill.milkType === 'G' && (selectedBill.buffaloLitres || 0) === 0;
                      const isBuffOnly = selectedBill.milkType === 'M' && (selectedBill.cowMilkLitres || 0) === 0;
                      const showBoth = !isCowOnly && !isBuffOnly;

                      return (
                        <div key={secIdx} className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-2xs">
                          <div className="bg-slate-100/90 px-3 py-1.5 border-b border-slate-200 font-bold text-[11px] text-slate-700 flex items-center justify-between">
                            <span>{sec.title}</span>
                            <span className="text-[10px] text-slate-500 font-normal">
                              {daysSlice.reduce((s, d) => s + (d.totalLitres || 0), 0).toFixed(2)} L
                            </span>
                          </div>
                          <table className="w-full text-[11px]">
                            <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold text-[10px]">
                              <tr>
                                <th className="py-1 px-2 text-center w-12">दिवस</th>
                                <th className="py-1 px-2 text-left">दिनांक</th>
                                {!isBuffOnly && <th className="py-1 px-2 text-center text-amber-800">गाय दूध (L)</th>}
                                {!isCowOnly && <th className="py-1 px-2 text-center text-purple-800">म्हैस दूध (L)</th>}
                                {showBoth && <th className="py-1 px-2 text-center font-bold text-blue-900">एकूण (L)</th>}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {daysSlice.map((d) => {
                                const cow = d.cowLitres || 0;
                                const buff = d.buffaloLitres || 0;
                                const tot = d.totalLitres || (cow + buff);
                                const hasMilk = tot > 0;

                                return (
                                  <tr key={d.day} className={hasMilk ? 'hover:bg-blue-50/20' : 'text-slate-300'}>
                                    <td className="py-1 px-2 text-center font-bold text-slate-700">{d.day}</td>
                                    <td className="py-1 px-2 text-left text-slate-600">{d.date}</td>
                                    {!isBuffOnly && (
                                      <td className={`py-1 px-2 text-center ${cow > 0 ? 'font-medium text-amber-900' : 'text-slate-300'}`}>
                                        {cow > 0 ? cow.toFixed(2) : '-'}
                                      </td>
                                    )}
                                    {!isCowOnly && (
                                      <td className={`py-1 px-2 text-center ${buff > 0 ? 'font-medium text-purple-900' : 'text-slate-300'}`}>
                                        {buff > 0 ? buff.toFixed(2) : '-'}
                                      </td>
                                    )}
                                    {showBoth && (
                                      <td className={`py-1 px-2 text-center font-bold ${tot > 0 ? 'text-blue-900' : 'text-slate-300'}`}>
                                        {tot > 0 ? tot.toFixed(2) : '-'}
                                      </td>
                                    )}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
              {isAdmin && (
                <button
                  onClick={handleRegenerateFromDetail}
                  disabled={detailLoading}
                  className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  title="नवीन नोंदींनुसार बिल पुन्हा तयार करा"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>बिल पुन्हा तयार करा (Regenerate)</span>
                </button>
              )}

              <div className="flex items-center gap-2 ml-auto">
                <button
                  onClick={() => handleOpenWhatsApp(selectedBill)}
                  className="px-3.5 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp पाठवा</span>
                </button>

                <button
                  onClick={() => handleDownloadPdf(selectedBill)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>PDF डाऊनलोड करा</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Extra Milk Modal */}
      <AddExtraMilkModal
        isOpen={showExtraMilkModal}
        onClose={() => setShowExtraMilkModal(false)}
        onSaved={() => {
          fetchBills();
        }}
      />

      {/* Add Daily Products Modal */}
      <AddDailyProductModal
        isOpen={showAddProductModal}
        onClose={() => setShowAddProductModal(false)}
        onSaved={() => {
          fetchBills();
        }}
      />
    </div>
  );
};

export default Billing;
