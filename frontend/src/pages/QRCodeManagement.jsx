import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import {
  QrCode,
  Upload,
  Save,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Image as ImageIcon,
  Check,
  Power,
} from 'lucide-react';

const QRCodeManagement = () => {
  const { lang } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });

  // QR 1 state
  const [qr1, setQr1] = useState({
    slot: 'QR1',
    name: '',
    upiId: '',
    imageUrl: '',
    isActive: true,
  });
  const [file1, setFile1] = useState(null);
  const [preview1, setPreview1] = useState('');
  const [saving1, setSaving1] = useState(false);

  // QR 2 state
  const [qr2, setQr2] = useState({
    slot: 'QR2',
    name: '',
    upiId: '',
    imageUrl: '',
    isActive: false,
  });
  const [file2, setFile2] = useState(null);
  const [preview2, setPreview2] = useState('');
  const [saving2, setSaving2] = useState(false);

  const fetchQRCodes = async () => {
    setLoading(true);
    try {
      const res = await api.get('/qrcodes');
      if (res.data.success) {
        if (res.data.qr1) {
          setQr1(res.data.qr1);
          if (res.data.qr1.imageUrl) {
            setPreview1(`http://localhost:5000${res.data.qr1.imageUrl}`);
          }
        }
        if (res.data.qr2) {
          setQr2(res.data.qr2);
          if (res.data.qr2.imageUrl) {
            setPreview2(`http://localhost:5000${res.data.qr2.imageUrl}`);
          }
        }
      }
    } catch (err) {
      setMessage({
        text: err.response?.data?.message || 'QR कोड लोड करताना त्रुटी आली',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQRCodes();
  }, []);

  const handleFileChange = (slot, file) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (slot === 'QR1') {
      setFile1(file);
      setPreview1(url);
    } else {
      setFile2(file);
      setPreview2(url);
    }
  };

  const handleSaveQR = async (slot) => {
    const isSlot1 = slot === 'QR1';
    const currentData = isSlot1 ? qr1 : qr2;
    const currentFile = isSlot1 ? file1 : file2;
    const setSaving = isSlot1 ? setSaving1 : setSaving2;

    setSaving(true);
    setMessage({ text: '', type: '' });

    try {
      const formData = new FormData();
      formData.append('name', currentData.name || '');
      formData.append('upiId', currentData.upiId || '');
      formData.append('isActive', currentData.isActive);
      if (currentFile) {
        formData.append('qrImage', currentFile);
      }

      const res = await api.put(`/qrcodes/${slot}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data.success) {
        setMessage({
          text: `${slot} माहिती आणि QR इमेज यशस्वीरीत्या जतन झाली!`,
          type: 'success',
        });
        if (isSlot1) {
          setQr1(res.data.qr);
          if (res.data.qr.imageUrl) setPreview1(`http://localhost:5000${res.data.qr.imageUrl}`);
          setFile1(null);
        } else {
          setQr2(res.data.qr);
          if (res.data.qr.imageUrl) setPreview2(`http://localhost:5000${res.data.qr.imageUrl}`);
          setFile2(null);
        }
      }
    } catch (err) {
      setMessage({
        text: err.response?.data?.message || `${slot} जतन करताना त्रुटी आली`,
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
            <QrCode className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              {lang === 'mr' ? 'पेमेंट QR कोड व्यवस्थापन (Payment QR Management)' : 'Payment QR Management'}
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              {lang === 'mr'
                ? '२ स्वतंत्र UPI पेमेंट QR कोड अपलोड करा व प्रत्येक ग्राहकाच्या बिलासाठी हवा तो QR निवडा'
                : 'Upload 2 distinct UPI QR codes & select per individual customer bill'}
            </p>
          </div>
        </div>

        <button
          onClick={fetchQRCodes}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors self-start md:self-auto"
        >
          <RefreshCw className="w-4 h-4" />
          <span>रिफ्रेश</span>
        </button>
      </div>

      {/* Alert Banner */}
      {message.text && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {message.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{message.text}</span>
        </div>
      )}

      {loading ? (
        <div className="py-20 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-emerald-600" />
          <p className="text-sm font-medium">QR कोड माहिती लोड होत आहे...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card for QR Code 1 */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-6 space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-center">
                  1
                </span>
                <h3 className="font-bold text-slate-900 text-sm">QR Code 1 (मुख्य पर्याय)</h3>
              </div>
              <button
                type="button"
                onClick={() => setQr1({ ...qr1, isActive: !qr1.isActive })}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
                  qr1.isActive
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{qr1.isActive ? 'सक्रिय (Active)' : 'निष्क्रिय (Inactive)'}</span>
              </button>
            </div>

            {/* QR Image Preview & Upload */}
            <div className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50 relative group">
              {preview1 ? (
                <div className="text-center space-y-2">
                  <img
                    src={preview1}
                    alt="QR Code 1"
                    className="w-48 h-48 object-contain rounded-xl border border-slate-200 bg-white p-2 shadow-xs"
                  />
                  <p className="text-[11px] text-emerald-600 font-semibold flex items-center justify-center gap-1">
                    <Check className="w-3.5 h-3.5" /> इमेज लोड झाली आहे
                  </p>
                </div>
              ) : (
                <div className="text-center py-6 text-slate-400 space-y-2">
                  <ImageIcon className="w-12 h-12 mx-auto stroke-1" />
                  <p className="text-xs font-semibold">कोणतीही QR इमेज अपलोड केलेली नाही</p>
                </div>
              )}

              <label className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl border border-slate-300 shadow-2xs cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5 text-emerald-600" />
                <span>{preview1 ? 'नवीन इमेज बदला' : 'QR इमेज निवडा'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileChange('QR1', e.target.files[0])}
                />
              </label>
            </div>

            {/* Form Fields */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  QR कोडचे नाव (Display Name)
                </label>
                <input
                  type="text"
                  value={qr1.name || ''}
                  onChange={(e) => setQr1({ ...qr1, name: e.target.value })}
                  placeholder="उदा. Sadguru Dairy Primary UPI"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  UPI ID (उदा. sadgurudairy@okaxis)
                </label>
                <input
                  type="text"
                  value={qr1.upiId || ''}
                  onChange={(e) => setQr1({ ...qr1, upiId: e.target.value })}
                  placeholder="sadgurudairy@okaxis"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
              </div>
            </div>

            <button
              onClick={() => handleSaveQR('QR1')}
              disabled={saving1}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors disabled:opacity-50"
            >
              {saving1 ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>QR Code 1 जतन करा (Save QR 1)</span>
            </button>
          </div>

          {/* Card for QR Code 2 */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-6 space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-blue-600 text-white font-extrabold text-xs flex items-center justify-center">
                  2
                </span>
                <h3 className="font-bold text-slate-900 text-sm">QR Code 2 (पर्यायी खाते)</h3>
              </div>
              <button
                type="button"
                onClick={() => setQr2({ ...qr2, isActive: !qr2.isActive })}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
                  qr2.isActive
                    ? 'bg-blue-100 text-blue-800'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{qr2.isActive ? 'सक्रिय (Active)' : 'निष्क्रिय (Inactive)'}</span>
              </button>
            </div>

            {/* QR Image Preview & Upload */}
            <div className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50 relative group">
              {preview2 ? (
                <div className="text-center space-y-2">
                  <img
                    src={preview2}
                    alt="QR Code 2"
                    className="w-48 h-48 object-contain rounded-xl border border-slate-200 bg-white p-2 shadow-xs"
                  />
                  <p className="text-[11px] text-blue-600 font-semibold flex items-center justify-center gap-1">
                    <Check className="w-3.5 h-3.5" /> इमेज लोड झाली आहे
                  </p>
                </div>
              ) : (
                <div className="text-center py-6 text-slate-400 space-y-2">
                  <ImageIcon className="w-12 h-12 mx-auto stroke-1" />
                  <p className="text-xs font-semibold">कोणतीही QR इमेज अपलोड केलेली नाही</p>
                </div>
              )}

              <label className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl border border-slate-300 shadow-2xs cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5 text-blue-600" />
                <span>{preview2 ? 'नवीन इमेज बदला' : 'QR इमेज निवडा'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileChange('QR2', e.target.files[0])}
                />
              </label>
            </div>

            {/* Form Fields */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  QR कोडचे नाव (Display Name)
                </label>
                <input
                  type="text"
                  value={qr2.name || ''}
                  onChange={(e) => setQr2({ ...qr2, name: e.target.value })}
                  placeholder="उदा. Sadguru Dairy Secondary UPI"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  UPI ID (उदा. sadgurudairy2@okaxis)
                </label>
                <input
                  type="text"
                  value={qr2.upiId || ''}
                  onChange={(e) => setQr2({ ...qr2, upiId: e.target.value })}
                  placeholder="sadgurudairy2@okaxis"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            </div>

            <button
              onClick={() => handleSaveQR('QR2')}
              disabled={saving2}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors disabled:opacity-50"
            >
              {saving2 ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>QR Code 2 जतन करा (Save QR 2)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default QRCodeManagement;
