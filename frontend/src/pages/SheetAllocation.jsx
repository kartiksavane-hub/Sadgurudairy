import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import {
  Layers,
  Users,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Save,
  Sun,
  Moon,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

const SheetAllocation = () => {
  const { lang } = useLanguage();
  const [staffList, setStaffList] = useState([]);
  const [sheetsList, setSheetsList] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [message, setMessage] = useState({ text: '', type: '' });

  // Selected tab: 'sheets' or 'customers'
  const [activeView, setActiveView] = useState('sheets');
  const [selectedStaffForCustomers, setSelectedStaffForCustomers] = useState('');
  const [selectedCustomerIds, setSelectedCustomerIds] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [staffRes, custRes, sheetsRes] = await Promise.all([
        api.get('/allocations/staff'),
        api.get('/customers'),
        api.get('/registers/sheets'),
      ]);

      if (staffRes.data.success) {
        setStaffList(staffRes.data.staff || []);
        if (staffRes.data.staff?.length > 0 && !selectedStaffForCustomers) {
          setSelectedStaffForCustomers(staffRes.data.staff[0]._id);
        }
      }
      if (custRes.data.success) {
        setCustomers(custRes.data.customers || []);
      }
      if (sheetsRes.data.success) {
        setSheetsList(sheetsRes.data.sheets || []);
      }
    } catch (err) {
      setMessage({
        text: err.response?.data?.message || 'माहिती लोड करण्यात अडचण आली',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Update sheet allocation in local state
  const handleSheetToggle = (staffId, sheetId) => {
    setStaffList((prev) =>
      prev.map((staff) => {
        if (staff._id !== staffId) return staff;
        const current = staff.allocatedRegisters || [];
        const updated = current.includes(sheetId)
          ? current.filter((s) => s !== sheetId)
          : [...current, sheetId];
        return { ...staff, allocatedRegisters: updated };
      })
    );
  };

  // Save sheet allocation for a staff member to backend
  const handleSaveSheetAllocation = async (staff) => {
    setSavingId(staff._id);
    setMessage({ text: '', type: '' });
    try {
      const res = await api.put(`/allocations/staff/${staff._id}`, {
        allocatedRegisters: staff.allocatedRegisters,
        isActive: staff.isActive,
      });
      if (res.data.success) {
        setMessage({
          text: `${staff.name} चे शीट वाटप जतन झाले (Saved register allocation for ${staff.name})`,
          type: 'success',
        });
      }
    } catch (err) {
      setMessage({
        text: err.response?.data?.message || 'वाटप जतन करताना त्रुटी आली',
        type: 'error',
      });
    } finally {
      setSavingId(null);
    }
  };

  // Assign selected customers to the active staff user
  const handleAssignCustomers = async () => {
    if (!selectedStaffForCustomers) return;
    setSavingId('assign-customers');
    setMessage({ text: '', type: '' });
    try {
      const res = await api.post(`/allocations/staff/${selectedStaffForCustomers}/assign-customers`, {
        customerIds: selectedCustomerIds,
      });
      if (res.data.success) {
        setMessage({
          text: `निवडलेले ग्राहक यशस्वीरीत्या वाटप करण्यात आले (Customers assigned successfully)`,
          type: 'success',
        });
        fetchData();
      }
    } catch (err) {
      setMessage({
        text: err.response?.data?.message || 'ग्राहक वाटप करताना त्रुटी आली',
        type: 'error',
      });
    } finally {
      setSavingId(null);
    }
  };

  // Filter customers for customer view
  const filteredCustomers = customers.filter((c) => {
    if (!customerSearch) return true;
    const q = customerSearch.toLowerCase();
    return (
      c.name?.toLowerCase().includes(q) ||
      c.marathiName?.toLowerCase().includes(q) ||
      String(c.customerId).includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              {lang === 'mr' ? 'शीट आणि ग्राहक वाटप (Sheet & Customer Allocation)' : 'Sheet & Customer Allocation'}
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              {lang === 'mr'
                ? 'कर्मचाऱ्यांना (विकी, नमन इत्यादी) सर्व डायनॅमिक शीट्स व ग्राहकांचे वाटप करा'
                : 'Assign dynamic morning and evening milk registers & customers to staff members'}
            </p>
          </div>
        </div>

        {/* View Toggle */}
        <div className="flex bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveView('sheets')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeView === 'sheets' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            📋 रजिस्टर शीट वाटप (Sheets)
          </button>
          <button
            onClick={() => setActiveView('customers')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeView === 'customers' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            👥 ग्राहक वाटप (Customers)
          </button>
        </div>
      </div>

      {/* Alert banner */}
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
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-indigo-600" />
          <p className="text-sm font-medium">वाटप माहिती लोड होत आहे...</p>
        </div>
      ) : activeView === 'sheets' ? (
        /* Sheet Allocation View */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {staffList.map((staff) => (
            <div
              key={staff._id}
              className="bg-white rounded-2xl shadow-xs border border-slate-200 p-5 space-y-4 hover:shadow-md transition-shadow"
            >
              {/* Staff Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center font-bold text-indigo-600">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{staff.name}</h3>
                    <p className="text-xs text-slate-400 font-mono">@{staff.username}</p>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-full ${
                    staff.isActive !== false
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {staff.isActive !== false ? 'सक्रिय (Active)' : 'निष्क्रिय (Inactive)'}
                </span>
              </div>

              {/* Sheet Checkboxes */}
              <div>
                <p className="text-xs font-bold text-slate-700 mb-2.5">
                  वाटप करावयाच्या शीट्स निवडा ({sheetsList.length} उपलब्ध शीट्स):
                </p>
                <div className="space-y-2">
                  {sheetsList.map((sheet) => {
                    const isAllocated = (staff.allocatedRegisters || []).includes(sheet.sheetId);
                    const isMorning = sheet.session === 'morning';
                    return (
                      <label
                        key={sheet.sheetId}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                          isAllocated
                            ? 'bg-indigo-50/60 border-indigo-300 text-slate-900 font-bold'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isAllocated}
                            onChange={() => handleSheetToggle(staff._id, sheet.sheetId)}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          {isMorning ? (
                            <Sun className="w-4 h-4 text-amber-500" />
                          ) : (
                            <Moon className="w-4 h-4 text-indigo-500" />
                          )}
                          <span className="text-xs">{sheet.name}</span>
                        </div>
                        <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-white text-slate-600 border border-slate-200">
                          {sheet.session === 'morning' ? 'सकाळ' : 'संध्याकाळ'}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Save Button for this Staff */}
              <button
                onClick={() => handleSaveSheetAllocation(staff)}
                disabled={savingId === staff._id}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors disabled:opacity-50"
              >
                {savingId === staff._id ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{staff.name} चे वाटप जतन करा (Save Allocation)</span>
              </button>
            </div>
          ))}

          {/* Admin Always Has Access Info Card */}
          <div className="md:col-span-2 bg-slate-900 text-slate-100 p-5 rounded-2xl flex items-center gap-4">
            <div className="p-3 bg-blue-600 rounded-xl flex-shrink-0">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-white">
                मुख्य व्यवस्थापक (Admin) सर्व डायनॅमिक शीट्स व ग्राहकांना थेट प्रवेश करू शकतात
              </h4>
              <p className="text-xs text-slate-300 mt-0.5">
                Admin ला कोणत्याही वाटपाची मर्यादा नाही. विकी आणि नमन यांना केवळ व्यवस्थापकाने वाटप केलेल्या शीट्स आणि ग्राहक दिसतील.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Customer Allocation View */
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">वैयक्तिक ग्राहक वाटप (Individual Customer Assignment)</h3>
              <p className="text-xs text-slate-500">कोणत्या कर्मचाऱ्याला कोणते ग्राहक वाटप करायचे आहेत ते निवडा</p>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={selectedStaffForCustomers}
                onChange={(e) => setSelectedStaffForCustomers(e.target.value)}
                className="text-xs font-bold px-3 py-2 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {staffList.map((s) => (
                  <option key={s._id} value={s._id}>
                    कर्मचारी: {s.name} ({s.username})
                  </option>
                ))}
              </select>

              <button
                onClick={handleAssignCustomers}
                disabled={savingId === 'assign-customers' || selectedCustomerIds.length === 0}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>निवडलेले ग्राहक वाटप करा ({selectedCustomerIds.length})</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <input
              type="text"
              placeholder="ग्राहक शोधा (नाव किंवा ग्राहक क्रमांक)..."
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              className="text-xs px-3 py-2 border border-slate-300 rounded-xl w-72 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />

            <div className="flex gap-2">
              <button
                onClick={() => setSelectedCustomerIds(filteredCustomers.map((c) => c._id))}
                className="text-xs px-2.5 py-1 text-slate-600 hover:text-slate-900 font-semibold"
              >
                सर्व निवडा
              </button>
              <button
                onClick={() => setSelectedCustomerIds([])}
                className="text-xs px-2.5 py-1 text-slate-600 hover:text-slate-900 font-semibold"
              >
                निवड रद्द
              </button>
            </div>
          </div>

          {/* Customer list table */}
          <div className="overflow-x-auto max-h-96 border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 uppercase font-bold sticky top-0">
                <tr>
                  <th className="p-2.5 text-center w-10">निवडा</th>
                  <th className="p-2.5 text-center w-16">ग्राहक क्र.</th>
                  <th className="p-2.5">नाव</th>
                  <th className="p-2.5">पत्ता</th>
                  <th className="p-2.5 text-center">दूध प्रकार</th>
                  <th className="p-2.5 text-center">सध्याचे वाटप</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      कोणतेही ग्राहक उपलब्ध नाहीत. आधी नवीन ग्राहक जोडा.
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((cust) => {
                    const isChecked = selectedCustomerIds.includes(cust._id);
                    const assignedStaffDoc = staffList.find((s) => s._id === cust.assignedStaff);
                    return (
                      <tr key={cust._id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-2 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                setSelectedCustomerIds(selectedCustomerIds.filter((id) => id !== cust._id));
                              } else {
                                setSelectedCustomerIds([...selectedCustomerIds, cust._id]);
                              }
                            }}
                            className="w-4 h-4 rounded text-indigo-600"
                          />
                        </td>
                        <td className="p-2 text-center font-bold text-slate-700">{cust.customerId}</td>
                        <td className="p-2 font-semibold text-slate-800">{cust.marathiName || cust.name}</td>
                        <td className="p-2 text-slate-500">{cust.address || '-'}</td>
                        <td className="p-2 text-center font-bold">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] ${
                              cust.milkType === 'M' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {cust.milkType === 'M' ? 'म्हैस' : 'गाय'}
                          </span>
                        </td>
                        <td className="p-2 text-center font-semibold">
                          {assignedStaffDoc ? (
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[11px] font-bold">
                              {assignedStaffDoc.name}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">अवाटपित</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default SheetAllocation;
