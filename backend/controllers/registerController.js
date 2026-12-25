const mongoose = require('mongoose');
const RegisterRow = require('../models/RegisterRow');
const MilkSheet = require('../models/MilkSheet');
const Customer = require('../models/Customer');
const { syncRowToCustomer, removeSheetFromCustomer } = require('../utils/customerSyncService');
const XLSX = require('xlsx');

// Helper: trigger Drive backup after save (non-blocking)
const triggerDriveBackup = (registerType, year, month) => {
  setImmediate(async () => {
    try {
      const { backupSheetToDrive } = require('../utils/googleDriveService');
      const Settings = require('../models/Settings');
      const settings = await Settings.findOne();
      if (settings?.googleDrive?.isConnected) {
        await backupSheetToDrive(registerType, year, month);
        console.log(`[Drive] Auto-backup done: ${registerType} ${year}/${month}`);
      }
    } catch (e) {
      console.warn(`[Drive] Auto-backup skipped/failed: ${e.message}`);
    }
  });
};

// Helper: sort rows by custom display order (sortOrder) with srNo fallback
const sortRegisterRows = (rows) => {
  return [...rows].sort((a, b) => {
    const posA =
      typeof a.sortOrder === 'number' && !Number.isNaN(a.sortOrder)
        ? a.sortOrder
        : (a.srNo ?? Number.MAX_SAFE_INTEGER);
    const posB =
      typeof b.sortOrder === 'number' && !Number.isNaN(b.sortOrder)
        ? b.sortOrder
        : (b.srNo ?? Number.MAX_SAFE_INTEGER);
    if (posA !== posB) return posA - posB;
    return (a.srNo || 0) - (b.srNo || 0);
  });
};

// Helper: get next sortOrder at the end of a sheet/month/year
const getNextSortOrder = async (registerType, year, month) => {
  const existing = await RegisterRow.find({ registerType, year, month }).select('sortOrder srNo');
  if (!existing.length) return 1;
  const maxPos = existing.reduce((max, r) => {
    const pos = typeof r.sortOrder === 'number' && !Number.isNaN(r.sortOrder) ? r.sortOrder : (r.srNo || 0);
    return pos > max ? pos : max;
  }, 0);
  return maxPos + 1;
};

// Helper: get next srNo for a sheet (never reuses deleted ones)
const getNextSrNo = async (registerType, year, month) => {
  // Find the max srNo ever used in this sheet (across all months)
  const allTimeMax = await RegisterRow.findOne({ registerType }).sort({ srNo: -1 });
  const monthMax   = await RegisterRow.findOne({ registerType, year, month }).sort({ srNo: -1 });
  // Use the larger of the two (preserves sequence even if rows are deleted)
  const maxSr = Math.max(
    allTimeMax ? allTimeMax.srNo : 0,
    monthMax   ? monthMax.srNo   : 0
  );
  return maxSr + 1;
};

// 1. Get all sheets (filtered by staff allocation if staff user)
exports.getMilkSheets = async (req, res) => {
  try {
    const query = { isArchived: false };
    let sheets = await MilkSheet.find(query).sort({ order: 1, createdAt: 1 });

    // Fallback initialize if empty
    if (sheets.length === 0) {
      const defaults = [
        { sheetId: 'morning1', name: 'Morning Sheet 1 (सकाळ नोंदणी १)', session: 'morning', order: 1 },
        { sheetId: 'morning2', name: 'Morning Sheet 2 (सकाळ नोंदणी २)', session: 'morning', order: 2 },
        { sheetId: 'morning3', name: 'Morning Sheet 3 (सकाळ नोंदणी ३)', session: 'morning', order: 3 },
        { sheetId: 'evening1', name: 'Evening Sheet 1 (संध्याकाळ नोंदणी १)', session: 'evening', order: 4 },
      ];
      sheets = await MilkSheet.insertMany(defaults);
    }

    if (req.userRole === 'staff') {
      const allocated = req.user.allocatedRegisters || [];
      sheets = sheets.filter((s) => allocated.includes(s.sheetId));
    }

    res.json({
      success: true,
      count: sheets.length,
      sheets,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 2. Admin creates a new dynamic milk sheet
exports.createMilkSheet = async (req, res) => {
  try {
    const { name, session } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'शीटचे नाव आवश्यक आहे (Sheet name required)' });
    }

    const cleanSession = session === 'evening' ? 'evening' : 'morning';
    const sheetId = (req.body.sheetId && req.body.sheetId.trim()) ? req.body.sheetId.trim() : `sheet_${cleanSession}_${Date.now()}`;

    const lastSheet = await MilkSheet.findOne().sort({ order: -1 });
    const nextOrder = lastSheet ? lastSheet.order + 1 : 1;

    const newSheet = await MilkSheet.create({
      sheetId,
      name: name.trim(),
      session: cleanSession,
      order: nextOrder,
      isArchived: false,
    });

    res.status(201).json({
      success: true,
      message: `नवीन ${cleanSession === 'morning' ? 'सकाळ' : 'संध्याकाळ'} शीट यशस्वीरीत्या तयार केली!`,
      sheet: newSheet,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 3. Admin renames / edits a sheet
exports.updateMilkSheet = async (req, res) => {
  try {
    const { sheetId } = req.params;
    const { name, session } = req.body;

    const sheet = await MilkSheet.findOne({ sheetId });
    if (!sheet) {
      return res.status(404).json({ success: false, message: 'शीट सापडली नाही' });
    }

    if (name !== undefined && name.trim()) sheet.name = name.trim();
    if (session !== undefined && ['morning', 'evening'].includes(session)) sheet.session = session;
    sheet.updatedAt = new Date();

    await sheet.save();

    res.json({
      success: true,
      message: 'शीट माहिती अद्यतनित झाली (Sheet updated)',
      sheet,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 4. Admin archives or deletes a sheet
exports.deleteMilkSheet = async (req, res) => {
  try {
    const { sheetId } = req.params;
    const { permanent } = req.query;

    const sheet = await MilkSheet.findOne({ sheetId });
    if (!sheet) {
      return res.status(404).json({ success: false, message: 'शीट सापडली नाही' });
    }

    if (permanent === 'true') {
      await MilkSheet.deleteOne({ sheetId });
      await RegisterRow.deleteMany({ registerType: sheetId });
      return res.json({ success: true, message: 'शीट कायमस्वरूपी हटवली (Permanently deleted)' });
    }

    // Default: Safe archive to preserve historical billing and delivery records
    sheet.isArchived = true;
    sheet.updatedAt = new Date();
    await sheet.save();

    res.json({
      success: true,
      message: 'शीट सुरक्षितपणे संग्रहित (Archived) करण्यात आली. जुने रेकॉर्ड सुरक्षित राहतील.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 5. Get all rows for a register + month + year
exports.getRegisterRows = async (req, res) => {
  try {
    const { registerType } = req.params;
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();
    const month = parseInt(req.query.month, 10) || new Date().getMonth() + 1;

    // Check staff permissions
    if (req.userRole === 'staff') {
      const allocated = req.user.allocatedRegisters || [];
      if (!allocated.includes(registerType)) {
        return res.status(403).json({
          success: false,
          message: `Access denied. You do not have permission to view this sheet.`,
        });
      }
    }

    let rows = await RegisterRow.find({ registerType, year, month }).sort({ srNo: 1 });
    rows = sortRegisterRows(rows);

    // If no rows exist for this month, check if previous month had rows and return structure suggestions
    let templateRows = [];
    if (rows.length === 0) {
      let prevMonth = month - 1;
      let prevYear = year;
      if (prevMonth < 1) {
        prevMonth = 12;
        prevYear = year - 1;
      }
      const prevRows = sortRegisterRows(
        await RegisterRow.find({ registerType, year: prevYear, month: prevMonth }).sort({ srNo: 1 })
      );
      if (prevRows.length > 0) {
        templateRows = prevRows.map((r) => ({
          srNo: r.srNo,
          name: r.name,
          milkType: r.milkType,
          rate: r.rate,
          prevBalance: 0,
          otherCharges: 0,
        }));
      }
    }

    res.json({
      success: true,
      registerType,
      year,
      month,
      count: rows.length,
      rows,
      templateRows,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 6. Add a new row to the register (Admin or authorized Staff)
exports.addRow = async (req, res) => {
  try {
    const { registerType } = req.params;
    const { year, month, name, milkType, rate, buffaloRate, prevBalance, otherCharges, srNo } = req.body;

    // Staff permission check: can add to authorized sheets
    if (req.userRole === 'staff') {
      const allocated = req.user.allocatedRegisters || [];
      if (!allocated.includes(registerType)) {
        return res.status(403).json({
          success: false,
          message: 'तुम्हाला या शीटमध्ये ग्राहक जोडण्याची परवानगी नाही (Not authorized for this sheet).',
        });
      }
    }

    const regYear = parseInt(year, 10) || new Date().getFullYear();
    const regMonth = parseInt(month, 10) || new Date().getMonth() + 1;

    let targetSrNo = parseInt(srNo, 10);
    if (!targetSrNo) {
      targetSrNo = await getNextSrNo(registerType, regYear, regMonth);
    }
    const nextSortOrder = await getNextSortOrder(registerType, regYear, regMonth);

    const newRow = await RegisterRow.create({
      registerType,
      year: regYear,
      month: regMonth,
      srNo: targetSrNo,
      sortOrder: nextSortOrder,
      name: name ? name.trim() : '',
      milkType: milkType || 'G',
      rate: parseFloat(rate) || 60,
      buffaloRate: parseFloat(buffaloRate) || 75,
      prevBalance: parseFloat(prevBalance) || 0,
      otherCharges: parseFloat(otherCharges) || 0,
    });

    // Automatically sync row to Customer collection
    let syncedCustomer = null;
    if (newRow.name && newRow.name.trim()) {
      syncedCustomer = await syncRowToCustomer(newRow, req.userRole, req.user._id);
    }

    res.status(201).json({
      success: true,
      message: 'ग्राहक यशस्वीरीत्या जोडला व डेटाबेसमध्ये सिंक झाला!',
      row: newRow,
      customer: syncedCustomer,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'A row with this serial number already exists in this register.' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// 7. Update an existing row (cell editing)
exports.updateRow = async (req, res) => {
  try {
    const row = await RegisterRow.findById(req.params.id);
    if (!row) return res.status(404).json({ success: false, message: 'Register row not found' });

    // Check staff permissions
    if (req.userRole === 'staff') {
      const allocated = req.user.allocatedRegisters || [];
      if (!allocated.includes(row.registerType)) {
        return res.status(403).json({ success: false, message: 'Access denied to this register.' });
      }

      // Staff can update daily milk delivery quantities and details
      if (req.body.days) {
        row.days = { ...row.days.toObject(), ...req.body.days };
      }
      if (req.body.buffDays) {
        row.buffDays = { ...row.buffDays.toObject(), ...req.body.buffDays };
      }
      if (req.body.name !== undefined) row.name = req.body.name.trim();
      if (req.body.milkType !== undefined) row.milkType = req.body.milkType;
      if (req.body.rate !== undefined) row.rate = parseFloat(req.body.rate);
      if (req.body.buffaloRate !== undefined) row.buffaloRate = parseFloat(req.body.buffaloRate);
    } else {
      // Admin can edit everything
      if (req.body.name !== undefined) row.name = req.body.name.trim();
      if (req.body.milkType !== undefined) row.milkType = req.body.milkType;
      if (req.body.rate !== undefined) row.rate = parseFloat(req.body.rate);
      if (req.body.buffaloRate !== undefined) row.buffaloRate = parseFloat(req.body.buffaloRate);
      if (req.body.prevBalance !== undefined) row.prevBalance = parseFloat(req.body.prevBalance);
      if (req.body.otherCharges !== undefined) row.otherCharges = parseFloat(req.body.otherCharges);
      if (req.body.srNo !== undefined) row.srNo = parseInt(req.body.srNo, 10);
      if (req.body.days) {
        row.days = { ...row.days.toObject(), ...req.body.days };
      }
      if (req.body.buffDays) {
        row.buffDays = { ...row.buffDays.toObject(), ...req.body.buffDays };
      }
    }

    row.updatedAt = new Date();
    await row.save();

    // If name or rate updated, sync with customer
    if (row.name && row.name.trim()) {
      await syncRowToCustomer(row, req.userRole, req.user._id);
    }

    res.json({ success: true, message: 'Row updated and synced', row });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 8. Delete a row (removes sheet association, preserves customer in DB)
exports.deleteRow = async (req, res) => {
  try {
    const row = await RegisterRow.findById(req.params.id);
    if (!row) return res.status(404).json({ success: false, message: 'Row not found' });

    if (req.userRole === 'staff') {
      const allocated = req.user.allocatedRegisters || [];
      if (!allocated.includes(row.registerType)) {
        return res.status(403).json({
          success: false,
          message: 'तुम्हाला या शीटमधील ग्राहक हटवण्याची परवानगी नाही.',
        });
      }
    }

    // Remove sheet association from customer without deleting from DB
    await removeSheetFromCustomer(row.registerType, row.customerId || row.customerRef, row.name);

    await RegisterRow.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: `ग्राहक '${row.name || row.srNo}' या शीटमधून काढण्यात आला (डेटाबेसमध्ये ग्राहक सुरक्षित आहे).`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 9. Bulk save rows for register
exports.bulkSaveRows = async (req, res) => {
  try {
    const { registerType } = req.params;
    const { year, month, rows } = req.body;

    if (req.userRole === 'staff') {
      const allocated = req.user.allocatedRegisters || [];
      if (!allocated.includes(registerType)) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
    }

    if (!rows || !Array.isArray(rows)) {
      return res.status(400).json({ success: false, message: 'Rows array is required' });
    }

    const regYear = parseInt(year, 10);
    const regMonth = parseInt(month, 10);
    const updatedRows = [];

    for (const r of rows) {
      if (req.userRole === 'staff') {
        let existing = await RegisterRow.findOne({
          registerType,
          year: regYear,
          month: regMonth,
          srNo: r.srNo,
        });
        if (existing) {
          existing.days = { ...existing.days.toObject(), ...(r.days || {}) };
          if (r.buffDays) existing.buffDays = { ...existing.buffDays.toObject(), ...r.buffDays };
          if (r.rate !== undefined) existing.rate = parseFloat(r.rate) || existing.rate;
          if (r.buffaloRate !== undefined) existing.buffaloRate = parseFloat(r.buffaloRate) || existing.buffaloRate;
          if (r.milkType !== undefined) existing.milkType = r.milkType || existing.milkType;
          existing.updatedAt = new Date();
          await existing.save();
          if (existing.name && existing.name.trim()) {
            await syncRowToCustomer(existing, req.userRole, req.user._id);
          }
          updatedRows.push(existing);
        } else if (r.name && r.name.trim()) {
          const doc = await RegisterRow.create({
            registerType,
            year: regYear,
            month: regMonth,
            srNo: r.srNo,
            name: r.name.trim(),
            milkType: r.milkType || 'G',
            rate: parseFloat(r.rate) || 60,
            buffaloRate: parseFloat(r.buffaloRate) || 75,
            prevBalance: parseFloat(r.prevBalance) || 0,
            otherCharges: parseFloat(r.otherCharges) || 0,
            days: r.days || {},
            buffDays: r.buffDays || {},
          });
          await syncRowToCustomer(doc, req.userRole, req.user._id);
          updatedRows.push(doc);
        }
      } else {
        const doc = await RegisterRow.findOneAndUpdate(
          { registerType, year: regYear, month: regMonth, srNo: r.srNo },
          {
            $set: {
              name: r.name ? r.name.trim() : '',
              milkType: r.milkType || 'G',
              rate: parseFloat(r.rate) || 60,
              buffaloRate: parseFloat(r.buffaloRate) || 75,
              prevBalance: parseFloat(r.prevBalance) || 0,
              otherCharges: parseFloat(r.otherCharges) || 0,
              days: r.days || {},
              buffDays: r.buffDays || {},
              updatedAt: new Date(),
            },
          },
          { upsert: true, new: true }
        );
        if (doc.name && doc.name.trim()) {
          await syncRowToCustomer(doc, req.userRole, req.user._id);
        }
        updatedRows.push(doc);
      }
    }

    // ── Trigger Google Drive auto-backup (non-blocking) ──
    triggerDriveBackup(registerType, regYear, regMonth);

    const sortedUpdatedRows = sortRegisterRows(updatedRows);

    res.json({
      success: true,
      message: `Successfully saved ${sortedUpdatedRows.length} rows and synchronized customers`,
      count: sortedUpdatedRows.length,
      rows: sortedUpdatedRows,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// 10. Export register to Excel matching layout
exports.exportToExcel = async (req, res) => {
  try {
    const { registerType } = req.params;
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();
    const month = parseInt(req.query.month, 10) || new Date().getMonth() + 1;

    if (!registerType) {
      return res.status(400).json({ success: false, message: 'Register type is required' });
    }

    if (req.userRole === 'staff') {
      const allocated = req.user.allocatedRegisters || [];
      if (!allocated.includes(registerType)) {
        return res.status(403).json({ success: false, message: 'Access denied to this sheet.' });
      }
    }

    const [rawRows, sheetDoc, deletedCustomerIds] = await Promise.all([
      RegisterRow.find({ registerType, year, month }).sort({ srNo: 1 }),
      MilkSheet.findOne({ sheetId: registerType }),
      Customer.find({ status: 'deleted' }).distinct('customerId'),
    ]);

    const allRows = sortRegisterRows(rawRows);

    const deletedSet = new Set(deletedCustomerIds);
    // Exclude deleted customers from active monthly export
    const rows = allRows.filter((r) => !r.customerId || !deletedSet.has(r.customerId));

    const { generateExcelBuffer } = require('../utils/googleDriveService');
    const buf = generateExcelBuffer(rows, sheetDoc, year, month);

    const MONTH_NAMES_EN = [
      'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
      'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
    ];
    const monthName = MONTH_NAMES_EN[month - 1] || 'MONTH';
    let cleanSheetName = (sheetDoc?.name || registerType)
      .replace(/\(.*?\)/g, '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (!cleanSheetName) cleanSheetName = registerType.toUpperCase();

    const filename = `SADGURU_DAIRY_${cleanSheetName}_${monthName}_${year}.xlsx`;

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    res.send(buf);
  } catch (error) {
    console.error('Export Excel error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// 11. Reorder customer rows within a specific sheet/year/month (preserves srNo, identity & data)
exports.reorderRows = async (req, res) => {
  try {
    const { registerType } = req.params;
    const { year, month, orderedRowIds } = req.body;

    // Enforce backend permission: staff can only reorder their allocated sheets
    if (req.userRole === 'staff') {
      const allocated = req.user.allocatedRegisters || [];
      if (!allocated.includes(registerType)) {
        return res.status(403).json({
          success: false,
          message: 'तुम्हाला या शीटमधील ग्राहकांचा क्रम बदलण्याची परवानगी नाही (Access denied for this sheet).',
        });
      }
    }

    const regYear = parseInt(year, 10);
    const regMonth = parseInt(month, 10);
    if (!regYear || !regMonth || regMonth < 1 || regMonth > 12) {
      return res.status(400).json({ success: false, message: 'Valid year and month are required.' });
    }

    if (!Array.isArray(orderedRowIds) || orderedRowIds.length === 0) {
      return res.status(400).json({ success: false, message: 'orderedRowIds array is required.' });
    }

    // Validate all IDs are valid ObjectIds and unique
    const normalizedIds = orderedRowIds.map((id) => String(id));
    if (new Set(normalizedIds).size !== normalizedIds.length) {
      return res.status(400).json({ success: false, message: 'Duplicate row IDs are not allowed.' });
    }
    if (normalizedIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({ success: false, message: 'Invalid row ID in orderedRowIds.' });
    }

    // Fetch all rows strictly belonging to this sheet + year + month
    const existingRows = await RegisterRow.find({
      registerType,
      year: regYear,
      month: regMonth,
    }).select('_id');

    const existingIdSet = new Set(existingRows.map((r) => String(r._id)));
    if (
      existingRows.length !== normalizedIds.length ||
      normalizedIds.some((id) => !existingIdSet.has(id))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Row list mismatch for this sheet and month. Please refresh and try again.',
      });
    }

    const now = new Date();
    const bulkOps = normalizedIds.map((id, idx) => ({
      updateOne: {
        filter: {
          _id: new mongoose.Types.ObjectId(id),
          registerType,
          year: regYear,
          month: regMonth,
        },
        update: {
          $set: {
            sortOrder: idx + 1,
            updatedAt: now,
          },
        },
      },
    }));

    await RegisterRow.bulkWrite(bulkOps, { ordered: true });

    const updatedRows = sortRegisterRows(
      await RegisterRow.find({ registerType, year: regYear, month: regMonth }).sort({ srNo: 1 })
    );

    res.json({
      success: true,
      message: 'ग्राहकांचा क्रम यशस्वीरीत्या जतन झाला (Customer row order saved).',
      count: updatedRows.length,
      rows: updatedRows,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.sortRegisterRows = sortRegisterRows;
