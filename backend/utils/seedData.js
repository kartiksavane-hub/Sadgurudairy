const Admin = require('../models/Admin');
const Product = require('../models/Product');
const Settings = require('../models/Settings');
const StaffUser = require('../models/StaffUser');
const QRCode = require('../models/QRCode');
const MilkSheet = require('../models/MilkSheet');

const seedInitialData = async () => {
  try {
    // 1. Seed Admin
    const adminExists = await Admin.findOne({ username: 'admin' });
    if (!adminExists) {
      await Admin.create({
        username: 'admin',
        password: 'admin123',
        name: 'Dairy Owner / व्यवस्थापक',
        phone: '+919876543210',
        email: 'admin@sadgurudairy.com',
        dairyName: 'SADGURU DAIRY (सद्गुरू डेअरी)',
        upiId: 'sadgurudairy@okaxis',
      });
      console.log('✅ Admin user ready: admin / admin123');
    }

    // 2. Seed Default Settings
    const settingsExist = await Settings.findOne();
    if (!settingsExist) {
      await Settings.create({
        dairyName: 'SADGURU DAIRY',
        marathiDairyName: '|| श्री || सद्गुरू डेअरी',
        ownerName: 'Sadguru Dairy Management',
        phone: '+919876543210',
        whatsappPhone: '+919876543210',
        address: 'Main Bazar Road, Maharashtra',
        defaultCowRate: 60,
        defaultBuffaloRate: 75,
        upiId: 'sadgurudairy@okaxis',
      });
      console.log('✅ Default Settings ready');
    }

    // 3. Seed Products
    const productCount = await Product.countDocuments();
    if (productCount === 0) {
      const defaultProducts = [
        { name: 'Fresh Paneer (ताजे पनीर)', marathiName: 'पनीर', category: 'Dairy Products', unit: 'kg', purchasePrice: 280, sellingPrice: 360, stockQuantity: 25 },
        { name: 'Pure Cow Ghee (शुद्ध गायीचे तूप)', marathiName: 'गायीचे तूप', category: 'Dairy Products', unit: 'litre', purchasePrice: 550, sellingPrice: 700, stockQuantity: 40 },
        { name: 'Pure Buffalo Ghee (शुद्ध म्हशीचे तूप)', marathiName: 'म्हशीचे तूप', category: 'Dairy Products', unit: 'litre', purchasePrice: 600, sellingPrice: 780, stockQuantity: 30 },
        { name: 'Fresh Dahi / Curd (घट्ट दही)', marathiName: 'दही', category: 'Dairy Products', unit: 'kg', purchasePrice: 60, sellingPrice: 90, stockQuantity: 50 },
        { name: 'White Butter / Loni (लोणी)', marathiName: 'लोणी', category: 'Dairy Products', unit: 'kg', purchasePrice: 380, sellingPrice: 480, stockQuantity: 15 },
        { name: 'Fresh Buttermilk / Taak (मसाला ताक)', marathiName: 'ताक', category: 'Dairy Products', unit: 'packet', purchasePrice: 10, sellingPrice: 15, stockQuantity: 100 },
        { name: 'Milk Cream / Malai (मलई)', marathiName: 'मलई', category: 'Dairy Products', unit: 'kg', purchasePrice: 240, sellingPrice: 320, stockQuantity: 10 },
        { name: 'Sweet Lassi (गोड लस्सी)', marathiName: 'लस्सी', category: 'Dairy Products', unit: 'packet', purchasePrice: 18, sellingPrice: 25, stockQuantity: 60 },
      ];
      await Product.insertMany(defaultProducts);
      console.log('✅ Default Products ready');
    }

    // 4. Seed Dynamic Milk Sheets (Initial 4: Morning 1, 2, 3 and Evening 1)
    const initialSheets = [
      { sheetId: 'morning1', name: 'Morning Sheet 1 (सकाळ नोंदणी १)', session: 'morning', order: 1 },
      { sheetId: 'morning2', name: 'Morning Sheet 2 (सकाळ नोंदणी २)', session: 'morning', order: 2 },
      { sheetId: 'morning3', name: 'Morning Sheet 3 (सकाळ नोंदणी ३)', session: 'morning', order: 3 },
      { sheetId: 'evening1', name: 'Evening Sheet 1 (संध्याकाळ नोंदणी १)', session: 'evening', order: 4 },
    ];

    for (const s of initialSheets) {
      const exists = await MilkSheet.findOne({ sheetId: s.sheetId });
      if (!exists) {
        await MilkSheet.create(s);
      }
    }
    console.log('✅ Dynamic Milk Sheets initialized');

    // 5. Seed Staff Users: Vicky and Naman
    const vickyExists = await StaffUser.findOne({ username: 'vicky' });
    if (!vickyExists) {
      await StaffUser.create({
        username: 'vicky',
        password: 'vicky123',
        name: 'Vicky',
        phone: '9876543211',
        allocatedRegisters: ['morning1'],
      });
      console.log('✅ Staff user ready: vicky / vicky123');
    }

    const namanExists = await StaffUser.findOne({ username: 'naman' });
    if (!namanExists) {
      await StaffUser.create({
        username: 'naman',
        password: 'naman123',
        name: 'Naman',
        phone: '9876543212',
        allocatedRegisters: ['evening1'],
      });
      console.log('✅ Staff user ready: naman / naman123');
    }

    // 6. Seed Default Payment QR Codes (QR1 and QR2)
    const qr1 = await QRCode.findOne({ slot: 'QR1' });
    if (!qr1) {
      await QRCode.create({
        slot: 'QR1',
        name: 'Sadguru Dairy Primary UPI (मुख्य खाते)',
        upiId: 'sadgurudairy@okaxis',
        isActive: true,
      });
      console.log('✅ Payment QR Code 1 ready');
    }

    const qr2 = await QRCode.findOne({ slot: 'QR2' });
    if (!qr2) {
      await QRCode.create({
        slot: 'QR2',
        name: 'Sadguru Dairy Secondary UPI (पर्यायी खाते)',
        upiId: 'sadgurudairy2@okaxis',
        isActive: true,
      });
      console.log('✅ Payment QR Code 2 ready');
    }
  } catch (error) {
    console.error('Error seeding data:', error.message);
  }
};

module.exports = { seedInitialData };
