const MilkEntry = require('../models/MilkEntry');
const Customer = require('../models/Customer');

// Get daily entries for a specific date and session
exports.getDailyEntries = async (req, res) => {
  try {
    const { date, session } = req.query;
    if (!date || !session) {
      return res.status(400).json({ success: false, message: 'Date and session are required' });
    }

    const targetDate = new Date(date);
    const day = targetDate.getDate();
    const month = targetDate.getMonth() + 1;
    const year = targetDate.getFullYear();

    // Get all active customers
    const customers = await Customer.find({ status: 'active' }).sort({ customerId: 1 });

    // Get existing entries for this date and session
    const entries = await MilkEntry.find({
      year,
      month,
      day,
      session,
    });

    const entryMap = {};
    entries.forEach((e) => {
      entryMap[e.customer.toString()] = e;
    });

    const result = customers.map((c) => {
      const existing = entryMap[c._id.toString()];
      const defaultQty = session === 'morning' ? c.morningQuantity : c.eveningQuantity;
      return {
        customer: c,
        customerId: c.customerId,
        name: c.name,
        marathiName: c.marathiName,
        milkType: c.milkType,
        milkRate: c.milkRate,
        defaultQuantity: defaultQty || 1.0,
        quantity: existing ? existing.quantity : defaultQty || 1.0,
        status: existing ? existing.status : 'pending',
        entryId: existing ? existing._id : null,
        amount: existing ? existing.amount : (defaultQty || 1.0) * c.milkRate,
      };
    });

    const totalLitres = entries.reduce((acc, curr) => acc + (curr.status === 'delivered' ? curr.quantity : 0), 0);
    const totalAmount = entries.reduce((acc, curr) => acc + (curr.status === 'delivered' ? curr.amount : 0), 0);

    res.json({
      success: true,
      date,
      session,
      totalCustomers: customers.length,
      completedEntries: entries.length,
      totalLitres: Number(totalLitres.toFixed(2)),
      totalAmount: Number(totalAmount.toFixed(2)),
      entries: result,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Batch save/update daily entries (Used by Delivery Boy & Admin Daily Entry screen)
exports.saveDailyEntries = async (req, res) => {
  try {
    const { date, session, entries } = req.body;
    if (!date || !session || !Array.isArray(entries)) {
      return res.status(400).json({ success: false, message: 'Invalid payload' });
    }

    const targetDate = new Date(date);
    const day = targetDate.getDate();
    const month = targetDate.getMonth() + 1;
    const year = targetDate.getFullYear();

    const deliveryBoyId = req.userRole === 'delivery_boy' ? req.user._id : (req.body.deliveryBoyId || null);

    const bulkOps = entries.map((item) => {
      const quantity = item.status === 'absent' || item.status === 'holiday' ? 0 : Number(item.quantity) || 0;
      const rate = Number(item.rate) || 60;
      const amount = quantity * rate;

      return {
        updateOne: {
          filter: {
            customer: item.customerIdRef || item.customer,
            year,
            month,
            day,
            session,
          },
          update: {
            $set: {
              customer: item.customerIdRef || item.customer,
              customerId: item.customerId,
              date: targetDate,
              day,
              month,
              year,
              session,
              quantity,
              milkType: item.milkType || 'G',
              rate,
              amount,
              status: item.status || 'delivered',
              deliveryBoy: deliveryBoyId,
            },
          },
          upsert: true,
        },
      };
    });

    if (bulkOps.length > 0) {
      await MilkEntry.bulkWrite(bulkOps);
    }

    res.json({
      success: true,
      message: `Successfully saved ${bulkOps.length} entries for ${session} session!`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get monthly register in digital Excel format matching EVENING MILK.xlsx
exports.getMonthlyRegister = async (req, res) => {
  try {
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();
    const month = parseInt(req.query.month, 10) || new Date().getMonth() + 1;
    const session = req.query.session || 'both'; // 'morning', 'evening', or 'both'

    // Fetch all active customers ordered by customerId
    const customers = await Customer.find().sort({ customerId: 1 });

    // Fetch all milk entries for this year and month
    const filter = { year, month };
    if (session && session !== 'both') {
      filter.session = session;
    }

    const entries = await MilkEntry.find(filter);

    // Group entries by customer and day
    const entriesMap = {};
    entries.forEach((e) => {
      const custKey = e.customer.toString();
      if (!entriesMap[custKey]) {
        entriesMap[custKey] = {};
      }
      if (!entriesMap[custKey][e.day]) {
        entriesMap[custKey][e.day] = 0;
      }
      entriesMap[custKey][e.day] += e.quantity || 0;
    });

    // Days in month
    const daysInMonth = new Date(year, month, 0).getDate();

    // Prepare rows matching EVENING MILK.xlsx structure
    let grandTotalMilk = 0;
    let grandTotalMilkAmount = 0;
    let grandTotalPrevBalance = 0;
    let grandTotalOther = 0;
    let grandTotalAmount = 0;

    const rows = customers.map((c) => {
      const custEntries = entriesMap[c._id.toString()] || {};
      const dailyQuantities = {};
      let totalCustomerLitres = 0;

      for (let d = 1; d <= 31; d++) {
        if (d <= daysInMonth) {
          const qty = custEntries[d] !== undefined ? Number(custEntries[d].toFixed(2)) : 0;
          dailyQuantities[d] = qty;
          totalCustomerLitres += qty;
        } else {
          dailyQuantities[d] = 0;
        }
      }

      totalCustomerLitres = Number(totalCustomerLitres.toFixed(2));
      const milkAmount = Number((totalCustomerLitres * c.milkRate).toFixed(2));
      const prevBal = Number(c.previousBalance || 0);
      const other = Number(c.otherCharges || 0);
      const totalAmt = Number((milkAmount + prevBal + other).toFixed(2));

      grandTotalMilk += totalCustomerLitres;
      grandTotalMilkAmount += milkAmount;
      grandTotalPrevBalance += prevBal;
      grandTotalOther += other;
      grandTotalAmount += totalAmt;

      return {
        customerRefId: c._id,
        customerId: c.customerId,
        name: c.name,
        marathiName: c.marathiName || c.name,
        milkType: c.milkType,
        milkRate: c.milkRate,
        previousBalance: prevBal,
        otherCharges: other,
        dailyQuantities,
        totalLitres: totalCustomerLitres,
        milkAmount,
        totalAmount: totalAmt,
      };
    });

    res.json({
      success: true,
      year,
      month,
      session,
      daysInMonth,
      rows,
      summary: {
        totalCustomers: customers.length,
        grandTotalMilk: Number(grandTotalMilk.toFixed(2)),
        grandTotalMilkAmount: Number(grandTotalMilkAmount.toFixed(2)),
        grandTotalPrevBalance: Number(grandTotalPrevBalance.toFixed(2)),
        grandTotalOther: Number(grandTotalOther.toFixed(2)),
        grandTotalAmount: Number(grandTotalAmount.toFixed(2)),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update a single register cell (Live Excel grid cell edit)
exports.updateRegisterCell = async (req, res) => {
  try {
    const { customerIdRef, year, month, day, session, quantity } = req.body;
    if (!customerIdRef || !year || !month || !day) {
      return res.status(400).json({ success: false, message: 'Missing parameters' });
    }

    const customer = await Customer.findById(customerIdRef);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const qty = Math.max(0, Number(quantity) || 0);
    const targetSession = session && session !== 'both' ? session : 'evening';
    const targetDate = new Date(year, month - 1, day);
    const amount = qty * customer.milkRate;

    const updatedEntry = await MilkEntry.findOneAndUpdate(
      {
        customer: customer._id,
        year,
        month,
        day,
        session: targetSession,
      },
      {
        $set: {
          customer: customer._id,
          customerId: customer.customerId,
          date: targetDate,
          day,
          month,
          year,
          session: targetSession,
          quantity: qty,
          milkType: customer.milkType,
          rate: customer.milkRate,
          amount,
          status: qty > 0 ? 'delivered' : 'absent',
          isEdited: true,
        },
        $push: {
          editHistory: {
            editedBy: req.user.name || 'Admin',
            editRole: req.userRole || 'admin',
            newQuantity: qty,
            editedAt: new Date(),
            reason: 'Interactive Excel Grid Edit',
          },
        },
      },
      { upsert: true, new: true }
    );

    res.json({
      success: true,
      message: 'Cell updated successfully',
      entry: updatedEntry,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
