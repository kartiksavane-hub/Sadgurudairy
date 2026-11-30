const Customer = require('../models/Customer');
const RegisterRow = require('../models/RegisterRow');
const MilkEntry = require('../models/MilkEntry');
const Payment = require('../models/Payment');
const Bill = require('../models/Bill');
const ProductSale = require('../models/ProductSale');
const { syncCustomerToSheets } = require('../utils/customerSyncService');

// 1. Get all customers with search and filters (including sheet-wise filter)
exports.getCustomers = async (req, res) => {
  try {
    const { search, status, milkType, sheet } = req.query;
    const query = {};

    if (status && status !== 'all') {
      query.status = status;
    }

    if (milkType && milkType !== 'all') {
      query.milkType = milkType;
    }

    // Sheet-wise filter
    if (sheet && sheet !== 'all') {
      if (sheet === 'unassigned') {
        query.$or = [{ assignedSheets: { $size: 0 } }, { assignedSheets: { $exists: false } }];
      } else {
        query.assignedSheets = sheet;
      }
    }

    // Role-based staff filtering: Vicky & Naman only see their allocated customers / sheets
    if (req.userRole === 'staff') {
      const allocatedSheets = req.user.allocatedRegisters || [];

      // If staff requested a specific sheet, make sure they are allocated to it
      if (sheet && sheet !== 'all' && sheet !== 'unassigned') {
        if (!allocatedSheets.includes(sheet)) {
          return res.status(403).json({
            success: false,
            message: 'तुम्हाला या शीटमधील ग्राहक पाहण्याची परवानगी नाही (Access denied to this sheet).',
          });
        }
      } else {
        // Limit staff to only their assigned customers or customers in their allocated sheets
        const staffScope = [
          { assignedStaff: req.user._id },
          { assignedSheets: { $in: allocatedSheets } },
        ];

        if (query.$or) {
          query.$and = [{ $or: query.$or }, { $or: staffScope }];
          delete query.$or;
        } else {
          query.$or = staffScope;
        }
      }
    }

    if (search && search.trim()) {
      const term = search.trim();
      const searchNum = parseInt(term, 10);
      const searchClauses = [
        { name: { $regex: term, $options: 'i' } },
        { marathiName: { $regex: term, $options: 'i' } },
        { whatsappNumber: { $regex: term, $options: 'i' } },
        { alternativePhone: { $regex: term, $options: 'i' } },
        { address: { $regex: term, $options: 'i' } },
      ];
      if (!isNaN(searchNum)) {
        searchClauses.push({ customerId: searchNum });
        if (sheet && sheet !== 'all' && sheet !== 'unassigned') {
          searchClauses.push({ [`sheetCustomerIds.${sheet}`]: searchNum });
        }
      }

      if (query.$and) {
        query.$and.push({ $or: searchClauses });
      } else if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchClauses }];
        delete query.$or;
      } else {
        query.$or = searchClauses;
      }
    }

    const customers = await Customer.find(query)
      .populate('assignedStaff', 'name username phone')
      .sort({ customerId: 1 });

    res.json({
      success: true,
      count: customers.length,
      customers,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 2. Get single customer by ID
exports.getCustomerById = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id).populate(
      'assignedStaff',
      'name username phone'
    );
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    // Role-based verification for staff
    if (req.userRole === 'staff') {
      const allocated = req.user.allocatedRegisters || [];
      const hasSheetAccess = (customer.assignedSheets || []).some((s) => allocated.includes(s));
      const isAssigned = customer.assignedStaff && customer.assignedStaff.equals(req.user._id);
      if (!hasSheetAccess && !isAssigned) {
        return res.status(403).json({ success: false, message: 'Access denied to this customer' });
      }
    }

    res.json({ success: true, customer });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 3. Create new customer (with duplicate prevention and automatic sheet row generation)
exports.createCustomer = async (req, res) => {
  try {
    const {
      name,
      marathiName,
      whatsappNumber,
      alternativePhone,
      address,
      milkType,
      dailyQuantity,
      morningDelivery,
      morningQuantity,
      eveningDelivery,
      eveningQuantity,
      milkRate,
      buffaloMilkRate,
      previousBalance,
      otherCharges,
      status,
      notes,
      assignedSheets,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'ग्राहक नाव आवश्यक आहे (Customer name is required)' });
    }

    const cleanName = name.trim();
    const cleanMarathiName = (marathiName && marathiName.trim()) ? marathiName.trim() : cleanName;

    // Validate sheets for staff
    let targetSheets = Array.isArray(assignedSheets) ? assignedSheets.filter(Boolean) : [];
    if (req.userRole === 'staff') {
      const staffRegisters = req.user.allocatedRegisters || [];
      // Staff can only assign to sheets they are authorized for
      if (targetSheets.length === 0 && staffRegisters.length > 0) {
        targetSheets = [staffRegisters[0]];
      } else {
        const unauthorized = targetSheets.filter((s) => !staffRegisters.includes(s));
        if (unauthorized.length > 0) {
          return res.status(403).json({
            success: false,
            message: `तुम्हाला खालील शीट्स वाटप करण्याची परवानगी नाही: ${unauthorized.join(', ')}`,
          });
        }
      }
    }

    // Check for existing customer to prevent duplicates ONLY by mobile number or explicit ID
    // (Never assume two customers with same name/surname are the same person)
    let existingCustomer = null;

    if (whatsappNumber && whatsappNumber.trim()) {
      existingCustomer = await Customer.findOne({
        whatsappNumber: whatsappNumber.trim(),
      });
    }

    // If customer already exists by WhatsApp number, link newly selected sheets rather than duplicating
    if (existingCustomer) {
      const prevSheets = [...(existingCustomer.assignedSheets || [])];
      let addedAny = false;

      for (const s of targetSheets) {
        if (!existingCustomer.assignedSheets.includes(s)) {
          existingCustomer.assignedSheets.push(s);
          addedAny = true;
        }
      }

      if (req.userRole === 'staff' && !existingCustomer.assignedStaff) {
        existingCustomer.assignedStaff = req.user._id;
      }

      if (milkRate) existingCustomer.milkRate = parseFloat(milkRate);
      if (buffaloMilkRate) existingCustomer.buffaloMilkRate = parseFloat(buffaloMilkRate);
      if (milkType) existingCustomer.milkType = milkType;
      if (address && !existingCustomer.address) existingCustomer.address = address;

      await existingCustomer.save();
      await syncCustomerToSheets(existingCustomer, prevSheets);

      return res.status(200).json({
        success: true,
        message: addedAny
          ? `ग्राहक '${existingCustomer.name}' (मोबाईल: ${existingCustomer.whatsappNumber}) आधीच उपलब्ध आहे. निवडलेल्या शीटशी यशस्वी जोडण्यात आला.`
          : `ग्राहक '${existingCustomer.name}' आधीपासूनच या शीटमध्ये उपलब्ध आहे.`,
        customer: existingCustomer,
        isExisting: true,
      });
    }

    // Create brand new customer
    let customerId = req.body.customerId ? parseInt(req.body.customerId, 10) : null;
    if (!customerId) {
      const lastCust = await Customer.findOne().sort({ customerId: -1 });
      customerId = lastCust && lastCust.customerId ? lastCust.customerId + 1 : 1;
    } else {
      const idExists = await Customer.findOne({ customerId });
      if (idExists) {
        const lastCust = await Customer.findOne().sort({ customerId: -1 });
        customerId = lastCust && lastCust.customerId ? lastCust.customerId + 1 : 1;
      }
    }

    const newCustomer = await Customer.create({
      customerId,
      name: cleanName,
      marathiName: cleanMarathiName,
      whatsappNumber: whatsappNumber ? whatsappNumber.trim() : '',
      alternativePhone: alternativePhone ? alternativePhone.trim() : '',
      address: address ? address.trim() : '',
      milkType: milkType || 'G',
      dailyQuantity: dailyQuantity !== undefined ? parseFloat(dailyQuantity) : 1.0,
      morningDelivery: morningDelivery !== false,
      morningQuantity: morningQuantity !== undefined ? parseFloat(morningQuantity) : 1.0,
      eveningDelivery: eveningDelivery !== false,
      eveningQuantity: eveningQuantity !== undefined ? parseFloat(eveningQuantity) : 1.0,
      milkRate: milkRate !== undefined ? parseFloat(milkRate) : 60,
      buffaloMilkRate: buffaloMilkRate !== undefined ? parseFloat(buffaloMilkRate) : 75,
      previousBalance: previousBalance !== undefined ? parseFloat(previousBalance) : 0,
      otherCharges: otherCharges !== undefined ? parseFloat(otherCharges) : 0,
      status: status || 'active',
      notes: notes || '',
      assignedSheets: targetSheets,
      assignedStaff: req.userRole === 'staff' ? req.user._id : req.body.assignedStaff || null,
    });

    // Automatically sync customer to all assigned milk sheets!
    await syncCustomerToSheets(newCustomer, []);

    res.status(201).json({
      success: true,
      message: 'ग्राहक यशस्वीरीत्या जोडला व नोंदवहीत समाविष्ट झाला!',
      customer: newCustomer,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 4. Update customer (syncs across sheets, registers, and future invoices)
exports.updateCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    // Role-based staff verification
    if (req.userRole === 'staff') {
      const staffRegisters = req.user.allocatedRegisters || [];
      const hasSheetAccess = (customer.assignedSheets || []).some((s) => staffRegisters.includes(s));
      const isAssigned = customer.assignedStaff && customer.assignedStaff.equals(req.user._id);

      if (!hasSheetAccess && !isAssigned) {
        return res.status(403).json({
          success: false,
          message: 'तुम्हाला हा ग्राहक संपादित करण्याची परवानगी नाही.',
        });
      }

      // Staff cannot assign unallocated sheets
      if (req.body.assignedSheets && Array.isArray(req.body.assignedSheets)) {
        const unauthorized = req.body.assignedSheets.filter((s) => !staffRegisters.includes(s));
        if (unauthorized.length > 0) {
          return res.status(403).json({
            success: false,
            message: `तुम्हाला खालील शीट्स वाटप करण्याची परवानगी नाही: ${unauthorized.join(', ')}`,
          });
        }
      }
    }

    const previousSheets = [...(customer.assignedSheets || [])];
    const previousName = customer.name;
    const previousMarathiName = customer.marathiName;

    // Update customer fields
    if (req.body.name !== undefined) {
      customer.name = req.body.name.trim();
      if (!req.body.marathiName) {
        customer.marathiName = customer.name;
      }
    }
    if (req.body.marathiName !== undefined) {
      customer.marathiName = req.body.marathiName.trim() || customer.name;
    }

    if (req.body.whatsappNumber !== undefined) customer.whatsappNumber = req.body.whatsappNumber.trim();
    if (req.body.alternativePhone !== undefined) customer.alternativePhone = req.body.alternativePhone.trim();
    if (req.body.address !== undefined) customer.address = req.body.address.trim();
    if (req.body.milkType !== undefined) customer.milkType = req.body.milkType;
    if (req.body.milkRate !== undefined) customer.milkRate = parseFloat(req.body.milkRate) || 0;
    if (req.body.buffaloMilkRate !== undefined) customer.buffaloMilkRate = parseFloat(req.body.buffaloMilkRate) || 0;
    if (req.body.dailyQuantity !== undefined) customer.dailyQuantity = parseFloat(req.body.dailyQuantity) || 0;
    if (req.body.morningDelivery !== undefined) customer.morningDelivery = req.body.morningDelivery;
    if (req.body.morningQuantity !== undefined) customer.morningQuantity = parseFloat(req.body.morningQuantity) || 0;
    if (req.body.eveningDelivery !== undefined) customer.eveningDelivery = req.body.eveningDelivery;
    if (req.body.eveningQuantity !== undefined) customer.eveningQuantity = parseFloat(req.body.eveningQuantity) || 0;
    if (req.body.previousBalance !== undefined) customer.previousBalance = parseFloat(req.body.previousBalance) || 0;
    if (req.body.otherCharges !== undefined) customer.otherCharges = parseFloat(req.body.otherCharges) || 0;
    if (req.body.status !== undefined) customer.status = req.body.status;
    if (req.body.notes !== undefined) customer.notes = req.body.notes;
    if (req.body.assignedSheets !== undefined && Array.isArray(req.body.assignedSheets)) {
      customer.assignedSheets = req.body.assignedSheets.filter(Boolean);
    }

    // Only Admin can reassign staff owner
    if (req.userRole === 'admin' && req.body.assignedStaff !== undefined) {
      customer.assignedStaff = req.body.assignedStaff || null;
    }

    const updated = await customer.save();

    // Sync updated name and rates to all existing RegisterRows
    await RegisterRow.updateMany(
      {
        $or: [
          { customerId: updated.customerId },
          { customerRef: updated._id },
          { name: previousName },
          ...(previousMarathiName ? [{ name: previousMarathiName }] : []),
        ],
      },
      {
        $set: {
          name: updated.marathiName || updated.name,
          milkType: updated.milkType,
          rate: updated.milkRate,
          buffaloRate: updated.buffaloMilkRate || 75,
          customerId: updated.customerId,
          customerRef: updated._id,
        },
      }
    );

    // Sync sheets addition / removal
    await syncCustomerToSheets(updated, previousSheets);

    res.json({
      success: true,
      message: 'ग्राहक माहिती यशस्वीरीत्या अद्ययावत झाली व सर्व शीट्समध्ये बदल झाले!',
      customer: updated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 5. Delete customer or remove customer from sheet
exports.deleteCustomer = async (req, res) => {
  try {
    const { sheetId, permanent } = req.query;
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    // If sheetId is provided, remove customer from that specific sheet only
    if (sheetId) {
      if (req.userRole === 'staff') {
        const allocated = req.user.allocatedRegisters || [];
        if (!allocated.includes(sheetId)) {
          return res.status(403).json({
            success: false,
            message: 'तुम्हाला या शीटमधील ग्राहक काढण्याची परवानगी नाही.',
          });
        }
      }

      customer.assignedSheets = (customer.assignedSheets || []).filter((s) => s !== sheetId);
      await customer.save();

      // Remove row from that sheet for current month
      const now = new Date();
      await RegisterRow.deleteMany({
        registerType: sheetId,
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        $or: [{ customerId: customer.customerId }, { customerRef: customer._id }],
      });

      return res.json({
        success: true,
        message: `ग्राहक '${customer.name}' या शीटमधून यशस्वीरीत्या काढला गेला (डेटाबेसमध्ये सुरक्षित आहे).`,
        customer,
      });
    }

    // Permanent delete is STRICTLY ADMIN ONLY
    if (req.userRole !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'केवळ मुख्य व्यवस्थापक (Admin) ग्राहक कायमस्वरूपी हटवू शकतात.',
      });
    }

    // Remove rows from registers
    await RegisterRow.deleteMany({
      $or: [{ customerId: customer.customerId }, { customerRef: customer._id }],
    });

    // Delete customer document (bills, payments and historical ledger are preserved for audit)
    await Customer.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: `ग्राहक '${customer.name}' कायमस्वरूपी हटवला गेला (जुने हिशोब व बिले सुरक्षित आहेत).`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 6. Get complete customer ledger and history
exports.getCustomerLedger = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    // Staff access check
    if (req.userRole === 'staff') {
      const allocated = req.user.allocatedRegisters || [];
      const hasSheetAccess = (customer.assignedSheets || []).some((s) => allocated.includes(s));
      const isAssigned = customer.assignedStaff && customer.assignedStaff.equals(req.user._id);
      if (!hasSheetAccess && !isAssigned) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
    }

    // Milk deliveries
    const milkEntries = await MilkEntry.find({ customer: customer._id }).sort({ date: -1 }).limit(100);

    // Product purchases
    const productSales = await ProductSale.find({ customer: customer._id }).sort({ saleDate: -1 });

    // Bills
    const bills = await Bill.find({ customer: customer._id }).sort({ year: -1, month: -1 });

    // Payments
    const payments = await Payment.find({ customer: customer._id }).sort({ paymentDate: -1 });

    const totalMilkPurchased = milkEntries.reduce((sum, e) => sum + (e.quantity || 0), 0);
    const totalMilkAmount = milkEntries.reduce((sum, e) => sum + (e.amount || 0), 0);
    const totalProductAmount = productSales.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
    const totalPaid = payments.reduce((sum, p) => sum + (p.amount || 0), 0);

    const totalDue = totalMilkAmount + totalProductAmount + (customer.previousBalance || 0) + (customer.otherCharges || 0);
    const currentBalance = totalDue - totalPaid;

    res.json({
      success: true,
      customer,
      summary: {
        totalMilkPurchased: Number(totalMilkPurchased.toFixed(2)),
        totalMilkAmount: Number(totalMilkAmount.toFixed(2)),
        totalProductAmount: Number(totalProductAmount.toFixed(2)),
        previousBalance: customer.previousBalance || 0,
        otherCharges: customer.otherCharges || 0,
        totalPaid: Number(totalPaid.toFixed(2)),
        currentBalance: Number(currentBalance.toFixed(2)),
      },
      milkEntries,
      productSales,
      bills,
      payments,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
