const Expense = require('../models/Expense');

// Get all expenses
exports.getExpenses = async (req, res) => {
  try {
    const { category, startDate, endDate } = req.query;
    const filter = {};

    if (category && category !== 'all') filter.category = category;
    if (startDate || endDate) {
      filter.expenseDate = {};
      if (startDate) filter.expenseDate.$gte = new Date(startDate);
      if (endDate) {
        const eDate = new Date(endDate);
        eDate.setHours(23, 59, 59, 999);
        filter.expenseDate.$lte = eDate;
      }
    }

    const expenses = await Expense.find(filter).sort({ expenseDate: -1 });
    const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    res.json({
      success: true,
      count: expenses.length,
      totalExpenses: Number(totalExpenses.toFixed(2)),
      expenses,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Create new expense
exports.createExpense = async (req, res) => {
  try {
    const { title, category, amount, expenseDate, paymentMode, paidTo, receiptNumber, notes } = req.body;
    const amt = Number(amount);
    if (!title || amt <= 0) {
      return res.status(400).json({ success: false, message: 'Please provide valid title and amount' });
    }

    const count = await Expense.countDocuments();
    const expenseNumber = `EXP-${Date.now().toString().slice(-6)}-${count + 1}`;

    const expense = await Expense.create({
      expenseNumber,
      title,
      category: category || 'Other Expenses',
      amount: amt,
      expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
      paymentMode: paymentMode || 'cash',
      paidTo: paidTo || '',
      receiptNumber: receiptNumber || '',
      notes: notes || '',
    });

    res.status(201).json({ success: true, message: 'Expense recorded successfully', expense });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete expense
exports.deleteExpense = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) return res.status(404).json({ success: false, message: 'Expense not found' });

    await Expense.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Expense deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Expense summary
exports.getExpenseSummary = async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthExpenses = await Expense.find({ expenseDate: { $gte: startOfMonth } });
    const total = monthExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    const categoryBreakdown = {};
    monthExpenses.forEach((e) => {
      categoryBreakdown[e.category] = (categoryBreakdown[e.category] || 0) + (e.amount || 0);
    });

    res.json({
      success: true,
      monthTotal: Number(total.toFixed(2)),
      count: monthExpenses.length,
      categoryBreakdown,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
