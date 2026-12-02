import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { SERVER_URL } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import DairyLogo from '../components/DairyLogo';
import SheetAllocation from './SheetAllocation';
import QRCodeManagement from './QRCodeManagement';
import {
  Settings as SettingsIcon,
  Save,
  CheckCircle,
  Building,
  CreditCard,
  MessageSquare,
  Users,
  UserPlus,
  KeyRound,
  Trash2,
  Edit,
  Shield,
  Phone,
  UserCheck,
  AlertTriangle,
  X,
  Lock,
  Cloud,
  UploadCloud,
  RotateCw,
  Folder,
  Download,
  ExternalLink,
  Check,
  Layers,
  QrCode,
  Eye,
  EyeOff,
} from 'lucide-react';

const Settings = () => {
  const { lang } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    const tab = searchParams.get('tab');
    return ['profile', 'members', 'gdrive', 'allocation', 'qr'].includes(tab) ? tab : 'profile';
  });

  // Keep URL in sync when tab changes
  const handleSetTab = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  // Settings State
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [settings, setSettings] = useState({
    dairyName: 'SADGURU DAIRY',
    marathiDairyName: 'सद्गुरू डेअरी',
    ownerName: '',
    phone: '',
    whatsappPhone: '',
    email: '',
    logoUrl: '',
    address: '',
    defaultCowRate: 60,
    defaultBuffaloRate: 75,
    upiId: 'sadgurudairy@okaxis',
    bankDetails: {
      bankName: 'Bank of Maharashtra',
      accountNo: '',
      ifscCode: '',
      holderName: 'Sadguru Dairy',
    },
    cloudApiEnabled: false,
    cloudApiConfig: {
      phoneNumberId: '',
      accessToken: '',
    },
  });

  // Members Management State
  const [staffList, setStaffList] = useState([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [memberMessage, setMemberMessage] = useState({ text: '', type: '' });

  // Google Drive State
  const [gdriveStatus, setGdriveStatus] = useState({
    isConnected: false,
    connectedEmail: '',
    connectedAt: null,
    lastBackupAt: null,
    lastBackupStatus: 'never',
    lastDailyBackupAt: null,
    lastDailyBackupStatus: 'never',
    lastDailyBackupResults: [],
    sheetBackups: {},
  });
  const [gdriveLoading, setGdriveLoading] = useState(false);
  const [gdriveActionLoading, setGdriveActionLoading] = useState(false);
  const [sheetsList, setSheetsList] = useState([]);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState(null);

  // Form states
  const [addForm, setAddForm] = useState({
    name: '',
    username: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    isActive: true,
  });

  const [resetForm, setResetForm] = useState({
    password: '',
    confirmPassword: '',
  });

  // Admin password change state
  const [adminPwdForm, setAdminPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [adminPwdSaving, setAdminPwdSaving] = useState(false);
  const [adminPwdFeedback, setAdminPwdFeedback] = useState({ text: '', type: '' });
  const [showAdminPwds, setShowAdminPwds] = useState(false);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await api.get('/settings');
      if (res.data.success && res.data.settings) {
        setSettings((prev) => ({
          ...prev,
          ...res.data.settings,
          bankDetails: { ...prev.bankDetails, ...(res.data.settings.bankDetails || {}) },
          cloudApiConfig: { ...prev.cloudApiConfig, ...(res.data.settings.cloudApiConfig || {}) },
        }));
      }
    } catch (err) {
      console.error('Error fetching settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStaff = async () => {
    try {
      setLoadingStaff(true);
      const res = await api.get('/allocations/staff');
      if (res.data.success) {
        setStaffList(res.data.staff || []);
      }
    } catch (err) {
      console.error('Error fetching staff list:', err);
    } finally {
      setLoadingStaff(false);
    }
  };

  const fetchGDriveStatus = async () => {
    try {
      setGdriveLoading(true);
      const [resStatus, resSheets] = await Promise.all([
        api.get('/gdrive/status'),
        api.get('/registers/sheets'),
      ]);
      if (resStatus.data.success) {
        setGdriveStatus(resStatus.data);
      }
      if (resSheets.data.success) {
        setSheetsList(resSheets.data.sheets || []);
      }
    } catch (err) {
      console.warn('GDrive status fetch error:', err.message);
    } finally {
      setGdriveLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
    fetchStaff();
    fetchGDriveStatus();

    // Check OAuth return params
    const params = new URLSearchParams(window.location.search);
    if (params.get('gdrive') === 'connected') {
      handleSetTab('gdrive');
      setMemberMessage({ text: 'Google Drive यशस्वीरीत्या जोडला गेला!', type: 'success' });
      window.history.replaceState({}, '', window.location.pathname);
      fetchGDriveStatus();
    } else if (params.get('gdrive') === 'error') {
      handleSetTab('gdrive');
      setMemberMessage({ text: `Google Drive जोडताना त्रुटी: ${params.get('msg') || ''}`, type: 'error' });
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const handleConnectGDrive = async () => {
    try {
      setGdriveActionLoading(true);
      const res = await api.get('/gdrive/auth-url');
      if (res.data.success && res.data.authUrl) {
        window.location.href = res.data.authUrl;
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Google OAuth URL मिळवण्यात त्रुटी आली. कृपया .env मध्ये Google Credentials तपासा.');
    } finally {
      setGdriveActionLoading(false);
    }
  };

  const handleDisconnectGDrive = async () => {
    if (!window.confirm('तुम्हाला नक्की Sadguru Dairy Google Drive डिस्कनेक्ट करायचा आहे का?')) return;
    try {
      setGdriveActionLoading(true);
      const res = await api.post('/gdrive/disconnect');
      if (res.data.success) {
        setMemberMessage({ text: 'Google Drive डिस्कनेक्ट झाला.', type: 'success' });
        fetchGDriveStatus();
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setGdriveActionLoading(false);
    }
  };

  const handleManualDailyBackup = async () => {
    try {
      setGdriveActionLoading(true);
      const res = await api.post('/gdrive/backup-daily');
      if (res.data.success) {
        setMemberMessage({ text: 'सर्व नोंदवह्यांचा दैनिक बॅकअप Google Drive वर यशस्वीरीत्या झाला!', type: 'success' });
        fetchGDriveStatus();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'दैनिक बॅकअप अयशस्वी झाला.');
    } finally {
      setGdriveActionLoading(false);
    }
  };

  const handleManualSheetBackup = async (sheetId) => {
    try {
      setGdriveActionLoading(true);
      const now = new Date();
      const res = await api.post(`/gdrive/backup/${sheetId}?year=${now.getFullYear()}&month=${now.getMonth() + 1}`);
      if (res.data.success) {
        setMemberMessage({ text: `शीट '${sheetId}' चा बॅकअप Google Drive वर यशस्वीरीत्या सेव्ह झाला!`, type: 'success' });
        fetchGDriveStatus();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'शीट बॅकअप अयशस्वी झाला.');
    } finally {
      setGdriveActionLoading(false);
    }
  };

  const handleDownloadSheetExcel = async (sheetId) => {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      const res = await api.get(`/registers/${sheetId}/export`, {
        params: { year, month },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `SADGURU_DAIRY_${sheetId.toUpperCase()}_${month}_${year}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.response?.data?.message || 'Excel डाऊनलोड करताना त्रुटी आली.');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settings.dairyName?.trim()) {
      alert('डेअरीचे इंग्रजी नाव आवश्यक आहे (Dairy Name is required)');
      return;
    }
    if (!settings.marathiDairyName?.trim()) {
      alert('डेअरीचे मराठी नाव आवश्यक आहे (Marathi Dairy Name is required)');
      return;
    }
    if (settings.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email.trim())) {
      alert('कृपया वैध ईमेल आयडी प्रविष्ट करा (Valid email required)');
      return;
    }
    try {
      setSaving(true);
      const res = await api.put('/settings', settings);
      if (res.data.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      alert('Error updating settings: ' + (err.response?.data?.message || err.message));
    } finally {
      setSaving(false);
    }
  };

  // Create Staff
  const handleCreateStaff = async (e) => {
    e.preventDefault();
    if (addForm.password !== addForm.confirmPassword) {
      alert('पासवर्ड आणि कन्फर्म पासवर्ड जुळत नाहीत!');
      return;
    }
    try {
      const res = await api.post('/allocations/staff', addForm);
      if (res.data.success) {
        setMemberMessage({ text: 'नवीन कर्मचारी यशस्वीरीत्या तयार करण्यात आला!', type: 'success' });
        setShowAddModal(false);
        setAddForm({ name: '', username: '', phone: '', password: '', confirmPassword: '' });
        fetchStaff();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'कर्मचारी तयार करताना त्रुटी आली');
    }
  };

  // Edit Staff
  const handleUpdateStaff = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put(`/allocations/staff/${selectedStaff._id}`, {
        name: editForm.name,
        phone: editForm.phone,
        isActive: editForm.isActive,
      });
      if (res.data.success) {
        setMemberMessage({ text: 'कर्मचारी माहिती अद्ययावत झाली!', type: 'success' });
        setShowEditModal(false);
        fetchStaff();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'अद्ययावत करताना त्रुटी आली');
    }
  };

  // Reset Staff Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (resetForm.password !== resetForm.confirmPassword) {
      alert('पासवर्ड आणि कन्फर्म पासवर्ड जुळत नाहीत!');
      return;
    }
    try {
      const res = await api.put(`/allocations/staff/${selectedStaff._id}/reset-password`, {
        password: resetForm.password,
        confirmPassword: resetForm.confirmPassword,
      });
      if (res.data.success) {
        setMemberMessage({ text: `${selectedStaff.name} चा पासवर्ड यशस्वीपणे बदलला!`, type: 'success' });
        setShowResetModal(false);
        setResetForm({ password: '', confirmPassword: '' });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'पासवर्ड बदलताना त्रुटी आली');
    }
  };

  // Change Admin Password
  const handleChangeAdminPassword = async (e) => {
    e.preventDefault();
    setAdminPwdFeedback({ text: '', type: '' });

    if (adminPwdForm.newPassword.length < 6) {
      setAdminPwdFeedback({
        text: 'नवीन पासवर्ड किमान 6 अक्षरांचा असावा (New password must be at least 6 characters).',
        type: 'error',
      });
      return;
    }
    if (adminPwdForm.newPassword !== adminPwdForm.confirmPassword) {
      setAdminPwdFeedback({
        text: 'नवीन पासवर्ड आणि कन्फर्म पासवर्ड जुळत नाहीत (New passwords do not match).',
        type: 'error',
      });
      return;
    }

    try {
      setAdminPwdSaving(true);
      const res = await api.put('/auth/admin/change-password', adminPwdForm);
      if (res.data.success) {
        setAdminPwdFeedback({
          text: res.data.message || 'प्रशासक पासवर्ड यशस्वीरीत्या बदलला गेला!',
          type: 'success',
        });
        setAdminPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      }
    } catch (err) {
      setAdminPwdFeedback({
        text: err.response?.data?.message || 'प्रशासक पासवर्ड बदलताना त्रुटी आली.',
        type: 'error',
      });
    } finally {
      setAdminPwdSaving(false);
    }
  };

  // Delete Staff
  const handleDeleteStaff = async () => {
    try {
      const res = await api.delete(`/allocations/staff/${selectedStaff._id}`);
      if (res.data.success) {
        setMemberMessage({ text: `${selectedStaff.name} खाते हटवले गेले!`, type: 'success' });
        setShowDeleteModal(false);
        fetchStaff();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'खाते हटवताना त्रुटी आली');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <DairyLogo size="md" showText={false} />
          <div>
            <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <span>{lang === 'mr' ? 'व्यवस्थापन व प्रणाली सेटिंग्ज' : 'Settings & Member Management'}</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              डेअरी माहिती, दर, UPI आणि कर्मचारी खाते व पासवर्ड व्यवस्थापन
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="settings-tab-bar flex flex-wrap bg-slate-100 p-1 rounded-xl self-start sm:self-auto gap-1">
          <button
            onClick={() => handleSetTab('profile')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'profile' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ⚙️ व्यवसाय सेटिंग्ज (Settings)
          </button>
          <button
            onClick={() => handleSetTab('members')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'members' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            👥 कर्मचारी व लॉगिन (Members)
          </button>
          <button
            onClick={() => handleSetTab('allocation')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'allocation' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-indigo-500" />
            <span>शीट वाटप (Allocation)</span>
          </button>
          <button
            onClick={() => handleSetTab('qr')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'qr' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <QrCode className="w-3.5 h-3.5 text-emerald-500" />
            <span>QR कोड (Payment QR)</span>
          </button>
          <button
            onClick={() => handleSetTab('gdrive')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'gdrive' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Cloud className="w-3.5 h-3.5 text-indigo-600" />
            <span>गुगल ड्राइव्ह बॅकअप (Google Drive)</span>
            {gdriveStatus.isConnected && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            )}
          </button>
        </div>
      </div>

      {/* Success Banner */}
      {saveSuccess && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold animate-in fade-in">
          <CheckCircle className="w-4 h-4 text-emerald-600" />
          <span>बदल जतन झाले! (Settings saved successfully)</span>
        </div>
      )}

      {memberMessage.text && (
        <div
          className={`flex items-center justify-between p-3 rounded-xl text-xs font-bold ${
            memberMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
              : 'bg-rose-50 text-rose-800 border border-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4" />
            <span>{memberMessage.text}</span>
          </div>
          <button onClick={() => setMemberMessage({ text: '', type: '' })}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: Profile & Business Settings */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          {/* 1. Dairy Profile */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2 border-b pb-3">
              <Building className="w-4 h-4 text-blue-600" />
              <span>डेअरी व्यवसाय माहिती (Dairy Profile)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  डेअरी नाव (मराठीत शीर्षक) *
                </label>
                <input
                  type="text"
                  required
                  value={settings.marathiDairyName}
                  onChange={(e) => setSettings({ ...settings, marathiDairyName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dairy Name (English)
                </label>
                <input
                  type="text"
                  value={settings.dairyName}
                  onChange={(e) => setSettings({ ...settings, dairyName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  मालकाचे नाव (Owner / Manager)
                </label>
                <input
                  type="text"
                  value={settings.ownerName}
                  onChange={(e) => setSettings({ ...settings, ownerName: e.target.value })}
                  placeholder="व्यवस्थापक नाव"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  संपर्क फोन नंबर (Business Phone)
                </label>
                <input
                  type="tel"
                  value={settings.phone}
                  onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                  placeholder="+919876543210"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  WhatsApp नंबर (WhatsApp Phone)
                </label>
                <input
                  type="tel"
                  value={settings.whatsappPhone}
                  onChange={(e) => setSettings({ ...settings, whatsappPhone: e.target.value })}
                  placeholder="+919876543210"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  व्यवसाय ईमेल (Business Email - पर्यायी)
                </label>
                <input
                  type="email"
                  value={settings.email || ''}
                  onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                  placeholder="contact@sadgurudairy.com"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  पत्ता (Business Address)
                </label>
                <input
                  type="text"
                  value={settings.address}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 2. Default Milk Rates */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-base text-slate-900 border-b pb-3">
              डीफॉल्ट दूध दर (Default Milk Rates)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  गायीचे दूध डीफॉल्ट दर (Cow Milk Rate ₹/L)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.defaultCowRate}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultCowRate: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none font-bold text-blue-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  म्हशीचे दूध डीफॉल्ट दर (Buffalo Milk Rate ₹/L)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.defaultBuffaloRate}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultBuffaloRate: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none font-bold text-emerald-700"
                />
              </div>
            </div>
          </div>

          {/* 3. Banking & UPI Settings */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2 border-b pb-3">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <span>बँक व UPI तपशील (बिल व व्हॉट्सॲपवर पाठवण्यासाठी)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  UPI ID (Google Pay / PhonePe) *
                </label>
                <input
                  type="text"
                  required
                  value={settings.upiId}
                  onChange={(e) => setSettings({ ...settings, upiId: e.target.value })}
                  placeholder="sadgurudairy@okaxis"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  बँकेचे नाव (Bank Name)
                </label>
                <input
                  type="text"
                  value={settings.bankDetails?.bankName}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      bankDetails: { ...settings.bankDetails, bankName: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  खाते क्रमांक (Account Number)
                </label>
                <input
                  type="text"
                  value={settings.bankDetails?.accountNo}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      bankDetails: { ...settings.bankDetails, accountNo: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  IFSC Code
                </label>
                <input
                  type="text"
                  value={settings.bankDetails?.ifscCode}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      bankDetails: { ...settings.bankDetails, ifscCode: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono uppercase focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>सेटिंग्ज जतन करा (Save Settings)</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: Member & Login Management */}
      {activeTab === 'members' && (
        <div className="space-y-6">
          {/* Admin Password Change Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
              <div>
                <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-blue-600" />
                  <span>प्रशासक लॉगिन पासवर्ड बदला (Change Admin Password)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Admin खात्याची सुरक्षा वाढवण्यासाठी चालू पासवर्ड देऊन नवीन पासवर्ड सेट करा
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminPwds((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 self-start sm:self-auto"
              >
                {showAdminPwds ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showAdminPwds ? 'पासवर्ड लपवा' : 'पासवर्ड पहा'}</span>
              </button>
            </div>

            {adminPwdFeedback.text && (
              <div
                className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                  adminPwdFeedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                    : 'bg-rose-50 text-rose-800 border border-rose-300'
                }`}
              >
                {adminPwdFeedback.type === 'success' ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>{adminPwdFeedback.text}</span>
              </div>
            )}

            <form onSubmit={handleChangeAdminPassword} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  चालू पासवर्ड (Current Password) *
                </label>
                <input
                  type={showAdminPwds ? 'text' : 'password'}
                  required
                  value={adminPwdForm.currentPassword}
                  onChange={(e) => setAdminPwdForm({ ...adminPwdForm, currentPassword: e.target.value })}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  नवीन पासवर्ड (New Password, min 6) *
                </label>
                <input
                  type={showAdminPwds ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={adminPwdForm.newPassword}
                  onChange={(e) => setAdminPwdForm({ ...adminPwdForm, newPassword: e.target.value })}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  नवीन पासवर्ड पुन्हा टाका (Confirm) *
                </label>
                <input
                  type={showAdminPwds ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={adminPwdForm.confirmPassword}
                  onChange={(e) => setAdminPwdForm({ ...adminPwdForm, confirmPassword: e.target.value })}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div className="md:col-span-3 flex justify-end">
                <button
                  type="submit"
                  disabled={adminPwdSaving}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{adminPwdSaving ? 'बदलत आहे...' : 'Admin पासवर्ड बदला (Update Password)'}</span>
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
              <div>
                <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-600" />
                  <span>कर्मचारी व लॉगिन खाती (Member & Staff Accounts)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  विकी, नमन व इतर कर्मचाऱ्यांची खाती तयार करा, पासवर्ड रिसेट करा किंवा संपादित करा
                </p>
              </div>

              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors self-start sm:self-auto"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ नवीन कर्मचारी जोडा</span>
              </button>
            </div>

            {/* Staff List Table */}
            {loadingStaff ? (
              <div className="py-12 text-center text-slate-400">
                <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-xs">कर्मचारी माहिती लोड होत आहे...</p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-3">कर्मचारी नाव</th>
                      <th className="p-3">लॉगिन आयडी (Username)</th>
                      <th className="p-3">फोन नंबर</th>
                      <th className="p-3 text-center">वाटप केलेल्या शीट्स</th>
                      <th className="p-3 text-center">स्थिती (Status)</th>
                      <th className="p-3 text-center">कृती (Actions)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {staffList.map((staff) => (
                      <tr key={staff._id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3 font-bold text-slate-900 flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center">
                            {staff.name.charAt(0)}
                          </div>
                          <span>{staff.name}</span>
                        </td>
                        <td className="p-3 font-mono text-indigo-600 font-semibold">
                          @{staff.username}
                        </td>
                        <td className="p-3 text-slate-600">{staff.phone || '-'}</td>
                        <td className="p-3 text-center">
                          <span className="px-2.5 py-1 bg-blue-50 text-blue-700 font-bold rounded-full text-[11px]">
                            {staff.allocatedRegisters?.length || 0} शीट्स
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              staff.isActive !== false
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {staff.isActive !== false ? 'सक्रिय' : 'बंद'}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Edit Button */}
                            <button
                              onClick={() => {
                                setSelectedStaff(staff);
                                setEditForm({
                                  name: staff.name,
                                  phone: staff.phone || '',
                                  isActive: staff.isActive !== false,
                                });
                                setShowEditModal(true);
                              }}
                              title="माहिती संपादित करा"
                              className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            >
                              <Edit className="w-4 h-4" />
                            </button>

                            {/* Reset Password Button */}
                            <button
                              onClick={() => {
                                setSelectedStaff(staff);
                                setShowResetModal(true);
                              }}
                              title="पासवर्ड बदला"
                              className="p-1.5 text-slate-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>

                            {/* Delete Button */}
                            <button
                              onClick={() => {
                                setSelectedStaff(staff);
                                setShowDeleteModal(true);
                              }}
                              title="खाते हटवा"
                              className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Google Drive Automatic Backup */}
      {activeTab === 'gdrive' && (
        <div className="space-y-6">
          {/* Main Status & Connection Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
                  <Cloud className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base sm:text-lg flex items-center gap-2">
                    <span>Google Drive ऑटोमॅटिक बॅकअप (Automatic Cloud Backup)</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    सर्व दूध नोंदवह्या (Morning & Evening Sheets) थेट सद्गुरू डेअरीच्या Google Drive खात्यावर सेव्ह होतात
                  </p>
                </div>
              </div>

              {/* Connect / Disconnect Buttons */}
              <div>
                {gdriveStatus.isConnected ? (
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <Check className="w-3.5 h-3.5" />
                      <span>जोडले आहे (Connected)</span>
                    </span>
                    <button
                      onClick={handleDisconnectGDrive}
                      disabled={gdriveActionLoading}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition"
                    >
                      डिसकनेक्ट करा
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleConnectGDrive}
                    disabled={gdriveActionLoading}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>Sadguru Dairy Google Drive कनेक्ट करा</span>
                  </button>
                )}
              </div>
            </div>

            {/* Status Information Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Box 1: Connection Info */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">कनेक्ट केलेले खाते</span>
                <p className="text-sm font-bold text-slate-800 truncate">
                  {gdriveStatus.isConnected ? (gdriveStatus.connectedEmail || 'सद्गुरू डेअरी खात्याशी जोडले') : 'जोडलेले नाही'}
                </p>
                <p className="text-[10px] text-slate-400">
                  {gdriveStatus.connectedAt ? `कनेक्ट: ${new Date(gdriveStatus.connectedAt).toLocaleDateString('mr-IN')}` : 'Admin Google OAuth2'}
                </p>
              </div>

              {/* Box 2: Last Backup Time */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">शेवटचा यशस्वी बॅकअप</span>
                <p className="text-sm font-bold text-slate-800">
                  {gdriveStatus.lastBackupAt ? new Date(gdriveStatus.lastBackupAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: true }) : 'अद्याप नाही'}
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  <span
                    className={`inline-block w-2 h-2 rounded-full ${
                      gdriveStatus.lastBackupStatus === 'success'
                        ? 'bg-emerald-500'
                        : gdriveStatus.lastBackupStatus === 'failed'
                        ? 'bg-rose-500'
                        : 'bg-amber-500'
                    }`}
                  ></span>
                  <span className="text-[11px] font-semibold text-slate-600 capitalize">
                    {gdriveStatus.lastBackupStatus === 'success' ? 'यशस्वी (Success)' : gdriveStatus.lastBackupStatus === 'failed' ? 'अयशस्वी (Failed)' : 'प्रलंबित (Pending)'}
                  </span>
                </div>
              </div>

              {/* Box 3: Daily Automatic Backup */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">दैनिक स्वयंचलित बॅकअप</span>
                <p className="text-sm font-bold text-slate-800">दररोज रात्री ११:०० वा. (IST)</p>
                <p className="text-[10px] text-emerald-700 font-medium">
                  {gdriveStatus.lastDailyBackupAt ? `शेवटचा: ${new Date(gdriveStatus.lastDailyBackupAt).toLocaleDateString('en-IN')}` : 'क्रॉन शेड्युलर सक्रिय आहे'}
                </p>
              </div>

              {/* Box 4: Total Sheets Configured */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">एकूण दूध नोंदवह्या</span>
                <p className="text-sm font-bold text-slate-800">{sheetsList.length} शीट्स समाविष्ट</p>
                <p className="text-[10px] text-slate-400">सकाळ व संध्याकाळ सर्व नोंदी</p>
              </div>
            </div>

            {/* Quick Actions Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleManualDailyBackup}
                  disabled={gdriveActionLoading || !gdriveStatus.isConnected}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition shadow-xs ${
                    gdriveStatus.isConnected
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <RotateCw className={`w-3.5 h-3.5 ${gdriveActionLoading ? 'animate-spin' : ''}`} />
                  <span>सर्व शीट्सचा त्वरित बॅकअप घ्या (Run Daily Backup Now)</span>
                </button>
              </div>

              <div className="text-[11px] text-slate-500">
                💾 नोंद: शीट सेव्ह करताच आपोआप बॅकअप Google Drive वर पाठवला जातो.
              </div>
            </div>
          </div>

          {/* Folder Hierarchy Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <Folder className="w-4 h-4 text-amber-500" />
              <span>Google Drive फोल्डर रचना (Google Drive Hierarchy)</span>
            </h4>
            <div className="bg-slate-900 text-slate-100 p-4 rounded-xl font-mono text-xs leading-relaxed overflow-x-auto">
              <p className="text-emerald-400 font-bold">Sadguru Dairy/</p>
              <p className="pl-4 text-emerald-300 font-semibold">└── Dairy Backups/</p>
              <p className="pl-8 text-blue-300">└── 2026/</p>
              <p className="pl-12 text-amber-300">└── November/</p>
              <p className="pl-16 text-slate-300">├── Morning Sheet 1/ (स्वतंत्र एक्सेल फाइल्स)</p>
              <p className="pl-16 text-slate-300">├── Morning Sheet 2/</p>
              <p className="pl-16 text-slate-300">├── Morning Sheet 3/</p>
              <p className="pl-16 text-slate-300">├── Evening Sheet 1/</p>
              <p className="pl-16 text-purple-300 font-bold">└── Daily Complete Backup/ (दररोजची संपूर्ण नोंद)</p>
            </div>
          </div>

          {/* Individual Sheets List with Manual Backup & Download Trigger */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100">
              <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-blue-600" />
                <span>नोंदवहीनिहाय Google Drive बॅकअप (Per-Sheet Backup Control)</span>
              </h4>
            </div>

            <div className="divide-y divide-slate-100">
              {sheetsList.map((sheet) => {
                const now = new Date();
                return (
                  <div key={sheet.sheetId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition">
                    <div>
                      <p className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <span>{sheet.name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                          {sheet.sheetId}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-amber-50 text-amber-700">
                          {sheet.session === 'morning' ? 'सकाळ' : 'संध्याकाळ'}
                        </span>
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        मराठी व इंग्रजी शीर्षकांसह, अ. क्र. आणि संपूर्ण मासिक तपशील
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <button
                        onClick={() => handleManualSheetBackup(sheet.sheetId)}
                        disabled={gdriveActionLoading || !gdriveStatus.isConnected}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition shadow-xs ${
                          gdriveStatus.isConnected
                            ? 'bg-blue-600 hover:bg-blue-700 text-white'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                        title="फक्त या शीटचा बॅकअप Drive वर पाठवा"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>ड्राइव्हवर बॅकअप घ्या</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadSheetExcel(sheet.sheetId)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Excel डाऊनलोड</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Setup Guide Card */}
          <div className="bg-amber-50/60 p-5 rounded-2xl border border-amber-200 text-xs text-amber-900 space-y-2">
            <h5 className="font-extrabold flex items-center gap-1.5 text-amber-950">
              <span>📌 Google Drive जोडणी माहिती (Google Cloud Setup Instructions):</span>
            </h5>
            <ol className="list-decimal pl-5 space-y-1 text-slate-700">
              <li>Google Cloud Console (console.cloud.google.com) वर जाऊन प्रकल्प तयार करा.</li>
              <li><strong>Google Drive API</strong> सक्षम (Enable) करा.</li>
              <li>OAuth 2.0 Client ID तयार करा (Web Application) आणि Redirect URI म्हणून <code>{`${SERVER_URL}/api/gdrive/oauth/callback`}</code> टाका.</li>
              <li>मिळालेले <code>GOOGLE_CLIENT_ID</code> आणि <code>GOOGLE_CLIENT_SECRET</code> बॅकएंडच्या <code>.env</code> फाईलमध्ये सेव्ह करा.</li>
              <li>वरील <strong>"Sadguru Dairy Google Drive कनेक्ट करा"</strong> बटणावर क्लिक करून सद्गुरू डेअरीच्या Gmail खात्यास परवानगी द्या.</li>
            </ol>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-600" />
                <span>नवीन कर्मचारी जोडा (Add Member)</span>
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="space-y-3.5 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">कर्मचारी पूर्ण नाव *</label>
                <input
                  type="text"
                  required
                  placeholder="उदा. विकी कदम"
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  लॉगिन युझरनेम (Username - लहान अक्षरे) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="उदा. vicky किंवा naman"
                  value={addForm.username}
                  onChange={(e) => setAddForm({ ...addForm, username: e.target.value.toLowerCase().replace(/\s/g, '') })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">फोन नंबर (ऐच्छिक)</label>
                <input
                  type="tel"
                  placeholder="+91..."
                  value={addForm.phone}
                  onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">पासवर्ड *</label>
                <input
                  type="password"
                  required
                  placeholder="किमान ४ अक्षरे"
                  value={addForm.password}
                  onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">पासवर्ड पुष्टी (Confirm Password) *</label>
                <input
                  type="password"
                  required
                  placeholder="पुन्हा तोच पासवर्ड टाका"
                  value={addForm.confirmPassword}
                  onChange={(e) => setAddForm({ ...addForm, confirmPassword: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  रद्द करा
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  कर्मचारी जतन करा
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Staff */}
      {showEditModal && selectedStaff && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Edit className="w-5 h-5 text-blue-600" />
                <span>कर्मचारी संपादित करा (@{selectedStaff.username})</span>
              </h3>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateStaff} className="space-y-3.5 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">पूर्ण नाव</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">फोन नंबर</label>
                <input
                  type="tel"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">खाते स्थिती (Account Status)</label>
                <select
                  value={editForm.isActive ? 'true' : 'false'}
                  onChange={(e) => setEditForm({ ...editForm, isActive: e.target.value === 'true' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500"
                >
                  <option value="true">सक्रिय (Active - लॉगिन करू शकतात)</option>
                  <option value="false">बंद / निष्क्रिय (Inactive - लॉगिन ब्लॉक)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  रद्द करा
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white"
                >
                  बदल जतन करा
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Reset Password */}
      {showResetModal && selectedStaff && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-amber-600" />
                <span>पासवर्ड बदला ({selectedStaff.name})</span>
              </h3>
              <button onClick={() => setShowResetModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="space-y-3.5 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">नवीन पासवर्ड *</label>
                <input
                  type="password"
                  required
                  placeholder="किमान ४ अक्षरे"
                  value={resetForm.password}
                  onChange={(e) => setResetForm({ ...resetForm, password: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">नवीन पासवर्ड पुष्टी *</label>
                <input
                  type="password"
                  required
                  placeholder="पुन्हा तोच पासवर्ड टाका"
                  value={resetForm.confirmPassword}
                  onChange={(e) => setResetForm({ ...resetForm, confirmPassword: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  रद्द करा
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white"
                >
                  पासवर्ड अद्ययावत करा
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Delete Confirmation */}
      {showDeleteModal && selectedStaff && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="p-2 bg-rose-50 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">कर्मचारी खाते हटवायचे?</h3>
            </div>

            <p className="text-xs text-slate-600 mb-4">
              तुम्ही <strong>{selectedStaff.name} (@{selectedStaff.username})</strong> चे खाते हटवणार आहात. या कर्मचाऱ्याला दिलेले सर्व शीट व ग्राहक वाटप काढून टाकले जाईल.
            </p>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                रद्द करा
              </button>
              <button
                onClick={handleDeleteStaff}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
              >
                होय, खाते हटवा
              </button>
            </div>
          </div>
        </div>
      )}
      {/* TAB 4: Sheet Allocation */}
      {activeTab === 'allocation' && (
        <SheetAllocation />
      )}

      {/* TAB 5: QR Code Management */}
      {activeTab === 'qr' && (
        <QRCodeManagement />
      )}

    </div>
  );
};

export default Settings;
