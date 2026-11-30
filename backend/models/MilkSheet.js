const mongoose = require('mongoose');

const milkSheetSchema = new mongoose.Schema({
  sheetId: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  session: {
    type: String,
    enum: ['morning', 'evening'],
    required: true,
    default: 'morning',
  },
  order: {
    type: Number,
    default: 0,
  },
  isArchived: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('MilkSheet', milkSheetSchema);
