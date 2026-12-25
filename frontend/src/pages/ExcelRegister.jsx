import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import DairyLogo from '../components/DairyLogo';
import AddExtraMilkModal from '../components/AddExtraMilkModal';
import AddDailyProductModal from '../components/AddDailyProductModal';
import {
  TableProperties,
  Download,
  Plus,
  Trash2,
  Save,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Search,
  Sun,
  Moon,
  Calendar,
  Lock,
  Edit2,
  Archive,
  Layers,
  GripVertical,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';

const monthsList = [
  { value: 1, name: 'जानेवारी (January)' },
  { value: 2, name: 'फेब्रुवारी (February)' },
  { value: 3, name: 'मार्च (March)' },
  { value: 4, name: 'एप्रिल (April)' },
  { value: 5, name: 'मे (May)' },
  { value: 6, name: 'जून (June)' },
  { value: 7, name: 'जुलै (July)' },
  { value: 8, name: 'ऑगस्ट (August)' },
  { value: 9, name: 'सप्टेंबर (September)' },
  { value: 10, name: 'ऑक्टोबर (October)' },
  { value: 11, name: 'नोव्हेंबर (November)' },
  { value: 12, name: 'डिसेंबर (December)' },
];

const ExcelRegister = () => {
  const { user, isAdmin, isStaff } = useAuth();
  const { lang } = useLanguage();

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);

  // Dynamic Sheets State
  const [sheets, setSheets] = useState([]);
  const [activeTab, setActiveTab] = useState('');
  const [sheetsLoading, setSheetsLoading] = useState(true);

  // Register Rows State
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Row Reordering State (drag-and-drop + Move Up / Move Down)
  const [reordering, setReordering] = useState(false);
  const [draggingRowId, setDraggingRowId] = useState(null);
  const [dragOverRowId, setDragOverRowId] = useState(null);
  const [dragReadyRowId, setDragReadyRowId] = useState(null);
  const [recentlyMovedRowId, setRecentlyMovedRowId] = useState(null);

  // Sheet Creation Modal
  const [showCreateSheetModal, setShowCreateSheetModal] = useState(false);
  const [newSheetData, setNewSheetData] = useState({ name: '', session: 'morning' });

  // Sheet Rename Modal
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameData, setRenameData] = useState({ sheetId: '', name: '', session: 'morning' });

  // Add Customer Row Modal
  const [showAddRowModal, setShowAddRowModal] = useState(false);
  const [showExtraMilkModal, setShowExtraMilkModal] = useState(false);
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [newRowData, setNewRowData] = useState({
    name: '',
    milkType: 'G',
    rate: 60,
    prevBalance: 0,
    otherCharges: 0,
  });

  // 1. Fetch Dynamic Sheets
  const fetchSheets = async () => {
    setSheetsLoading(true);
    try {
      const res = await api.get('/registers/sheets');
      if (res.data.success) {
        const fetched = res.data.sheets || [];
        setSheets(fetched);
        if (fetched.length > 0) {
          // If active tab is not valid or empty, select the first allowed sheet
          if (!activeTab || !fetched.find((s) => s.sheetId === activeTab)) {
            setActiveTab(fetched[0].sheetId);
          }
        } else {
          setActiveTab('');
        }
      }
    } catch (err) {
      setMessage({
        text: err.response?.data?.message || 'शीट लोड करण्यात अडचण आली',
        type: 'error',
      });
    } finally {
      setSheetsLoading(false);
    }
  };

  useEffect(() => {
    fetchSheets();
  }, []);

  // 2. Fetch rows when activeTab, year or month changes
  const fetchRows = async () => {
    if (!activeTab) return;
    setLoading(true);
    setMessage({ text: '', type: '' });
    try {
      const res = await api.get(`/registers/${activeTab}/rows`, {
        params: { year: selectedYear, month: selectedMonth },
      });
      if (res.data.success) {
        setRows(res.data.rows || []);
        setHasUnsavedChanges(false);
      }
    } catch (err) {
      setMessage({
        text: err.response?.data?.message || 'नोंदणी लोड करण्यात त्रुटी आली',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab) {
      fetchRows();
    }
  }, [activeTab, selectedYear, selectedMonth]);

  // Handle cell edit in table
  const handleCellChange = (rowIndex, field, value) => {
    setRows((prev) => {
      const updated = [...prev];
      const currentRow = { ...updated[rowIndex] };
      if (field.startsWith('bd')) {
        const dayKey = field.slice(1); // 'bd1' -> 'd1'
        const parsed = parseFloat(value) || 0;
        currentRow.buffDays = {
          ...(currentRow.buffDays || {}),
          [dayKey]: parsed,
        };
      } else if (field.startsWith('d') && !field.startsWith('days') && !field.startsWith('date')) {
        const dayKey = field; // 'd1' -> 'd1'
        const parsed = parseFloat(value) || 0;
        currentRow.days = {
          ...(currentRow.days || {}),
          [dayKey]: parsed,
        };
      } else if (['rate', 'buffaloRate', 'prevBalance', 'otherCharges', 'srNo'].includes(field)) {
        currentRow[field] = parseFloat(value) || 0;
      } else {
        currentRow[field] = value;
      }
      updated[rowIndex] = currentRow;
      return updated;
    });
    setHasUnsavedChanges(true);
  };

  // Persist customer row order for the active sheet/month/year (keeps srNo, milk data & identity intact)
  const persistRowOrder = async (nextRows, movedRowId) => {
    if (!activeTab || nextRows.some((r) => !r._id)) {
      setMessage({ text: 'कृपया आधी बदल सेव्ह करा आणि पुन्हा प्रयत्न करा.', type: 'error' });
      return;
    }

    const previousRows = rows;
    const orderedRows = nextRows.map((r, index) => ({ ...r, sortOrder: index + 1 }));
    setRows(orderedRows);
    setRecentlyMovedRowId(movedRowId);
    setReordering(true);

    try {
      const res = await api.put(`/registers/${activeTab}/reorder`, {
        year: selectedYear,
        month: selectedMonth,
        orderedRowIds: orderedRows.map((r) => r._id),
      });
      if (res.data.success) {
        setMessage({
          text: res.data.message || 'ग्राहकांचा क्रम यशस्वीरीत्या जतन झाला!',
          type: 'success',
        });
        setTimeout(() => {
          setRecentlyMovedRowId((curr) => (curr === movedRowId ? null : curr));
        }, 1600);
      }
    } catch (err) {
      setRows(previousRows);
      setRecentlyMovedRowId(null);
      setMessage({
        text: err.response?.data?.message || 'ग्राहकांचा क्रम बदलताना त्रुटी आली.',
        type: 'error',
      });
    } finally {
      setReordering(false);
    }
  };

  const canReorder = !searchQuery.trim() && !loading && !reordering && rows.length > 1;

  // Move Up / Move Down handler (for mobile, tablet, and desktop clicks)
  const handleMoveRow = async (rowId, direction) => {
    if (!canReorder || !rowId) return;
    const currentIndex = rows.findIndex((r) => r._id === rowId);
    if (currentIndex === -1) return;
    const targetIndex = currentIndex + direction;
    if (targetIndex < 0 || targetIndex >= rows.length) return;

    const nextRows = [...rows];
    const [movedItem] = nextRows.splice(currentIndex, 1);
    nextRows.splice(targetIndex, 0, movedItem);
    await persistRowOrder(nextRows, rowId);
  };

  // Drag-and-drop drop handler
  const handleDropOnRow = async (targetRowId) => {
    const sourceRowId = draggingRowId;
    setDraggingRowId(null);
    setDragOverRowId(null);
    setDragReadyRowId(null);

    if (!canReorder || !sourceRowId || !targetRowId || sourceRowId === targetRowId) return;

    const fromIndex = rows.findIndex((r) => r._id === sourceRowId);
    const toIndex = rows.findIndex((r) => r._id === targetRowId);
    if (fromIndex === -1 || toIndex === -1) return;

    const nextRows = [...rows];
    const [movedItem] = nextRows.splice(fromIndex, 1);
    nextRows.splice(toIndex, 0, movedItem);
    await persistRowOrder(nextRows, sourceRowId);
  };

  // Create New Dynamic Sheet
  const handleCreateSheet = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/registers/sheets', newSheetData);
      if (res.data.success) {
        setShowCreateSheetModal(false);
        setNewSheetData({ name: '', session: 'morning' });
        setMessage({ text: res.data.message || 'नवीन शीट तयार झाली!', type: 'success' });
        await fetchSheets();
        if (res.data.sheet) {
          setActiveTab(res.data.sheet.sheetId);
        }
      }
    } catch (err) {
      setMessage({ text: err.response?.data?.message || 'शीट तयार करताना त्रुटी आली', type: 'error' });
    }
  };

  // Rename Sheet
  const handleRenameSheet = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put(`/registers/sheets/${renameData.sheetId}`, {
        name: renameData.name,
        session: renameData.session,
      });
      if (res.data.success) {
        setShowRenameModal(false);
        setMessage({ text: 'शीटचे नाव यशस्वीरीत्या बदलले!', type: 'success' });
        fetchSheets();
      }
    } catch (err) {
      setMessage({ text: err.response?.data?.message || 'नाव बदलताना त्रुटी आली', type: 'error' });
    }
  };

  // Delete or Archive Sheet
  const handleDeleteSheet = async (sheet) => {
    const confirmMsg = `तुम्हाला '${sheet.name}' ही शीट संग्रहित (Archive) करायची आहे का?\n\nनोंद: जुनी बिले आणि हिशोब सुरक्षित राहतील.`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await api.delete(`/registers/sheets/${sheet.sheetId}`);
      if (res.data.success) {
        setMessage({ text: res.data.message, type: 'success' });
        await fetchSheets();
      }
    } catch (err) {
      setMessage({ text: err.response?.data?.message || 'शीट हटवताना त्रुटी आली', type: 'error' });
    }
  };

  // Add customer row
  const handleAddRow = async (e) => {
    e.preventDefault();
    try {
      const nextSrNo = rows.length > 0 ? Math.max(...rows.map((r) => r.srNo || 0)) + 1 : 1;
      const res = await api.post(`/registers/${activeTab}/rows`, {
        year: selectedYear,
        month: selectedMonth,
        srNo: nextSrNo,
        ...newRowData,
      });

      if (res.data.success) {
        setRows([...rows, res.data.row]);
        setShowAddRowModal(false);
        setNewRowData({ name: '', milkType: 'G', rate: 60, buffaloRate: 75, prevBalance: 0, otherCharges: 0 });
        setMessage({ text: 'ग्राहक यशस्वीरीत्या जोडला!', type: 'success' });
      }
    } catch (err) {
      setMessage({ text: err.response?.data?.message || 'ग्राहक जोडताना त्रुटी आली', type: 'error' });
    }
  };

  // Delete customer row
  const handleDeleteRow = async (id, srNo, name) => {
    if (!window.confirm(`तुम्हाला ग्राहक क्र. ${srNo} (${name || 'अनामित'}) हटवायचा आहे का?`)) return;
    try {
      const res = await api.delete(`/registers/rows/${id}`);
      if (res.data.success) {
        setRows(rows.filter((r) => r._id !== id));
        setMessage({ text: 'ग्राहक नोंदणीतून हटवला', type: 'success' });
      }
    } catch (err) {
      setMessage({ text: err.response?.data?.message || 'हटवण्यात त्रुटी आली', type: 'error' });
    }
  };

  // Save all changes to MongoDB
  const handleSaveAll = async () => {
    setSaving(true);
    setMessage({ text: '', type: '' });
    try {
      const res = await api.post(`/registers/${activeTab}/bulk-save`, {
        year: selectedYear,
        month: selectedMonth,
        rows,
      });
      if (res.data.success) {
        setHasUnsavedChanges(false);
        setMessage({ text: 'सर्व बदल डेटाबेसमध्ये सुरक्षित जतन झाले!', type: 'success' });
      }
    } catch (err) {
      setMessage({ text: err.response?.data?.message || 'सेव्ह करताना त्रुटी आली', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Export to Excel with validation, direct blob download, meaningful filename and error toast
  const handleDownloadExcel = async () => {
    if (!activeTab) {
      setMessage({ text: 'कृपया शीट निवडा (Please select a sheet)', type: 'error' });
      return;
    }
    setDownloadingExcel(true);
    setMessage({ text: '', type: '' });
    try {
      const res = await api.get(`/registers/${activeTab}/export`, {
        params: {
          year: selectedYear,
          month: selectedMonth,
        },
        responseType: 'blob',
      });

      // Extract filename from header or construct fallback
      let filename = `SADGURU_DAIRY_${activeTab.toUpperCase()}_${selectedMonth}_${selectedYear}.xlsx`;
      const disposition = res.headers ? res.headers['content-disposition'] : null;
      if (disposition && disposition.includes('filename=')) {
        const match = disposition.match(/filename="?([^"]+)"?/);
        if (match && match[1]) {
          filename = match[1];
        }
      }

      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(url);
      link.remove();

      setMessage({
        text: `Excel शीट यशस्वीरीत्या तयार होऊन डाऊनलोड झाली! (${filename})`,
        type: 'success',
      });
    } catch (err) {
      console.error('Download Excel error:', err);
      setMessage({
        text: err.response?.data?.message || 'Excel फाईल डाऊनलोड करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.',
        type: 'error',
      });
    } finally {
      setDownloadingExcel(false);
    }
  };

  // Filter rows by search
  const filteredRows = rows.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (r.name && r.name.toLowerCase().includes(q)) ||
      String(r.srNo).includes(q)
    );
  });

  // Calculate totals (supports cow + buffalo milk separately)
  const calculateRowTotals = (r) => {
    let totalCowMilk = 0;
    let totalBuffMilk = 0;
    for (let d = 1; d <= 31; d++) {
      totalCowMilk  += r.days?.[`d${d}`]     || 0;
      totalBuffMilk += r.buffDays?.[`d${d}`] || 0;
    }
    const cowAmount  = totalCowMilk  * (r.rate       || 0);
    const buffAmount = totalBuffMilk * (r.buffaloRate || 0);
    const totalMilk  = Number((totalCowMilk + totalBuffMilk).toFixed(2));
    const milkAmount = Number((cowAmount + buffAmount).toFixed(2));
    const grossTotal = milkAmount + (r.prevBalance || 0) + (r.otherCharges || 0);
    return {
      totalCowMilk:  Number(totalCowMilk.toFixed(2)),
      totalBuffMilk: Number(totalBuffMilk.toFixed(2)),
      totalMilk,
      cowAmount:  Number(cowAmount.toFixed(2)),
      buffAmount: Number(buffAmount.toFixed(2)),
      milkAmount: Number(milkAmount.toFixed(2)),
      grossTotal: Number(grossTotal.toFixed(2)),
    };
  };

  const grandTotalMilk = rows.reduce((sum, r) => sum + calculateRowTotals(r).totalMilk, 0);
  const grandTotalAmount = rows.reduce((sum, r) => sum + calculateRowTotals(r).grossTotal, 0);

  const currentSheet = sheets.find((s) => s.sheetId === activeTab);

  if (sheetsLoading) {
    return (
      <div className="py-24 text-center text-slate-400">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-emerald-600" />
        <p className="text-sm font-semibold">दूध नोंदणी शीट्स लोड होत आहेत...</p>
      </div>
    );
  }

  if (sheets.length === 0) {
    return (
      <div className="p-8 max-w-xl mx-auto text-center bg-white rounded-2xl shadow-xs border border-slate-200 mt-12 space-y-4">
        <Lock className="w-12 h-12 text-slate-400 mx-auto" />
        <h2 className="text-xl font-bold text-slate-800">कोणतीही शीट उपलब्ध नाही (No Sheets Available)</h2>
        <p className="text-xs text-slate-600">
          {isAdmin
            ? 'सध्या कोणतीही दूध नोंदणी शीट अस्तित्वात नाही. कृपया खालील बटणावर क्लिक करून पहिली शीट तयार करा.'
            : 'मुख्य व्यवस्थापकाने (Admin) तुम्हाला अद्याप कोणतीही शीट वाटप केलेली नाही.'}
        </p>
        {isAdmin && (
          <button
            onClick={() => setShowCreateSheetModal(true)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs"
          >
            + पहिली शीट तयार करा (Create Sheet)
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Banner with Unified Branding & Action Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl shadow-xs border border-slate-200">
        <div className="flex items-center gap-3">
          <DairyLogo size="md" showText={true} textLight={false} />
          <div className="hidden sm:block pl-3 border-l border-slate-200">
            <h2 className="text-sm font-extrabold text-slate-800">
              {lang === 'mr' ? 'दूध संकलन व नोंदणी (Get Milk Register)' : 'Milk Delivery Register'}
            </h2>
            <p className="text-[11px] text-slate-500 font-medium">
              Excel-शैलीतील थेट संपादन, नवीन शीट्स निर्मिती व स्वतंत्र व्यवस्थापन
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              onClick={() => setShowCreateSheetModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
              title="नवीन सकाळ किंवा संध्याकाळ शीट तयार करा"
            >
              <Plus className="w-4 h-4" />
              <span>+ नवीन शीट (New Sheet)</span>
            </button>
          )}

          <button
            onClick={() => setShowAddRowModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>+ ग्राहक जोडा</span>
          </button>

          <button
            onClick={() => setShowExtraMilkModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
            title="विशिष्ट तारखेसाठी जादा दूध नोंदवा"
          >
            <Plus className="w-4 h-4" />
            <span>+ जादा दूध</span>
          </button>

          <button
            onClick={() => setShowAddProductModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
            title="पनीर, तूप, दही इत्यादी उत्पादने जोडा"
          >
            <Plus className="w-4 h-4" />
            <span>+ इतर उत्पादने</span>
          </button>

          <button
            onClick={handleSaveAll}
            disabled={saving || !hasUnsavedChanges}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl shadow-xs transition-all ${
              hasUnsavedChanges
                ? 'bg-blue-600 hover:bg-blue-700 text-white animate-pulse'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'जतन होत आहे...' : 'बदल सेव्ह करा'}</span>
          </button>

          <button
            onClick={handleDownloadExcel}
            disabled={downloadingExcel || !activeTab}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
            title="चालू महिन्याची Excel शीट डाऊनलोड करा"
          >
            {downloadingExcel ? (
              <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
            ) : (
              <Download className="w-4 h-4 text-emerald-400" />
            )}
            <span>{downloadingExcel ? 'तयार होत आहे...' : 'Excel डाऊनलोड'}</span>
          </button>
        </div>
      </div>

      {/* Dynamic Tabs Bar for Milk Sheets */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 border-b border-slate-200">
        <div className="flex gap-2">
          {sheets.map((sheet) => {
            const isActive = activeTab === sheet.sheetId;
            const isMorning = sheet.session === 'morning';
            const Icon = isMorning ? Sun : Moon;
            const colorClass = isMorning ? 'text-amber-500' : 'text-indigo-500';

            return (
              <div
                key={sheet.sheetId}
                className={`flex items-center rounded-t-xl border-b-2 transition-all ${
                  isActive
                    ? 'bg-white text-blue-600 border-blue-600 shadow-xs'
                    : 'text-slate-500 border-transparent hover:text-slate-800 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (hasUnsavedChanges) {
                      if (!window.confirm('तुम्ही न सेव्ह केलेले बदल गमावू शकता. पुढे जायचे का?')) return;
                    }
                    setActiveTab(sheet.sheetId);
                  }}
                  className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold whitespace-nowrap"
                >
                  <Icon className={`w-4 h-4 ${colorClass}`} />
                  <span>{sheet.name}</span>
                  <span
                    className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded ${
                      isMorning ? 'bg-amber-50 text-amber-700' : 'bg-indigo-50 text-indigo-700'
                    }`}
                  >
                    {isMorning ? 'सकाळ' : 'संध्याकाळ'}
                  </span>
                </button>

                {/* Admin controls per sheet */}
                {isAdmin && isActive && (
                  <div className="flex items-center pr-2 gap-1 border-l border-slate-200 ml-1 pl-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRenameData({
                          sheetId: sheet.sheetId,
                          name: sheet.name,
                          session: sheet.session,
                        });
                        setShowRenameModal(true);
                      }}
                      title="शीटचे नाव बदला (Rename Sheet)"
                      className="p-1 text-slate-400 hover:text-indigo-600 rounded"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {sheets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSheet(sheet)}
                        title="शीट संग्रहित / हटवा (Archive Sheet)"
                        className="p-1 text-slate-400 hover:text-rose-600 rounded"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter and Month-Year Bar */}
      <div className="bg-white p-3.5 rounded-xl shadow-xs border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-slate-500" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
              className="text-xs font-semibold px-2.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {monthsList.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.name}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              className="text-xs font-semibold px-2.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {[2025, 2026, 2027, 2028].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="ग्राहक शोधा (Search name/sr)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 w-48 sm:w-60"
            />
          </div>
        </div>

        {/* Summary Badges */}
        <div className="flex items-center gap-3 text-xs font-bold">
          <div className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg">
            एकूण दूध: <span className="font-extrabold">{grandTotalMilk.toFixed(1)}</span> लि.
          </div>
          <div className="px-3 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg">
            एकूण रक्कम: <span className="font-extrabold">₹{grandTotalAmount.toFixed(0)}</span>
          </div>
          <button
            onClick={fetchRows}
            title="रिफ्रेश करा"
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Alerts */}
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

      {/* Digital Excel Spreadsheet Grid with Horizontal & Vertical Scroll */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
        {!loading && rows.length > 1 && (
          <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <div className="flex items-center gap-1.5 font-medium">
              <GripVertical className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              {searchQuery.trim() ? (
                <span className="text-amber-700 font-semibold">
                  क्रम बदलण्यासाठी कृपया सर्च बॉक्स रिकामा करा (Clear search to reorder customer rows).
                </span>
              ) : (
                <span>
                  ग्राहक क्रम बदलण्यासाठी <strong className="text-slate-800">⋮⋮ ओढा (Drag)</strong> किंवा <strong className="text-slate-800">▲ ▼ बटण</strong> वापरा — अ.क्र. व जुनी नोंदी सुरक्षित राहतात.
                </span>
              )}
            </div>
            {reordering && (
              <span className="text-blue-600 font-bold flex items-center gap-1">
                <RefreshCw className="w-3 h-3 animate-spin" /> क्रम जतन होत आहे...
              </span>
            )}
          </div>
        )}

        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
            <p className="text-sm font-medium">नोंदणी लोड होत आहे...</p>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="py-16 text-center text-slate-500 space-y-3">
            <TableProperties className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-sm font-medium">
              या शीटमध्ये ({currentSheet?.name || activeTab}) या महिन्यासाठी अद्याप कोणतेही ग्राहक जोडलेले नाहीत.
            </p>
            {isAdmin && (
              <button
                onClick={() => setShowAddRowModal(true)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs"
              >
                + पहिला ग्राहक जोडा (Add First Customer)
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[70vh] overflow-y-auto relative overscroll-x-contain">
            <table className="w-max min-w-full text-xs text-left border-separate border-spacing-0">
              <thead className="bg-slate-800 text-white uppercase text-[11px] font-bold tracking-wider sticky top-0 z-30">
                <tr>
                  <th className="py-2.5 px-1.5 border-r border-b border-slate-700 text-center sticky left-0 bg-slate-800 z-40 w-[78px] min-w-[78px] max-w-[78px] sm:w-[94px] sm:min-w-[94px] sm:max-w-[94px]">
                    अ. क्र.
                  </th>
                  <th className="py-2.5 px-2.5 border-r-2 border-b border-slate-600 sticky left-[78px] sm:left-[94px] bg-slate-800 z-40 w-[140px] min-w-[140px] max-w-[140px] sm:w-[195px] sm:min-w-[195px] sm:max-w-[195px] md:w-[220px] md:min-w-[220px] md:max-w-[220px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.25)]">
                    नाव (Customer Name)
                  </th>
                  <th className="py-2.5 px-2 border-r border-b border-slate-700 text-center min-w-[110px] bg-slate-800">दूध प्रकार</th>
                  <th className="py-2.5 px-2 border-r border-b border-slate-700 text-center w-16 bg-slate-800">दर (₹)</th>

                  {/* Days 1 to 31 */}
                  <th colSpan={31} className="py-1 px-2 border-r border-b border-slate-700 text-center bg-slate-700 text-[10px]">
                    दैनिक दूध नोंदणी (दिवस १ ते ३१ / Days 1–31)
                  </th>

                  <th className="py-2.5 px-2.5 border-r border-b border-slate-700 text-right bg-emerald-900 min-w-[70px]">
                    एकूण दूध
                  </th>
                  <th className="py-2.5 px-2.5 border-r border-b border-slate-700 text-right bg-blue-900 min-w-[75px]">
                    रुपये
                  </th>
                  <th className="py-2.5 px-2 border-r border-b border-slate-700 text-right min-w-[70px] bg-slate-800">मागील बाकी</th>
                  <th className="py-2.5 px-2 border-r border-b border-slate-700 text-right min-w-[60px] bg-slate-800">इतर</th>
                  <th className="py-2.5 px-2.5 border-r border-b border-slate-700 text-right bg-indigo-900 font-extrabold min-w-[85px]">
                    एकूण रुपये
                  </th>
                  <th className="py-2.5 px-2 border-b border-slate-700 text-center w-10 bg-slate-800">कृती</th>
                </tr>
                {/* Sub-header for day numbers 1 to 31 */}
                <tr className="bg-slate-700 text-[9px]">
                  <th className="py-1 border-r border-b border-slate-600 sticky left-0 bg-slate-700 z-40 w-[78px] min-w-[78px] max-w-[78px] sm:w-[94px] sm:min-w-[94px] sm:max-w-[94px] text-[9px] text-slate-300 font-medium text-center">
                    क्रम / क्र.
                  </th>
                  <th className="py-1 border-r-2 border-b border-slate-600 sticky left-[78px] sm:left-[94px] bg-slate-700 z-40 w-[140px] min-w-[140px] max-w-[140px] sm:w-[195px] sm:min-w-[195px] sm:max-w-[195px] md:w-[220px] md:min-w-[220px] md:max-w-[220px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.25)]"></th>
                  <th className="border-r border-b border-slate-600 bg-slate-700"></th>
                  <th className="border-r border-b border-slate-600 bg-slate-700"></th>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <th key={`day-${d}`} className="py-1 px-0.5 border-r border-b border-slate-600 text-center w-8 min-w-[34px] font-mono bg-slate-800 text-slate-200">
                      {d}
                    </th>
                  ))}
                  <th className="border-r border-b border-slate-600 bg-emerald-950"></th>
                  <th className="border-r border-b border-slate-600 bg-blue-950"></th>
                  <th className="border-r border-b border-slate-600 bg-slate-700"></th>
                  <th className="border-r border-b border-slate-600 bg-slate-700"></th>
                  <th className="border-r border-b border-slate-600 bg-indigo-950"></th>
                  <th className="border-b border-slate-600 bg-slate-700"></th>
                </tr>
              </thead>

              <tbody>
                {filteredRows.map((r, rowIndex) => {
                  const realIndex = rows.findIndex((item) =>
                    item._id && r._id ? item._id === r._id : item.srNo === r.srNo
                  );
                  const idx = realIndex !== -1 ? realIndex : rowIndex;
                  const totals = calculateRowTotals(r);
                  const isBoth = r.milkType === 'B';
                  const isBuffOnly = r.milkType === 'M';
                  const rowKeyId = r._id || `sr-${r.srNo}-${idx}`;
                  const isDragging = draggingRowId && r._id && draggingRowId === r._id;
                  const isDragOver = dragOverRowId && r._id && dragOverRowId === r._id;
                  const isRecentlyMoved = recentlyMovedRowId && r._id && recentlyMovedRowId === r._id;
                  const isFirstRow = idx === 0;
                  const isLastRow = idx === rows.length - 1;

                  const stickyBgClass = isDragging
                    ? 'bg-amber-100'
                    : isDragOver
                    ? 'bg-blue-100'
                    : isRecentlyMoved
                    ? 'bg-blue-50'
                    : 'bg-white';

                  const rowTrHighlightClass = isDragging
                    ? 'opacity-60 bg-amber-50'
                    : isDragOver
                    ? 'bg-blue-50 ring-2 ring-inset ring-blue-500'
                    : isRecentlyMoved
                    ? 'bg-blue-50'
                    : '';

                  const rowDragProps = {
                    draggable: Boolean(canReorder && r._id && dragReadyRowId === r._id),
                    onDragStart: (e) => {
                      if (!canReorder || !r._id || dragReadyRowId !== r._id) {
                        e.preventDefault();
                        return;
                      }
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(r._id));
                      setDraggingRowId(r._id);
                    },
                    onDragOver: (e) => {
                      if (!canReorder || !draggingRowId || !r._id) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverRowId !== r._id) {
                        setDragOverRowId(r._id);
                      }
                    },
                    onDrop: (e) => {
                      if (!canReorder || !r._id) return;
                      e.preventDefault();
                      handleDropOnRow(r._id);
                    },
                    onDragEnd: () => {
                      setDraggingRowId(null);
                      setDragOverRowId(null);
                      setDragReadyRowId(null);
                    },
                  };

                  const renderSrAndReorderCell = (isSecondLine) => (
                    <td
                      className={`py-1 px-1 border-r border-b border-slate-200 text-center font-bold text-slate-700 sticky left-0 z-10 w-[78px] min-w-[78px] max-w-[78px] sm:w-[94px] sm:min-w-[94px] sm:max-w-[94px] ${stickyBgClass} ${
                        !isDragging && !isDragOver && !isRecentlyMoved
                          ? isSecondLine || isBuffOnly
                            ? 'group-hover:bg-purple-50'
                            : 'group-hover:bg-amber-50'
                          : ''
                      }`}
                    >
                      {isSecondLine ? (
                        <span className="text-slate-400 font-normal text-[11px]">↳ {r.srNo}</span>
                      ) : (
                        <div className="flex items-center justify-between gap-0.5">
                          <button
                            type="button"
                            disabled={!canReorder}
                            onMouseDown={() => canReorder && r._id && setDragReadyRowId(r._id)}
                            onMouseUp={() => setDragReadyRowId(null)}
                            onPointerDown={() => canReorder && r._id && setDragReadyRowId(r._id)}
                            onPointerUp={() => setDragReadyRowId(null)}
                            title={canReorder ? 'ओढून क्रम बदला (Drag to reorder)' : 'सर्च रिकामा असताना क्रम बदला'}
                            className={`btn-compact p-0.5 rounded flex items-center justify-center ${
                              canReorder
                                ? 'text-slate-400 hover:text-blue-600 cursor-grab active:cursor-grabbing'
                                : 'text-slate-200 cursor-not-allowed'
                            }`}
                          >
                            <GripVertical className="w-3.5 h-3.5" />
                          </button>

                          <span className="text-[11px] sm:text-xs font-bold text-slate-700 tabular-nums px-0.5">
                            {r.srNo}
                          </span>

                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              disabled={!canReorder || isFirstRow}
                              onClick={() => handleMoveRow(r._id, -1)}
                              title="वर न्या (Move Up)"
                              aria-label={`Move ${r.name || r.srNo} up`}
                              className="btn-compact w-5 h-4 flex items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-600 hover:text-white hover:border-blue-600 disabled:opacity-30 disabled:hover:bg-slate-50 disabled:hover:text-slate-600 disabled:cursor-not-allowed transition-colors"
                            >
                              <ChevronUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={!canReorder || isLastRow}
                              onClick={() => handleMoveRow(r._id, 1)}
                              title="खाली न्या (Move Down)"
                              aria-label={`Move ${r.name || r.srNo} down`}
                              className="btn-compact w-5 h-4 flex items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-600 hover:text-white hover:border-blue-600 disabled:opacity-30 disabled:hover:bg-slate-50 disabled:hover:text-slate-600 disabled:cursor-not-allowed transition-colors"
                            >
                              <ChevronDown className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </td>
                  );

                  // Render row for Cow Milk
                  const renderCowRow = (isSecondLine = false) => (
                    <tr
                      key={`${rowKeyId}-cow`}
                      {...rowDragProps}
                      className={`group transition-colors ${rowTrHighlightClass || 'hover:bg-amber-50/40'}`}
                    >
                      {/* Sr No + Reorder */}
                      {renderSrAndReorderCell(isSecondLine)}

                      {/* Name */}
                      <td
                        className={`py-1 px-2 border-r-2 border-b border-slate-200 border-r-slate-300 sticky left-[78px] sm:left-[94px] z-10 w-[140px] min-w-[140px] max-w-[140px] sm:w-[195px] sm:min-w-[195px] sm:max-w-[195px] md:w-[220px] md:min-w-[220px] md:max-w-[220px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] ${stickyBgClass} ${
                          !isDragging && !isDragOver && !isRecentlyMoved ? 'group-hover:bg-amber-50' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 min-w-0">
                          {isAdmin ? (
                            <input
                              type="text"
                              value={r.name || ''}
                              title={r.name || ''}
                              onChange={(e) => handleCellChange(idx, 'name', e.target.value)}
                              className="w-full min-w-0 px-1.5 py-1 text-xs font-semibold text-slate-800 bg-transparent rounded focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                          ) : (
                            <span className="font-semibold text-slate-800 truncate" title={r.name || ''}>
                              {r.name}
                            </span>
                          )}
                          {isBoth && (
                            <span className="text-[9px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded border border-amber-200 whitespace-nowrap flex-shrink-0">
                              गाय
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Milk Type */}
                      <td className="py-1 px-1 border-r border-b border-slate-200 text-center">
                        <select
                          value={r.milkType || 'G'}
                          onChange={(e) => handleCellChange(idx, 'milkType', e.target.value)}
                          className="text-[11px] font-bold text-center bg-amber-50 text-amber-900 border border-amber-200 rounded px-1 py-0.5 cursor-pointer"
                        >
                          <option value="G">गाय (Cow)</option>
                          <option value="M">म्हैस (Buffalo)</option>
                          <option value="B">दोन्ही (Both)</option>
                        </select>
                      </td>

                      {/* Rate */}
                      <td className="py-1 px-1 border-r border-b border-slate-200 text-center bg-amber-50/20">
                        {isAdmin ? (
                          <input
                            type="number"
                            step="0.5"
                            value={r.rate || 60}
                            onChange={(e) => handleCellChange(idx, 'rate', e.target.value)}
                            className="w-12 text-center text-xs font-semibold text-amber-900 bg-transparent rounded focus:ring-1 focus:ring-amber-500"
                          />
                        ) : (
                          <span className="text-amber-900 font-semibold">₹{r.rate || 60}</span>
                        )}
                      </td>

                      {/* Days 1 to 31 (Cow Milk) */}
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
                        const dayKey = `d${d}`;
                        const val = r.days?.[dayKey] || '';
                        return (
                          <td key={`cow-${d}`} className="py-0.5 px-0.5 border-r border-b border-slate-200 text-center font-mono">
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              placeholder="-"
                              value={val === 0 ? '' : val}
                              onChange={(e) => handleCellChange(idx, dayKey, e.target.value)}
                              className={`w-8 py-1 text-center text-xs rounded transition-all focus:outline-none focus:ring-1 focus:ring-amber-500 ${
                                val > 0 ? 'bg-amber-100/90 text-amber-900 font-bold' : 'text-slate-400'
                              }`}
                            />
                          </td>
                        );
                      })}

                      {/* Total Cow Milk */}
                      <td className="py-1 px-2 border-r border-b border-slate-200 text-right font-bold text-amber-800 bg-amber-50/50">
                        {totals.totalCowMilk} L
                      </td>

                      {/* Cow Amount */}
                      <td className="py-1 px-2 border-r border-b border-slate-200 text-right font-bold text-amber-900 bg-amber-50/30">
                        ₹{totals.cowAmount}
                      </td>

                      {/* Prev Balance */}
                      <td className="py-1 px-1 border-r border-b border-slate-200 text-right">
                        {isBoth ? (
                          <span className="text-slate-400 text-[10px]">-</span>
                        ) : isAdmin ? (
                          <input
                            type="number"
                            value={r.prevBalance || 0}
                            onChange={(e) => handleCellChange(idx, 'prevBalance', e.target.value)}
                            className="w-14 text-right text-xs bg-transparent focus:bg-white rounded focus:ring-1 focus:ring-blue-500"
                          />
                        ) : (
                          <span>₹{r.prevBalance || 0}</span>
                        )}
                      </td>

                      {/* Other Charges */}
                      <td className="py-1 px-1 border-r border-b border-slate-200 text-right">
                        {isBoth ? (
                          <span className="text-slate-400 text-[10px]">-</span>
                        ) : isAdmin ? (
                          <input
                            type="number"
                            value={r.otherCharges || 0}
                            onChange={(e) => handleCellChange(idx, 'otherCharges', e.target.value)}
                            className="w-12 text-right text-xs bg-transparent focus:bg-white rounded focus:ring-1 focus:ring-blue-500"
                          />
                        ) : (
                          <span>₹{r.otherCharges || 0}</span>
                        )}
                      </td>

                      {/* Gross Total */}
                      <td className="py-1 px-2 border-r border-b border-slate-200 text-right font-extrabold text-slate-900 bg-slate-50">
                        ₹{isBoth ? totals.cowAmount : totals.grossTotal}
                      </td>

                      {/* Action */}
                      <td className="py-1 px-1 border-b border-slate-200 text-center">
                        {!isBoth && (
                          <button
                            onClick={() => handleDeleteRow(r._id, r.srNo, r.name)}
                            title="या शीटमधून ग्राहक काढा"
                            className="btn-compact p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );

                  // Render row for Buffalo Milk
                  const renderBuffRow = (isSecondLine = false) => (
                    <tr
                      key={`${rowKeyId}-buff`}
                      {...rowDragProps}
                      className={`group transition-colors ${rowTrHighlightClass || 'hover:bg-purple-50/40'}`}
                    >
                      {/* Sr No + Reorder */}
                      {renderSrAndReorderCell(isSecondLine)}

                      {/* Name */}
                      <td
                        className={`py-1 px-2 border-r-2 border-b border-slate-200 border-r-slate-300 sticky left-[78px] sm:left-[94px] z-10 w-[140px] min-w-[140px] max-w-[140px] sm:w-[195px] sm:min-w-[195px] sm:max-w-[195px] md:w-[220px] md:min-w-[220px] md:max-w-[220px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] ${stickyBgClass} ${
                          !isDragging && !isDragOver && !isRecentlyMoved ? 'group-hover:bg-purple-50' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 min-w-0">
                          {isSecondLine ? (
                            <span className="font-semibold text-slate-600 text-xs pl-2 truncate" title={r.name || ''}>
                              {r.name}
                            </span>
                          ) : isAdmin ? (
                            <input
                              type="text"
                              value={r.name || ''}
                              title={r.name || ''}
                              onChange={(e) => handleCellChange(idx, 'name', e.target.value)}
                              className="w-full min-w-0 px-1.5 py-1 text-xs font-semibold text-slate-800 bg-transparent rounded focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                          ) : (
                            <span className="font-semibold text-slate-800 truncate" title={r.name || ''}>
                              {r.name}
                            </span>
                          )}
                          {isBoth && (
                            <span className="text-[9px] bg-purple-100 text-purple-800 font-bold px-1.5 py-0.5 rounded border border-purple-200 whitespace-nowrap flex-shrink-0">
                              म्हैस
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Milk Type */}
                      <td className="py-1 px-1 border-r border-b border-slate-200 text-center">
                        {isSecondLine ? (
                          <span className="text-[11px] font-bold text-purple-800 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                            म्हैस (Buff)
                          </span>
                        ) : (
                          <select
                            value={r.milkType || 'M'}
                            onChange={(e) => handleCellChange(idx, 'milkType', e.target.value)}
                            className="text-[11px] font-bold text-center bg-purple-50 text-purple-900 border border-purple-200 rounded px-1 py-0.5 cursor-pointer"
                          >
                            <option value="G">गाय (Cow)</option>
                            <option value="M">म्हैस (Buffalo)</option>
                            <option value="B">दोन्ही (Both)</option>
                          </select>
                        )}
                      </td>

                      {/* Rate */}
                      <td className="py-1 px-1 border-r border-b border-slate-200 text-center bg-purple-50/20">
                        {isAdmin ? (
                          <input
                            type="number"
                            step="0.5"
                            value={r.buffaloRate || 75}
                            onChange={(e) => handleCellChange(idx, 'buffaloRate', e.target.value)}
                            className="w-12 text-center text-xs font-semibold text-purple-900 bg-transparent rounded focus:ring-1 focus:ring-purple-500"
                          />
                        ) : (
                          <span className="text-purple-900 font-semibold">₹{r.buffaloRate || 75}</span>
                        )}
                      </td>

                      {/* Days 1 to 31 (Buffalo Milk) */}
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
                        const dayKey = `d${d}`;
                        const val = r.buffDays?.[dayKey] || '';
                        return (
                          <td key={`buff-${d}`} className="py-0.5 px-0.5 border-r border-b border-slate-200 text-center font-mono">
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              placeholder="-"
                              value={val === 0 ? '' : val}
                              onChange={(e) => handleCellChange(idx, `bd${d}`, e.target.value)}
                              className={`w-8 py-1 text-center text-xs rounded transition-all focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                                val > 0 ? 'bg-purple-100/90 text-purple-900 font-bold' : 'text-slate-400'
                              }`}
                            />
                          </td>
                        );
                      })}

                      {/* Total Buffalo Milk */}
                      <td className="py-1 px-2 border-r border-b border-slate-200 text-right font-bold text-purple-800 bg-purple-50/50">
                        {totals.totalBuffMilk} L
                      </td>

                      {/* Buffalo Amount */}
                      <td className="py-1 px-2 border-r border-b border-slate-200 text-right font-bold text-purple-900 bg-purple-50/30">
                        ₹{totals.buffAmount}
                      </td>

                      {/* Prev Balance */}
                      <td className="py-1 px-1 border-r border-b border-slate-200 text-right">
                        {isAdmin ? (
                          <input
                            type="number"
                            value={r.prevBalance || 0}
                            onChange={(e) => handleCellChange(idx, 'prevBalance', e.target.value)}
                            className="w-14 text-right text-xs bg-transparent focus:bg-white rounded focus:ring-1 focus:ring-blue-500"
                          />
                        ) : (
                          <span>₹{r.prevBalance || 0}</span>
                        )}
                      </td>

                      {/* Other Charges */}
                      <td className="py-1 px-1 border-r border-b border-slate-200 text-right">
                        {isAdmin ? (
                          <input
                            type="number"
                            value={r.otherCharges || 0}
                            onChange={(e) => handleCellChange(idx, 'otherCharges', e.target.value)}
                            className="w-12 text-right text-xs bg-transparent focus:bg-white rounded focus:ring-1 focus:ring-blue-500"
                          />
                        ) : (
                          <span>₹{r.otherCharges || 0}</span>
                        )}
                      </td>

                      {/* Gross Total */}
                      <td className="py-1 px-2 border-r border-b border-slate-200 text-right font-extrabold text-slate-900 bg-slate-50">
                        ₹{isSecondLine ? (totals.buffAmount + (r.prevBalance || 0) + (r.otherCharges || 0)).toFixed(2) : totals.grossTotal}
                      </td>

                      {/* Action */}
                      <td className="py-1 px-1 border-b border-slate-200 text-center">
                        <button
                          onClick={() => handleDeleteRow(r._id, r.srNo, r.name)}
                          title="या शीटमधून ग्राहक काढा"
                          className="btn-compact p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );

                  if (isBoth) {
                    return (
                      <React.Fragment key={rowKeyId}>
                        {renderCowRow(false)}
                        {renderBuffRow(true)}
                      </React.Fragment>
                    );
                  } else if (isBuffOnly) {
                    return renderBuffRow(false);
                  } else {
                    return renderCowRow(false);
                  }
                })}
              </tbody>

              {/* Table Footer: Column Grand Totals */}
              <tfoot className="bg-slate-800 text-white font-bold text-[11px] sticky bottom-0 z-20">
                <tr>
                  <td colSpan={2} className="py-2 px-3 text-center sticky left-0 bg-slate-800 z-30 border-t border-r-2 border-slate-600 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.25)]">
                    एकूण बेरीज (Grand Total)
                  </td>
                  <td className="border-t border-r border-slate-700 bg-slate-800"></td>
                  <td className="border-t border-r border-slate-700 bg-slate-800"></td>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
                    const dayKey = `d${d}`;
                    const dayTotal = rows.reduce((s, row) => s + (row.days?.[dayKey] || 0) + (row.buffDays?.[dayKey] || 0), 0);
                    return (
                      <td key={`tot-${d}`} className="py-2 px-0.5 text-center font-mono text-[10px] bg-slate-900 border-t border-r border-slate-700">
                        {dayTotal > 0 ? dayTotal.toFixed(1) : '-'}
                      </td>
                    );
                  })}
                  <td className="py-2 px-2 text-right bg-emerald-900 text-emerald-200 border-t border-r border-slate-700 font-extrabold">
                    {grandTotalMilk.toFixed(1)} L
                  </td>
                  <td className="py-2 px-2 text-right bg-blue-900 text-blue-200 border-t border-r border-slate-700 font-extrabold">
                    ₹{rows.reduce((s, row) => s + calculateRowTotals(row).milkAmount, 0).toFixed(2)}
                  </td>
                  <td className="py-2 px-1 text-right border-t border-r border-slate-700 text-slate-300 bg-slate-800">
                    ₹{rows.reduce((s, row) => s + (row.prevBalance || 0), 0).toFixed(2)}
                  </td>
                  <td className="py-2 px-1 text-right border-t border-r border-slate-700 text-slate-300 bg-slate-800">
                    ₹{rows.reduce((s, row) => s + (row.otherCharges || 0), 0).toFixed(2)}
                  </td>
                  <td className="py-2 px-2 text-right bg-indigo-900 text-amber-300 border-t border-r border-slate-700 font-black">
                    ₹{grandTotalAmount.toFixed(2)}
                  </td>
                  <td className="border-t border-slate-700 bg-slate-800"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Modal 1: Create New Sheet */}
      {showCreateSheetModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-600" />
              <span>नवीन दूध नोंदणी शीट तयार करा (Create New Sheet)</span>
            </h3>

            <form onSubmit={handleCreateSheet} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  शीटचे नाव (Sheet Name) *
                </label>
                <input
                  type="text"
                  required
                  value={newSheetData.name}
                  onChange={(e) => setNewSheetData({ ...newSheetData, name: e.target.value })}
                  placeholder="उदा. Morning Sheet 4 किंवा वाघोली रस्ता सकाळ"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  वेळ / सत्राचा प्रकार (Session) *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label
                    className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer text-xs font-bold ${
                      newSheetData.session === 'morning'
                        ? 'border-amber-500 bg-amber-50 text-amber-900'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="sheetSession"
                      checked={newSheetData.session === 'morning'}
                      onChange={() => setNewSheetData({ ...newSheetData, session: 'morning' })}
                      className="text-amber-500"
                    />
                    <Sun className="w-4 h-4 text-amber-500" />
                    <span>सकाळ (Morning)</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer text-xs font-bold ${
                      newSheetData.session === 'evening'
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="sheetSession"
                      checked={newSheetData.session === 'evening'}
                      onChange={() => setNewSheetData({ ...newSheetData, session: 'evening' })}
                      className="text-indigo-500"
                    />
                    <Moon className="w-4 h-4 text-indigo-500" />
                    <span>संध्याकाळ (Evening)</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateSheetModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  रद्द करा
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs"
                >
                  शीट तयार करा
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Rename Sheet */}
      {showRenameModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Edit2 className="w-5 h-5 text-indigo-600" />
              <span>शीटचे नाव बदला (Rename Sheet)</span>
            </h3>

            <form onSubmit={handleRenameSheet} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  शीटचे नवीन नाव (New Sheet Name) *
                </label>
                <input
                  type="text"
                  required
                  value={renameData.name}
                  onChange={(e) => setRenameData({ ...renameData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  वेळ / सत्राचा प्रकार (Session)
                </label>
                <select
                  value={renameData.session}
                  onChange={(e) => setRenameData({ ...renameData, session: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold"
                >
                  <option value="morning">सकाळ (Morning)</option>
                  <option value="evening">संध्याकाळ (Evening)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowRenameModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  रद्द करा
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs"
                >
                  नाव जतन करा
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Add Customer Row */}
      {showAddRowModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Plus className="w-5 h-5 text-emerald-600" />
              <span>नवीन ग्राहक जोडा ({currentSheet?.name || activeTab})</span>
            </h3>

            <form onSubmit={handleAddRow} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ग्राहकाचे नाव (Customer Name) *
                </label>
                <input
                  type="text"
                  required
                  value={newRowData.name}
                  onChange={(e) => setNewRowData({ ...newRowData, name: e.target.value })}
                  placeholder="उदा. रमेश पाटील"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    दूध प्रकार (Milk Type)
                  </label>
                  <select
                    value={newRowData.milkType}
                    onChange={(e) => setNewRowData({ ...newRowData, milkType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold"
                  >
                    <option value="G">गाय फक्त (Cow Only)</option>
                    <option value="M">म्हैस फक्त (Buffalo Only)</option>
                    <option value="B">दोन्ही (Both Cow & Buffalo)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    गाय दूध दर ₹ (Cow Rate)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    disabled={newRowData.milkType === 'M'}
                    value={newRowData.rate}
                    onChange={(e) => setNewRowData({ ...newRowData, rate: parseFloat(e.target.value) || 0 })}
                    className={`w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold ${
                      newRowData.milkType === 'M' ? 'bg-slate-100 text-slate-400' : ''
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    म्हैस दूध दर ₹ (Buff Rate)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    disabled={newRowData.milkType === 'G'}
                    value={newRowData.buffaloRate || 75}
                    onChange={(e) => setNewRowData({ ...newRowData, buffaloRate: parseFloat(e.target.value) || 0 })}
                    className={`w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold ${
                      newRowData.milkType === 'G' ? 'bg-slate-100 text-slate-400' : ''
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    मागील बाकी ₹ (Prev Balance)
                  </label>
                  <input
                    type="number"
                    value={newRowData.prevBalance}
                    onChange={(e) => setNewRowData({ ...newRowData, prevBalance: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    इतर आकार ₹ (Other Charges)
                  </label>
                  <input
                    type="number"
                    value={newRowData.otherCharges}
                    onChange={(e) => setNewRowData({ ...newRowData, otherCharges: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddRowModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  रद्द करा
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs"
                >
                  जोडा (Add Row)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal 4: Add Extra Milk */}
      <AddExtraMilkModal
        isOpen={showExtraMilkModal}
        onClose={() => setShowExtraMilkModal(false)}
        onSaved={() => {
          fetchRows();
          setMessage({ text: 'जादा दूध नोंद यशस्वीरीत्या जतन झाली!', type: 'success' });
        }}
      />

      {/* Modal 5: Add Other Products */}
      <AddDailyProductModal
        isOpen={showAddProductModal}
        onClose={() => setShowAddProductModal(false)}
        onSaved={() => {
          setMessage({ text: 'उत्पादन ग्राहकाच्या बिलामध्ये यशस्वीरीत्या जोडले!', type: 'success' });
        }}
      />
    </div>
  );
};

export default ExcelRegister;
