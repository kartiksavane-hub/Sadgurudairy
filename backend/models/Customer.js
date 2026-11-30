const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    customerId: {
      type: Number,
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    marathiName: {
      type: String,
      default: '',
      trim: true,
    },
    whatsappNumber: {
      type: String,
      default: '',
      trim: true,
    },
    alternativePhone: {
      type: String,
      default: '',
      trim: true,
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
    milkType: {
      type: String,
      enum: ['G', 'M', 'B'], // G = Cow (गाय), M = Buffalo (म्हैस), B = Both (दोन्ही)
      default: 'G',
    },
    dailyQuantity: {
      type: Number,
      default: 1.0,
      min: 0,
    },
    morningDelivery: {
      type: Boolean,
      default: true,
    },
    morningQuantity: {
      type: Number,
      default: 1.0,
      min: 0,
    },
    eveningDelivery: {
      type: Boolean,
      default: true,
    },
    eveningQuantity: {
      type: Number,
      default: 0.0,
      min: 0,
    },
    milkRate: {
      type: Number,
      required: true,
      default: 60.0,
      min: 0,
    },
    // Buffalo milk rate (म्हैस दूध भाव) - used when milkType is 'M' or 'B'
    buffaloMilkRate: {
      type: Number,
      default: 75.0,
      min: 0,
    },
    joiningDate: {
      type: Date,
      default: Date.now,
    },
    assignedDeliveryBoy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryBoy',
      default: null,
    },
    assignedStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StaffUser',
      default: null,
    },
    assignedSheets: {
      type: [String],
      default: [],
    },
    previousBalance: {
      type: Number,
      default: 0.0,
    },
    otherCharges: {
      type: Number,
      default: 0.0,
    },
    status: {
      type: String,
      enum: ['active', 'deleted', 'closed', 'inactive'],
      default: 'active',
    },
    // Sheet-specific Customer ID numbering (e.g. { morning1: 1, morning2: 2 })
    sheetCustomerIds: {
      type: Map,
      of: Number,
      default: {},
    },
    // Month-wise Deletion Tracking
    deletedAt: {
      type: Date,
      default: null,
    },
    deletionEffectiveMonth: {
      type: Number,
      default: null,
    },
    deletionEffectiveYear: {
      type: Number,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    deletedByName: {
      type: String,
      default: '',
    },
    deletedFromSheets: {
      type: [String],
      default: [],
    },
    // Automatic Closure after full payment
    isClosed: {
      type: Boolean,
      default: false,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    // Admin Restoration Tracking
    restoredAt: {
      type: Date,
      default: null,
    },
    restoreFromMonth: {
      type: Number,
      default: null,
    },
    restoreFromYear: {
      type: Number,
      default: null,
    },
    restoredByName: {
      type: String,
      default: '',
    },
    notes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

customerSchema.index({ name: 'text', marathiName: 'text' });
customerSchema.index({ assignedSheets: 1 });
customerSchema.index({ assignedStaff: 1 });

module.exports = mongoose.model('Customer', customerSchema);
