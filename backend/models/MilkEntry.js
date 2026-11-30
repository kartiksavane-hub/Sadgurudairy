const mongoose = require('mongoose');

const milkEntrySchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    customerId: {
      type: Number,
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    day: {
      type: Number,
      required: true,
      min: 1,
      max: 31,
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
    session: {
      type: String,
      enum: ['morning', 'evening'],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    milkType: {
      type: String,
      enum: ['G', 'M'],
      required: true,
      default: 'G',
    },
    rate: {
      type: Number,
      required: true,
      default: 60.0,
      min: 0,
    },
    amount: {
      type: Number,
      required: true,
      default: 0,
    },
    deliveryBoy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryBoy',
      default: null,
    },
    status: {
      type: String,
      enum: ['delivered', 'absent', 'holiday', 'pending'],
      default: 'delivered',
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    editHistory: [
      {
        editedBy: String,
        editRole: String,
        previousQuantity: Number,
        newQuantity: Number,
        editedAt: {
          type: Date,
          default: Date.now,
        },
        reason: String,
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Compound unique index to prevent duplicate entries
milkEntrySchema.index({ customer: 1, year: 1, month: 1, day: 1, session: 1 }, { unique: true });
milkEntrySchema.index({ year: 1, month: 1, session: 1 });
milkEntrySchema.index({ date: 1, session: 1 });

module.exports = mongoose.model('MilkEntry', milkEntrySchema);
