const mongoose = require('mongoose');

const extraMilkEntrySchema = new mongoose.Schema(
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
    customerName: {
      type: String,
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
      default: 'morning',
    },
    milkType: {
      type: String,
      enum: ['G', 'M'],
      required: true, // 'G' = Cow Milk (गाय), 'M' = Buffalo Milk (म्हैस)
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.01,
    },
    rate: {
      type: Number,
      required: true,
      min: 0,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    notes: {
      type: String,
      default: '',
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    addedByRole: {
      type: String,
      default: 'admin',
    },
  },
  {
    timestamps: true,
  }
);

extraMilkEntrySchema.index({ customer: 1, year: 1, month: 1, day: 1 });
extraMilkEntrySchema.index({ date: 1 });
extraMilkEntrySchema.index({ year: 1, month: 1 });

module.exports = mongoose.model('ExtraMilkEntry', extraMilkEntrySchema);
