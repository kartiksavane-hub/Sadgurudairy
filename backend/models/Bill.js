const mongoose = require('mongoose');

const billSchema = new mongoose.Schema(
  {
    billNumber: {
      type: String,
      required: true,
      unique: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    customerId: {
      type: Number,
      required: true,
    },
    customerName: {
      type: String,
      required: true,
    },
    customerMobile: {
      type: String,
      default: '',
    },
    customerAddress: {
      type: String,
      default: '',
    },
    milkType: {
      type: String,
      default: 'G',
      enum: ['G', 'M', 'B'],
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
    },
    billDate: {
      type: Date,
      default: Date.now,
    },
    dueDate: {
      type: Date,
    },
    morningLitres: {
      type: Number,
      default: 0,
    },
    eveningLitres: {
      type: Number,
      default: 0,
    },
    totalLitres: {
      type: Number,
      default: 0,
    },
    milkRate: {
      type: Number,
      required: true,
      default: 60,
    },
    // Buffalo milk separate tracking (म्हैस दूध स्वतंत्र)
    buffaloLitres: {
      type: Number,
      default: 0,
    },
    buffaloRate: {
      type: Number,
      default: 75,
    },
    buffaloAmount: {
      type: Number,
      default: 0,
    },
    // Cow milk amount (गाय दूध रुपये)
    cowMilkLitres: {
      type: Number,
      default: 0,
    },
    cowMilkRate: {
      type: Number,
      default: 60,
    },
    cowMilkAmount: {
      type: Number,
      default: 0,
    },
    milkAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    productAmount: {
      type: Number,
      default: 0,
    },
    productItems: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        productName: String,
        quantity: Number,
        unit: { type: String, default: 'नग' },
        unitPrice: Number,
        totalAmount: Number,
        date: Date,
      },
    ],
    // 31-day daily milk consumption log for PDF invoice and breakdown
    dailyMilkBreakdown: [
      {
        day: Number,
        date: String,
        cowLitres: { type: Number, default: 0 },
        buffaloLitres: { type: Number, default: 0 },
        totalLitres: { type: Number, default: 0 },
        morningLitres: { type: Number, default: 0 },
        eveningLitres: { type: Number, default: 0 },
      },
    ],
    previousBalance: {
      type: Number,
      default: 0,
    },
    otherCharges: {
      type: Number,
      default: 0,
    },
    discount: {
      type: Number,
      default: 0,
    },
    grossTotal: {
      type: Number,
      required: true,
      default: 0,
    },
    finalAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    paidAmount: {
      type: Number,
      default: 0,
    },
    balanceAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    status: {
      type: String,
      enum: ['unpaid', 'partially_paid', 'paid'],
      default: 'unpaid',
    },
    whatsappStatus: {
      type: String,
      enum: ['not_sent', 'sent', 'opened'],
      default: 'not_sent',
    },
    whatsappSentAt: {
      type: Date,
      default: null,
    },
    pdfUrl: {
      type: String,
      default: '',
    },
    notes: {
      type: String,
      default: '',
    },
    selectedQRCode: {
      type: String,
      default: '',
      enum: ['', 'QR1', 'QR2'],
    },
    qrChangelog: [
      {
        changedBy: String,
        changedAt: { type: Date, default: Date.now },
        fromQR: String,
        toQR: String,
      },
    ],
    // Snapshot of business details at invoice generation time (historical protection)
    businessProfile: {
      dairyName: { type: String, default: 'SADGURU DAIRY' },
      marathiDairyName: { type: String, default: 'सद्गुरू डेअरी' },
      ownerName: { type: String, default: '' },
      phone: { type: String, default: '' },
      whatsappPhone: { type: String, default: '' },
      address: { type: String, default: '' },
      email: { type: String, default: '' },
      upiId: { type: String, default: '' },
      logoUrl: { type: String, default: '' },
    },
  },
  {
    timestamps: true,
  }
);

billSchema.index({ customer: 1, year: 1, month: 1 }, { unique: true });
billSchema.index({ year: 1, month: 1 });
billSchema.index({ status: 1 });

module.exports = mongoose.model('Bill', billSchema);
