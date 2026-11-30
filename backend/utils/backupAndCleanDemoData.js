const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const backupAndCleanDemoData = async () => {
  try {
    const backupDir = path.join(__dirname, '../backups');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupDir, `demo_data_backup_${timestamp}.json`);

    // 1. Fetch current demo records
    const Customer = mongoose.model('Customer', new mongoose.Schema({}, { strict: false }));
    const MilkEntry = mongoose.model('MilkEntry', new mongoose.Schema({}, { strict: false }));
    const Bill = mongoose.model('Bill', new mongoose.Schema({}, { strict: false }));
    const Payment = mongoose.model('Payment', new mongoose.Schema({}, { strict: false }));

    const customers = await Customer.find({});
    const milkEntries = await MilkEntry.find({});
    const bills = await Bill.find({});
    const payments = await Payment.find({});

    const backupData = {
      timestamp: new Date().toISOString(),
      reason: 'Safe backup before removing demo/sample customer records per user request',
      customersCount: customers.length,
      milkEntriesCount: milkEntries.length,
      billsCount: bills.length,
      paymentsCount: payments.length,
      customers,
      milkEntries,
      bills,
      payments,
    };

    fs.writeFileSync(backupFile, JSON.stringify(backupData, null, 2), 'utf-8');
    console.log(`✅ [BACKUP CREATED] Successfully backed up ${customers.length} customers, ${milkEntries.length} milk entries, and ${bills.length} bills to:`);
    console.log(`   ${backupFile}`);

    // 2. Safely clean demo customers and associated entries
    const deleteCustResult = await Customer.deleteMany({});
    const deleteMilkResult = await MilkEntry.deleteMany({});
    const deleteBillResult = await Bill.deleteMany({});
    const deletePayResult = await Payment.deleteMany({});

    console.log(`🧹 [CLEANUP COMPLETE] Removed:`);
    console.log(`   - ${deleteCustResult.deletedCount} demo customers`);
    console.log(`   - ${deleteMilkResult.deletedCount} demo milk entries`);
    console.log(`   - ${deleteBillResult.deletedCount} demo bills`);
    console.log(`   - ${deletePayResult.deletedCount} demo payments`);
    console.log(`✨ Customer list is now empty and ready for Admin to add real customers manually!`);

    return {
      success: true,
      backupFile,
      deletedCustomers: deleteCustResult.deletedCount,
      deletedMilk: deleteMilkResult.deletedCount,
      deletedBills: deleteBillResult.deletedCount,
    };
  } catch (error) {
    console.error('❌ Error in backup and clean:', error);
    throw error;
  }
};

module.exports = { backupAndCleanDemoData };
