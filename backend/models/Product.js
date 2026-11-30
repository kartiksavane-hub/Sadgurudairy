const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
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
    category: {
      type: String,
      enum: ['Dairy Products', 'Milk', 'Sweets', 'By-Products', 'Other'],
      default: 'Dairy Products',
    },
    unit: {
      type: String,
      default: 'kg', // kg, litre, packet, gm
    },
    purchasePrice: {
      type: Number,
      default: 0,
    },
    sellingPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    stockQuantity: {
      type: Number,
      default: 0,
    },
    minStockAlert: {
      type: Number,
      default: 5,
    },
    description: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Product', productSchema);
