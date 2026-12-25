const mongoose = require('mongoose');

const registerRowSchema = new mongoose.Schema({
  registerType: { 
    type: String, 
    required: true,
    trim: true,
  },
  customerId: { type: Number, default: null },
  customerRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
  month: { type: Number, required: true, min: 1, max: 12 },
  year: { type: Number, required: true },
  srNo: { type: Number, required: true },
  // Display row order within a specific sheet/month/year (independent of permanent srNo)
  sortOrder: { type: Number, default: null },
  name: { type: String, default: '' },
  // milkType: 'G' = Cow (गाय), 'M' = Buffalo (म्हैस), 'B' = Both (दोन्ही)
  milkType: { type: String, default: 'G', enum: ['G', 'M', 'B'] },
  rate: { type: Number, default: 60 },        // Cow milk rate (गाय दूध भाव)
  buffaloRate: { type: Number, default: 75 }, // Buffalo milk rate (म्हैस दूध भाव)
  prevBalance: { type: Number, default: 0 },
  otherCharges: { type: Number, default: 0 },
  // Cow milk daily quantities (गाय दूध - प्रत्येक दिवस)
  days: {
    d1: { type: Number, default: 0 }, d2: { type: Number, default: 0 },
    d3: { type: Number, default: 0 }, d4: { type: Number, default: 0 },
    d5: { type: Number, default: 0 }, d6: { type: Number, default: 0 },
    d7: { type: Number, default: 0 }, d8: { type: Number, default: 0 },
    d9: { type: Number, default: 0 }, d10: { type: Number, default: 0 },
    d11: { type: Number, default: 0 }, d12: { type: Number, default: 0 },
    d13: { type: Number, default: 0 }, d14: { type: Number, default: 0 },
    d15: { type: Number, default: 0 }, d16: { type: Number, default: 0 },
    d17: { type: Number, default: 0 }, d18: { type: Number, default: 0 },
    d19: { type: Number, default: 0 }, d20: { type: Number, default: 0 },
    d21: { type: Number, default: 0 }, d22: { type: Number, default: 0 },
    d23: { type: Number, default: 0 }, d24: { type: Number, default: 0 },
    d25: { type: Number, default: 0 }, d26: { type: Number, default: 0 },
    d27: { type: Number, default: 0 }, d28: { type: Number, default: 0 },
    d29: { type: Number, default: 0 }, d30: { type: Number, default: 0 },
    d31: { type: Number, default: 0 },
  },
  // Buffalo milk daily quantities (म्हैस दूध - प्रत्येक दिवस) - only used when milkType is 'M' or 'B'
  buffDays: {
    d1: { type: Number, default: 0 }, d2: { type: Number, default: 0 },
    d3: { type: Number, default: 0 }, d4: { type: Number, default: 0 },
    d5: { type: Number, default: 0 }, d6: { type: Number, default: 0 },
    d7: { type: Number, default: 0 }, d8: { type: Number, default: 0 },
    d9: { type: Number, default: 0 }, d10: { type: Number, default: 0 },
    d11: { type: Number, default: 0 }, d12: { type: Number, default: 0 },
    d13: { type: Number, default: 0 }, d14: { type: Number, default: 0 },
    d15: { type: Number, default: 0 }, d16: { type: Number, default: 0 },
    d17: { type: Number, default: 0 }, d18: { type: Number, default: 0 },
    d19: { type: Number, default: 0 }, d20: { type: Number, default: 0 },
    d21: { type: Number, default: 0 }, d22: { type: Number, default: 0 },
    d23: { type: Number, default: 0 }, d24: { type: Number, default: 0 },
    d25: { type: Number, default: 0 }, d26: { type: Number, default: 0 },
    d27: { type: Number, default: 0 }, d28: { type: Number, default: 0 },
    d29: { type: Number, default: 0 }, d30: { type: Number, default: 0 },
    d31: { type: Number, default: 0 },
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

registerRowSchema.index({ registerType: 1, year: 1, month: 1, srNo: 1 }, { unique: true });
registerRowSchema.index({ registerType: 1, year: 1, month: 1, sortOrder: 1 });

module.exports = mongoose.model('RegisterRow', registerRowSchema);
