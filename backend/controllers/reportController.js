const Customer = require('../models/Customer');
const MilkEntry = require('../models/MilkEntry');
const ProductSale = require('../models/ProductSale');
const Bill = require('../models/Bill');
const Payment = require('../models/Payment');
const Expense = require('../models/Expense');
const MilkSheet = require('../models/MilkSheet');
const StaffUser = require('../models/StaffUser');
const RegisterRow = require('../models/RegisterRow');

// Dashboard summary statistics
exports.getDashboardStats = async (req, res) => {
  try {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const currentDay = now.getDate();

    // 1. Customer and Member stats
    const totalCustomers = await Customer.countDocuments();
    const activeCustomers = await Customer.countDocuments({ status: 'active' });
    const totalActiveMembers = await StaffUser.countDocuments({ isActive: true });

    // 1b. Dynamic Milk Sheets stats
    const activeSheetsCount = await MilkSheet.countDocuments({ isArchived: false });
    const morningSheetCount = await MilkSheet.countDocuments({ session: 'morning', isArchived: false });
    const eveningSheetCount = await MilkSheet.countDocuments({ session: 'evening', isArchived: false });

    // 1c. Total Payments received
    const allPayments = await Payment.find();
    const totalPaymentsAmount = allPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const pendingBillsCount = await Bill.countDocuments({ status: { $in: ['unpaid', 'partially_paid'] } });

    // 2. Today's milk deliveries
    const todayEntries = await MilkEntry.find({
      year: currentYear,
      month: currentMonth,
      day: currentDay,
      status: 'delivered',
    });

    let todayMorningLitres = 0;
    let todayEveningLitres = 0;
    let todayMilkSales = 0;

    todayEntries.forEach((e) => {
      if (e.session === 'morning') todayMorningLitres += e.quantity || 0;
      else todayEveningLitres += e.quantity || 0;
      todayMilkSales += e.amount || 0;
    });

    const todayMilkLitres = todayMorningLitres + todayEveningLitres;

    // 3. Today's product sales
    const startOfToday = new Date(currentYear, now.getMonth(), currentDay);
    const todayProductSales = await ProductSale.find({ saleDate: { $gte: startOfToday } });
    const todayProductAmount = todayProductSales.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
    const todayTotalSales = todayMilkSales + todayProductAmount;

    // 4. Monthly milk deliveries & sales
    const monthMilkEntries = await MilkEntry.find({
      year: currentYear,
      month: currentMonth,
      status: 'delivered',
    });

    let monthMilkLitres = 0;
    let monthMilkSales = 0;
    monthMilkEntries.forEach((e) => {
      monthMilkLitres += e.quantity || 0;
      monthMilkSales += e.amount || 0;
    });

    // 5. Monthly product sales
    const startOfMonth = new Date(currentYear, now.getMonth(), 1);
    const monthProductSales = await ProductSale.find({ saleDate: { $gte: startOfMonth } });
    const monthProductAmount = monthProductSales.reduce((sum, p) => sum + (p.totalAmount || 0), 0);

    // 6. Monthly expenses
    const monthExpenses = await Expense.find({ expenseDate: { $gte: startOfMonth } });
    const totalMonthExpenses = monthExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    // 7. Total pending payments from bills & customer balances
    const allBills = await Bill.find({ year: currentYear, month: currentMonth });
    const totalPendingPayments = allBills.reduce((sum, b) => sum + (b.balanceAmount || 0), 0);

    // 8. Monthly total revenue & net profit
    const totalMonthRevenue = monthMilkSales + monthProductAmount;
    const estimatedNetProfit = totalMonthRevenue - totalMonthExpenses;

    // 9. Recent transactions (latest payments and product sales)
    const recentPayments = await Payment.find().sort({ paymentDate: -1 }).limit(5);
    const recentSales = await ProductSale.find().sort({ saleDate: -1 }).limit(5);

    // 10. 7-Day daily milk trend for chart
    const dailyTrend = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dy = d.getDate();
      const mn = d.getMonth() + 1;
      const yr = d.getFullYear();

      const dayEntries = await MilkEntry.find({
        year: yr,
        month: mn,
        day: dy,
        status: 'delivered',
      });

      let mQty = 0;
      let eQty = 0;
      dayEntries.forEach((e) => {
        if (e.session === 'morning') mQty += e.quantity || 0;
        else eQty += e.quantity || 0;
      });

      dailyTrend.push({
        date: `${dy}/${mn}`,
        morning: Number(mQty.toFixed(1)),
        evening: Number(eQty.toFixed(1)),
        total: Number((mQty + eQty).toFixed(1)),
      });
    }

    // 11. Category milk split (Cow vs Buffalo)
    let cowLitres = 0;
    let buffaloLitres = 0;
    monthMilkEntries.forEach((e) => {
      if (e.milkType === 'M') buffaloLitres += e.quantity || 0;
      else cowLitres += e.quantity || 0;
    });

    res.json({
      success: true,
      stats: {
        totalCustomers,
        activeCustomers,
        totalActiveMembers,
        activeSheetsCount,
        morningSheetCount,
        eveningSheetCount,
        totalPayments: Number(totalPaymentsAmount.toFixed(2)),
        pendingBillsCount,
        todayDelivery: {
          totalLitres: Number(todayMilkLitres.toFixed(1)),
          morningLitres: Number(todayMorningLitres.toFixed(1)),
          eveningLitres: Number(todayEveningLitres.toFixed(1)),
          todaySales: Number(todayTotalSales.toFixed(2)),
          milkSales: Number(todayMilkSales.toFixed(2)),
          productSales: Number(todayProductAmount.toFixed(2)),
        },
        monthlyDelivery: {
          totalLitres: Number(monthMilkLitres.toFixed(1)),
          milkSales: Number(monthMilkSales.toFixed(2)),
          productSales: Number(monthProductAmount.toFixed(2)),
          totalRevenue: Number(totalMonthRevenue.toFixed(2)),
          totalExpenses: Number(totalMonthExpenses.toFixed(2)),
          estimatedProfit: Number(estimatedNetProfit.toFixed(2)),
          pendingPayments: Number(totalPendingPayments.toFixed(2)),
          cowLitres: Number(cowLitres.toFixed(1)),
          buffaloLitres: Number(buffaloLitres.toFixed(1)),
        },
        dailyTrend,
        recentPayments,
        recentSales,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Customer-wise Monthly Milk Report
exports.getMonthlyMilkReport = async (req, res) => {
  try {
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();
    const month = parseInt(req.query.month, 10) || new Date().getMonth() + 1;

    const customers = await Customer.find().sort({ customerId: 1 });
    const entries = await MilkEntry.find({ year, month, status: 'delivered' });

    const custMap = {};
    entries.forEach((e) => {
      const idStr = e.customer.toString();
      if (!custMap[idStr]) {
        custMap[idStr] = { morning: 0, evening: 0, total: 0, amount: 0 };
      }
      if (e.session === 'morning') custMap[idStr].morning += e.quantity || 0;
      else custMap[idStr].evening += e.quantity || 0;
      custMap[idStr].total += e.quantity || 0;
      custMap[idStr].amount += e.amount || 0;
    });

    const reportRows = customers.map((c) => {
      const data = custMap[c._id.toString()] || { morning: 0, evening: 0, total: 0, amount: 0 };
      return {
        customerId: c.customerId,
        name: c.name,
        marathiName: c.marathiName || c.name,
        milkType: c.milkType,
        milkRate: c.milkRate,
        morningLitres: Number(data.morning.toFixed(2)),
        eveningLitres: Number(data.evening.toFixed(2)),
        totalLitres: Number(data.total.toFixed(2)),
        milkAmount: Number(data.amount.toFixed(2)),
        previousBalance: c.previousBalance || 0,
        otherCharges: c.otherCharges || 0,
      };
    });

    res.json({
      success: true,
      year,
      month,
      count: reportRows.length,
      report: reportRows,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Profit and Loss report
exports.getProfitLossReport = async (req, res) => {
  try {
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();
    const month = parseInt(req.query.month, 10) || new Date().getMonth() + 1;

    const milkEntries = await MilkEntry.find({ year, month, status: 'delivered' });
    const milkRevenue = milkEntries.reduce((sum, e) => sum + (e.amount || 0), 0);

    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59);

    const productSales = await ProductSale.find({
      saleDate: { $gte: startOfMonth, $lte: endOfMonth },
    });
    const productRevenue = productSales.reduce((sum, p) => sum + (p.totalAmount || 0), 0);

    const expenses = await Expense.find({
      expenseDate: { $gte: startOfMonth, $lte: endOfMonth },
    });
    const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    const expenseCategoryMap = {};
    expenses.forEach((e) => {
      expenseCategoryMap[e.category] = (expenseCategoryMap[e.category] || 0) + (e.amount || 0);
    });

    const totalRevenue = milkRevenue + productRevenue;
    const netProfit = totalRevenue - totalExpenses;

    res.json({
      success: true,
      year,
      month,
      revenue: {
        milkSales: Number(milkRevenue.toFixed(2)),
        productSales: Number(productRevenue.toFixed(2)),
        totalRevenue: Number(totalRevenue.toFixed(2)),
      },
      expenses: {
        totalExpenses: Number(totalExpenses.toFixed(2)),
        categoryBreakdown: expenseCategoryMap,
      },
      netProfit: Number(netProfit.toFixed(2)),
      isProfitable: netProfit >= 0,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
