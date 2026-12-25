const Customer = require('../models/Customer');
const RegisterRow = require('../models/RegisterRow');

/**
 * Synchronize a Customer's assigned sheets with RegisterRow entries.
 * When a customer is added or updated in the Customers tab,
 * ensure they immediately have a row in all assigned sheets for the current month/year.
 * If sheets were removed, remove the customer's row from those specific sheets.
 */
async function syncCustomerToSheets(customer, previousSheets = []) {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const assignedSheets = Array.isArray(customer.assignedSheets) ? customer.assignedSheets : [];

  // 1. Add or update row in each assigned sheet
  for (const sheetId of assignedSheets) {
    if (!sheetId) continue;

    // Check if row already exists for this customer in this sheet for current month/year
    let row = await RegisterRow.findOne({
      registerType: sheetId,
      year: currentYear,
      month: currentMonth,
      $or: [
        { customerId: customer.customerId },
        { customerRef: customer._id },
        { name: { $regex: `^${customer.name.trim()}$`, $options: 'i' } },
        ...(customer.marathiName ? [{ name: { $regex: `^${customer.marathiName.trim()}$`, $options: 'i' } }] : []),
      ],
    });

    if (row) {
      // Update existing row
      row.customerId = customer.customerId;
      row.customerRef = customer._id;
      row.name = customer.marathiName || customer.name;
      row.milkType = customer.milkType || 'G';
      row.rate = customer.milkRate || 60;
      row.buffaloRate = customer.buffaloMilkRate || 75;
      row.prevBalance = customer.previousBalance || 0;
      row.otherCharges = customer.otherCharges || 0;
      row.updatedAt = new Date();
      await row.save();
    } else {
      // Create new row in this sheet using sheet-specific serial number
      let sheetSrNo = null;
      if (customer.sheetCustomerIds && typeof customer.sheetCustomerIds.get === 'function') {
        sheetSrNo = customer.sheetCustomerIds.get(sheetId);
      } else if (customer.sheetCustomerIds && customer.sheetCustomerIds[sheetId]) {
        sheetSrNo = customer.sheetCustomerIds[sheetId];
      }

      if (!sheetSrNo) {
        // Find maximum srNo ever used in this sheet to never reuse deleted serial numbers
        const lastRowAllTime = await RegisterRow.findOne({ registerType: sheetId }).sort({ srNo: -1 });
        const lastRowMonth = await RegisterRow.findOne({
          registerType: sheetId,
          year: currentYear,
          month: currentMonth,
        }).sort({ srNo: -1 });
        const maxSr = Math.max(
          lastRowAllTime && lastRowAllTime.srNo ? lastRowAllTime.srNo : 0,
          lastRowMonth && lastRowMonth.srNo ? lastRowMonth.srNo : 0
        );
        sheetSrNo = maxSr + 1;

        // Store sheet serial number in customer
        if (!customer.sheetCustomerIds) customer.sheetCustomerIds = new Map();
        if (typeof customer.sheetCustomerIds.set === 'function') {
          customer.sheetCustomerIds.set(sheetId, sheetSrNo);
        } else {
          customer.sheetCustomerIds[sheetId] = sheetSrNo;
        }
        await customer.save();
      }

      const existingSheetRows = await RegisterRow.find({
        registerType: sheetId,
        year: currentYear,
        month: currentMonth,
      }).select('sortOrder srNo');
      const nextSortOrder = existingSheetRows.reduce((max, r) => {
        const pos = typeof r.sortOrder === 'number' && !Number.isNaN(r.sortOrder) ? r.sortOrder : (r.srNo || 0);
        return pos > max ? pos : max;
      }, 0) + 1;

      await RegisterRow.create({
        registerType: sheetId,
        year: currentYear,
        month: currentMonth,
        srNo: sheetSrNo,
        sortOrder: nextSortOrder,
        customerId: customer.customerId,
        customerRef: customer._id,
        name: customer.marathiName || customer.name,
        milkType: customer.milkType || 'G',
        rate: customer.milkRate || 60,
        buffaloRate: customer.buffaloMilkRate || 75,
        prevBalance: customer.previousBalance || 0,
        otherCharges: customer.otherCharges || 0,
      });
    }
  }

  // 2. Remove rows from sheets that were unassigned
  if (Array.isArray(previousSheets) && previousSheets.length > 0) {
    const removedSheets = previousSheets.filter((s) => !assignedSheets.includes(s));
    for (const remSheet of removedSheets) {
      await RegisterRow.deleteMany({
        registerType: remSheet,
        year: currentYear,
        month: currentMonth,
        $or: [
          { customerId: customer.customerId },
          { customerRef: customer._id },
        ],
      });
    }
  }
}

/**
 * Synchronize a RegisterRow to the Customer collection.
 * When a row is added or edited directly in a sheet (Get Milk / ExcelRegister),
 * automatically link or create the customer in the shared database.
 */
async function syncRowToCustomer(row, userRole = 'admin', userId = null) {
  if (!row.name || !row.name.trim()) return null;

  const cleanName = row.name.trim();

  // 1. Search for existing customer
  let customer = null;
  if (row.customerId) {
    customer = await Customer.findOne({ customerId: row.customerId });
  }

  if (!customer && row.customerRef) {
    customer = await Customer.findById(row.customerRef);
  }

  if (!customer) {
    customer = await Customer.findOne({
      $or: [
        { name: { $regex: `^${cleanName}$`, $options: 'i' } },
        { marathiName: { $regex: `^${cleanName}$`, $options: 'i' } },
      ],
    });
  }

  // 2. If customer exists, link and add sheet if missing
  if (customer) {
    if (!customer.assignedSheets) customer.assignedSheets = [];
    if (!customer.assignedSheets.includes(row.registerType)) {
      customer.assignedSheets.push(row.registerType);
    }

    if (userRole === 'staff' && userId && !customer.assignedStaff) {
      customer.assignedStaff = userId;
    }

    // Update customer rates/type if row has them
    if (row.milkType) customer.milkType = row.milkType;
    if (row.rate) customer.milkRate = row.rate;
    if (row.buffaloRate) customer.buffaloMilkRate = row.buffaloRate;
    if (row.prevBalance !== undefined) customer.previousBalance = row.prevBalance;
    if (row.otherCharges !== undefined) customer.otherCharges = row.otherCharges;

    // Record sheet-specific serial number if present
    if (row.srNo && row.registerType) {
      if (!customer.sheetCustomerIds) customer.sheetCustomerIds = new Map();
      if (typeof customer.sheetCustomerIds.set === 'function') {
        customer.sheetCustomerIds.set(row.registerType, row.srNo);
      } else {
        customer.sheetCustomerIds[row.registerType] = row.srNo;
      }
    }

    await customer.save();

    // Ensure row has customer identifiers
    row.customerId = customer.customerId;
    row.customerRef = customer._id;
    await row.save();

    return customer;
  }

  // 3. If customer does not exist, auto-create in Customer collection
  const lastCust = await Customer.findOne().sort({ customerId: -1 });
  const nextId = lastCust && lastCust.customerId ? lastCust.customerId + 1 : 1;

  const initialSheetCustomerIds = {};
  if (row.registerType && row.srNo) {
    initialSheetCustomerIds[row.registerType] = row.srNo;
  }

  customer = await Customer.create({
    customerId: nextId,
    name: cleanName,
    marathiName: cleanName,
    milkType: row.milkType || 'G',
    milkRate: row.rate || 60,
    buffaloMilkRate: row.buffaloRate || 75,
    previousBalance: row.prevBalance || 0,
    otherCharges: row.otherCharges || 0,
    assignedSheets: [row.registerType],
    sheetCustomerIds: initialSheetCustomerIds,
    assignedStaff: userRole === 'staff' && userId ? userId : null,
    status: 'active',
  });

  row.customerId = customer.customerId;
  row.customerRef = customer._id;
  await row.save();

  return customer;
}

/**
 * When a row is removed from a specific sheet,
 * remove that sheet association from the Customer without deleting the customer record.
 */
async function removeSheetFromCustomer(sheetId, customerIdOrRef, rowName = '') {
  let customer = null;
  if (typeof customerIdOrRef === 'number') {
    customer = await Customer.findOne({ customerId: customerIdOrRef });
  } else if (customerIdOrRef) {
    customer = await Customer.findById(customerIdOrRef);
  }

  if (!customer && rowName && rowName.trim()) {
    customer = await Customer.findOne({
      $or: [
        { name: { $regex: `^${rowName.trim()}$`, $options: 'i' } },
        { marathiName: { $regex: `^${rowName.trim()}$`, $options: 'i' } },
      ],
    });
  }

  if (customer && Array.isArray(customer.assignedSheets)) {
    customer.assignedSheets = customer.assignedSheets.filter((s) => s !== sheetId);
    await customer.save();
    return customer;
  }

  return null;
}

module.exports = {
  syncCustomerToSheets,
  syncRowToCustomer,
  removeSheetFromCustomer,
};
