const Bill = require('../models/Bill');
const Customer = require('../models/Customer');
const RegisterRow = require('../models/RegisterRow');
const MilkEntry = require('../models/MilkEntry');
const ExtraMilkEntry = require('../models/ExtraMilkEntry');
const ProductSale = require('../models/ProductSale');
const Payment = require('../models/Payment');
const Settings = require('../models/Settings');
const QRCode = require('../models/QRCode');
const path = require('path');
const fs = require('fs');

// Helper: Calculate customer billing data for a month
async function calculateCustomerBillData(cust, year, month) {
  if (typeof cust === 'string' || (cust && !cust.name)) {
    const fetched = await Customer.findById(cust);
    if (fetched) cust = fetched;
  }
  const daysInMonth = new Date(year, month, 0).getDate();
  let milkRate = cust.milkRate || 60;
  let buffaloRate = cust.buffaloMilkRate || 75;

  // Initialize 31-day breakdown
  const dailyMilkBreakdown = [];
  for (let d = 1; d <= daysInMonth; d++) {
    dailyMilkBreakdown.push({
      day: d,
      date: `${String(d).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`,
      cowLitres: 0,
      buffaloLitres: 0,
      totalLitres: 0,
      morningLitres: 0,
      eveningLitres: 0,
    });
  }

  // 1. Fetch from dynamic RegisterRow (Get Milk sheets)
  const sheetRows = await RegisterRow.find({
    year,
    month,
    $or: [
      { customerId: cust.customerId },
      { customerRef: cust._id },
      { name: { $regex: `^${cust.name.trim()}$`, $options: 'i' } },
      ...(cust.marathiName ? [{ name: { $regex: `^${cust.marathiName.trim()}$`, $options: 'i' } }] : []),
    ],
  });

  for (const row of sheetRows) {
    if (row.rate) milkRate = row.rate;
    if (row.buffaloRate) buffaloRate = row.buffaloRate;
    const isEvening = row.registerType?.toLowerCase().includes('evening');

    const daysObj = row.days ? (row.days.toObject ? row.days.toObject() : row.days) : {};
    const buffDaysObj = row.buffDays ? (row.buffDays.toObject ? row.buffDays.toObject() : row.buffDays) : {};

    for (let d = 1; d <= daysInMonth; d++) {
      const cowVal = Number(daysObj[`d${d}`]) || 0;
      const buffVal = Number(buffDaysObj[`d${d}`]) || 0;

      if (cust.milkType === 'M') {
        if (buffVal > 0) {
          dailyMilkBreakdown[d - 1].buffaloLitres += buffVal;
          dailyMilkBreakdown[d - 1].cowLitres += cowVal; // In case extra cow milk was entered
        } else {
          dailyMilkBreakdown[d - 1].buffaloLitres += cowVal; // Legacy single-column sheet entry
        }
      } else {
        // 'G' (Cow Only) or 'B' (Both)
        dailyMilkBreakdown[d - 1].cowLitres += cowVal;
        dailyMilkBreakdown[d - 1].buffaloLitres += buffVal;
      }

      if (isEvening) {
        dailyMilkBreakdown[d - 1].eveningLitres += (cowVal + buffVal);
      } else {
        dailyMilkBreakdown[d - 1].morningLitres += (cowVal + buffVal);
      }
    }
  }

  // 2. Fetch Extra / Occasional Milk Entries for this customer
  const extraEntries = await ExtraMilkEntry.find({
    customer: cust._id,
    year,
    month,
  });

  for (const extra of extraEntries) {
    const d = extra.day;
    if (d >= 1 && d <= daysInMonth) {
      const extraQty = Number(extra.quantity) || 0;
      if (extra.milkType === 'M') {
        dailyMilkBreakdown[d - 1].buffaloLitres += extraQty;
        if (extra.rate) buffaloRate = extra.rate;
      } else {
        dailyMilkBreakdown[d - 1].cowLitres += extraQty;
        if (extra.rate) milkRate = extra.rate;
      }

      if (extra.session === 'evening') {
        dailyMilkBreakdown[d - 1].eveningLitres += extraQty;
      } else {
        dailyMilkBreakdown[d - 1].morningLitres += extraQty;
      }
    }
  }

  // 3. Fallback to MilkEntry if sheetRows is empty
  if (sheetRows.length === 0) {
    const milkEntries = await MilkEntry.find({
      customer: cust._id,
      year,
      month,
      status: 'delivered',
    });
    for (const me of milkEntries) {
      const d = me.day;
      if (d >= 1 && d <= daysInMonth) {
        const meQty = Number(me.quantity) || 0;
        if (me.milkType === 'M') {
          dailyMilkBreakdown[d - 1].buffaloLitres += meQty;
        } else {
          dailyMilkBreakdown[d - 1].cowLitres += meQty;
        }
        if (me.session === 'evening') {
          dailyMilkBreakdown[d - 1].eveningLitres += meQty;
        } else {
          dailyMilkBreakdown[d - 1].morningLitres += meQty;
        }
      }
    }
  }

  // Calculate totals from daily breakdown
  let cowMilkLitres = 0;
  let buffaloLitres = 0;
  let morningLitres = 0;
  let eveningLitres = 0;

  dailyMilkBreakdown.forEach((entry) => {
    entry.cowLitres = Number(entry.cowLitres.toFixed(2));
    entry.buffaloLitres = Number(entry.buffaloLitres.toFixed(2));
    entry.totalLitres = Number((entry.cowLitres + entry.buffaloLitres).toFixed(2));
    entry.morningLitres = Number(entry.morningLitres.toFixed(2));
    entry.eveningLitres = Number(entry.eveningLitres.toFixed(2));

    cowMilkLitres += entry.cowLitres;
    buffaloLitres += entry.buffaloLitres;
    morningLitres += entry.morningLitres;
    eveningLitres += entry.eveningLitres;
  });

  cowMilkLitres = Number(cowMilkLitres.toFixed(2));
  buffaloLitres = Number(buffaloLitres.toFixed(2));
  const totalLitres = Number((cowMilkLitres + buffaloLitres).toFixed(2));

  const cowMilkAmount = Number((cowMilkLitres * milkRate).toFixed(2));
  const buffaloAmount = Number((buffaloLitres * buffaloRate).toFixed(2));
  const milkAmount = Number((cowMilkAmount + buffaloAmount).toFixed(2));

  // 4. Product sales (Other dairy products)
  const startOfMonth = new Date(year, month - 1, 1);
  const endOfMonth = new Date(year, month, 0, 23, 59, 59);

  const productSales = await ProductSale.find({
    customer: cust._id,
    saleDate: { $gte: startOfMonth, $lte: endOfMonth },
    $or: [{ paymentMode: 'bill' }, { paymentStatus: 'added_to_bill' }],
  }).sort({ saleDate: 1 });

  const productAmount = Number(
    productSales.reduce((sum, p) => sum + (p.totalAmount || 0), 0).toFixed(2)
  );

  const productItems = productSales.map((p) => ({
    product: p.product,
    productName: p.productName,
    quantity: p.quantity,
    unit: p.unit || 'नग',
    unitPrice: p.unitPrice,
    totalAmount: p.totalAmount,
    date: p.saleDate,
  }));

  const previousBalance = cust.previousBalance || 0;
  const otherCharges = cust.otherCharges || 0;
  const discount = 0;

  const grossTotal = Number(
    (milkAmount + productAmount + previousBalance + otherCharges).toFixed(2)
  );
  const finalAmount = Number((grossTotal - discount).toFixed(2));

  // Payments already recorded
  const payments = await Payment.find({
    customer: cust._id,
    paymentDate: { $gte: startOfMonth, $lte: endOfMonth },
  });
  const paidAmount = Number(
    payments.reduce((sum, p) => sum + (p.amount || 0), 0).toFixed(2)
  );
  const balanceAmount = Number(Math.max(0, finalAmount - paidAmount).toFixed(2));

  let status = 'unpaid';
  if (paidAmount >= finalAmount && finalAmount > 0) status = 'paid';
  else if (paidAmount > 0) status = 'partially_paid';

  return {
    morningLitres: Number(morningLitres.toFixed(2)),
    eveningLitres: Number(eveningLitres.toFixed(2)),
    cowMilkLitres,
    cowMilkRate: milkRate,
    cowMilkAmount,
    buffaloLitres,
    buffaloRate,
    buffaloAmount,
    totalLitres,
    milkRate,
    milkAmount,
    productAmount,
    productItems,
    dailyMilkBreakdown,
    previousBalance,
    otherCharges,
    discount,
    grossTotal,
    finalAmount,
    paidAmount,
    balanceAmount,
    status,
  };
}

// 0. Preview bill calculation before generation
exports.previewBill = async (req, res) => {
  try {
    const { customerId, year, month } = req.body;
    if (!customerId) {
      return res.status(400).json({ success: false, message: 'कृपया ग्राहक निवडा (Customer selection required)' });
    }

    const regYear = parseInt(year, 10) || new Date().getFullYear();
    const regMonth = parseInt(month, 10) || new Date().getMonth() + 1;

    const cust = await Customer.findById(customerId);
    if (!cust) {
      return res.status(404).json({ success: false, message: 'ग्राहक सापडला नाही' });
    }

    const data = await calculateCustomerBillData(cust, regYear, regMonth);
    const existingBill = await Bill.findOne({ customer: cust._id, year: regYear, month: regMonth });
    const settings = (await Settings.findOne()) || {};
    const businessProfile = {
      dairyName: settings.dairyName || 'SADGURU DAIRY',
      marathiDairyName: settings.marathiDairyName || 'सद्गुरू डेअरी',
      ownerName: settings.ownerName || '',
      phone: settings.phone || '',
      whatsappPhone: settings.whatsappPhone || settings.phone || '',
      address: settings.address || '',
      email: settings.email || '',
      upiId: settings.upiId || 'sadgurudairy@okaxis',
      logoUrl: settings.logoUrl || '',
    };

    const hasEntries = !(data.totalLitres === 0 && data.productAmount === 0 && data.previousBalance === 0 && data.otherCharges === 0);
    const monthNames = [
      'जानेवारी (January)', 'फेब्रुवारी (February)', 'मार्च (March)', 'एप्रिल (April)',
      'मे (May)', 'जून (June)', 'जुलै (July)', 'ऑगस्ट (August)',
      'सप्टेंबर (September)', 'ऑक्टोबर (October)', 'नोव्हेंबर (November)', 'डिसेंबर (December)'
    ];
    const monthName = monthNames[regMonth - 1];

    res.json({
      success: true,
      preview: {
        customer: {
          _id: cust._id,
          customerId: cust.customerId,
          name: cust.name,
          marathiName: cust.marathiName || cust.name,
          whatsappNumber: cust.whatsappNumber || '',
          address: cust.address || '',
          milkType: cust.milkType || 'G',
          sheetCustomerIds: cust.sheetCustomerIds || {},
        },
        year: regYear,
        month: regMonth,
        monthName,
        businessProfile: (existingBill && existingBill.businessProfile && existingBill.businessProfile.phone && req.body.regenerate !== true)
          ? existingBill.businessProfile
          : businessProfile,
        ...data,
        hasEntries,
        warning: hasEntries ? null : `ग्राहक '${cust.marathiName || cust.name}' साठी ${monthName} ${regYear} मध्ये कोणतीही दूध नोंद किंवा व्यवहार आढळले नाहीत. रिकामे बिल तयार करता येणार नाही.`,
        isExisting: !!existingBill,
        existingBillNumber: existingBill?.billNumber || null,
        existingBillId: existingBill?._id || null,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 1. Generate monthly bills for all active customers (or single customer)
exports.generateMonthlyBills = async (req, res) => {
  try {
    const year = parseInt(req.body.year, 10) || new Date().getFullYear();
    const month = parseInt(req.body.month, 10) || new Date().getMonth() + 1;
    const customerIdFilter = req.body.customerId;
    const regenerate = req.body.regenerate === true;
    const selectedQRCode = req.body.selectedQRCode || 'QR1';

    const query = { status: 'active' };
    if (customerIdFilter) {
      query._id = customerIdFilter;
    }

    const customers = await Customer.find(query);
    if (customers.length === 0) {
      return res.status(404).json({ success: false, message: 'कोणतेही सक्रिय ग्राहक सापडले नाहीत' });
    }

    // Fetch latest saved business settings snapshot for new/regenerated invoices
    const settings = (await Settings.findOne()) || {};
    const businessProfileSnapshot = {
      dairyName: settings.dairyName || 'SADGURU DAIRY',
      marathiDairyName: settings.marathiDairyName || 'सद्गुरू डेअरी',
      ownerName: settings.ownerName || '',
      phone: settings.phone || '',
      whatsappPhone: settings.whatsappPhone || settings.phone || '',
      address: settings.address || '',
      email: settings.email || '',
      upiId: settings.upiId || 'sadgurudairy@okaxis',
      logoUrl: settings.logoUrl || '',
    };

    const generatedBills = [];

    const monthNames = [
      'जानेवारी (January)', 'फेब्रुवारी (February)', 'मार्च (March)', 'एप्रिल (April)',
      'मे (May)', 'जून (June)', 'जुलै (July)', 'ऑगस्ट (August)',
      'सप्टेंबर (September)', 'ऑक्टोबर (October)', 'नोव्हेंबर (November)', 'डिसेंबर (December)'
    ];
    const monthName = monthNames[month - 1];

    for (const cust of customers) {
      // Check existing invoice
      const existingBill = await Bill.findOne({ customer: cust._id, year, month });
      if (existingBill && !regenerate && customerIdFilter) {
        return res.status(409).json({
          success: false,
          isDuplicate: true,
          message: `ग्राहक '${cust.marathiName || cust.name}' चे ${monthName} ${year} चे बिल आधीच तयार झालेले आहे (बिल क्र: ${existingBill.billNumber}).\nतुम्हाला ते पुन्हा तयार (Regenerate) करायचे आहे का?`,
          bill: existingBill,
        });
      }

      const billData = await calculateCustomerBillData(cust, year, month);

      // Validation: if single customer, check if they have any entries
      if (customerIdFilter && billData.totalLitres === 0 && billData.productAmount === 0 && billData.previousBalance === 0 && billData.otherCharges === 0) {
        return res.status(400).json({
          success: false,
          message: `ग्राहक '${cust.marathiName || cust.name}' साठी ${monthName} ${year} मध्ये कोणतीही दूध नोंद किंवा देय रक्कम उपलब्ध नाही. कृपया आधी नोंदवहीत दूध नोंदवा.`,
        });
      }

      // If generating for all customers, skip customers with 0 milk and 0 charges
      if (!customerIdFilter && billData.totalLitres === 0 && billData.productAmount === 0 && billData.previousBalance === 0 && billData.otherCharges === 0) {
        continue;
      }

      // Bill Number format: BILL-YYYYMM-CUSTID
      const billNumber = `BILL-${year}${String(month).padStart(2, '0')}-${String(cust.customerId).padStart(3, '0')}`;

      // Historical protection: if existing invoice already has finalized business details and not regenerating, keep them
      const billProfile = (existingBill && existingBill.businessProfile && existingBill.businessProfile.phone && !regenerate)
        ? existingBill.businessProfile
        : businessProfileSnapshot;

      const billDoc = await Bill.findOneAndUpdate(
        { customer: cust._id, year, month },
        {
          $set: {
            billNumber,
            customer: cust._id,
            customerId: cust.customerId,
            customerName: cust.marathiName || cust.name,
            customerMobile: cust.whatsappNumber || cust.alternativePhone || '',
            customerAddress: cust.address || '',
            businessProfile: billProfile,
            milkType: cust.milkType || 'G',
            month,
            year,
            billDate: new Date(),
            dueDate: new Date(year, month, 10),
            morningLitres: billData.morningLitres,
            eveningLitres: billData.eveningLitres,
            totalLitres: billData.totalLitres,
            milkRate: billData.milkRate,
            milkAmount: billData.milkAmount,
            cowMilkLitres: billData.cowMilkLitres,
            cowMilkRate: billData.cowMilkRate,
            cowMilkAmount: billData.cowMilkAmount,
            buffaloLitres: billData.buffaloLitres,
            buffaloRate: billData.buffaloRate,
            buffaloAmount: billData.buffaloAmount,
            productAmount: billData.productAmount,
            productItems: billData.productItems,
            dailyMilkBreakdown: billData.dailyMilkBreakdown,
            previousBalance: billData.previousBalance,
            otherCharges: billData.otherCharges,
            discount: billData.discount,
            grossTotal: billData.grossTotal,
            finalAmount: billData.finalAmount,
            paidAmount: billData.paidAmount,
            balanceAmount: billData.balanceAmount,
            status: billData.status,
            selectedQRCode: existingBill?.selectedQRCode || selectedQRCode,
          },
        },
        { upsert: true, new: true }
      );

      generatedBills.push(billDoc);
    }

    res.json({
      success: true,
      message: `${generatedBills.length} ग्राहकांसाठी ${monthName} ${year} चे बिल यशस्वीरीत्या तयार झाले!`,
      count: generatedBills.length,
      bills: generatedBills,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get bills with filter & search
exports.getBills = async (req, res) => {
  try {
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();
    const month = parseInt(req.query.month, 10) || new Date().getMonth() + 1;
    const { status, search } = req.query;

    const filter = { year, month };
    if (status && status !== 'all') {
      filter.status = status;
    }

    // Role-based filtering: Staff (Vicky / Naman) can only see bills for allocated customers
    if (req.userRole === 'staff') {
      const staffCustomers = await Customer.find({ assignedStaff: req.user._id }).select('_id');
      const staffCustIds = staffCustomers.map((c) => c._id);
      filter.customer = { $in: staffCustIds };
    }

    if (search) {
      const searchNum = parseInt(search, 10);
      const orConditions = [{ customerName: { $regex: search, $options: 'i' } }];
      if (!isNaN(searchNum)) {
        orConditions.push({ customerId: searchNum });
      }
      filter.$or = orConditions;
    }

    const bills = await Bill.find(filter)
      .populate('customer', 'whatsappNumber milkType address')
      .sort({ customerId: 1 });

    const totalBilled = bills.reduce((sum, b) => sum + (b.finalAmount || 0), 0);
    const totalCollected = bills.reduce((sum, b) => sum + (b.paidAmount || 0), 0);
    const totalPending = bills.reduce((sum, b) => sum + (b.balanceAmount || 0), 0);

    res.json({
      success: true,
      year,
      month,
      count: bills.length,
      summary: {
        totalBilled: Number(totalBilled.toFixed(2)),
        totalCollected: Number(totalCollected.toFixed(2)),
        totalPending: Number(totalPending.toFixed(2)),
      },
      bills,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get single bill by ID with detailed breakdown
exports.getBillById = async (req, res) => {
  try {
    const bill = await Bill.findById(req.params.id).populate('customer');
    if (!bill) return res.status(404).json({ success: false, message: 'Bill not found' });

    let dailyEntries = bill.dailyMilkBreakdown;
    if (!dailyEntries || dailyEntries.length === 0) {
      const billData = await calculateCustomerBillData(bill.customer, bill.year, bill.month);
      dailyEntries = billData.dailyMilkBreakdown;
      bill.dailyMilkBreakdown = dailyEntries;
      await bill.save();
    }

    if (!bill.businessProfile || !bill.businessProfile.phone) {
      const currentSettings = (await Settings.findOne()) || {};
      bill.businessProfile = {
        dairyName: bill.businessProfile?.dairyName || currentSettings.dairyName || 'SADGURU DAIRY',
        marathiDairyName: bill.businessProfile?.marathiDairyName || currentSettings.marathiDairyName || 'सद्गुरू डेअरी',
        ownerName: bill.businessProfile?.ownerName || currentSettings.ownerName || '',
        phone: bill.businessProfile?.phone || currentSettings.phone || '',
        whatsappPhone: bill.businessProfile?.whatsappPhone || currentSettings.whatsappPhone || '',
        address: bill.businessProfile?.address || currentSettings.address || '',
        email: bill.businessProfile?.email || currentSettings.email || '',
        upiId: bill.businessProfile?.upiId || currentSettings.upiId || 'sadgurudairy@okaxis',
        logoUrl: bill.businessProfile?.logoUrl || currentSettings.logoUrl || '',
      };
      await bill.save();
    }

    res.json({ success: true, bill, dailyEntries });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update bill details (discount, other charges, status)
exports.updateBill = async (req, res) => {
  try {
    const bill = await Bill.findById(req.params.id);
    if (!bill) return res.status(404).json({ success: false, message: 'Bill not found' });

    if (req.body.discount !== undefined) bill.discount = Number(req.body.discount) || 0;
    if (req.body.otherCharges !== undefined) bill.otherCharges = Number(req.body.otherCharges) || 0;
    if (req.body.notes !== undefined) bill.notes = req.body.notes;

    bill.grossTotal = Number(
      (bill.milkAmount + bill.productAmount + bill.previousBalance + bill.otherCharges).toFixed(2)
    );
    bill.finalAmount = Number((bill.grossTotal - bill.discount).toFixed(2));
    bill.balanceAmount = Number(Math.max(0, bill.finalAmount - bill.paidAmount).toFixed(2));

    if (bill.balanceAmount === 0 && bill.finalAmount > 0) bill.status = 'paid';
    else if (bill.paidAmount > 0) bill.status = 'partially_paid';
    else bill.status = 'unpaid';

    await bill.save();
    res.json({ success: true, message: 'Bill updated successfully', bill });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Prepare personalized WhatsApp Bill message & Click-to-Chat link
exports.getWhatsAppMessage = async (req, res) => {
  try {
    const bill = await Bill.findById(req.params.id).populate('customer');
    if (!bill) return res.status(404).json({ success: false, message: 'Bill not found' });

    const settings = (await Settings.findOne()) || {};
    const customer = bill.customer || {};

    let phone = customer.whatsappNumber || '';
    phone = phone.replace(/[^0-9]/g, '');
    if (phone.length === 10) {
      phone = '91' + phone;
    } else if (phone.startsWith('0')) {
      phone = '91' + phone.substring(1);
    }

    const monthNamesMarathi = [
      'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
      'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'
    ];
    const monthName = monthNamesMarathi[bill.month - 1];

    let productText = '';
    if (bill.productAmount > 0 && bill.productItems && bill.productItems.length > 0) {
      productText = `🛍️ *इतर दुग्धजन्य पदार्थ: ₹${bill.productAmount}*\n`;
      bill.productItems.forEach((p) => {
        productText += `   • ${p.productName} (${p.quantity} ${p.unit || 'नग'}): ₹${p.totalAmount}\n`;
      });
    }

    const dairyNameEng = settings.dairyName || 'SADGURU DAIRY';
    const dairyNameMr = settings.marathiDairyName || 'सद्गुरू डेअरी';
    const dairyPhone = settings.phone || '';
    let upiId = settings.upiId || 'sadgurudairy@okaxis';
    let qrData = null;

    if (bill.selectedQRCode) {
      const qrDoc = await QRCode.findOne({ slot: bill.selectedQRCode, isActive: true });
      if (qrDoc) {
        if (qrDoc.upiId) upiId = qrDoc.upiId;
        qrData = {
          slot: qrDoc.slot,
          name: qrDoc.name,
          upiId: qrDoc.upiId,
          imageUrl: qrDoc.imageUrl,
        };
        if (qrDoc.imagePath) {
          const qrPath = path.join(__dirname, '..', qrDoc.imagePath);
          if (fs.existsSync(qrPath)) {
            const ext = path.extname(qrDoc.imagePath).toLowerCase().replace('.', '');
            const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
            qrData.dataUrl = `data:${mimeType};base64,${fs.readFileSync(qrPath).toString('base64')}`;
          }
        }
      }
    }

    // Milk breakdown text
    let milkBreakdown = '';
    const hasCow = (bill.cowMilkLitres > 0) || (bill.milkType === 'G') || (bill.milkType === 'B');
    const hasBuff = (bill.buffaloLitres > 0) || (bill.milkType === 'M') || (bill.milkType === 'B');

    if (bill.milkType === 'B' || (bill.cowMilkLitres > 0 && bill.buffaloLitres > 0)) {
      milkBreakdown =
        `🥛 गाय दूध: ${bill.cowMilkLitres || 0} लि. (दर: ₹${bill.cowMilkRate || bill.milkRate}) = ₹${bill.cowMilkAmount || 0}\n` +
        `🥛 म्हैस दूध: ${bill.buffaloLitres || 0} लि. (दर: ₹${bill.buffaloRate || 75}) = ₹${bill.buffaloAmount || 0}\n` +
        `🥛 *एकूण दूध: ${bill.totalLitres} लि.* (एकूण: ₹${bill.milkAmount})\n`;
    } else if (bill.milkType === 'M') {
      milkBreakdown = `🥛 *म्हैस दूध: ${bill.buffaloLitres || bill.totalLitres} लि.* (दर: ₹${bill.buffaloRate || bill.milkRate}) = *₹${bill.milkAmount}*\n`;
    } else {
      milkBreakdown = `🥛 *गाय दूध: ${bill.totalLitres} लि.* (दर: ₹${bill.milkRate}) = *₹${bill.milkAmount}*\n`;
    }

    const message =
      `*${dairyNameEng} (${dairyNameMr})*\n` +
      (dairyPhone ? `संपर्क: ${dairyPhone}\n` : '') +
      `--------------------------------\n` +
      `ग्राहक नाव: *${bill.customerName}* (क्र. ${bill.customerId})\n` +
      `महिना: *${monthName} ${bill.year}*\n` +
      `बिल क्र: ${bill.billNumber}\n` +
      `--------------------------------\n` +
      milkBreakdown +
      productText +
      `📊 मागील बाकी: ₹${bill.previousBalance}\n` +
      (bill.otherCharges > 0 ? `➕ इतर आकार: ₹${bill.otherCharges}\n` : '') +
      (bill.discount > 0 ? `🏷️ सूट (Discount): -₹${bill.discount}\n` : '') +
      `--------------------------------\n` +
      `💰 *एकूण देय रक्कम: ₹${bill.finalAmount}*\n` +
      `--------------------------------\n` +
      `📲 *Google Pay / PhonePe द्वारे पेमेंट करा:*\n` +
      `UPI ID: *${upiId}*\n\n` +
      `कृपया बिल तपासून वेळेवर भरणा करावा. 🙏\n` +
      `*${dairyNameEng} | ${dairyNameMr} - धन्यवाद!*`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = phone
      ? `https://api.whatsapp.com/send?phone=${phone}&text=${encodedMessage}`
      : `https://api.whatsapp.com/send?text=${encodedMessage}`;

    res.json({
      success: true,
      phone,
      hasValidPhone: phone.length >= 10,
      customerName: bill.customerName,
      message,
      whatsappUrl,
      selectedQRCode: bill.selectedQRCode || '',
      qrData,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Mark WhatsApp message as sent/opened
exports.markWhatsAppSent = async (req, res) => {
  try {
    const bill = await Bill.findById(req.params.id);
    if (!bill) return res.status(404).json({ success: false, message: 'Bill not found' });

    bill.whatsappStatus = 'sent';
    bill.whatsappSentAt = new Date();
    await bill.save();

    res.json({ success: true, message: 'Bill marked as sent via WhatsApp', bill });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Select QR code for a bill (Admin only)
exports.selectQRCode = async (req, res) => {
  try {
    const { id } = req.params;
    const { slot } = req.body; // 'QR1', 'QR2', or ''

    if (!['', 'QR1', 'QR2'].includes(slot)) {
      return res.status(400).json({ success: false, message: 'Invalid QR slot. Must be QR1, QR2 or empty.' });
    }

    const bill = await Bill.findById(id);
    if (!bill) return res.status(404).json({ success: false, message: 'Bill not found' });

    const prevQR = bill.selectedQRCode || 'None';
    if (prevQR !== slot) {
      bill.qrChangelog.push({
        changedBy: req.user?.name || req.user?.username || 'Admin',
        changedAt: new Date(),
        fromQR: prevQR,
        toQR: slot || 'None',
      });
    }

    bill.selectedQRCode = slot;
    await bill.save();

    res.json({
      success: true,
      message: `QR code set to ${slot || 'None'} for bill ${bill.billNumber}`,
      bill,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get QR image as base64 for PDF embedding
exports.getBillQRImage = async (req, res) => {
  try {
    const bill = await Bill.findById(req.params.id);
    if (!bill) {
      return res.status(404).json({ success: false, message: 'Bill not found' });
    }

    const slot = bill.selectedQRCode || 'QR1';
    let qr = await QRCode.findOne({ slot, isActive: true });
    if (!qr) {
      qr = await QRCode.findOne({ isActive: true }) || {
        slot: 'QR1',
        name: 'Sadguru Dairy Primary UPI',
        upiId: 'sadgurudairy@okaxis',
      };
    }

    let dataUrl = null;
    if (qr.imagePath) {
      const filePath = path.join(__dirname, '..', qr.imagePath);
      if (fs.existsSync(filePath)) {
        const ext = path.extname(qr.imagePath).toLowerCase().replace('.', '');
        const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
        dataUrl = `data:${mimeType};base64,${fs.readFileSync(filePath).toString('base64')}`;
      }
    }

    // Dynamic QR generation if no uploaded file exists on disk
    if (!dataUrl && qr.upiId) {
      try {
        const QRCodeLib = require('qrcode');
        const upiLink = `upi://pay?pa=${qr.upiId}&pn=Sadguru%20Dairy&am=${bill.finalAmount || ''}&cu=INR`;
        dataUrl = await QRCodeLib.toDataURL(upiLink, { width: 300, margin: 1 });
      } catch (qrGenErr) {
        console.warn('Dynamic QR generation error:', qrGenErr.message);
      }
    }

    res.json({
      success: true,
      hasQR: !!dataUrl,
      qr: {
        slot: qr.slot || slot,
        name: qr.name || 'Sadguru Dairy Primary UPI',
        upiId: qr.upiId || 'sadgurudairy@okaxis',
        imageUrl: qr.imageUrl || '',
        dataUrl,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.calculateCustomerBillData = calculateCustomerBillData;
