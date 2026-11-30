const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    dairyName: {
      type: String,
      default: 'SADGURU DAIRY',
    },
    marathiDairyName: {
      type: String,
      default: 'सद्गुरू डेअरी',
    },
    ownerName: {
      type: String,
      default: 'Sadguru Dairy Management',
    },
    phone: {
      type: String,
      default: '+919876543210',
    },
    whatsappPhone: {
      type: String,
      default: '+919876543210',
    },
    address: {
      type: String,
      default: 'Main Road, Maharashtra',
    },
    email: {
      type: String,
      default: '',
    },
    logoUrl: {
      type: String,
      default: '',
    },
    defaultCowRate: {
      type: Number,
      default: 60,
    },
    defaultBuffaloRate: {
      type: Number,
      default: 75,
    },
    upiId: {
      type: String,
      default: 'sadgurudairy@okaxis',
    },
    bankDetails: {
      bankName: { type: String, default: 'Bank of Maharashtra' },
      accountNo: { type: String, default: '60123456789' },
      ifscCode: { type: String, default: 'MAHB0000123' },
      holderName: { type: String, default: 'Sadguru Dairy' },
    },
    whatsappTemplate: {
      type: String,
      default:
        '*|| श्री || सद्गुरू डेअरी*\n\n' +
        'नमस्कार {customerName},\n' +
        'तुमचे {monthName} {year} चे दुधाचे बिल खालीलप्रमाणे आहे:\n\n' +
        '🥛 एकूण दूध: {totalLitres} लि. (दर: ₹{rate}/लि.)\n' +
        '💵 दुधाची रक्कम: ₹{milkAmount}\n' +
        '{productLine}' +
        '📊 मागील बाकी: ₹{previousBalance}\n' +
        '➕ इतर आकार: ₹{otherCharges}\n' +
        '--------------------------------\n' +
        '💰 एकूण देय रक्कम: ₹{totalAmount}\n' +
        '✅ जमा रक्कम: ₹{paidAmount}\n' +
        '🔴 शिल्लक बाकी: ₹{balanceAmount}\n' +
        '--------------------------------\n' +
        '📲 गुगल पे / फोनपे द्वारे पैसे भरा:\n' +
        'UPI ID: {upiId}\n\n' +
        'धन्यवाद! 🙏\n' +
        '*सद्गुरू डेअरी*',
    },
    cloudApiEnabled: {
      type: Boolean,
      default: false,
    },
    cloudApiConfig: {
      phoneNumberId: { type: String, default: '' },
      accessToken: { type: String, default: '' },
    },
    // Google Drive Backup Settings
    googleDrive: {
      isConnected: { type: Boolean, default: false },
      connectedEmail: { type: String, default: '' },
      connectedAt: { type: Date, default: null },
      tokens: { type: mongoose.Schema.Types.Mixed, default: null },
      lastBackupAt: { type: Date, default: null },
      lastBackupStatus: { type: String, default: 'never', enum: ['never', 'success', 'failed', 'pending'] },
      lastDailyBackupAt: { type: Date, default: null },
      lastDailyBackupStatus: { type: String, default: 'never' },
      lastDailyBackupResults: { type: Array, default: [] },
      sheetBackups: { type: Map, of: mongoose.Schema.Types.Mixed, default: {} },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Settings', settingsSchema);
