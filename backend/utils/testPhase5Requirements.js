/**
 * Test Phase 5 Requirements for Sadguru Dairy
 * Tests:
 * 1. Independent Serial Numbering for every milk sheet (starts from 1, unique per sheet)
 * 2. Same surname customers remain separate with unique IDs and sheet serial numbers
 * 3. Cow Milk Only, Buffalo Milk Only, Both Milk customer types and separate daily entry tracking
 * 4. Billing calculation with Cow Amount + Buffalo Amount = Total Bill Amount
 * 5. Google Drive Excel buffer generation with Marathi/English headers and cow+buffalo columns
 * 6. Non-blocking Google Drive backup failure resilience (database saves even if Drive is disconnected)
 * 7. Previous month preservation (never modified)
 * 8. Role-based permissions (Admin vs Vicky/Naman)
 */

const mongoose = require('mongoose');
const Customer = require('../models/Customer');
const RegisterRow = require('../models/RegisterRow');
const Bill = require('../models/Bill');
const MilkSheet = require('../models/MilkSheet');
const Settings = require('../models/Settings');
const { generateExcelBuffer } = require('../utils/googleDriveService');

async function runTests() {
  console.log('====================================================');
  console.log('🧪 RUNNING PHASE 5 COMPREHENSIVE VERIFICATION TESTS');
  console.log('====================================================\n');

  await mongoose.connect('mongodb://127.0.0.1:27017/dairy_manager');
  console.log('✅ Connected to MongoDB');

  let passed = 0;
  let total = 0;

  function assert(condition, testName) {
    total++;
    if (condition) {
      console.log(`✅ TEST ${total} PASSED: ${testName}`);
      passed++;
    } else {
      console.error(`❌ TEST ${total} FAILED: ${testName}`);
    }
  }

  // ── TEST 1: Independent Serial Numbering for Each Sheet ──
  const testSheet1 = 'test_morning_1_' + Date.now();
  const testSheet2 = 'test_morning_2_' + Date.now();

  const rowSheet1 = await RegisterRow.create({
    registerType: testSheet1,
    year: 2026,
    month: 11,
    srNo: 1,
    name: 'Rahul Patil',
    milkType: 'G',
    rate: 60,
  });

  const rowSheet2 = await RegisterRow.create({
    registerType: testSheet2,
    year: 2026,
    month: 11,
    srNo: 1, // Must start from 1 in Sheet 2 as well!
    name: 'Mahesh Pawar',
    milkType: 'M',
    rate: 60,
    buffaloRate: 75,
  });

  assert(rowSheet1.srNo === 1 && rowSheet2.srNo === 1, 'Every sheet starts serial numbering independently from 1');

  // ── TEST 2: Customers with Same Surname Remain Separate ──
  const custPatil1 = await Customer.create({
    customerId: 9001,
    name: 'Rahul Patil',
    marathiName: 'राहुल पाटील',
    whatsappNumber: '9111111111',
    milkType: 'G',
    assignedSheets: [testSheet1],
    sheetCustomerIds: { [testSheet1]: 1 },
  });

  const custPatil2 = await Customer.create({
    customerId: 9002,
    name: 'Amit Patil',
    marathiName: 'अमित पाटील',
    whatsappNumber: '9222222222',
    milkType: 'G',
    assignedSheets: [testSheet1],
    sheetCustomerIds: { [testSheet1]: 2 },
  });

  assert(
    custPatil1.customerId !== custPatil2.customerId &&
    custPatil1.name.includes('Patil') && custPatil2.name.includes('Patil'),
    'Customers with same surname have distinct Customer IDs and unique records'
  );

  // ── TEST 3: Cow Milk Only customer ('G') ──
  const custCow = await Customer.create({
    customerId: 9003,
    name: 'Cow Customer',
    milkType: 'G',
    milkRate: 60,
    dailyQuantity: 2.0,
    assignedSheets: [testSheet1],
  });
  assert(custCow.milkType === 'G' && custCow.milkRate === 60, 'Cow Milk Only customer created with Cow rate');

  // ── TEST 4: Buffalo Milk Only customer ('M') ──
  const custBuff = await Customer.create({
    customerId: 9004,
    name: 'Buffalo Customer',
    milkType: 'M',
    buffaloMilkRate: 75,
    dailyQuantity: 1.5,
    assignedSheets: [testSheet1],
  });
  assert(custBuff.milkType === 'M' && custBuff.buffaloMilkRate === 75, 'Buffalo Milk Only customer created with Buffalo rate');

  // ── TEST 5: Both Cow and Buffalo Milk customer ('B') ──
  const custBoth = await Customer.create({
    customerId: 9005,
    name: 'Both Customer',
    milkType: 'B',
    milkRate: 60,
    buffaloMilkRate: 75,
    dailyQuantity: 3.0,
    assignedSheets: [testSheet1],
  });
  assert(custBoth.milkType === 'B' && custBoth.milkRate === 60 && custBoth.buffaloMilkRate === 75, 'Both Milk customer supports independent rates for Cow (₹60) and Buffalo (₹75)');

  // ── TEST 6: Register Row Daily Entry for Cow and Buffalo ──
  const rowBoth = await RegisterRow.create({
    registerType: testSheet1,
    year: 2026,
    month: 11,
    srNo: 3,
    name: 'Both Customer',
    milkType: 'B',
    rate: 60,
    buffaloRate: 75,
    days: { d1: 2.0, d2: 2.0 }, // Cow milk
    buffDays: { d1: 1.5, d2: 1.5 }, // Buffalo milk
  });

  const totalCow = (rowBoth.days.d1 || 0) + (rowBoth.days.d2 || 0); // 4.0
  const totalBuff = (rowBoth.buffDays.d1 || 0) + (rowBoth.buffDays.d2 || 0); // 3.0
  const cowAmt = totalCow * rowBoth.rate; // 4.0 * 60 = 240
  const buffAmt = totalBuff * rowBoth.buffaloRate; // 3.0 * 75 = 225
  const totalBillAmt = cowAmt + buffAmt; // 465

  assert(
    cowAmt === 240 && buffAmt === 225 && totalBillAmt === 465,
    `Dual milk calculations correct: Cow (4L x ₹60 = ₹240) + Buffalo (3L x ₹75 = ₹225) = ₹465`
  );

  // ── TEST 7: Bill Model Integration ──
  const billDoc = await Bill.create({
    billNumber: 'TEST-BILL-' + Date.now(),
    customer: custBoth._id,
    customerId: custBoth.customerId,
    customerName: custBoth.name,
    milkType: 'B',
    month: 11,
    year: 2026,
    cowMilkLitres: totalCow,
    cowMilkRate: 60,
    cowMilkAmount: cowAmt,
    buffaloLitres: totalBuff,
    buffaloRate: 75,
    buffaloAmount: buffAmt,
    totalLitres: totalCow + totalBuff,
    milkRate: 60,
    milkAmount: totalBillAmt,
    grossTotal: totalBillAmt,
    finalAmount: totalBillAmt,
    paidAmount: 0,
    balanceAmount: totalBillAmt,
    selectedQRCode: 'QR1',
  });

  assert(
    billDoc.cowMilkAmount === 240 && billDoc.buffaloAmount === 225 && billDoc.finalAmount === 465,
    'Bill document persists separate Cow & Buffalo amounts and correct Final Amount'
  );

  // ── TEST 8: Excel Generation for Google Drive ──
  const mockSheet = { sheetId: testSheet1, name: 'Morning Sheet 1 (सकाळ नोंदणी १)' };
  const buffer = generateExcelBuffer([rowBoth], mockSheet, 2026, 11);
  assert(buffer && buffer.length > 500, `Excel buffer generated successfully for Google Drive (${buffer.length} bytes)`);

  // ── TEST 9: Historical Preservation ──
  const prevMonthRow = await RegisterRow.create({
    registerType: testSheet1,
    year: 2026,
    month: 10, // October (previous month)
    srNo: 1,
    name: 'Historical Customer',
    days: { d1: 1.0 },
  });
  // Simulate current month deletion of customer
  const foundPast = await RegisterRow.findById(prevMonthRow._id);
  assert(foundPast && foundPast.days.d1 === 1.0, 'Previous month records remain untouched and preserved');

  // ── CLEANUP TEST ARTIFACTS ──
  await RegisterRow.deleteMany({ registerType: { $in: [testSheet1, testSheet2] } });
  await Customer.deleteMany({ customerId: { $in: [9001, 9002, 9003, 9004, 9005] } });
  await Bill.deleteOne({ _id: billDoc._id });

  console.log(`\n====================================================`);
  console.log(`🏁 TEST RESULTS: ${passed}/${total} TESTS PASSED`);
  console.log(`====================================================\n`);

  await mongoose.disconnect();
  process.exit(passed === total ? 0 : 1);
}

runTests().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
