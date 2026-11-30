import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import Modal from '../components/Modal';
import DairyLogo from '../components/DairyLogo';
import {
  MessageCircle,
  ExternalLink,
  Calendar,
  Phone,
  CheckCircle2,
  Clock,
  Search,
  Send,
  Eye,
  AlertCircle,
  QrCode,
  Download,
  FileCheck,
} from 'lucide-react';
import { generateSadguruInvoicePdf } from '../utils/pdfInvoice';

const WhatsAppBills = () => {
  const { lang } = useLanguage();
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [search, setSearch] = useState('');
  const [filterSent, setFilterSent] = useState('all');

  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);

  // Message preview modal
  const [previewData, setPreviewData] = useState(null);
  const [selectedBillForPreview, setSelectedBillForPreview] = useState(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);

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
          search,
        },
      });
      if (res.data.success) {
        setBills(res.data.bills);
      }
    } catch (err) {
      console.error('Error fetching bills for WhatsApp:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBills();
  }, [selectedYear, selectedMonth, search]);

  // Generate Professional PDF Invoice with ONLY the selected QR code
  const generateBillPdf = async (bill) => {
    try {
      // 1. Fetch latest business settings
      let currentSettings = {};
      try {
        const setRes = await api.get('/settings');
        if (setRes.data.success && setRes.data.settings) {
          currentSettings = setRes.data.settings;
        }
      } catch (e) {
        console.warn('Settings fetch failed for WhatsAppBill PDF:', e.message);
      }

      // 2. Fetch selected QR code
      let qrData = null;
      try {
        const qrRes = await api.get(`/bills/${bill._id}/qr-image`);
        if (qrRes.data.success && qrRes.data.hasQR) {
          qrData = qrRes.data.qr;
        }
      } catch (e) {
        console.warn('QR fetch failed:', e.message);
      }

      // 3. Generate PDF with dynamic settings
      const doc = await generateSadguruInvoicePdf(bill, qrData, currentSettings);
      doc.save(`SADGURU_DAIRY_BILL_${bill.customerId}_${bill.month}_${bill.year}.pdf`);
    } catch (err) {
      alert('Error generating invoice PDF: ' + err.message);
    }
  };

  // Open Preview Modal
  const handleOpenPreview = async (bill) => {
    try {
      setPreviewLoading(true);
      setSelectedBillForPreview(bill);
      setIsPreviewOpen(true);
      const res = await api.get(`/bills/${bill._id}/whatsapp-message`);
      if (res.data.success) {
        setPreviewData({
          ...res.data,
          billId: bill._id,
        });
      }
    } catch (err) {
      alert('Error loading message preview');
    } finally {
      setPreviewLoading(false);
    }
  };

  // Send Bill on WhatsApp:
  // 1. Fetch message with selected QR info
  // 2. Open WhatsApp click-to-chat
  // 3. Automatically download PDF with the selected QR image for sharing
  const handleSendWhatsApp = async (bill) => {
    try {
      const res = await api.get(`/bills/${bill._id}/whatsapp-message`);
      if (res.data.success) {
        const { whatsappUrl } = res.data;

        // Open WhatsApp in new tab
        window.open(whatsappUrl, '_blank');

        // Download the PDF with the selected QR so Admin can attach it
        await generateBillPdf(bill);

        // Update local state status to 'opened' (not claimed delivered automatically)
        setBills((prev) =>
          prev.map((b) => (b._id === bill._id ? { ...b, whatsappStatus: 'opened' } : b))
        );
      }
    } catch (err) {
      alert('Error: ' + (err.response?.data?.message || err.message));
    }
  };

  // Explicit mark as sent/delivered button
  const handleMarkDelivered = async (billId) => {
    try {
      await api.post(`/bills/${billId}/whatsapp-sent`);
      setBills((prev) =>
        prev.map((b) => (b._id === billId ? { ...b, whatsappStatus: 'sent' } : b))
      );
    } catch (err) {
      alert('Error updating status: ' + err.message);
    }
  };

  const filteredBills = bills.filter((b) => {
    if (filterSent === 'sent') return b.whatsappStatus === 'sent';
    if (filterSent === 'pending') return b.whatsappStatus !== 'sent';
    return true;
  });

  const sentCount = bills.filter((b) => b.whatsappStatus === 'sent').length;
  const pendingCount = bills.length - sentCount;

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <DairyLogo size="md" showText={false} />
          <div>
            <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-emerald-600" />
              <span>{lang === 'mr' ? '१-क्लिक व्हॉट्सॲप बिलिंग (WhatsApp Bills)' : 'WhatsApp Billing'}</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              निवडलेल्या QR कोडसह पीडीएफ पावती आणि वैयक्तिकृत मेसेज ग्राहकांच्या व्हॉट्सॲपवर पाठवा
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
        </div>
      </div>

      {/* KPI Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-blue-600 shadow-2xs">
          <p className="text-xs text-slate-500 font-semibold">एकूण ग्राहक बिले</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">{bills.length}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-emerald-600 shadow-2xs">
          <p className="text-xs text-slate-500 font-semibold">व्हॉट्सॲपवर पाठवलेले (Sent)</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{sentCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-amber-600 shadow-2xs">
          <p className="text-xs text-slate-500 font-semibold">पाठवायचे बाकी (Pending)</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{pendingCount}</p>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ग्राहक शोधा..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
          />
        </div>

        <select
          value={filterSent}
          onChange={(e) => setFilterSent(e.target.value)}
          className="bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="all">सर्व ग्राहक (All Customers)</option>
          <option value="pending">पाठवायचे बाकी (Pending)</option>
          <option value="sent">पाठवले (Sent)</option>
        </select>
      </div>

      {/* Bills WhatsApp Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-3 px-3 w-14 text-center">क्र.</th>
                <th className="py-3 px-4">ग्राहक नाव</th>
                <th className="py-3 px-4">व्हॉट्सॲप नंबर</th>
                <th className="py-3 px-3 text-center">दूध प्रमाण</th>
                <th className="py-3 px-3 text-right">एकूण देय</th>
                <th className="py-3 px-3 text-right">शिल्लक बाकी</th>
                <th className="py-3 px-3 text-center">पेमेंट QR</th>
                <th className="py-3 px-3 text-center">स्थिती</th>
                <th className="py-3 px-4 text-center">कृती</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p>बिले लोड होत आहेत...</p>
                  </td>
                </tr>
              ) : filteredBills.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-10 text-center text-slate-400">
                    कोणतेही रेकॉर्ड सापडले नाहीत
                  </td>
                </tr>
              ) : (
                filteredBills.map((b) => {
                  const isSent = b.whatsappStatus === 'sent';
                  const isOpened = b.whatsappStatus === 'opened';
                  const phone = b.customer?.whatsappNumber;

                  return (
                    <tr key={b._id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                        #{b.customerId}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-800">{b.customerName}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-600">
                        {phone ? (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-emerald-600" />
                            {phone}
                          </span>
                        ) : (
                          <span className="text-amber-600 text-xs flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" />
                            नोंद नाही
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-blue-700">
                        {b.totalLitres} L
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                        ₹{b.finalAmount}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-rose-600">
                        ₹{b.balanceAmount}
                      </td>

                      {/* Selected QR */}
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

                      {/* WhatsApp Delivery Status */}
                      <td className="py-2.5 px-3 text-center">
                        {isSent ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3" />
                            पोहोचले (Sent)
                          </span>
                        ) : isOpened ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                            <ExternalLink className="w-3 h-3" />
                            उघडले (Opened)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            <Clock className="w-3 h-3" />
                            बाकी (Pending)
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenPreview(b)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-semibold"
                            title="Preview Message & QR"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleSendWhatsApp(b)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white shadow-2xs transition-all ${
                              isSent
                                ? 'bg-slate-700 hover:bg-slate-800'
                                : 'bg-emerald-600 hover:bg-emerald-700'
                            }`}
                            title="WhatsApp उघडा आणि QR सह PDF डाऊनलोड करा"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{isSent ? 'पुन्हा पाठवा' : 'WhatsApp वर पाठवा'}</span>
                          </button>

                          {!isSent && (
                            <button
                              onClick={() => handleMarkDelivered(b._id)}
                              className="p-1.5 rounded-lg border border-emerald-300 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold"
                              title="पोहोचले म्हणून खूण करा (Mark as Delivered)"
                            >
                              <FileCheck className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Message Preview Modal */}
      <Modal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        maxWidth="max-w-md"
        title="व्हॉट्सॲप संदेश पूर्वदृश्य (Message Preview)"
      >
        {previewLoading ? (
          <div className="py-8 text-center text-slate-500">
            <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-xs">संदेश तयार केला जात आहे...</p>
          </div>
        ) : previewData ? (
          <div className="space-y-4">
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs space-y-1">
              <p className="font-bold text-emerald-900">ग्राहक: {previewData.customerName}</p>
              <p className="font-mono text-emerald-700">मोबाईल: +{previewData.phone || 'नोंद नाही'}</p>
              <p className="text-slate-600">
                जोडलेला QR कोड: <span className="font-bold text-indigo-700">{previewData.selectedQRCode || 'डिफॉल्ट UPI'}</span>
              </p>
            </div>

            <div className="bg-slate-900 text-emerald-400 p-4 rounded-xl font-mono text-xs whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto border border-slate-800 shadow-inner">
              {previewData.message}
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              {selectedBillForPreview && (
                <button
                  type="button"
                  onClick={() => generateBillPdf(selectedBillForPreview)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF पावती</span>
                </button>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsPreviewOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700"
                >
                  बंद करा
                </button>
                <a
                  href={previewData.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => {
                    if (selectedBillForPreview) {
                      generateBillPdf(selectedBillForPreview);
                    }
                    setIsPreviewOpen(false);
                  }}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>व्हॉट्सॲप उघडा</span>
                </a>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

export default WhatsAppBills;
