const mongoose = require('mongoose');

const productSaleSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productName: {
      type: String,
      required: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null, // null for counter walk-in sale
    },
    customerId: {
      type: Number,
      default: null,
    },
    customerName: {
      type: String,
      default: 'Walk-in Customer / काऊंटर विक्री',
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.01,
    },
    unit: {
      type: String,
      default: 'नग',
    },
    unitPrice: {
      type: Number,
      required: true,
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    saleDate: {
      type: Date,
      default: Date.now,
    },
    paymentStatus: {
      type: String,
      enum: ['paid', 'added_to_bill', 'unpaid'],
      default: 'paid',
    },
    paymentMode: {
      type: String,
      enum: ['cash', 'upi', 'bill', 'other'],
      default: 'cash',
    },
    notes: String,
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

productSaleSchema.index({ saleDate: 1 });
productSaleSchema.index({ customer: 1, saleDate: 1 });

module.exports = mongoose.model('ProductSale', productSaleSchema);
