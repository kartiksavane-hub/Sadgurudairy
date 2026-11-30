const Payment = require('../models/Payment');
const Customer = require('../models/Customer');
const Bill = require('../models/Bill');

// Get all payments
exports.getPayments = async (req, res) => {
  try {
    const { customerId, paymentMode, startDate, endDate } = req.query;
    const filter = {};

    if (customerId) filter.customer = customerId;
    if (paymentMode && paymentMode !== 'all') filter.paymentMode = paymentMode;

    // Role-based staff filtering: Vicky & Naman only see payments for allocated customers
    if (req.userRole === 'staff') {
      const staffCustomers = await Customer.find({ assignedStaff: req.user._id }).select('_id');
      const staffCustIds = staffCustomers.map((c) => c._id);
      filter.customer = { $in: staffCustIds };
    }
    if (startDate || endDate) {
      filter.paymentDate = {};
      if (startDate) filter.paymentDate.$gte = new Date(startDate);
      if (endDate) {
        const eDate = new Date(endDate);
        eDate.setHours(23, 59, 59, 999);
        filter.paymentDate.$lte = eDate;
      }
    }

    const payments = await Payment.find(filter)
      .populate('customer', 'customerId name marathiName')
      .sort({ paymentDate: -1 });

    const totalCollected = payments.reduce((sum, p) => sum + (p.amount || 0), 0);

    res.json({
      success: true,
      count: payments.length,
      totalCollected: Number(totalCollected.toFixed(2)),
      payments,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Record new payment
exports.recordPayment = async (req, res) => {
  try {
    const { customerId, billId, amount, paymentDate, paymentMode, referenceNumber, notes } = req.body;

    const customer = await Customer.findById(customerId);
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });

    const amt = Number(amount);
    if (amt <= 0) return res.status(400).json({ success: false, message: 'Amount must be greater than zero' });

    const count = await Payment.countDocuments();
    const paymentNumber = `PAY-${Date.now().toString().slice(-6)}-${count + 1}`;

    const payment = await Payment.create({
      paymentNumber,
      customer: customer._id,
      customerId: customer.customerId,
      customerName: customer.marathiName || customer.name,
      bill: billId || null,
      amount: amt,
      paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
      paymentMode: paymentMode || 'cash',
      referenceNumber: referenceNumber || '',
      notes: notes || '',
      recordedBy: req.user.name || 'Admin',
    });

    // If bill linked, update bill's paid and balance amount
    if (billId) {
      const bill = await Bill.findById(billId);
      if (bill) {
        bill.paidAmount = Number((bill.paidAmount + amt).toFixed(2));
        bill.balanceAmount = Number(Math.max(0, bill.finalAmount - bill.paidAmount).toFixed(2));
        if (bill.balanceAmount === 0) bill.status = 'paid';
        else bill.status = 'partially_paid';
        await bill.save();
      }
    } else {
      // Find latest unpaid/partial bill for this customer and apply payment
      const openBill = await Bill.findOne({
        customer: customer._id,
        status: { $in: ['unpaid', 'partially_paid'] },
      }).sort({ year: -1, month: -1 });

      if (openBill) {
        openBill.paidAmount = Number((openBill.paidAmount + amt).toFixed(2));
        openBill.balanceAmount = Number(Math.max(0, openBill.finalAmount - openBill.paidAmount).toFixed(2));
        if (openBill.balanceAmount === 0) openBill.status = 'paid';
        else openBill.status = 'partially_paid';
        await openBill.save();
      }
    }

    res.status(201).json({
      success: true,
      message: 'Payment recorded successfully',
      payment,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete payment
exports.deletePayment = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });

    // Reverse payment impact on bill if linked
    if (payment.bill) {
      const bill = await Bill.findById(payment.bill);
      if (bill) {
        bill.paidAmount = Number(Math.max(0, bill.paidAmount - payment.amount).toFixed(2));
        bill.balanceAmount = Number(Math.max(0, bill.finalAmount - bill.paidAmount).toFixed(2));
        if (bill.balanceAmount === bill.finalAmount) bill.status = 'unpaid';
        else if (bill.balanceAmount > 0) bill.status = 'partially_paid';
        await bill.save();
      }
    }

    await Payment.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Payment record deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Collection summary (today, this month, payment modes)
exports.getCollectionSummary = async (req, res) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const todayPayments = await Payment.find({ paymentDate: { $gte: startOfToday } });
    const monthPayments = await Payment.find({ paymentDate: { $gte: startOfMonth } });

    const todayTotal = todayPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const monthTotal = monthPayments.reduce((sum, p) => sum + (p.amount || 0), 0);

    // Group by mode
    const modeBreakdown = {};
    monthPayments.forEach((p) => {
      const mode = p.paymentMode || 'cash';
      modeBreakdown[mode] = (modeBreakdown[mode] || 0) + (p.amount || 0);
    });

    res.json({
      success: true,
      todayTotal: Number(todayTotal.toFixed(2)),
      monthTotal: Number(monthTotal.toFixed(2)),
      todayCount: todayPayments.length,
      monthCount: monthPayments.length,
      modeBreakdown,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
