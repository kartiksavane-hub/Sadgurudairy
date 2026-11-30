import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import {
  BarChart3,
  Calendar,
  Download,
  Printer,
  TrendingUp,
  TrendingDown,
  Milk,
  Receipt,
  CheckCircle,
} from 'lucide-react';
import * as xlsx from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

const Reports = () => {
  const { lang } = useLanguage();
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [reportType, setReportType] = useState('milk'); // 'milk' | 'profit_loss'

  const [milkReport, setMilkReport] = useState([]);
  const [profitLoss, setProfitLoss] = useState(null);
  const [loading, setLoading] = useState(true);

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

  const fetchReports = async () => {
    try {
      setLoading(true);
      if (reportType === 'milk') {
        const res = await api.get('/reports/monthly-milk', {
          params: { year: selectedYear, month: selectedMonth },
        });
        if (res.data.success) setMilkReport(res.data.report);
      } else {
        const res = await api.get('/reports/profit-loss', {
          params: { year: selectedYear, month: selectedMonth },
        });
        if (res.data.success) setProfitLoss(res.data);
      }
    } catch (err) {
      console.error('Error fetching reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [selectedYear, selectedMonth, reportType]);

  // Export current table to Excel
  const handleExportExcel = () => {
    const ws = xlsx.utils.json_to_sheet(milkReport);
    const wb = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(wb, ws, 'Milk Report');
    xlsx.writeFile(wb, `Milk_Report_${selectedMonth}_${selectedYear}.xlsx`);
  };

  // Export to PDF
  const handleExportPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Sadguru Dairy - Monthly Report', 14, 15);
    doc.setFontSize(10);
    doc.text(`Month: ${selectedMonth}/${selectedYear}`, 14, 22);

    const tableRows = milkReport.map((r) => [
      r.customerId,
      r.marathiName || r.name,
      r.milkType,
      `Rs ${r.milkRate}`,
      `${r.morningLitres} L`,
      `${r.eveningLitres} L`,
      `${r.totalLitres} L`,
      `Rs ${r.milkAmount}`,
    ]);

    doc.autoTable({
      startY: 28,
      head: [['ID', 'Customer', 'Type', 'Rate', 'Morning', 'Evening', 'Total Milk', 'Amount']],
      body: tableRows,
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42] },
    });

    doc.save(`Monthly_Report_${selectedMonth}_${selectedYear}.pdf`);
  };

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <span>{lang === 'mr' ? 'डेअरी व्यवसाय अहवाल' : 'Business Reports'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            ग्राहक-निहाय दूध खप, नफा-तोटा व संकलन विश्‍लेषण
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="bg-blue-50 border border-blue-300 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold text-blue-900 focus:ring-2 focus:ring-blue-500"
          >
            <option value="milk">ग्राहक दूध खप अहवाल (Milk Consumption)</option>
            <option value="profit_loss">नफा-तोटा पत्रक (Profit & Loss)</option>
          </select>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
            className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700"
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
            className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          {reportType === 'milk' && (
            <>
              <button
                onClick={handleExportExcel}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                onClick={handleExportPdf}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Report 1: Monthly Milk Consumption */}
      {reportType === 'milk' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto max-h-[70vh]">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold sticky top-0">
                <tr>
                  <th className="py-3 px-3 w-14 text-center">क्र.</th>
                  <th className="py-3 px-4">ग्राहक नाव</th>
                  <th className="py-3 px-3 text-center">प्रकार</th>
                  <th className="py-3 px-3 text-right">दर (₹)</th>
                  <th className="py-3 px-3 text-center">सकाळ (L)</th>
                  <th className="py-3 px-3 text-center">संध्याकाळ (L)</th>
                  <th className="py-3 px-3 text-center font-bold text-blue-900">एकूण दूध</th>
                  <th className="py-3 px-3 text-right font-bold text-slate-900">रक्कम</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="py-12 text-center text-slate-500">
                      <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                      <p>अहवाल तयार होत आहे...</p>
                    </td>
                  </tr>
                ) : milkReport.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-10 text-center text-slate-400">
                      या महिन्यासाठी नोंदी उपलब्ध नाहीत
                    </td>
                  </tr>
                ) : (
                  milkReport.map((r) => (
                    <tr key={r.customerId} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-center font-bold text-slate-700">#{r.customerId}</td>
                      <td className="py-2 px-4 font-semibold text-slate-800">{r.marathiName || r.name}</td>
                      <td className="py-2 px-3 text-center">
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 font-bold">
                          {r.milkType}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right font-medium">₹{r.milkRate}</td>
                      <td className="py-2 px-3 text-center text-amber-600">{r.morningLitres} L</td>
                      <td className="py-2 px-3 text-center text-blue-600">{r.eveningLitres} L</td>
                      <td className="py-2 px-3 text-center font-extrabold text-blue-900 bg-blue-50/40">
                        {r.totalLitres} L
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-emerald-700 bg-emerald-50/20">
                        ₹{r.milkAmount}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Report 2: Profit & Loss Statement */}
      {reportType === 'profit_loss' && profitLoss && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Revenue */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2 border-b pb-2">
              <TrendingUp className="w-5 h-5 text-emerald-600" />
              <span>एकूण महसूल / आवक (Revenue)</span>
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">दूध विक्री:</span>
                <span className="font-bold text-slate-800">₹{profitLoss.revenue.milkSales}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">इतर पदार्थ विक्री:</span>
                <span className="font-bold text-slate-800">₹{profitLoss.revenue.productSales}</span>
              </div>
              <div className="flex justify-between py-2 font-extrabold text-sm text-emerald-700">
                <span>एकूण आवक:</span>
                <span>₹{profitLoss.revenue.totalRevenue}</span>
              </div>
            </div>
          </div>

          {/* Expenses */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2 border-b pb-2">
              <TrendingDown className="w-5 h-5 text-rose-600" />
              <span>एकूण खर्च (Expenses)</span>
            </h3>
            <div className="space-y-2 text-xs max-h-56 overflow-y-auto">
              {Object.entries(profitLoss.expenses.categoryBreakdown || {}).map(([cat, val]) => (
                <div key={cat} className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">{cat}:</span>
                  <span className="font-semibold text-slate-800">₹{val}</span>
                </div>
              ))}
              <div className="flex justify-between py-2 font-extrabold text-sm text-rose-700">
                <span>एकूण खर्च:</span>
                <span>₹{profitLoss.expenses.totalExpenses}</span>
              </div>
            </div>
          </div>

          {/* Net Profit / Loss */}
          <div
            className={`p-5 rounded-2xl border shadow-xs flex flex-col justify-between ${
              profitLoss.isProfitable
                ? 'bg-emerald-50/50 border-emerald-300'
                : 'bg-rose-50/50 border-rose-300'
            }`}
          >
            <div>
              <h3 className="font-bold text-base text-slate-900 mb-1">
                अंदाजे निव्वळ नफा (Net Profit)
              </h3>
              <p className="text-xs text-slate-500">आवक वजा खर्च प्रमाण</p>

              <div className="mt-6 text-center">
                <p
                  className={`text-3xl font-extrabold ${
                    profitLoss.isProfitable ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  ₹{profitLoss.netProfit.toLocaleString('en-IN')}
                </p>
                <span
                  className={`inline-block mt-2 px-3 py-1 rounded-full text-xs font-bold ${
                    profitLoss.isProfitable
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {profitLoss.isProfitable ? 'व्यवसाय नफ्यात आहे' : 'तोटा'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reports;
