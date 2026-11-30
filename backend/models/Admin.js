const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const adminSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    default: 'Admin',
  },
  phone: {
    type: String,
    default: '',
  },
  email: {
    type: String,
    default: '',
  },
  role: {
    type: String,
    default: 'admin',
    enum: ['admin'],
  },
  dairyName: {
    type: String,
    default: 'Sadguru Dairy (सद्गुरू डेअरी)',
  },
  upiId: {
    type: String,
    default: 'sadgurudairy@okaxis',
  },
  bankDetails: {
    bankName: { type: String, default: 'Bank of Maharashtra' },
    accountNo: { type: String, default: '' },
    ifscCode: { type: String, default: '' },
    holderName: { type: String, default: 'Sadguru Dairy' },
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

adminSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

adminSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('Admin', adminSchema);
