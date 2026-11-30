const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
  {
    expenseNumber: {
      type: String,
      required: true,
      unique: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: [
        'Milk Purchase',
        'Transportation',
        'Electricity',
        'Employee Salary',
        'Packaging',
        'Equipment & Maintenance',
        'Feed & Veterinary',
        'Rent',
        'Other Expenses',
      ],
      default: 'Other Expenses',
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    expenseDate: {
      type: Date,
      default: Date.now,
    },
    paymentMode: {
      type: String,
      enum: ['cash', 'upi', 'bank_transfer', 'cheque', 'other'],
      default: 'cash',
    },
    paidTo: {
      type: String,
      default: '',
    },
    receiptNumber: {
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

expenseSchema.index({ expenseDate: -1, category: 1 });

module.exports = mongoose.model('Expense', expenseSchema);
