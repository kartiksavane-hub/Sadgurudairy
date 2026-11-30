/**
 * Permanently Clean All Demo Customer Data - Sadguru Dairy
 * Removes demo customers, register rows, bills, payments, milk entries.
 * Preserves Admin, Vicky, Naman login accounts, Milk Sheets, Products, Settings, QR Codes.
 */

const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

async function cleanDemoData() {
  console.log('--- Cleaning All Demo Customer Data ---');
  await mongoose.connect('mongodb://127.0.0.1:27017/dairy_manager');
  const db = mongoose.connection.db;

  // 1. Create a full backup first
  const backupDir = path.join(__dirname, '../backups');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(backupDir, `final_pre_demo_cleanup_${ts}.json`);

  const cols = ['customers', 'registerrows', 'bills', 'payments', 'milkentries'];
  const backup = {};
  for (const c of cols) {
    backup[c] = await db.collection(c).find({}).toArray();
  }
  fs.writeFileSync(backupFile, JSON.stringify(backup, null, 2));
  console.log(`✅ Backup saved to ${backupFile}`);

  // 2. Permanently delete demo customer records
  const delCust = await db.collection('customers').deleteMany({});
  const delRows = await db.collection('registerrows').deleteMany({});
  const delBills = await db.collection('bills').deleteMany({});
  const delPays = await db.collection('payments').deleteMany({});
  const delMilk = await db.collection('milkentries').deleteMany({});

  console.log(`🧹 Deleted demo records:`);
  console.log(`   - Customers: ${delCust.deletedCount}`);
  console.log(`   - Register Rows: ${delRows.deletedCount}`);
  console.log(`   - Bills: ${delBills.deletedCount}`);
  console.log(`   - Payments: ${delPays.deletedCount}`);
  console.log(`   - Milk Entries: ${delMilk.deletedCount}`);

  // 3. Verify system configuration intact
  const adminCount = await db.collection('admins').countDocuments();
  const staffCount = await db.collection('staffusers').countDocuments();
  const sheetCount = await db.collection('milksheets').countDocuments();
  const productCount = await db.collection('products').countDocuments();
  const settingsCount = await db.collection('settings').countDocuments();
  const qrCount = await db.collection('qrcodes').countDocuments();

  console.log(`\n🔒 System & Application Data Intact:`);
  console.log(`   - Admin Accounts: ${adminCount}`);
  console.log(`   - Staff Accounts (Vicky, Naman): ${staffCount}`);
  console.log(`   - Milk Sheets: ${sheetCount}`);
  console.log(`   - Products: ${productCount}`);
  console.log(`   - Settings: ${settingsCount}`);
  console.log(`   - QR Codes: ${qrCount}`);

  await mongoose.disconnect();
  console.log('\n✅ Demo cleanup successfully completed. System is 100% clean and ready for real customer entry.');
}

cleanDemoData().catch(err => {
  console.error('Cleanup error:', err);
  process.exit(1);
});
