const ExtraMilkEntry = require('../models/ExtraMilkEntry');
const Customer = require('../models/Customer');
const RegisterRow = require('../models/RegisterRow');

// Helper: check if staff user is authorized for a customer
const isStaffAuthorizedForCustomer = (user, role, customer) => {
  if (role === 'admin') return true;
  if (!customer) return false;
  if (customer.assignedStaff && customer.assignedStaff.toString() === user._id.toString()) return true;
  const staffSheets = user.allocatedRegisters || [];
  const custSheets = customer.assignedSheets || [];
  return custSheets.some((s) => staffSheets.includes(s));
};

// 1. Add extra / occasional milk entry for a customer on a specific date
exports.addExtraMilk = async (req, res) => {
  try {
    const { customerId, date, session, milkType, quantity, rate, notes } = req.body;

    if (!customerId) {
      return res.status(400).json({ success: false, message: 'कृपया ग्राहक निवडा (Customer required)' });
    }
    if (!date) {
      return res.status(400).json({ success: false, message: 'कृपया तारीख निवडा (Date required)' });
    }
    const qty = parseFloat(quantity);
    if (!qty || qty <= 0) {
      return res.status(400).json({ success: false, message: 'कृपया योग्य दूध प्रमाण प्रविष्ट करा (Valid quantity required)' });
    }
    const cleanType = milkType === 'M' ? 'M' : 'G';

    const customer = await Customer.findById(customerId);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'ग्राहक आढळला नाही (Customer not found)' });
    }

    // Permission check for Staff (Vicky / Naman)
    if (!isStaffAuthorizedForCustomer(req.user, req.userRole, customer)) {
      return res.status(403).json({
        success: false,
        message: 'तुम्हाला या ग्राहकासाठी दूध नोंदवण्याची परवानगी नाही (Not authorized for this customer).',
      });
    }

    const dObj = new Date(date);
    const day = dObj.getDate();
    const month = dObj.getMonth() + 1;
    const year = dObj.getFullYear();

    const cleanRate = parseFloat(rate) || (cleanType === 'M' ? (customer.buffaloMilkRate || 75) : (customer.milkRate || 60));
    const amount = Number((qty * cleanRate).toFixed(2));

    const extraEntry = await ExtraMilkEntry.create({
      customer: customer._id,
      customerId: customer.customerId,
      customerName: customer.marathiName || customer.name,
      date: dObj,
      day,
      month,
      year,
      session: session === 'evening' ? 'evening' : 'morning',
      milkType: cleanType,
      quantity: qty,
      rate: cleanRate,
      amount,
      notes: notes || '',
      addedBy: req.user._id,
      addedByRole: req.userRole,
    });

    // Also synchronize this extra milk entry to the customer's RegisterRow in this month's sheet (if any exists)
    // so the Excel Register immediately displays the extra quantity in that day's cell!
    const targetSession = session === 'evening' ? 'evening' : 'morning';
    const dayKey = `d${day}`;

    // Find row for this customer in matching session or any assigned sheet
    const matchingRow = await RegisterRow.findOne({
      year,
      month,
      $or: [
        { customerId: customer.customerId },
        { customerRef: customer._id },
        { name: { $regex: `^${customer.name.trim()}$`, $options: 'i' } },
        ...(customer.marathiName ? [{ name: { $regex: `^${customer.marathiName.trim()}$`, $options: 'i' } }] : []),
      ],
      ...(session ? { registerType: { $regex: targetSession, $options: 'i' } } : {}),
    });

    if (matchingRow) {
      if (cleanType === 'M') {
        const curBuff = matchingRow.buffDays ? (matchingRow.buffDays[`d${day}`] || 0) : 0;
        matchingRow.buffDays = {
          ...(matchingRow.buffDays ? (matchingRow.buffDays.toObject ? matchingRow.buffDays.toObject() : matchingRow.buffDays) : {}),
          [dayKey]: Number((curBuff + qty).toFixed(2)),
        };
      } else {
        const curCow = matchingRow.days ? (matchingRow.days[`d${day}`] || 0) : 0;
        matchingRow.days = {
          ...(matchingRow.days ? (matchingRow.days.toObject ? matchingRow.days.toObject() : matchingRow.days) : {}),
          [dayKey]: Number((curCow + qty).toFixed(2)),
        };
      }
      matchingRow.updatedAt = new Date();
      await matchingRow.save();
    }

    res.status(201).json({
      success: true,
      message: `तारीख ${day}/${month}/${year} साठी ${cleanType === 'M' ? 'म्हैस' : 'गाय'} जादा दूध (${qty} L) यशस्वीरीत्या नोंदवले!`,
      entry: extraEntry,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 2. Get extra milk entries (filterable by customerId, year, month, date)
exports.getExtraMilkEntries = async (req, res) => {
  try {
    const { customerId, year, month, date } = req.query;
    const filter = {};

    if (customerId) filter.customer = customerId;
    if (year) filter.year = parseInt(year, 10);
    if (month) filter.month = parseInt(month, 10);

    if (date) {
      const d = new Date(date);
      filter.day = d.getDate();
      filter.month = d.getMonth() + 1;
      filter.year = d.getFullYear();
    }

    // Role-based filtering for Staff
    if (req.userRole === 'staff') {
      const staffCustomers = await Customer.find({
        $or: [
          { assignedStaff: req.user._id },
          { assignedSheets: { $in: req.user.allocatedRegisters || [] } },
        ],
      }).select('_id');
      const staffCustIds = staffCustomers.map((c) => c._id);
      filter.customer = { $in: staffCustIds };
    }

    const entries = await ExtraMilkEntry.find(filter)
      .populate('customer', 'name marathiName customerId milkType milkRate buffaloMilkRate')
      .sort({ date: -1, createdAt: -1 });

    const totalLitres = entries.reduce((sum, e) => sum + (e.quantity || 0), 0);
    const totalAmount = entries.reduce((sum, e) => sum + (e.amount || 0), 0);

    res.json({
      success: true,
      count: entries.length,
      totalLitres: Number(totalLitres.toFixed(2)),
      totalAmount: Number(totalAmount.toFixed(2)),
      entries,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 3. Update extra milk entry
exports.updateExtraMilk = async (req, res) => {
  try {
    const entry = await ExtraMilkEntry.findById(req.params.id);
    if (!entry) return res.status(404).json({ success: false, message: 'नोंद सापडली नाही (Entry not found)' });

    const customer = await Customer.findById(entry.customer);
    if (!isStaffAuthorizedForCustomer(req.user, req.userRole, customer)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const oldQty = entry.quantity;
    const oldType = entry.milkType;
    const oldDay = entry.day;

    if (req.body.quantity !== undefined) entry.quantity = parseFloat(req.body.quantity);
    if (req.body.rate !== undefined) entry.rate = parseFloat(req.body.rate);
    if (req.body.milkType !== undefined) entry.milkType = req.body.milkType === 'M' ? 'M' : 'G';
    if (req.body.session !== undefined) entry.session = req.body.session;
    if (req.body.notes !== undefined) entry.notes = req.body.notes;

    entry.amount = Number((entry.quantity * entry.rate).toFixed(2));
    await entry.save();

    // Adjust RegisterRow if needed
    const dayKey = `d${oldDay}`;
    const matchingRow = await RegisterRow.findOne({
      year: entry.year,
      month: entry.month,
      customerId: entry.customerId,
    });

    if (matchingRow) {
      if (oldType === 'M' && matchingRow.buffDays) {
        const curBuff = matchingRow.buffDays[dayKey] || 0;
        matchingRow.buffDays[dayKey] = Math.max(0, Number((curBuff - oldQty + (entry.milkType === 'M' ? entry.quantity : 0)).toFixed(2)));
      } else if (matchingRow.days) {
        const curCow = matchingRow.days[dayKey] || 0;
        matchingRow.days[dayKey] = Math.max(0, Number((curCow - oldQty + (entry.milkType === 'G' ? entry.quantity : 0)).toFixed(2)));
      }
      matchingRow.updatedAt = new Date();
      await matchingRow.save();
    }

    res.json({ success: true, message: 'जादा दूध नोंद अद्ययावत केली!', entry });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 4. Delete extra milk entry
exports.deleteExtraMilk = async (req, res) => {
  try {
    const entry = await ExtraMilkEntry.findById(req.params.id);
    if (!entry) return res.status(404).json({ success: false, message: 'नोंद सापडली नाही (Entry not found)' });

    const customer = await Customer.findById(entry.customer);
    if (!isStaffAuthorizedForCustomer(req.user, req.userRole, customer)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    // Revert quantity from RegisterRow
    const dayKey = `d${entry.day}`;
    const matchingRow = await RegisterRow.findOne({
      year: entry.year,
      month: entry.month,
      customerId: entry.customerId,
    });

    if (matchingRow) {
      if (entry.milkType === 'M' && matchingRow.buffDays) {
        const curBuff = matchingRow.buffDays[dayKey] || 0;
        matchingRow.buffDays[dayKey] = Math.max(0, Number((curBuff - entry.quantity).toFixed(2)));
      } else if (matchingRow.days) {
        const curCow = matchingRow.days[dayKey] || 0;
        matchingRow.days[dayKey] = Math.max(0, Number((curCow - entry.quantity).toFixed(2)));
      }
      matchingRow.updatedAt = new Date();
      await matchingRow.save();
    }

    await ExtraMilkEntry.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: 'जादा दूध नोंद यशस्वीरीत्या हटवली!' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
