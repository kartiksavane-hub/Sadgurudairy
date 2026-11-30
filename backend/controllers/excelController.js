const path = require('path');
const fs = require('fs');
const { parseMilkRegisterExcel } = require('../utils/excelParser');
const { generateMilkRegisterExcel } = require('../utils/excelGenerator');
const Customer = require('../models/Customer');
const MilkEntry = require('../models/MilkEntry');

// Preview uploaded Excel file
exports.previewExcel = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload an Excel file (.xlsx, .xls)' });
    }

    const filePath = req.file.path;
    const parsedData = parseMilkRegisterExcel(filePath);

    // Clean up temporary file
    fs.unlink(filePath, () => {});

    // Check existing customer IDs
    const existingIds = await Customer.find().distinct('customerId');
    const existingSet = new Set(existingIds);

    const customersWithStatus = parsedData.customers.map((c) => ({
      ...c,
      isExisting: existingSet.has(c.customerId),
    }));

    res.json({
      success: true,
      sheetName: parsedData.sheetName,
      totalFound: parsedData.totalRowsFound,
      customers: customersWithStatus,
    });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, () => {});
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// Import confirmed Excel data
exports.importExcel = async (req, res) => {
  try {
    const { customers, year, month, session, updateExisting } = req.body;
    if (!Array.isArray(customers) || customers.length === 0) {
      return res.status(400).json({ success: false, message: 'No customer data provided for import' });
    }

    const targetYear = parseInt(year, 10) || new Date().getFullYear();
    const targetMonth = parseInt(month, 10) || new Date().getMonth() + 1;
    const targetSession = session || 'evening';

    let createdCount = 0;
    let updatedCount = 0;
    let milkEntriesInserted = 0;

    for (const c of customers) {
      let customerDoc = await Customer.findOne({ customerId: c.customerId });

      if (!customerDoc) {
        customerDoc = await Customer.create({
          customerId: c.customerId,
          name: c.name,
          marathiName: c.marathiName || c.name,
          milkType: c.milkType || 'G',
          milkRate: c.milkRate || (c.milkType === 'M' ? 75 : 60),
          previousBalance: c.previousBalance || 0,
          otherCharges: c.otherCharges || 0,
          status: 'active',
        });
        createdCount++;
      } else if (updateExisting) {
        customerDoc.name = c.name || customerDoc.name;
        customerDoc.marathiName = c.marathiName || customerDoc.marathiName;
        customerDoc.milkType = c.milkType || customerDoc.milkType;
        if (c.milkRate) customerDoc.milkRate = c.milkRate;
        if (c.previousBalance !== undefined) customerDoc.previousBalance = c.previousBalance;
        if (c.otherCharges !== undefined) customerDoc.otherCharges = c.otherCharges;
        await customerDoc.save();
        updatedCount++;
      }

      // If daily quantities are present in Excel row, upsert MilkEntries
      if (c.dailyQuantities && typeof c.dailyQuantities === 'object') {
        const bulkMilkOps = [];
        for (const [dayStr, qtyVal] of Object.entries(c.dailyQuantities)) {
          const day = parseInt(dayStr, 10);
          const quantity = parseFloat(qtyVal);
          if (day >= 1 && day <= 31 && !isNaN(quantity) && quantity >= 0) {
            const entryDate = new Date(targetYear, targetMonth - 1, day);
            const amount = quantity * customerDoc.milkRate;

            bulkMilkOps.push({
              updateOne: {
                filter: {
                  customer: customerDoc._id,
                  year: targetYear,
                  month: targetMonth,
                  day,
                  session: targetSession,
                },
                update: {
                  $set: {
                    customer: customerDoc._id,
                    customerId: customerDoc.customerId,
                    date: entryDate,
                    day,
                    month: targetMonth,
                    year: targetYear,
                    session: targetSession,
                    quantity,
                    milkType: customerDoc.milkType,
                    rate: customerDoc.milkRate,
                    amount,
                    status: quantity > 0 ? 'delivered' : 'absent',
                  },
                },
                upsert: true,
              },
            });
          }
        }

        if (bulkMilkOps.length > 0) {
          await MilkEntry.bulkWrite(bulkMilkOps);
          milkEntriesInserted += bulkMilkOps.length;
        }
      }
    }

    res.json({
      success: true,
      message: `Import complete: ${createdCount} customers added, ${updatedCount} customers updated, ${milkEntriesInserted} milk entries recorded.`,
      stats: { createdCount, updatedCount, milkEntriesInserted },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Export digital register matching EVENING MILK.xlsx layout
exports.exportExcelRegister = async (req, res) => {
  try {
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();
    const month = parseInt(req.query.month, 10) || new Date().getMonth() + 1;
    const session = req.query.session || 'evening';

    const monthNames = [
      'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
      'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
    ];
    const monthTitle = `${monthNames[month - 1]} ${year}`;

    // Fetch all customers ordered by customerId
    const customers = await Customer.find().sort({ customerId: 1 });

    // Fetch milk entries for month
    const filter = { year, month };
    if (session !== 'both') {
      filter.session = session;
    }
    const entries = await MilkEntry.find(filter);

    // Group entries
    const entriesMap = {};
    entries.forEach((e) => {
      const custKey = e.customer.toString();
      if (!entriesMap[custKey]) entriesMap[custKey] = {};
      if (!entriesMap[custKey][e.day]) entriesMap[custKey][e.day] = 0;
      entriesMap[custKey][e.day] += e.quantity || 0;
    });

    const exportRows = customers.map((c) => {
      const dailyQuantities = {};
      const custEntries = entriesMap[c._id.toString()] || {};
      for (let d = 1; d <= 31; d++) {
        dailyQuantities[d] = custEntries[d] || '';
      }

      return {
        customerId: c.customerId,
        name: c.marathiName || c.name,
        milkType: c.milkType,
        milkRate: c.milkRate,
        previousBalance: c.previousBalance || 0,
        otherCharges: c.otherCharges || 0,
        dailyQuantities,
      };
    });

    const excelBuffer = generateMilkRegisterExcel(exportRows, monthTitle);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${session.toUpperCase()}_MILK_${month}_${year}.xlsx"`
    );
    res.send(excelBuffer);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
